import { NextResponse } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  ASSISTANT_BUCKET,
  ATTACHMENT_ONLY_MESSAGE,
  HISTORY_LIMIT,
  type GeminiPart,
  MAX_USER_MESSAGE,
  buildAssistantContext,
  conversationTitle,
  attachmentsToSend,
  geminiErrorMessage,
  parseAttachments,
  systemPrompt,
  textFromGeminiEvent,
  toGeminiContents,
} from "@/lib/assistant";
import { actionStatusNote } from "@/lib/assistant-actions";
import { createSupabaseRepository } from "@/lib/data/supabase-repository";
import { isoDateInZone, safeTimeZone } from "@/lib/reminders";
import { isGeminiConfigured, streamGemini } from "@/lib/server/gemini";
import type { AssistantAttachment, AssistantMessage } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60;

type Body = { conversationId?: unknown; message?: unknown; timeZone?: unknown; attachments?: unknown };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMPTY_ANSWER = "No pude generar una respuesta. Intenta reformular tu pregunta.";

// Muy por encima de lo que caben en maxOutputTokens (8192), para no recortar respuestas guardadas.
const MAX_SAVED_ANSWER = 100000;
const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

/** Descarga un adjunto del bucket privado (con RLS) y lo convierte en una parte de Gemini. */
async function inlineFile(client: SupabaseClient, file: AssistantAttachment): Promise<GeminiPart | null> {
  const { data, error } = await client.storage.from(ASSISTANT_BUCKET).download(file.path);
  if (error || !data) return null;
  const bytes = Buffer.from(await data.arrayBuffer());
  return { inlineData: { mimeType: file.mime_type, data: bytes.toString("base64") } };
}

/** Cliente de Supabase con el token del usuario: todas las consultas pasan por RLS. */
async function userClient(request: Request): Promise<{ client: SupabaseClient; userId: string } | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const token = request.headers.get("authorization")?.match(/^Bearer (.+)$/)?.[1];
  if (!url || !anonKey || !token) return null;
  const client = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  });
  const { data, error } = await client.auth.getUser(token);
  return error || !data.user ? null : { client, userId: data.user.id };
}

export async function POST(request: Request) {
  if (!isGeminiConfigured()) return fail("El asistente no está configurado en el servidor.", 503);
  const auth = await userClient(request);
  if (!auth) return fail("Inicia sesión de nuevo.", 401);
  const { client, userId } = auth;

  const body = (await request.json().catch(() => ({}))) as Body;
  const attachments = parseAttachments(body.attachments, userId);
  if (!attachments) return fail("Puedes adjuntar hasta 3 fotos o PDF de 10 MB cada uno y 14 MB en total.", 400);
  const typed = typeof body.message === "string" ? body.message.trim() : "";
  if (typed.length > MAX_USER_MESSAGE || (!typed && attachments.length === 0)) {
    return fail(`Escribe un mensaje de hasta ${MAX_USER_MESSAGE} caracteres.`, 400);
  }
  const message = typed || ATTACHMENT_ONLY_MESSAGE;
  const requestedId = typeof body.conversationId === "string" && UUID.test(body.conversationId) ? body.conversationId : null;
  if (body.conversationId != null && !requestedId) return fail("Conversación inválida.", 400);
  const timeZone = safeTimeZone(typeof body.timeZone === "string" ? body.timeZone : null);
  const today = isoDateInZone(new Date(), timeZone);

  let conversationId = requestedId;
  let history: Pick<AssistantMessage, "role" | "content" | "attachments" | "action_status">[] = [];
  if (conversationId) {
    const { data, error } = await client
      .from("assistant_messages")
      .select("role, content, attachments, action_status, created_at")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: false })
      .limit(HISTORY_LIMIT);
    if (error) return fail("No se pudo leer la conversación.", 500);
    const { count } = await client
      .from("assistant_conversations")
      .select("id", { count: "exact", head: true })
      .eq("id", conversationId);
    if (!count) return fail("La conversación ya no existe.", 404);
    history = (data ?? []).reverse();
    while (history[0]?.role === "model") history.shift();
  } else {
    const { data, error } = await client
      .from("assistant_conversations")
      .insert({ user_id: userId, title: conversationTitle(typed || attachments[0].name) })
      .select("id")
      .single();
    if (error || !data) return fail("No se pudo crear la conversación.", 500);
    conversationId = data.id as string;
  }
  const isNew = !requestedId;

  const { data: userMessage, error: insertError } = await client
    .from("assistant_messages")
    .insert({ user_id: userId, conversation_id: conversationId, role: "user", content: message, attachments })
    .select("id")
    .single();
  if (insertError || !userMessage) {
    if (isNew) await client.from("assistant_conversations").delete().eq("id", conversationId);
    return fail("No se pudo guardar tu mensaje.", 500);
  }

  const rollback = async () => {
    if (isNew) await client.from("assistant_conversations").delete().eq("id", conversationId);
    else await client.from("assistant_messages").delete().eq("id", userMessage.id);
  };

  const current = await Promise.all(attachments.map((file) => inlineFile(client, file)));
  if (current.some((part) => !part)) {
    await rollback();
    return fail("No se pudo leer el archivo adjunto. Vuelve a adjuntarlo.", 400);
  }
  const keep = attachmentsToSend([...history, { attachments }]);
  const pastFiles = await Promise.all(
    history.map(async (m) => {
      const files: GeminiPart[] = [];
      const skippedFiles: string[] = [];
      for (const file of m.attachments ?? []) {
        const part = keep.has(file.path) ? await inlineFile(client, file) : null;
        if (part) files.push(part);
        else skippedFiles.push(file.name);
      }
      const content = m.role === "model" ? m.content + actionStatusNote(m.content, m.action_status) : m.content;
      return { role: m.role, content, files, skippedFiles };
    }),
  );

  let gemini: Response;
  try {
    const snapshot = await createSupabaseRepository(client, userId).loadAll();
    const system = systemPrompt(buildAssistantContext(snapshot, today), today, timeZone);
    gemini = await streamGemini(system, toGeminiContents([...pastFiles, { role: "user", content: message, files: current as GeminiPart[] }]));
  } catch (error) {
    console.error("Error del asistente", error instanceof Error ? error.message : error);
    await rollback();
    return fail("No se pudo contactar a Gemini. Revisa tu conexión e inténtalo de nuevo.", 502);
  }
  if (!gemini.ok || !gemini.body) {
    const detail = (await gemini.text().catch(() => "")).slice(0, 300);
    console.error("Gemini respondió", gemini.status, detail);
    await rollback();
    return fail(geminiErrorMessage(gemini.status), gemini.status === 429 ? 429 : 502);
  }

  const encoder = new TextEncoder();
  const geminiBody = gemini.body;
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let answer = "";
      let open = true;
      const send = (text: string) => {
        if (!open || !text) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          open = false; // El cliente se fue; seguimos leyendo para guardar la respuesta.
        }
      };
      const reader = geminiBody.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let interrupted = false;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += value;
          const events = buffer.split(/\r?\n\r?\n/);
          buffer = events.pop() ?? "";
          for (const event of events) {
            const data = event.split(/\r?\n/).filter((l) => l.startsWith("data:")).map((l) => l.slice(5).trim()).join("");
            const text = data ? textFromGeminiEvent(data) : "";
            answer += text;
            send(text);
          }
        }
      } catch (error) {
        interrupted = true;
        console.error("Streaming de Gemini interrumpido", error instanceof Error ? error.message : error);
      }
      if (!answer.trim()) {
        answer = EMPTY_ANSWER;
        send(answer);
      } else if (interrupted) {
        const note = "\n\n_(La respuesta se cortó antes de terminar.)_";
        answer += note;
        send(note);
      }
      const { error } = await client
        .from("assistant_messages")
        .insert({ user_id: userId, conversation_id: conversationId, role: "model", content: answer.slice(0, MAX_SAVED_ANSWER) });
      if (error) console.error("No se pudo guardar la respuesta", error.message);
      await client.from("assistant_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
      if (open) {
        try {
          controller.close();
        } catch {
          // ya cerrado
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Conversation-Id": conversationId!,
    },
  });
}
