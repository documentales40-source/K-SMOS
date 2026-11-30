"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { cardClass, interactiveClass, ProgressBar } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { formatGrade } from "@/lib/grades";
import { useAcademicProgress } from "./hooks";

/** Resumen para "Hoy": avance hacia la meta de promedio/CUM y metas activas. */
export function GoalsSummaryCard({ className }: { className?: string }) {
  const { goals } = useData();
  const progress = useAcademicProgress();
  const active = goals.filter((g) => g.status === "en_progreso");
  const completed = goals.length - active.length;
  const activeAverage = active.length ? Math.round(active.reduce((sum, g) => sum + g.progress, 0) / active.length) : 0;
  const useCycle = progress.cycle !== null;
  const comparison = useCycle ? progress.cycle : progress.career;
  const current = useCycle ? progress.cycleAverage : progress.cum;
  const target = useCycle ? progress.target?.target_cycle_average : progress.target?.target_cum;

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
          <p className="text-xs text-muted">{useCycle ? "Meta del ciclo" : "Meta de CUM"}</p>
          {comparison ? (
            <>
              <p className="truncate text-xl font-bold tabular-nums text-fg">
                {formatGrade(current)} <span className="text-sm font-medium text-muted">/ {formatGrade(target ?? null)}</span>
              </p>
              <ProgressBar value={comparison.percent} className="mt-1.5 h-1.5" />
              <p className={cn("mt-1 truncate text-xs", comparison.reached ? "font-medium text-nebula" : "text-muted")}>
                {comparison.reached ? "¡Meta alcanzada!" : comparison.gap !== null ? `Faltan ${comparison.gap.toFixed(2)}` : "Aún sin notas"}
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm text-fg/80">Define tu meta de promedio</p>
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
