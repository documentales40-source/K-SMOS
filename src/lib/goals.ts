import { careerSummary, cycleSummary, subjectStats } from "./grades";
import type {
  AcademicCycle,
  AchievementCategory,
  Evaluation,
  Goal,
  GoalCategory,
  GoalKind,
  GoalStatus,
  MediaType,
  Milestone,
  Subject,
} from "./types";

export const MAX_FEATURED = 3;
export const ACHIEVEMENT_MAX_BYTES = 25 * 1024 * 1024;
export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp";
export const MEDIA_ACCEPT = "audio/mpeg,audio/wav,audio/x-wav,audio/ogg,video/mp4,video/webm,.mp3,.wav,.ogg,.mp4,.webm";
export const CERTIFICATE_ACCEPT = `application/pdf,.pdf,${IMAGE_ACCEPT}`;

export const GOAL_CATEGORIES: Record<GoalCategory, string> = {
  certificacion: "Certificación",
  diplomado: "Diplomado",
  concurso: "Concurso",
  academico: "Académico",
  otro: "Otro",
};

export const ACHIEVEMENT_CATEGORIES: Record<AchievementCategory, string> = {
  certificado: "Certificado",
  diploma: "Diploma",
  concurso: "Concurso",
  reconocimiento: "Reconocimiento",
};

const extension = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

export function isImageFile(file: { name: string; type: string }): boolean {
  return /^image\/(jpeg|png|webp)$/.test(file.type) || ["jpg", "jpeg", "png", "webp"].includes(extension(file.name));
}

export function isCertificateFile(file: { name: string; type: string }): boolean {
  return file.type === "application/pdf" || extension(file.name) === "pdf" || isImageFile(file);
}

export function mediaTypeFor(file: { name: string; type: string }): MediaType | null {
  const ext = extension(file.name);
  if (/^audio\/(mpeg|mp3|wav|x-wav|wave|ogg)$/.test(file.type) || ["mp3", "wav", "ogg"].includes(ext)) return "audio";
  if (/^video\/(mp4|webm)$/.test(file.type) || ["mp4", "webm"].includes(ext)) return "video";
  return null;
}

/** Avance según sub-pasos marcados, o null si la meta no tiene sub-pasos. */
export function milestoneProgress(milestones: Milestone[]): number | null {
  if (milestones.length === 0) return null;
  return Math.round((milestones.filter((m) => m.done).length / milestones.length) * 100);
}

export function statusForGoal(progress: number): GoalStatus {
  return progress >= 100 ? "completada" : "en_progreso";
}

/** Avance y estado coherentes: los sub-pasos mandan; si no hay, se usa el avance manual. */
export function withGoalProgress<T extends Pick<Goal, "milestones" | "progress">>(goal: T): T & { status: GoalStatus } {
  const progress = Math.max(0, Math.min(100, Math.round(milestoneProgress(goal.milestones) ?? goal.progress)));
  return { ...goal, progress, status: statusForGoal(progress) };
}

export interface TargetComparison {
  /** Avance hacia la meta (0-100). */
  percent: number;
  /** Puntos que faltan (positivo) o por encima de la meta (negativo); null sin promedio actual. */
  gap: number | null;
  reached: boolean;
}

export function compareTarget(current: number | null, target: number | null): TargetComparison | null {
  if (target === null) return null;
  if (current === null) return { percent: 0, gap: null, reached: false };
  return {
    percent: target === 0 ? 100 : Math.min(100, (current / target) * 100),
    gap: Math.round((target - current) * 100) / 100,
    reached: current >= target,
  };
}

export const GOAL_KINDS: Record<GoalKind, string> = {
  personal: "Meta personal",
  promedio_ciclo: "Promedio de un ciclo",
  cum: "CUM al cerrar un ciclo",
  evaluacion: "Nota de una evaluación",
};

export type AcademicKind = Exclude<GoalKind, "personal">;
export const ACADEMIC_KINDS = ["promedio_ciclo", "cum", "evaluacion"] as const satisfies readonly AcademicKind[];

export interface AcademicData {
  cycles: AcademicCycle[];
  subjects: Subject[];
  evaluations: Evaluation[];
}

export interface AcademicGoalState {
  /** Nota actual: promedio del ciclo, CUM o nota de la evaluación. */
  current: number | null;
  /** Ciclo totalmente calificado o evaluación con nota. */
  finished: boolean;
  /** El ciclo o la evaluación ya no existe. */
  missing: boolean;
  progress: number;
  status: GoalStatus;
}

/** Cuánto del ciclo ya está calificado (0-100), ponderado por UV. Una materia con nota final cuenta completa. */
export function cycleGradedPercent(subjects: Subject[], evaluationsBySubject: Map<string, Evaluation[]>): number {
  let weighted = 0;
  let totalUV = 0;
  for (const subject of subjects) {
    const percent = subject.final_grade !== null ? 100 : Math.min(100, subjectStats(evaluationsBySubject.get(subject.id) ?? []).evaluatedPercent);
    weighted += percent * subject.uv;
    totalUV += subject.uv;
  }
  return totalUV > 0 ? Math.round((weighted / totalUV) * 100) / 100 : 0;
}

/**
 * Las metas de promedio y CUM avanzan con lo calificado del ciclo y se cumplen al cerrarlo con la nota meta.
 * La de evaluación se cumple al registrar una nota igual o mayor a la meta.
 */
export function academicGoalState(
  goal: Pick<Goal, "kind" | "target_value" | "cycle_id" | "evaluation_id">,
  data: AcademicData,
): AcademicGoalState {
  const target = goal.target_value ?? 10;
  const result = (current: number | null, finished: boolean, progress: number): AcademicGoalState => {
    const reached = finished && current !== null && current >= target;
    return {
      current,
      finished,
      missing: false,
      progress: reached ? 100 : Math.max(0, Math.min(100, Math.round(progress))),
      status: reached ? "completada" : "en_progreso",
    };
  };
  const missing: AcademicGoalState = { current: null, finished: false, missing: true, progress: 0, status: "en_progreso" };

  if (goal.kind === "evaluacion") {
    const evaluation = data.evaluations.find((e) => e.id === goal.evaluation_id);
    if (!evaluation) return missing;
    const grade = evaluation.grade;
    return result(grade, grade !== null, grade === null ? 0 : target === 0 ? 100 : Math.min(99, (grade / target) * 100));
  }

  const cycle = data.cycles.find((c) => c.id === goal.cycle_id);
  if (!cycle) return missing;
  const bySubject = new Map<string, Evaluation[]>();
  for (const evaluation of data.evaluations) {
    bySubject.set(evaluation.subject_id, [...(bySubject.get(evaluation.subject_id) ?? []), evaluation]);
  }
  const cycleSubjects = data.subjects.filter((s) => s.cycle_id === cycle.id);
  const graded = cycleGradedPercent(cycleSubjects, bySubject);
  // El CUM de un ciclo solo cuenta ese ciclo y los anteriores, en el orden del historial.
  const upToCycle = new Set(data.cycles.filter((c) => c.created_at <= cycle.created_at).map((c) => c.id));
  const current =
    goal.kind === "cum"
      ? careerSummary(data.subjects.filter((s) => upToCycle.has(s.cycle_id)), bySubject).average
      : cycleSummary(cycleSubjects, bySubject).average;
  return result(current, cycleSubjects.length > 0 && graded >= 100, graded);
}

/** Título por defecto de una meta académica. */
export function academicGoalTitle(kind: AcademicKind, target: number, label: string): string {
  const value = target.toFixed(2);
  const text =
    kind === "promedio_ciclo" ? `Promedio de ${value} en ${label}` : kind === "cum" ? `CUM de ${value} al cerrar ${label}` : `Sacar ${value} en ${label}`;
  return text.slice(0, 160);
}
