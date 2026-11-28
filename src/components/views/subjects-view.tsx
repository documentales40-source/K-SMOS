"use client";

import Link from "next/link";
import { useState } from "react";
import { BookOpen, ChevronRight, Plus } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { CycleManager, CycleSwitcher } from "@/components/academics/cycle-manager";
import { GradeBadge } from "@/components/academics/grade-badge";
import { NoActiveCycle } from "@/components/academics/no-cycle";
import { PageLoader } from "@/components/academics/page-loader";
import { SubjectForm } from "@/components/academics/subject-form";
import { Button } from "@/components/ui/button";
import { Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui/card";
import { cycleAverage, formatGrade, subjectStats } from "@/lib/grades";

export function SubjectsView() {
  const { loading, activeCycle, activeSubjects, evaluationsBySubject } = useData();
  const [managerOpen, setManagerOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);

  if (loading) return <PageLoader />;

  const globalAverage = cycleAverage(activeSubjects, evaluationsBySubject);
  const usesCredits =
    activeSubjects.length > 0 && activeSubjects.every((subject) => (subject.credits ?? 0) > 0);

  return (
    <>
      <PageHeader
        title="Materias y Notas"
        subtitle={<CycleSwitcher onOpen={() => setManagerOpen(true)} />}
        actions={
          activeCycle && (
            <Button onClick={() => setFormOpen(true)}>
              <Plus className="size-4" /> Materia
            </Button>
          )
        }
      />

      {!activeCycle ? (
        <NoActiveCycle />
      ) : (
        <div className="space-y-5">
          <Card className="flex flex-wrap items-center justify-between gap-4 relative overflow-hidden border-nebula/30 bg-gradient-to-br from-abyss to-deep text-fg">
            <div>
              <p className="text-sm text-muted">Promedio global del ciclo</p>
              <p className="mt-1 text-4xl font-bold tabular-nums text-nebula">{formatGrade(globalAverage)}</p>
            </div>
            <div className="text-right text-sm text-muted">
              <p>
                {activeSubjects.length} {activeSubjects.length === 1 ? "materia" : "materias"}
              </p>
              <p>{usesCredits ? "Ponderado por UV" : "Promedio simple"}</p>
            </div>
          </Card>

          {activeSubjects.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="Aún no hay materias en este ciclo"
              description="Agrega tus materias para empezar a registrar tus actividades y notas."
            >
              <Button onClick={() => setFormOpen(true)}>
                <Plus className="size-4" /> Agregar materia
              </Button>
            </EmptyState>
          ) : (
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {activeSubjects.map((subject) => {
                const evaluations = evaluationsBySubject.get(subject.id) ?? [];
                const stats = subjectStats(evaluations);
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
                            {[subject.code, subject.credits ? `${subject.credits} UV` : null].filter(Boolean).join(" · ") ||
                              `${evaluations.length} actividades`}
                          </p>
                        </div>
                        <GradeBadge value={stats.average} />
                        <ChevronRight className="mt-0.5 size-5 shrink-0 text-muted/40 transition group-hover:text-muted" />
                      </div>
                      <div className="mt-4 space-y-1.5">
                        <p className="text-sm text-muted">
                          Promedio: <strong className="tabular-nums">{formatGrade(stats.average)}</strong>
                          <span className="mx-1.5 text-muted/40">|</span>
                          Evaluado: <strong className="tabular-nums">{stats.evaluatedPercent}%</strong>
                        </p>
                        <ProgressBar value={stats.evaluatedPercent} />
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
      {activeCycle && <SubjectForm open={formOpen} onClose={() => setFormOpen(false)} cycleId={activeCycle.id} />}
    </>
  );
}
