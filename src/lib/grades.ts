import type { Evaluation, Subject } from "./types";

export interface SubjectStats {
  /** Promedio de las actividades ya calificadas (0-10) o null si no hay ninguna. */
  average: number | null;
  /** Suma de porcentajes de las actividades ya calificadas. */
  evaluatedPercent: number;
  /** Suma de porcentajes de todas las actividades registradas. */
  plannedPercent: number;
  /** Puntos ya ganados sobre la nota final (0-10): la nota final si lo pendiente fuera 0.00. */
  earnedPoints: number;
}

const round = (value: number, decimals = 2) => {
  const factor = 10 ** decimals;
  return Math.round(Number((value * factor).toPrecision(12))) / factor;
};

export function subjectStats(evaluations: Evaluation[]): SubjectStats {
  let weightedSum = 0;
  let evaluatedPercent = 0;
  let plannedPercent = 0;
  for (const evaluation of evaluations) {
    plannedPercent += evaluation.weight;
    if (evaluation.grade !== null) {
      weightedSum += evaluation.grade * evaluation.weight;
      evaluatedPercent += evaluation.weight;
    }
  }
  return {
    average: evaluatedPercent > 0 ? round(weightedSum / evaluatedPercent) : null,
    evaluatedPercent: round(evaluatedPercent),
    plannedPercent: round(plannedPercent),
    earnedPoints: round(weightedSum / 100),
  };
}

export interface CycleSummary {
  /** Σ(promedio materia × UV) / Σ UV, o null si ninguna materia tiene notas. */
  average: number | null;
  /** UV de las materias que entran en el cálculo. */
  totalUV: number;
  /** Materias con al menos una actividad calificada (las que entran en el cálculo). */
  gradedSubjects: number;
}

/** Nota de pase (escala 0-10). */
export const PASSING_GRADE = 6;

/** Nota final de la materia: la registrada a mano o, si no hay, el promedio de sus actividades. */
export function subjectGrade(subject: Subject, evaluations: Evaluation[]): number | null {
  return subject.final_grade ?? subjectStats(evaluations).average;
}

/** Promedio ponderado del ciclo por UV. Solo cuentan las materias con nota. */
export function cycleSummary(
  subjects: Subject[],
  evaluationsBySubject: Map<string, Evaluation[]>,
): CycleSummary {
  let weighted = 0;
  let totalUV = 0;
  let gradedSubjects = 0;
  for (const subject of subjects) {
    const average = subjectGrade(subject, evaluationsBySubject.get(subject.id) ?? []);
    if (average === null) continue;
    weighted += average * subject.uv;
    totalUV += subject.uv;
    gradedSubjects += 1;
  }
  return { average: totalUV > 0 ? round(weighted / totalUV) : null, totalUV, gradedSubjects };
}

export interface CareerSummary extends CycleSummary {
  /** UV de las materias con nota ≥ 6.00. */
  approvedUV: number;
}

/** CUM: Σ(nota final × UV) ÷ Σ UV con todas las materias con nota de todos los ciclos. */
export function careerSummary(subjects: Subject[], evaluationsBySubject: Map<string, Evaluation[]>): CareerSummary {
  let approvedUV = 0;
  for (const subject of subjects) {
    const grade = subjectGrade(subject, evaluationsBySubject.get(subject.id) ?? []);
    if (grade !== null && grade >= PASSING_GRADE) approvedUV += subject.uv;
  }
  return { ...cycleSummary(subjects, evaluationsBySubject), approvedUV };
}

/** Porcentaje que todavía se puede asignar a una materia sin pasar de 100%. */
export function remainingPercent(evaluations: Evaluation[], excludeId?: string): number {
  const used = evaluations
    .filter((evaluation) => evaluation.id !== excludeId)
    .reduce((sum, evaluation) => sum + evaluation.weight, 0);
  return round(Math.max(0, 100 - used));
}

export function formatGrade(value: number | null): string {
  return value === null ? "—" : value.toFixed(2);
}

export function gradeTone(value: number | null): "good" | "warn" | "bad" | "none" {
  if (value === null) return "none";
  if (value >= 7) return "good";
  if (value >= 6) return "warn";
  return "bad";
}
