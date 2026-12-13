"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { History, Loader2, MessageSquarePlus, SendHorizontal, Sparkles, Square, Trash2 } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Markdown } from "@/components/assistant/markdown";
import { Button, IconButton } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { MAX_USER_MESSAGE } from "@/lib/assistant";
import { cn } from "@/lib/cn";
import { getSupabase } from "@/lib/supabase";
import type { AssistantConversation, AssistantMessage } from "@/lib/types";

const SUGGESTIONS = [
  "¿Qué tengo pendiente esta semana?",
  "¿Qué nota necesito en lo que me falta para pasar cada materia?",
  "¿En qué gasté más este mes?",
  "Hazme un plan de estudio para mis próximas evaluaciones",
];

type ChatMessage = Pick<AssistantMessage, "id" | "role" | "content">;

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
  const [conversations, setConversations] = useState<AssistantConversation[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [streamText, setStreamText] = useState<string | null>(null);
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [deleting, setDeleting] = useState<AssistantConversation | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const activeRef = useRef<string | null>(null);
  const sendingRef = useRef(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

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
        .select("id, role, content")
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
      .on("postgres_changes", { event: "*", schema: "public", table: "assistant_conversations", filter: `user_id=eq.${userId}` }, (payload) => {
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
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "assistant_messages", filter: `user_id=eq.${userId}` }, (payload) => {
        const row = payload.new as AssistantMessage;
        if (row.conversation_id !== activeRef.current || sendingRef.current) return;
        setMessages((list) => (list.some((m) => m.id === row.id) ? list : [...list, { id: row.id, role: row.role, content: row.content }]));
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [supabase, userId]);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: messages.length || streamText || pendingQuestion ? el.scrollHeight : 0 });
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

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || sendingRef.current) return;
    setError(null);
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) {
      setError("Tu sesión expiró. Vuelve a iniciar sesión.");
      return;
    }
    sendingRef.current = true;
    setSending(true);
    setPendingQuestion(message);
    setStreamText("");
    setInput("");
    const controller = new AbortController();
    abortRef.current = controller;
    let conversationId = activeRef.current;
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          conversationId,
          message,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
        signal: controller.signal,
      });
      if (!response.ok || !response.body) {
        const body = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(body.error ?? "No se pudo obtener respuesta.");
      }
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
        if (!conversationId || conversationId === activeRef.current) setInput(message);
      }
    } finally {
      abortRef.current = null;
      if (conversationId && conversationId === activeRef.current) await loadMessages(conversationId);
      await loadConversations();
      sendingRef.current = false;
      setSending(false);
      setStreamText(null);
      setPendingQuestion(null);
    }
  };

  const deleteConversation = async (conversation: AssistantConversation) => {
    const { error } = await supabase.from("assistant_conversations").delete().eq("id", conversation.id);
    if (error) throw new Error("No se pudo eliminar la conversación.");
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
            {showWelcome && <Welcome onPick={(text) => void send(text)} disabled={sending} />}
            {loadingMessages && (
              <div className="flex justify-center py-8 text-muted">
                <Loader2 className="size-5 animate-spin" />
              </div>
            )}
            {messages.map((m) => (
              <Bubble key={m.id} role={m.role} content={m.content} />
            ))}
            {pendingQuestion && <Bubble role="user" content={pendingQuestion} />}
            {streamText !== null && (streamText ? <Bubble role="model" content={streamText} /> : <Thinking />)}
          </div>

          {error && (
            <p role="alert" className="mx-3 mb-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200 sm:mx-5">
              {error}
            </p>
          )}

          <form
            className="flex items-end gap-2 border-t border-nebula/10 p-3 sm:p-4"
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
          >
            <label htmlFor="assistant-input" className="sr-only">
              Mensaje para el asistente
            </label>
            <textarea
              id="assistant-input"
              ref={inputRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) {
                  event.preventDefault();
                  void send(input);
                }
              }}
              rows={1}
              maxLength={MAX_USER_MESSAGE}
              placeholder="Pregúntale algo a Gemini…"
              className="max-h-40 min-h-11 flex-1 resize-none rounded-xl border border-nebula/20 bg-deep/60 px-3.5 py-2.5 text-[15px] leading-relaxed text-fg placeholder:text-fg/50 focus:border-nebula/60 focus:outline-none focus:ring-2 focus:ring-nebula/25"
              style={{ fieldSizing: "content" } as React.CSSProperties}
            />
            {sending ? (
              <Button type="button" variant="secondary" className="h-11" onClick={() => abortRef.current?.abort()} aria-label="Dejar de esperar la respuesta">
                <Square className="size-4" />
              </Button>
            ) : (
              <Button type="submit" variant="accent" className="h-11" disabled={!input.trim()} aria-label="Enviar">
                <SendHorizontal className="size-4" />
              </Button>
            )}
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
      <p className="mt-1 text-sm text-muted">Pregunta por tus notas, pendientes o gastos, o pide ayuda para estudiar cualquier tema.</p>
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
        Tus mensajes y un resumen de tus datos se envían a Google Gemini para responder. En el plan gratis, Google puede usarlos para mejorar sus modelos.
      </p>
    </div>
  );
}

function Bubble({ role, content }: { role: AssistantMessage["role"]; content: string }) {
  if (role === "user") {
    return (
      <div className="flex justify-end">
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
        <Markdown>{content}</Markdown>
      </div>
    </div>
  );
}

function Thinking() {
  return (
    <div className="flex items-center gap-2.5 text-sm text-muted">
      <div className="flex size-8 items-center justify-center rounded-full bg-pulse/15 text-pulse">
        <Sparkles className="size-4 animate-pulse" />
      </div>
      Pensando…
    </div>
  );
}
