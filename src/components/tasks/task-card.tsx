"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Circle, Pencil, Trash2 } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { SubjectTag } from "@/components/academics/subject-tag";
import { IconButton } from "@/components/ui/button";
import { Card, ProgressBar } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { PROGRESS_STEPS, isTaskUrgent } from "@/lib/tasks";
import type { Task } from "@/lib/types";
import { DueBadge, PriorityBadge } from "./task-badges";

export function TaskCard({
  task,
  now,
  onEdit,
  onDelete,
}: {
  task: Task;
  now: Date;
  onEdit(): void;
  onDelete(): void;
}) {
  const { updateTask, subjectById } = useData();
  const [draft, setDraft] = useState(task.progress);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const done = task.status === "completada";
  const urgent = isTaskUrgent(task, now);

  useEffect(() => setDraft(task.progress), [task.progress]);

  const commit = async (progress: number) => {
    if (progress === task.progress) return;
    setDraft(progress);
    setBusy(true);
    setError(null);
    try {
      await updateTask(task.id, { progress });
    } catch (err) {
      setDraft(task.progress);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const commitDraft = () => void commit(draft);

  return (
    <Card className={cn("space-y-3 transition-opacity", done && "opacity-70", urgent && "border-pulse/30")}>
      <div className="flex items-start gap-3">
        <button
          type="button"
          onClick={() => void commit(done ? 0 : 100)}
          disabled={busy}
          aria-label={done ? "Marcar como pendiente" : "Marcar como completada"}
          title={done ? "Marcar como pendiente" : "Marcar como completada"}
          className="mt-0.5 shrink-0 rounded-full text-muted transition-colors hover:text-nebula focus-visible:outline-2 focus-visible:outline-nebula disabled:opacity-60"
        >
          {done ? <CheckCircle2 className="size-6 text-nebula" /> : <Circle className="size-6" />}
        </button>
        <div className="min-w-0 flex-1">
          <h3 className={cn("font-semibold text-fg", done && "text-muted line-through")}>{task.title}</h3>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <SubjectTag subject={task.subject_id ? subjectById.get(task.subject_id) : undefined} />
            <PriorityBadge priority={task.priority} />
            <DueBadge task={task} now={now} />
          </div>
          {task.description && <p className="mt-2 line-clamp-2 whitespace-pre-line text-sm text-muted">{task.description}</p>}
        </div>
        <div className="-mr-2 -mt-1 flex shrink-0">
          <IconButton label="Editar tarea" onClick={onEdit}>
            <Pencil className="size-4" />
          </IconButton>
          <IconButton label="Eliminar tarea" onClick={onDelete} className="hover:text-red-300">
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-3">
          <ProgressBar value={draft} className="flex-1" />
          <span className="w-10 text-right text-sm font-semibold tabular-nums text-nebula">{draft}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={draft}
          disabled={busy}
          aria-label={`Avance de ${task.title}`}
          onChange={(e) => setDraft(Number(e.target.value))}
          onPointerUp={commitDraft}
          onKeyUp={commitDraft}
          onBlur={commitDraft}
          className="w-full accent-nebula"
        />
        <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Avance rápido">
          {PROGRESS_STEPS.map((step) => (
            <button
              key={step}
              type="button"
              disabled={busy}
              onClick={() => void commit(step)}
              aria-pressed={draft === step}
              className={cn(
                "rounded-lg border py-1 text-xs font-medium tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-nebula disabled:opacity-60",
                draft === step
                  ? "border-nebula/40 bg-nebula/15 text-nebula"
                  : "border-nebula/10 bg-deep/40 text-muted hover:border-nebula/30 hover:text-fg",
              )}
            >
              {step}%
            </button>
          ))}
        </div>
        {error && <p className="text-xs text-red-300">{error}</p>}
      </div>
    </Card>
  );
}
