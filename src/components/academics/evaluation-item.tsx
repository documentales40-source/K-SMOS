import { GradeBadge } from "./grade-badge";
import { formatShortDate } from "@/lib/dates";
import type { Evaluation, Subject } from "@/lib/types";

export function EvaluationItem({
  evaluation,
  subject,
  showDate = true,
  trailing,
  onClick,
}: {
  evaluation: Evaluation;
  subject?: Subject;
  showDate?: boolean;
  trailing?: React.ReactNode;
  onClick?(): void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-slate-50"
    >
      <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: subject?.color ?? "#94a3b8" }} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-800">{evaluation.name}</p>
        <p className="truncate text-xs text-slate-500">
          {subject?.name ?? "Materia"} · {evaluation.weight}%
          {showDate && evaluation.due_date ? ` · ${formatShortDate(evaluation.due_date)}` : ""}
        </p>
      </div>
      {trailing ?? (evaluation.grade !== null && <GradeBadge value={evaluation.grade} />)}
    </button>
  );
}
