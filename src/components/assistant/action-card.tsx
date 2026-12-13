"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Check, GraduationCap, ListTodo, Loader2, Wallet, X, type LucideIcon } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Button } from "@/components/ui/button";
import { ENTITY_HREF, parseAction, type ActionEntity, type AssistantAction } from "@/lib/assistant-actions";
import { cn } from "@/lib/cn";
import type { AssistantActionStatus } from "@/lib/types";

type Data = ReturnType<typeof useData>;

const ICONS: Record<ActionEntity, LucideIcon> = {
  event: CalendarDays,
  task: ListTodo,
  transaction: Wallet,
  evaluation: GraduationCap,
};

/** Guarda el cambio con las mismas funciones (y la misma seguridad por usuario) que usan los formularios de la app. */
export async function applyAssistantAction(data: Data, action: AssistantAction): Promise<void> {
  switch (action.type) {
    case "create_event":
      await data.createCalendarEvent(action.values);
      return;
    case "update_event":
      await data.updateCalendarEvent(action.id, action.values);
      return;
    case "delete_event":
      await data.deleteCalendarEvent(action.id);
      return;
    case "create_task":
      await data.createTask(action.values);
      return;
    case "update_task":
      await data.updateTask(action.id, action.values);
      return;
    case "delete_task":
      await data.deleteTask(action.id);
      return;
    case "create_transaction":
      await data.createTransaction(action.values);
      return;
    case "delete_transaction":
      await data.deleteTransaction(action.id);
      return;
    case "create_evaluation":
      await data.createEvaluation(action.values);
      return;
    case "update_evaluation":
      await data.updateEvaluation(action.id, action.values);
      return;
  }
}

export function PendingActionCard() {
  return (
    <div className="my-3 flex items-center gap-2 rounded-2xl border border-nebula/25 bg-deep/60 px-4 py-3 text-sm text-fg/80">
      <Loader2 className="size-4 animate-spin text-nebula" /> Preparando el cambio…
    </div>
  );
}

export function ActionCard({
  raw,
  today,
  status,
  onResolve,
}: {
  raw: string;
  /** Fecha del mensaje: así un gasto sin fecha conserva el día en que se propuso. */
  today: string;
  status?: AssistantActionStatus;
  /** Sin esta función (respuesta todavía llegando) los botones quedan desactivados. */
  onResolve?(action: AssistantAction | null): Promise<void>;
}) {
  const data = useData();
  const parsed = useMemo(() => parseAction(raw, data, today), [raw, data, today]);
  const [busy, setBusy] = useState<"confirm" | "cancel" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const Icon = parsed.ok ? ICONS[parsed.entity] : ListTodo;
  const isDelete = parsed.ok && parsed.action.type.startsWith("delete_");

  const resolve = async (action: AssistantAction | null) => {
    if (!onResolve) return;
    setBusy(action ? "confirm" : "cancel");
    setError(null);
    try {
      await onResolve(action);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  };

  if (status) {
    const link = parsed.ok && status === "done" && !isDelete ? ENTITY_HREF[parsed.entity] : null;
    return (
      <div className="my-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border border-nebula/15 bg-deep/40 px-4 py-3 text-sm">
        <Icon className="size-4 shrink-0 text-nebula" aria-hidden />
        <span className="font-medium text-fg">{parsed.title}</span>
        {parsed.ok && parsed.rows[0] && <span className="min-w-0 truncate text-fg/75">{parsed.rows[0].value}</span>}
        <span
          className={cn(
            "ml-auto inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold",
            status === "done" ? "bg-emerald-400/15 text-emerald-300" : "bg-fg/10 text-fg/75",
          )}
        >
          {status === "done" ? <Check className="size-3.5" /> : <X className="size-3.5" />}
          {status === "done" ? "Guardado" : "Cancelado"}
        </span>
        {link && (
          <Link href={link.href} className="inline-flex items-center gap-1 font-medium text-nebula underline-offset-2 hover:underline">
            {link.label} <ArrowRight className="size-3.5" />
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className={cn("my-3 rounded-2xl border bg-deep/60 p-4", isDelete ? "border-red-400/40" : "border-nebula/35")}>
      <div className="flex items-center gap-2.5">
        <div className={cn("flex size-8 shrink-0 items-center justify-center rounded-full", isDelete ? "bg-red-500/15 text-red-300" : "bg-nebula/15 text-nebula")}>
          <Icon className="size-4" aria-hidden />
        </div>
        <p className="font-semibold text-fg">{parsed.title}</p>
      </div>
      {parsed.ok ? (
        <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {parsed.rows.map((row) => (
            <div key={row.label} className="contents">
              <dt className="text-fg/70">{row.label}</dt>
              <dd className="min-w-0 break-words text-fg">
                {row.before !== undefined && <span className="mr-1.5 text-fg/60 line-through">{row.before}</span>}
                {row.before !== undefined && <ArrowRight className="mr-1.5 inline size-3.5 text-nebula" aria-label="cambia a" />}
                <span className={cn(row.before !== undefined && "font-medium text-nebula")}>{row.value}</span>
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="mt-3 text-sm text-red-200">{parsed.error}</p>
      )}
      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
          {error}
        </p>
      )}
      {parsed.ok && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant={isDelete ? "danger" : "accent"}
            loading={busy === "confirm"}
            disabled={!onResolve || busy !== null}
            onClick={() => void resolve(parsed.action)}
          >
            <Check className="size-4" /> {isDelete ? "Confirmar y borrar" : "Confirmar"}
          </Button>
          <Button variant="secondary" loading={busy === "cancel"} disabled={!onResolve || busy !== null} onClick={() => void resolve(null)}>
            Cancelar
          </Button>
          {!onResolve && <span className="self-center text-xs text-fg/65">Espera a que termine la respuesta.</span>}
        </div>
      )}
    </div>
  );
}
