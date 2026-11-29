"use client";

import Link from "next/link";
import { ChevronRight, ListChecks } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { SubjectTag } from "@/components/academics/subject-tag";
import { Card, EmptyState, ProgressBar } from "@/components/ui/card";
import { isTaskUrgent, priorityTasks } from "@/lib/tasks";
import { DueBadge, PriorityBadge } from "./task-badges";

/** Resumen para "Hoy": tareas abiertas más urgentes con su avance. */
export function PriorityTasksCard({ now, className }: { now: Date; className?: string }) {
  const { tasks, subjectById } = useData();
  const open = tasks.filter((task) => task.status !== "completada");
  const urgent = open.filter((task) => isTaskUrgent(task, now)).length;
  const top = priorityTasks(tasks, 5, now);

  return (
    <Card className={className}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-semibold text-fg">Tareas prioritarias</h2>
          <p className="text-xs text-muted">
            {open.length} {open.length === 1 ? "pendiente" : "pendientes"}
            {urgent > 0 && <span className="font-semibold text-pulse"> · {urgent} para hoy o vencidas</span>}
          </p>
        </div>
        <Link href="/tareas" className="inline-flex shrink-0 items-center text-sm font-medium text-nebula">
          Tareas <ChevronRight className="size-4" />
        </Link>
      </div>
      {top.length === 0 ? (
        <EmptyState href="/tareas" icon={ListChecks} title="Sin tareas pendientes" description="Agrega tareas para verlas aquí con su avance." />
      ) : (
        <ul className="space-y-3">
          {top.map((task) => (
            <li key={task.id}>
              <Link href="/tareas" className="block rounded-xl px-3 py-2 transition-colors hover:bg-nebula/5 -mx-3">
                <div className="mb-1 flex items-center gap-2">
                  <span className="flex-1 truncate text-sm font-medium text-fg">{task.title}</span>
                  <PriorityBadge priority={task.priority} />
                </div>
                <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                  <SubjectTag subject={task.subject_id ? subjectById.get(task.subject_id) : undefined} />
                  <DueBadge task={task} now={now} />
                </div>
                <div className="flex items-center gap-2">
                  <ProgressBar value={task.progress} className="flex-1" />
                  <span className="w-9 text-right text-xs font-semibold tabular-nums text-nebula">{task.progress}%</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
