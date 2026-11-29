"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowLeft, CalendarDays, ClipboardList, Pencil, Plus, Trash2 } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { EvaluationForm } from "@/components/academics/evaluation-form";
import { GradeBadge } from "@/components/academics/grade-badge";
import { PageLoader } from "@/components/academics/page-loader";
import { SubjectForm } from "@/components/academics/subject-form";
import { Button, IconButton } from "@/components/ui/button";
import { Card, EmptyState, ProgressBar } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/modal";
import { formatShortDate } from "@/lib/dates";
import { formatGrade, subjectStats } from "@/lib/grades";
import type { Evaluation } from "@/lib/types";

export function SubjectDetailView({ subjectId }: { subjectId: string }) {
  const router = useRouter();
  const { loading, subjectById, cycles, evaluationsBySubject, deleteSubject, deleteEvaluation } = useData();
  const [subjectFormOpen, setSubjectFormOpen] = useState(false);
  const [deleteSubjectOpen, setDeleteSubjectOpen] = useState(false);
  const [evaluationForm, setEvaluationForm] = useState<{ open: boolean; evaluation: Evaluation | null }>({
    open: false,
    evaluation: null,
  });
  const [toDelete, setToDelete] = useState<Evaluation | null>(null);

  if (loading) return <PageLoader />;

  const subject = subjectById.get(subjectId);
  if (!subject) {
    return (
      <EmptyState icon={ClipboardList} title="Materia no encontrada" description="Puede que se haya eliminado en otro dispositivo.">
        <Link href="/materias" className="text-sm font-semibold text-nebula">
          Volver a Materias
        </Link>
      </EmptyState>
    );
  }

  const evaluations = evaluationsBySubject.get(subject.id) ?? [];
  const stats = subjectStats(evaluations);
  const cycle = cycles.find((c) => c.id === subject.cycle_id);
  const percentFull = stats.plannedPercent >= 100;

  return (
    <>
      <Link href="/materias" className="mb-4 inline-flex items-center gap-1 text-sm font-medium text-muted hover:text-fg">
        <ArrowLeft className="size-4" /> Materias
      </Link>

      <Card className="relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-1.5" style={{ backgroundColor: subject.color }} />
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-fg">{subject.name}</h1>
            <p className="mt-0.5 text-sm text-muted">
              {[subject.code, `${subject.uv} UV`, cycle?.name].filter(Boolean).join(" · ")}
            </p>
          </div>
          <div className="flex gap-1">
            <IconButton label="Editar materia" onClick={() => setSubjectFormOpen(true)}>
              <Pencil className="size-4" />
            </IconButton>
            <IconButton label="Eliminar materia" onClick={() => setDeleteSubjectOpen(true)} className="hover:text-red-400">
              <Trash2 className="size-4" />
            </IconButton>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-3 text-center">
          {subject.final_grade != null ? (
            <div className="rounded-xl bg-deep/60 p-3">
              <p className="text-xs text-muted">Nota final</p>
              <p className="text-2xl font-bold tabular-nums text-nebula">{formatGrade(subject.final_grade)}</p>
              <p className="text-[11px] text-muted">Actividades: {formatGrade(stats.average)}</p>
            </div>
          ) : (
            <div className="rounded-xl bg-deep/60 p-3">
              <p className="text-xs text-muted">Promedio</p>
              <p className="text-2xl font-bold tabular-nums text-fg">{formatGrade(stats.average)}</p>
            </div>
          )}
          <div className="rounded-xl bg-deep/60 p-3">
            <p className="text-xs text-muted">Evaluado</p>
            <p className="text-2xl font-bold tabular-nums text-fg">{stats.evaluatedPercent}%</p>
          </div>
          <div className="rounded-xl bg-deep/60 p-3">
            <p className="text-xs text-muted">Si lo pendiente fuera 0.00</p>
            <p className="text-2xl font-bold tabular-nums text-fg">{stats.earnedPoints.toFixed(2)}</p>
          </div>
        </div>
        <div className="mt-4 space-y-1.5">
          <div className="flex justify-between text-xs text-muted">
            <span>Porcentaje evaluado</span>
            <span>Asignado: {stats.plannedPercent}% de 100%</span>
          </div>
          <ProgressBar value={stats.evaluatedPercent} />
        </div>
      </Card>

      <div className="mb-3 mt-6 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-fg">Actividades evaluadas</h2>
        <Button
          size="sm"
          onClick={() => setEvaluationForm({ open: true, evaluation: null })}
          disabled={percentFull}
          title={percentFull ? "Ya asignaste el 100% de la materia" : undefined}
        >
          <Plus className="size-4" /> Actividad
        </Button>
      </div>

      {evaluations.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="Sin actividades todavía"
          description="Agrega parciales, laboratorios o tareas con su porcentaje. El promedio se calcula solo."
        />
      ) : (
        <Card className="p-0 sm:p-0">
          <ul className="divide-y divide-nebula/10">
            {evaluations.map((evaluation) => (
              <li key={evaluation.id} className="flex items-center gap-3 px-4 py-3">
                <button
                  type="button"
                  onClick={() => setEvaluationForm({ open: true, evaluation })}
                  className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-fg">{evaluation.name}</p>
                    <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
                      <span className="font-semibold text-muted">{evaluation.weight}%</span>
                      {evaluation.due_date && (
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="size-3" /> {formatShortDate(evaluation.due_date)}
                        </span>
                      )}
                      {evaluation.grade === null && <span className="text-amber-300">Pendiente</span>}
                    </p>
                  </div>
                  <GradeBadge value={evaluation.grade} />
                </button>
                <IconButton label="Eliminar actividad" onClick={() => setToDelete(evaluation)} className="hover:text-red-400">
                  <Trash2 className="size-4" />
                </IconButton>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <SubjectForm open={subjectFormOpen} onClose={() => setSubjectFormOpen(false)} subject={subject} cycleId={subject.cycle_id} />
      <EvaluationForm
        open={evaluationForm.open}
        evaluation={evaluationForm.evaluation}
        subjectId={subject.id}
        onClose={() => setEvaluationForm({ open: false, evaluation: null })}
      />
      <ConfirmDialog
        open={deleteSubjectOpen}
        title="Eliminar materia"
        message={
          <>
            Se eliminará <strong>{subject.name}</strong> y todas sus actividades. Esta acción no se puede deshacer.
          </>
        }
        onConfirm={async () => {
          await deleteSubject(subject.id);
          router.push("/materias");
        }}
        onClose={() => setDeleteSubjectOpen(false)}
      />
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Eliminar actividad"
        message={
          <>
            ¿Eliminar <strong>{toDelete?.name}</strong>?
          </>
        }
        onConfirm={() => deleteEvaluation(toDelete!.id)}
        onClose={() => setToDelete(null)}
      />
    </>
  );
}
