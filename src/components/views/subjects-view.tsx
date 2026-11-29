"use client";

import Link from "next/link";
import { useState } from "react";
import { BookOpen, ChevronRight, GraduationCap, History, Plus, Settings2 } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { CycleManager, CycleSwitcher } from "@/components/academics/cycle-manager";
import { GradeBadge } from "@/components/academics/grade-badge";
import { NoActiveCycle } from "@/components/academics/no-cycle";
import { PageLoader } from "@/components/academics/page-loader";
import { SubjectForm } from "@/components/academics/subject-form";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { careerSummary, cycleSummary, formatGrade, subjectGrade, subjectStats } from "@/lib/grades";

export function SubjectsView() {
  const { loading, cycles, subjects, activeCycle, evaluationsBySubject } = useData();
  const [managerOpen, setManagerOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  // Ciclo que se está viendo; por defecto el activo. Ver otro ciclo no cambia cuál está activo.
  const [viewId, setViewId] = useState<string | null>(null);

  if (loading) return <PageLoader />;

  const viewCycle = cycles.find((c) => c.id === viewId) ?? activeCycle;
  const viewSubjects = viewCycle ? subjects.filter((s) => s.cycle_id === viewCycle.id) : [];
  const summary = cycleSummary(viewSubjects, evaluationsBySubject);
  const career = careerSummary(subjects, evaluationsBySubject);
  const history = [...cycles].sort((a, b) => a.created_at.localeCompare(b.created_at));

  return (
    <>
      <PageHeader
        title="Materias y Notas"
        subtitle={<CycleSwitcher onOpen={() => setManagerOpen(true)} />}
        actions={
          viewCycle && (
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="size-4" /> Materia
            </Button>
          )
        }
      />

      {cycles.length === 0 ? (
        <NoActiveCycle />
      ) : (
        <div className="space-y-5">
          <div className="grid gap-3 md:grid-cols-2">
            <Card
              id="carrera"
              className="relative flex scroll-mt-24 flex-wrap items-center justify-between gap-4 overflow-hidden border-nebula/30 bg-gradient-to-br from-abyss to-deep text-fg"
            >
              <div>
                <p className="flex items-center gap-1.5 text-sm text-muted">
                  <GraduationCap className="size-4 text-nebula" /> Promedio global de carrera (CUM)
                </p>
                <p className="mt-1 text-4xl font-bold tabular-nums text-nebula">{formatGrade(career.average)}</p>
                <p className="mt-1 text-xs text-muted">Todos los ciclos · Σ(nota final × UV) ÷ Σ UV</p>
              </div>
              <div className="text-sm text-muted sm:text-right">
                <p>
                  <strong className="text-2xl font-bold tabular-nums text-fg">{career.totalUV}</strong> UV cursadas
                </p>
                <p>
                  <strong className="tabular-nums text-fg">{career.approvedUV}</strong> UV aprobadas · {career.gradedSubjects}{" "}
                  {career.gradedSubjects === 1 ? "materia" : "materias"}
                </p>
              </div>
            </Card>

            <Card className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-sm text-muted">Promedio ponderado del ciclo</p>
                <p className="mt-1 text-4xl font-bold tabular-nums text-fg">{formatGrade(summary.average)}</p>
                <p className="mt-1 truncate text-xs text-muted">{viewCycle?.name ?? "Elige un ciclo"} · Σ(nota × UV) ÷ Σ UV</p>
              </div>
              <div className="text-sm text-muted sm:text-right">
                <p>
                  Total: <strong className="text-2xl font-bold tabular-nums text-fg">{summary.totalUV}</strong> UV
                </p>
                <p>
                  {summary.gradedSubjects} de {viewSubjects.length} {viewSubjects.length === 1 ? "materia" : "materias"} con nota
                </p>
              </div>
            </Card>
          </div>

          <Card>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="min-w-0">
                <h2 className="flex items-center gap-1.5 font-semibold text-fg">
                  <History className="size-4 text-nebula" /> Historial de ciclos
                </h2>
                <p className="text-xs text-muted">
                  Para ciclos pasados, crea el ciclo y agrega sus materias con UV y nota final.
                </p>
              </div>
              <Button size="sm" variant="secondary" onClick={() => setManagerOpen(true)}>
                <Settings2 className="size-4" /> Gestionar ciclos
              </Button>
            </div>
            <ul className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible">
              {history.map((cycle) => {
                const cycleSubjects = subjects.filter((s) => s.cycle_id === cycle.id);
                const stats = cycleSummary(cycleSubjects, evaluationsBySubject);
                const selected = viewCycle?.id === cycle.id;
                return (
                  <li key={cycle.id} className="shrink-0">
                    <button
                      type="button"
                      onClick={() => setViewId(cycle.id)}
                      aria-pressed={selected}
                      className={cn(
                        "min-w-36 rounded-xl border px-3 py-2 text-left transition",
                        selected
                          ? "border-nebula/60 bg-nebula/15 shadow-[0_0_18px_-8px_rgba(57,212,226,0.6)]"
                          : "border-nebula/15 bg-deep/40 hover:border-nebula/40",
                      )}
                    >
                      <p className="flex items-center gap-1.5 truncate text-sm font-medium text-fg">
                        {cycle.name}
                        {cycle.is_active && (
                          <span className="rounded-md bg-nebula/15 px-1.5 text-[10px] font-semibold uppercase text-nebula">Activo</span>
                        )}
                      </p>
                      <p className="text-xs tabular-nums text-muted">
                        {formatGrade(stats.average)} · {stats.totalUV} UV · {cycleSubjects.length}{" "}
                        {cycleSubjects.length === 1 ? "materia" : "materias"}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          </Card>

          {!viewCycle ? (
            <NoActiveCycle />
          ) : viewSubjects.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title={`Aún no hay materias en ${viewCycle.name}`}
              description="Agrega tus materias para registrar sus actividades y notas, o su nota final si ya la cursaste."
            >
              <Button onClick={() => setFormOpen(true)}>
                <Plus className="size-4" /> Agregar materia
              </Button>
            </EmptyState>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {viewSubjects.map((subject) => {
                const evaluations = evaluationsBySubject.get(subject.id) ?? [];
                const stats = subjectStats(evaluations);
                const hasFinal = subject.final_grade != null;
                return (
                  <li key={subject.id}>
                    <Link
                      href={`/materias/${subject.id}`}
                      className="group block h-full rounded-2xl border border-nebula/15 bg-abyss/80 p-4 shadow-lg shadow-black/20 backdrop-blur-md transition hover:border-nebula/40 hover:shadow-[0_0_24px_-8px_rgba(57,212,226,0.4)]"
                    >
                      <div className="flex items-start gap-3">
                        <span className="mt-1 h-10 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: subject.color }} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-semibold text-fg">{subject.name}</p>
                          <p className="text-xs text-muted">
                            {[subject.code, `${subject.uv} UV`].filter(Boolean).join(" · ")}
                          </p>
                        </div>
                        <GradeBadge value={subjectGrade(subject, evaluations)} />
                        <ChevronRight className="mt-0.5 size-5 shrink-0 text-muted/40 transition group-hover:text-muted" />
                      </div>
                      <div className="mt-4 space-y-1.5">
                        {hasFinal ? (
                          <p className="text-sm text-muted">
                            Nota final: <strong className="tabular-nums text-nebula">{formatGrade(subject.final_grade)}</strong>
                          </p>
                        ) : (
                          <p className="text-sm text-muted">
                            Promedio: <strong className="tabular-nums">{formatGrade(stats.average)}</strong>
                            <span className="mx-1.5 text-muted/40">|</span>
                            Evaluado: <strong className="tabular-nums">{stats.evaluatedPercent}%</strong>
                          </p>
                        )}
                        <ProgressBar value={hasFinal ? 100 : stats.evaluatedPercent} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      <CycleManager open={managerOpen} onClose={() => setManagerOpen(false)} />
      {viewCycle && <SubjectForm open={formOpen} onClose={() => setFormOpen(false)} cycleId={viewCycle.id} />}
    </>
  );
}
