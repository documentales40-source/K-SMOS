"use client";

import { useState } from "react";
import { CalendarDays, Check, Flag, GraduationCap, Pencil, Play, Plus, RotateCcw, Trash2 } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Button, IconButton } from "@/components/ui/button";
import { Card, EmptyState, ProgressBar } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { ConfirmDialog } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/dates";
import { GOAL_CATEGORIES, GOAL_KINDS, withGoalProgress, type AcademicGoalState } from "@/lib/goals";
import { formatGrade } from "@/lib/grades";
import type { Goal, GoalStatus } from "@/lib/types";
import { CelebrationModal } from "./celebration-modal";
import { GoalForm } from "./goal-form";
import { useAcademicGoalState } from "./hooks";

type Filter = "todas" | GoalStatus;
const FILTERS = [
  { value: "todas", label: "Todas" },
  { value: "en_progreso", label: "En progreso" },
  { value: "completada", label: "Completadas" },
] as const;

function academicMessage(goal: Goal, state: AcademicGoalState): string {
  const target = goal.target_value ?? 10;
  const current = state.current;
  if (state.missing) return goal.kind === "evaluacion" ? "La evaluación ya no existe." : "El ciclo ya no existe.";
  if (goal.status === "completada") return `¡Meta cumplida con ${formatGrade(current)}!`;
  if (goal.kind === "evaluacion") {
    return current === null ? "Aún sin nota." : `Sacaste ${formatGrade(current)}; tu meta era ${formatGrade(target)}.`;
  }
  const what = goal.kind === "cum" ? "tu CUM" : "tu promedio";
  if (current === null) return "Aún no hay notas en este ciclo.";
  if (state.finished) return `El ciclo terminó con ${formatGrade(current)}; tu meta era ${formatGrade(target)}.`;
  return current >= target
    ? `Vas con ${formatGrade(current)}: ${what} está en la meta.`
    : `Vas con ${formatGrade(current)}: te faltan ${(Math.round((target - current) * 100) / 100).toFixed(2)} puntos.`;
}

function GoalCard({
  goal,
  academic,
  onEdit,
  onDelete,
  onChange,
  onCelebrate,
}: {
  goal: Goal;
  academic: AcademicGoalState | null;
  onEdit(): void;
  onDelete(): void;
  onChange(patch: Pick<Goal, "milestones" | "progress">): void;
  onCelebrate(): void;
}) {
  const done = goal.status === "completada";
  return (
    <Card className={cn("flex flex-col gap-3", done && "border-nebula/35")}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <span className="inline-block rounded-full bg-nebula/15 px-2 py-0.5 text-xs font-medium text-nebula">
            {academic ? GOAL_KINDS[goal.kind] : GOAL_CATEGORIES[goal.category]}
          </span>
          <h3 className="mt-1.5 break-words text-lg font-semibold leading-snug text-fg">{goal.title}</h3>
        </div>
        <div className="flex shrink-0">
          <IconButton label="Editar meta" onClick={onEdit}><Pencil className="size-4" /></IconButton>
          <IconButton label="Eliminar meta" onClick={onDelete}><Trash2 className="size-4" /></IconButton>
        </div>
      </div>
      {goal.description && <p className="whitespace-pre-line text-sm leading-relaxed text-fg/85">{goal.description}</p>}
      {goal.motivation_note && (
        <p className="border-l-2 border-pulse/60 pl-3 text-sm italic leading-relaxed text-fg/85">“{goal.motivation_note}”</p>
      )}
      {academic && (
        <div className="rounded-xl border border-nebula/10 bg-deep/60 p-3">
          <p className="flex items-center gap-2 text-2xl font-bold tabular-nums text-fg">
            <GraduationCap className="size-5 shrink-0 text-nebula" />
            {formatGrade(academic.current)}
            <span className="text-base font-medium text-muted">/ {formatGrade(goal.target_value)}</span>
          </p>
          <p className={cn("mt-1 text-sm leading-snug", done ? "font-semibold text-nebula" : "text-fg/85")}>{academicMessage(goal, academic)}</p>
        </div>
      )}
      {goal.milestones.length > 0 && (
        <ul className="space-y-1.5">
          {goal.milestones.map((m, index) => (
            <li key={m.id}>
              <label className="flex cursor-pointer items-start gap-2 text-sm text-fg/90">
                <input
                  type="checkbox"
                  checked={m.done}
                  onChange={(e) =>
                    onChange({
                      progress: goal.progress,
                      milestones: goal.milestones.map((x, i) => (i === index ? { ...x, done: e.target.checked } : x)),
                    })
                  }
                  className="mt-0.5 size-4 shrink-0 accent-[#39D4E2]"
                />
                <span className={cn(m.done && "text-muted line-through")}>{m.title}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
      <div className="mt-auto space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className={cn("font-medium", done ? "text-nebula" : "text-fg/80")}>
            {done ? "Completada" : academic && goal.kind !== "evaluacion" ? "Ciclo calificado" : "En progreso"}
          </span>
          <span className="font-semibold tabular-nums text-fg">{goal.progress}%</span>
        </div>
        <ProgressBar value={goal.progress} />
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          {goal.target_date ? (
            <span className="inline-flex items-center gap-1 text-xs text-muted">
              <CalendarDays className="size-3.5" /> {formatShortDate(goal.target_date)}
            </span>
          ) : <span />}
          <div className="flex gap-2">
            {done && goal.celebration_media_path && (
              <Button size="sm" variant="secondary" onClick={onCelebrate}><Play className="size-4" /> Recompensa</Button>
            )}
            {academic ? null : done ? (
              goal.milestones.length === 0 && (
                <Button size="sm" variant="ghost" onClick={() => onChange({ milestones: [], progress: 90 })}>
                  <RotateCcw className="size-4" /> Reabrir
                </Button>
              )
            ) : (
              <Button
                size="sm"
                variant="accent"
                onClick={() => onChange({ progress: 100, milestones: goal.milestones.map((m) => ({ ...m, done: true })) })}
              >
                <Check className="size-4" /> Completar
              </Button>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}

export function GoalsSection({ scope }: { scope: "personal" | "academic" }) {
  const { goals: allGoals, updatePersonalGoal, deletePersonalGoal } = useData();
  const stateFor = useAcademicGoalState();
  const isAcademic = scope === "academic";
  const goals = allGoals.filter((g) => (g.kind !== "personal") === isAcademic);
  const [filter, setFilter] = useState<Filter>("todas");
  const [editing, setEditing] = useState<Goal | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleting, setDeleting] = useState<Goal | null>(null);
  const [celebrating, setCelebrating] = useState<Goal | null>(null);
  const [error, setError] = useState<string | null>(null);

  const visible = goals
    .filter((g) => filter === "todas" || g.status === filter)
    .sort((a, b) => (a.status === b.status ? b.created_at.localeCompare(a.created_at) : a.status === "en_progreso" ? -1 : 1));

  const change = async (goal: Goal, patch: Pick<Goal, "milestones" | "progress">) => {
    setError(null);
    try {
      const saved = await updatePersonalGoal(goal.id, withGoalProgress(patch));
      if (saved.status === "completada" && goal.status !== "completada") setCelebrating(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <section aria-labelledby={`goals-title-${scope}`} className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id={`goals-title-${scope}`} className="font-display text-xl font-semibold text-fg">
            {isAcademic ? "Metas académicas" : "Metas personales"}
          </h2>
          {isAcademic && <p className="text-sm text-fg/75">Promedio, CUM o la nota de una evaluación. Avanzan solas con tus notas.</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Segmented label="Filtrar metas" value={filter} options={FILTERS} onChange={setFilter} size="sm" />
          <Button size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus className="size-4" /> {isAcademic ? "Nueva meta académica" : "Nueva meta"}
          </Button>
        </div>
      </div>
      <FormError message={error} />
      {visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={isAcademic ? GraduationCap : Flag}
            title={goals.length === 0 ? (isAcademic ? "Aún no tienes metas académicas" : "Aún no tienes metas") : "No hay metas con este filtro"}
            description={
              isAcademic
                ? "Por ejemplo: promedio de 9.00 en el ciclo, CUM de 8.50 o sacar 10 en un parcial."
                : "Certificaciones, diplomados, concursos o lo que te propongas."
            }
          />
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              academic={goal.kind === "personal" ? null : stateFor(goal)}
              onEdit={() => { setEditing(goal); setFormOpen(true); }}
              onDelete={() => setDeleting(goal)}
              onChange={(patch) => change(goal, patch)}
              onCelebrate={() => setCelebrating(goal)}
            />
          ))}
        </div>
      )}
      <GoalForm
        open={formOpen}
        goal={editing}
        defaultKind={isAcademic ? "promedio_ciclo" : "personal"}
        onClose={() => setFormOpen(false)} onCompleted={setCelebrating} />
      <CelebrationModal goal={celebrating} onClose={() => setCelebrating(null)} />
      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar meta"
        message={<>Se eliminará <strong>{deleting?.title}</strong> y su recompensa.</>}
        onConfirm={async () => { if (deleting) await deletePersonalGoal(deleting); }}
        onClose={() => setDeleting(null)}
      />
    </section>
  );
}
