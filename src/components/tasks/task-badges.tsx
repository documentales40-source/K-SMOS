import { cn } from "@/lib/cn";
import { formatShortDate, relativeDays } from "@/lib/dates";
import { PRIORITY_LABELS, taskDueDays } from "@/lib/tasks";
import type { Task, TaskPriority } from "@/lib/types";

const PRIORITY_TONES: Record<TaskPriority, string> = {
  alta: "border-pulse/30 bg-pulse/10 text-pulse",
  media: "border-nebula/15 bg-white/5 text-fg/80",
  baja: "border-white/10 bg-transparent text-muted",
};

export function PriorityBadge({ priority, className }: { priority: TaskPriority; className?: string }) {
  return (
    <span className={cn("inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-semibold", PRIORITY_TONES[priority], className)}>
      {PRIORITY_LABELS[priority]}
    </span>
  );
}

/** Fecha límite; en Pulse si la tarea abierta está vencida o es para hoy. */
export function DueBadge({ task, now }: { task: Task; now: Date }) {
  if (!task.due_date) return null;
  const days = taskDueDays(task, now);
  const urgent = days !== null && days <= 0;
  const label = days === null ? formatShortDate(task.due_date) : days < 0 ? `Vencida · ${formatShortDate(task.due_date)}` : relativeDays(days);
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium",
        urgent ? "bg-pulse/15 font-semibold text-pulse" : "bg-white/5 text-muted",
      )}
    >
      {label}
      {days !== null && days > 1 && ` · ${formatShortDate(task.due_date)}`}
    </span>
  );
}
