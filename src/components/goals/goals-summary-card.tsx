"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { cardClass, interactiveClass, ProgressBar } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { formatGrade } from "@/lib/grades";
import { useAcademicGoalState } from "./hooks";

/** Resumen para "Hoy": la meta académica más próxima y las metas personales activas. */
export function GoalsSummaryCard({ className }: { className?: string }) {
  const { goals } = useData();
  const stateFor = useAcademicGoalState();
  const completed = goals.filter((g) => g.status === "completada").length;
  const active = goals.filter((g) => g.status === "en_progreso" && g.kind === "personal");
  const activeAverage = active.length ? Math.round(active.reduce((sum, g) => sum + g.progress, 0) / active.length) : 0;
  const academicGoals = goals
    .filter((g) => g.kind !== "personal")
    .sort((a, b) => (a.status === b.status ? b.created_at.localeCompare(a.created_at) : a.status === "en_progreso" ? -1 : 1));
  const academic = academicGoals[0] ?? null;
  const state = academic ? stateFor(academic) : null;

  return (
    <Link href="/logros-y-metas" className={cn(cardClass, interactiveClass, "block", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-semibold text-fg">Logros y metas</h2>
          <p className="text-xs text-muted">
            {completed} {completed === 1 ? "meta cumplida" : "metas cumplidas"}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center text-sm font-medium text-nebula">
          Ver <ChevronRight className="size-4 transition group-hover:translate-x-0.5" />
        </span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-deep/50 p-3">
          <p className="truncate text-xs text-muted">{academic ? academic.title : "Meta académica"}</p>
          {academic && state ? (
            <>
              <p className="truncate text-xl font-bold tabular-nums text-fg">
                {formatGrade(state.current)} <span className="text-sm font-medium text-muted">/ {formatGrade(academic.target_value)}</span>
              </p>
              <ProgressBar value={academic.progress} className="mt-1.5 h-1.5" />
              <p className={cn("mt-1 truncate text-xs", academic.status === "completada" ? "font-medium text-nebula" : "text-muted")}>
                {academic.status === "completada" ? "¡Meta cumplida!" : `${academic.progress}% de avance`}
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-fg/80">Crea una meta de promedio, CUM o evaluación</p>
          )}
        </div>
        <div className="rounded-xl bg-deep/50 p-3">
          <p className="text-xs text-muted">Metas activas</p>
          <p className="truncate text-xl font-bold tabular-nums text-fg">{active.length}</p>
          {active.length > 0 ? (
            <>
              <ProgressBar value={activeAverage} className="mt-1.5 h-1.5" />
              <p className="mt-1 truncate text-xs text-muted">{activeAverage}% de avance promedio</p>
            </>
          ) : (
            <p className="truncate text-xs text-muted">Crea una meta personal</p>
          )}
        </div>
      </div>
    </Link>
  );
}
