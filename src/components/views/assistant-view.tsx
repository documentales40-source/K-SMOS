"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  FileText,
  History,
  ImageIcon,
  Loader2,
  MessageSquarePlus,
  Paperclip,
  SendHorizontal,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { ActionCard, PendingActionCard, applyAssistantAction } from "@/components/assistant/action-card";
import { Markdown } from "@/components/assistant/markdown";
import { useData } from "@/components/providers/data-provider";
import { Button, IconButton } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import {
  ASSISTANT_BUCKET,
  ASSISTANT_FILE_TYPES,
  ATTACHMENT_ONLY_MESSAGE,
  INLINE_BUDGET_BYTES,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
  MAX_USER_MESSAGE,
} from "@/lib/assistant";
import { toISODate, todayISO } from "@/lib/dates";
import { MAX_ACTIONS, splitActions, type AssistantAction } from "@/lib/assistant-actions";
import { cn } from "@/lib/cn";
import { getSupabase } from "@/lib/supabase";
import { safeFileName } from "@/lib/resources";
import type { AssistantActionStatus, AssistantAttachment, AssistantConversation, AssistantMessage } from "@/lib/types";

const SUGGESTIONS = [
  "¿Qué tengo pendiente esta semana?",
  "¿Qué nota necesito en lo que me falta para pasar cada materia?",
  "¿En qué gasté más este mes?",
  "Hazme un plan de estudio para mis próximas evaluaciones",
];

type ChatMessage = Pick<AssistantMessage, "id" | "role" | "content" | "attachments" | "action_status" | "created_at">;
type PendingQuestion = { content: string; attachments: AssistantAttachment[] };

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const byUpdated = (a: AssistantConversation, b: AssistantConversation) => b.updated_at.localeCompare(a.updated_at);

function formatWhen(iso: string) {
  const date = new Date(iso);
  const today = new Date();
  return date.toDateString() === today.toDateString()
    ? date.toLocaleTimeString("es-SV", { hour: "numeric", minute: "2-digit" })
    : date.toLocaleDateString("es-SV", { day: "numeric", month: "short" });
}

export function AssistantView() {
  const { user } = useAuth();
  if (!user || user.isDemo) {
    return (
      <>
        <PageHeader title="Asistente IA" subtitle="Chatea con Gemini sobre tus estudios y finanzas." />
        <EmptyState
          icon={Sparkles}
          title="Disponible con tu cuenta"
          description="El asistente usa tus datos guardados en la nube. Inicia sesión con tu cuenta para usarlo."
        />
      </>
    );
  }
  return <AssistantChat userId={user.id} />;
}

function AssistantChat({ userId }: { userId: string }) {
  const supabase = getSupabase()!;
  const data = useData();
  const [conversations, setConversations] = useState<AssistantConversation[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [streamText, setStreamText] = useState<string | null>(null);
  const [pendingQuestion, setPendingQuestion] = useState<PendingQuestion | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleting, setDeleting] = useState<AssistantConversation | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const activeRef = useRef<string | null>(null);
  const sendingRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  activeRef.current = activeId;

  const loadConversations = useCallback(async () => {
    const { data, error } = await supabase.from("assistant_conversations").select("*").order("updated_at", { ascending: false });
    if (error) setError("No se pudo cargar tu historial.");
    else setConversations((data ?? []) as AssistantConversation[]);
    setLoadingList(false);
  }, [supabase]);

  const loadMessages = useCallback(
    async (conversationId: string) => {
      const { data, error } = await supabase
        .from("assistant_messages")
        .select("id, role, content, attachments, action_status, created_at")
        .eq("conversation_id", conversationId)
        .order("created_at", { ascending: false })
        .limit(1000);
      if (activeRef.current !== conversationId) return;
      if (error) setError("No se pudo cargar la conversación.");
      else setMessages(((data ?? []) as ChatMessage[]).reverse());
      setLoadingMessages(false);
    },
    [supabase],
  );

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  // Tiempo real: lo que escribas en otro dispositivo aparece aquí.
  useEffect(() => {
    const channel = supabase
      .channel(`assistant-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "assistant_conversations",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (payload.eventType === "DELETE") {
            const id = (payload.old as { id?: string }).id;
            setConversations((list) => list.filter((c) => c.id !== id));
            if (id && activeRef.current === id && !sendingRef.current) {
              setActiveId(null);
              setMessages([]);
            }
          } else {
            const row = payload.new as AssistantConversation;
            setConversations((list) => [row, ...list.filter((c) => c.id !== row.id)].sort(byUpdated));
          }
        },
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "assistant_messages",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as AssistantMessage;
          if (row.conversation_id !== activeRef.current || sendingRef.current) return;
          setMessages((list) =>
            list.some((m) => m.id === row.id)
              ? list
              : [
                  ...list,
                  {
                    id: row.id,
                    role: row.role,
                    content: row.content,
                    attachments: row.attachments ?? [],
                    action_status: row.action_status ?? {},
                    created_at: row.created_at,
                  },
                ],
          );
        },
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "assistant_messages",
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as AssistantMessage;
          setMessages((list) => list.map((m) => (m.id === row.id ? { ...m, action_status: row.action_status ?? {} } : m)));
        },
      )
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, userId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el)
      el.scrollTo({
        top: messages.length || streamText || pendingQuestion ? el.scrollHeight : 0,
      });
  }, [messages, streamText, pendingQuestion]);

  const openConversation = (id: string | null) => {
    if (sendingRef.current) return;
    setHistoryOpen(false);
    setError(null);
    setActiveId(id);
    activeRef.current = id;
    setMessages([]);
    if (id) {
      setLoadingMessages(true);
      void loadMessages(id);
    }
    inputRef.current?.focus();
  };

  const addFiles = (picked: FileList | File[]) => {
    const list = Array.from(picked);
    if (list.length === 0) return;
    const invalid = list.find((f) => !ASSISTANT_FILE_TYPES.includes(f.type));
    const tooBig = list.find((f) => f.size > MAX_ATTACHMENT_BYTES);
    if (invalid) setError(`"${invalid.name}" no es una foto (PNG, JPG, WEBP, HEIC) ni un PDF.`);
    else if (tooBig) setError(`"${tooBig.name}" pesa más de 10 MB.`);
    else if (files.length + list.length > MAX_ATTACHMENTS) setError(`Puedes adjuntar hasta ${MAX_ATTACHMENTS} archivos por mensaje.`);
    else if ([...files, ...list].reduce((sum, f) => sum + f.size, 0) > INLINE_BUDGET_BYTES)
      setError("Los archivos de un mensaje pueden sumar hasta 14 MB.");
    else {
      setError(null);
      setFiles((current) => [...current, ...list]);
    }
  };

  const removeUploads = async (paths: string[]) => {
    if (paths.length) await supabase.storage.from(ASSISTANT_BUCKET).remove(paths);
  };

  const send = async (text: string, attached: File[] = []) => {
    const message = text.trim();
    if ((!message && attached.length === 0) || sendingRef.current) return;
    setError(null);
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      setError("Tu sesión expiró. Vuelve a iniciar sesión.");
      return;
    }
    sendingRef.current = true;
    setSending(true);
    const local = attached.map((f) => ({
      path: "",
      name: f.name,
      mime_type: f.type,
      size: f.size,
    }));
    setPendingQuestion({
      content: message || ATTACHMENT_ONLY_MESSAGE,
      attachments: local,
    });
    setStreamText("");
    setInput("");
    setFiles([]);
    const controller = new AbortController();
    abortRef.current = controller;
    let conversationId = activeRef.current;
    const uploaded: AssistantAttachment[] = [];
    let sent = false;
    let rejected = false;
    try {
      if (attached.length) setStatus(attached.length === 1 ? "Subiendo archivo…" : "Subiendo archivos…");
      for (const file of attached) {
        const path = `${userId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
        const { error: uploadError } = await supabase.storage
          .from(ASSISTANT_BUCKET)
          .upload(path, file, { contentType: file.type, upsert: false });
        if (uploadError) throw new Error(`No se pudo subir "${file.name}".`);
        uploaded.push({
          path,
          name: file.name,
          mime_type: file.type,
          size: file.size,
        });
        if (controller.signal.aborted) throw new DOMException("Cancelado", "AbortError");
      }
      setStatus(attached.length ? "Leyendo tus archivos…" : null);
      sent = true;
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          conversationId,
          message,
          attachments: uploaded,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        rejected = true;
        const body = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        throw new Error(body.error ?? "No se pudo obtener respuesta.");
      }
      setStatus(null);
      conversationId = response.headers.get("X-Conversation-Id") ?? conversationId;
      if (conversationId && conversationId !== activeRef.current) {
        activeRef.current = conversationId;
        setActiveId(conversationId);
      }
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let answer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        answer += value;
        setStreamText(answer);
      }
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) {
        setError(err instanceof Error ? err.message : String(err));
        if (!conversationId || conversationId === activeRef.current) {
          setInput(message);
          setFiles(attached);
        }
      } else if (!sent && attached.length) setFiles(attached);
      // Si el servidor pudo guardar el mensaje (se canceló tras enviarlo), sus archivos se conservan.
      if (!sent || rejected) await removeUploads(uploaded.map((f) => f.path));
    } finally {
      abortRef.current = null;
      if (conversationId && conversationId === activeRef.current) await loadMessages(conversationId);
      await loadConversations();
      sendingRef.current = false;
      setSending(false);
      setStreamText(null);
      setPendingQuestion(null);
      setStatus(null);
    }
  };

  const setActionStatus = (messageId: string, index: number, value: AssistantActionStatus | null) =>
    setMessages((list) =>
      list.map((m) => {
        if (m.id !== messageId) return m;
        const next = { ...m.action_status };
        if (value) next[index] = value;
        else delete next[index];
        return { ...m, action_status: next };
      }),
    );

  // Primero se marca la propuesta (solo una vez, aunque se confirme desde 2 dispositivos) y luego se guarda el cambio.
  const resolveAction = async (messageId: string, index: number, action: AssistantAction | null) => {
    const status: AssistantActionStatus = action ? "done" : "cancelled";
    const mark = (value: AssistantActionStatus | null) =>
      supabase.rpc("assistant_set_action", { p_message: messageId, p_index: index, p_status: value });
    const { data: claimed, error: markError } = await mark(status);
    if (markError) throw new Error("No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.");
    if (!claimed) {
      if (activeRef.current) await loadMessages(activeRef.current);
      throw new Error("Esta propuesta ya se resolvió en otro dispositivo.");
    }
    setActionStatus(messageId, index, status);
    if (!action) return;
    try {
      await applyAssistantAction(data, action);
    } catch (err) {
      await mark(null);
      setActionStatus(messageId, index, null);
      throw err instanceof Error ? err : new Error(String(err));
    }
  };

  const openAttachment = async (file: AssistantAttachment) => {
    if (!file.path) return;
    // La pestaña se abre antes de pedir la URL firmada para que el navegador no la bloquee.
    const tab = window.open("", "_blank");
    const { data, error } = await supabase.storage.from(ASSISTANT_BUCKET).createSignedUrl(file.path, 600);
    if (error || !data) {
      tab?.close();
      setError("No se pudo abrir el archivo.");
      return;
    }
    if (tab) {
      tab.opener = null;
      tab.location.href = data.signedUrl;
    } else window.location.href = data.signedUrl;
  };

  const deleteConversation = async (conversation: AssistantConversation) => {
    const { data: withFiles } = await supabase
      .from("assistant_messages")
      .select("attachments")
      .eq("conversation_id", conversation.id)
      .neq("attachments", "[]");
    const paths = ((withFiles ?? []) as Pick<AssistantMessage, "attachments">[]).flatMap((m) => m.attachments.map((f) => f.path));
    const { error } = await supabase.from("assistant_conversations").delete().eq("id", conversation.id);
    if (error) throw new Error("No se pudo eliminar la conversación.");
    await removeUploads(paths);
    setConversations((list) => list.filter((c) => c.id !== conversation.id));
    if (activeRef.current === conversation.id) openConversation(null);
  };

  const active = conversations.find((c) => c.id === activeId) ?? null;
  const showWelcome = !activeId && !pendingQuestion;

  const list = (
    <ConversationList
      conversations={conversations}
      loading={loadingList}
      activeId={activeId}
      disabled={sending}
      onSelect={openConversation}
      onDelete={setDeleting}
    />
  );

  return (
    <div className="flex h-[calc(100dvh-12.5rem)] min-h-[26rem] flex-col md:h-[calc(100dvh-4rem)]">
      <PageHeader
        title="Asistente IA"
        subtitle="Gemini conoce tus notas, tareas, calendario, finanzas y metas."
        actions={
          <>
            <Button variant="secondary" className="md:hidden" onClick={() => setHistoryOpen(true)}>
              <History className="size-4" /> Historial
            </Button>
            <Button onClick={() => openConversation(null)} disabled={sending}>
              <MessageSquarePlus className="size-4" /> Nueva
            </Button>
          </>
        }
      />
      <div className="flex min-h-0 flex-1 gap-4">
        <aside className="hidden w-72 shrink-0 flex-col overflow-hidden rounded-2xl border border-nebula/15 bg-abyss/50 md:flex">
          <p className="border-b border-nebula/10 px-4 py-3 text-sm font-semibold text-fg">Conversaciones</p>
          <div className="flex-1 overflow-y-auto p-2">{list}</div>
        </aside>

        <section className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-nebula/15 bg-abyss/40">
          {active && <p className="truncate border-b border-nebula/10 px-4 py-3 text-sm font-semibold text-fg">{active.title}</p>}
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-3 py-4 sm:px-5" aria-live="polite">
            {showWelcome && <Welcome onPick={(text) => void send(text, files)} disabled={sending} />}
            {loadingMessages && (
              <div className="flex justify-center py-8 text-muted">
                <Loader2 className="size-5 animate-spin" />
              </div>
            )}
            {messages.map((m) => (
              <Bubble
                key={m.id}
                role={m.role}
                content={m.content}
                attachments={m.attachments}
                onOpen={openAttachment}
                actionStatus={m.action_status}
                createdAt={m.created_at}
                onResolveAction={sending ? undefined : (index, action) => resolveAction(m.id, index, action)}
              />
            ))}
            {pendingQuestion && <Bubble role="user" content={pendingQuestion.content} attachments={pendingQuestion.attachments} />}
            {streamText !== null && (streamText ? <Bubble role="model" content={streamText} /> : <Thinking label={status} />)}
          </div>

          {error && (
            <p role="alert" className="mx-3 mb-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200 sm:mx-5">
              {error}
            </p>
          )}

          <form
            className="border-t border-nebula/10 p-3 sm:p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void send(input, files);
            }}
            onDragOver={(event) => {
              if (event.dataTransfer.types.includes("Files")) event.preventDefault();
            }}
            onDrop={(event) => {
              if (!event.dataTransfer.files.length) return;
              event.preventDefault();
              if (!sending) addFiles(event.dataTransfer.files);
            }}
          >
            {files.length > 0 && (
              <ul className="mb-2 flex flex-wrap gap-2" aria-label="Archivos adjuntos">
                {files.map((file, index) => (
                  <li
                    key={`${file.name}-${index}`}
                    className="flex max-w-full items-center gap-2 rounded-xl border border-nebula/25 bg-deep/60 py-1.5 pl-3 pr-1 text-sm text-fg"
                  >
                    <FileIcon mime={file.type} />
                    <span className="min-w-0 truncate">{file.name}</span>
                    <span className="shrink-0 text-xs text-fg/65">{formatSize(file.size)}</span>
                    <IconButton label={`Quitar "${file.name}"`} onClick={() => setFiles((list) => list.filter((_, i) => i !== index))}>
                      <X className="size-4" />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
            <div className="flex items-end gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept={ASSISTANT_FILE_TYPES.join(",")}
                multiple
                className="hidden"
                onChange={(event) => {
                  if (event.target.files) addFiles(event.target.files);
                  event.target.value = "";
                }}
              />
              <Button
                type="button"
                variant="secondary"
                className="h-11"
                onClick={() => fileInputRef.current?.click()}
                disabled={sending || files.length >= MAX_ATTACHMENTS}
                aria-label="Adjuntar foto o PDF"
                title="Adjuntar foto o PDF"
              >
                <Paperclip className="size-4" />
              </Button>
              <label htmlFor="assistant-input" className="sr-only">
                Mensaje para el asistente
              </label>
              <textarea
                id="assistant-input"
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey &&
                    !event.nativeEvent.isComposing &&
                    window.matchMedia("(pointer: fine)").matches
                  ) {
                    event.preventDefault();
                    void send(input, files);
                  }
                }}
                onPaste={(event) => {
                  if (event.clipboardData.files.length && !sending) {
                    event.preventDefault();
                    addFiles(event.clipboardData.files);
                  }
                }}
                rows={1}
                maxLength={MAX_USER_MESSAGE}
                placeholder="Pregunta, pega un enlace o adjunta una foto o PDF…"
                className="max-h-40 min-h-11 flex-1 resize-none rounded-xl border border-nebula/20 bg-deep/60 px-3.5 py-2.5 text-[15px] leading-relaxed text-fg placeholder:text-fg/50 focus:border-nebula/60 focus:outline-none focus:ring-2 focus:ring-nebula/25"
                style={{ fieldSizing: "content" } as React.CSSProperties}
              />
              {sending ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="h-11"
                  onClick={() => abortRef.current?.abort()}
                  aria-label="Dejar de esperar la respuesta"
                >
                  <Square className="size-4" />
                </Button>
              ) : (
                <Button type="submit" variant="accent" className="h-11" disabled={!input.trim() && files.length === 0} aria-label="Enviar">
                  <SendHorizontal className="size-4" />
                </Button>
              )}
            </div>
          </form>
        </section>
      </div>

      <Modal open={historyOpen} title="Conversaciones" onClose={() => setHistoryOpen(false)}>
        {list}
      </Modal>
      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar conversación"
        message={
          <>
            Se borrará <strong className="text-fg">{deleting?.title}</strong> en todos tus dispositivos.
          </>
        }
        onConfirm={() => deleteConversation(deleting!)}
        onClose={() => setDeleting(null)}
      />
    </div>
  );
}

function ConversationList({
  conversations,
  loading,
  activeId,
  disabled,
  onSelect,
  onDelete,
}: {
  conversations: AssistantConversation[];
  loading: boolean;
  activeId: string | null;
  disabled: boolean;
  onSelect(id: string): void;
  onDelete(conversation: AssistantConversation): void;
}) {
  if (loading) {
    return (
      <div className="flex justify-center py-6 text-muted">
        <Loader2 className="size-5 animate-spin" />
      </div>
    );
  }
  if (conversations.length === 0) return <p className="px-2 py-4 text-sm text-muted">Todavía no tienes conversaciones.</p>;
  return (
    <ul className="space-y-1">
      {conversations.map((c) => (
        <li key={c.id} className="group flex items-center gap-1">
          <button
            type="button"
            disabled={disabled}
            onClick={() => onSelect(c.id)}
            aria-current={c.id === activeId ? "true" : undefined}
            className={cn(
              "min-w-0 flex-1 rounded-xl px-3 py-2.5 text-left transition-colors disabled:opacity-60",
              c.id === activeId ? "bg-pulse/12 ring-1 ring-pulse/25" : "hover:bg-nebula/8",
            )}
          >
            <span className={cn("block truncate text-sm font-medium", c.id === activeId ? "text-pulse" : "text-fg")}>{c.title}</span>
            <span className="block text-xs text-muted">{formatWhen(c.updated_at)}</span>
          </button>
          <IconButton label={`Eliminar "${c.title}"`} onClick={() => onDelete(c)} disabled={disabled}>
            <Trash2 className="size-4" />
          </IconButton>
        </li>
      ))}
    </ul>
  );
}

function Welcome({ onPick, disabled }: { onPick(text: string): void; disabled: boolean }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-6 text-center">
      <div className="mb-3 flex size-12 items-center justify-center rounded-2xl bg-nebula/15 text-nebula">
        <Sparkles className="size-6" />
      </div>
      <h2 className="text-lg font-semibold text-fg">¿En qué te ayudo hoy?</h2>
      <p className="mt-1 text-sm text-muted">
        Pregunta por tus notas, pendientes o gastos, pega un enlace para que lo lea, o adjunta la foto o el PDF de un ejercicio.
      </p>
      <div className="mt-5 grid w-full gap-2 sm:grid-cols-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            disabled={disabled}
            onClick={() => onPick(s)}
            className="rounded-xl border border-nebula/20 bg-deep/40 px-3.5 py-3 text-left text-sm text-fg transition-colors hover:border-nebula/45 hover:bg-nebula/8 disabled:opacity-60"
          >
            {s}
          </button>
        ))}
      </div>
      <p className="mt-5 text-[13px] leading-relaxed text-fg/75">
        Tus mensajes, archivos y un resumen de tus datos se envían a Google Gemini para responder. En el plan gratis, Google puede usarlos
        para mejorar sus modelos.
      </p>
    </div>
  );
}

function FileIcon({ mime }: { mime: string }) {
  return mime === "application/pdf" ? (
    <FileText className="size-4 shrink-0 text-pulse" aria-hidden />
  ) : (
    <ImageIcon className="size-4 shrink-0 text-nebula" aria-hidden />
  );
}

function Bubble({
  role,
  content,
  attachments = [],
  onOpen,
  actionStatus,
  createdAt,
  onResolveAction,
}: {
  role: AssistantMessage["role"];
  content: string;
  attachments?: AssistantAttachment[];
  onOpen?(file: AssistantAttachment): void;
  actionStatus?: Record<string, AssistantActionStatus>;
  createdAt?: string;
  onResolveAction?(index: number, action: AssistantAction | null): Promise<void>;
}) {
  if (role === "user") {
    return (
      <div className="flex flex-col items-end gap-1.5">
        {attachments.length > 0 && (
          <div className="flex max-w-[85%] flex-wrap justify-end gap-1.5">
            {attachments.map((file, index) => (
              <button
                key={file.path || `${file.name}-${index}`}
                type="button"
                onClick={() => onOpen?.(file)}
                disabled={!file.path || !onOpen}
                className="flex max-w-full items-center gap-2 rounded-xl border border-nebula/25 bg-deep/60 px-3 py-1.5 text-sm text-fg transition-colors enabled:hover:border-nebula/50 disabled:cursor-default"
              >
                <FileIcon mime={file.mime_type} />
                <span className="min-w-0 truncate">{file.name}</span>
              </button>
            ))}
          </div>
        )}
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-nebula/15 px-4 py-2.5 text-[15px] leading-relaxed text-fg ring-1 ring-nebula/25">
          {content}
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-2.5">
      <div className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-pulse/15 text-pulse">
        <Sparkles className="size-4" />
      </div>
      <div className="min-w-0 max-w-[92%] break-words text-[15px] leading-relaxed text-fg/95">
        {splitActions(content).map((segment, i) =>
          segment.kind === "text" ? (
            <Markdown key={i}>{segment.text}</Markdown>
          ) : segment.kind === "pending" ? (
            <PendingActionCard key={i} />
          ) : segment.index >= MAX_ACTIONS ? (
            <p key={i} className="my-2 text-sm text-fg/70">
              (Hay más de {MAX_ACTIONS} cambios en esta respuesta; pídele los demás aparte.)
            </p>
          ) : (
            <ActionCard
              key={i}
              raw={segment.raw}
              today={createdAt ? toISODate(new Date(createdAt)) : todayISO()}
              status={actionStatus?.[segment.index]}
              onResolve={onResolveAction && ((action) => onResolveAction(segment.index, action))}
            />
          ),
        )}
      </div>
    </div>
  );
}

function Thinking({ label }: { label?: string | null }) {
  return (
    <div className="flex items-center gap-2.5 text-sm text-muted">
      <div className="flex size-8 items-center justify-center rounded-full bg-pulse/15 text-pulse">
        <Sparkles className="size-4 animate-pulse" />
      </div>
      {label ?? "Pensando…"}
    </div>
  );
}
