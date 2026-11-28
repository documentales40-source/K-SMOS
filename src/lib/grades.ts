import type { Evaluation, Subject } from "./types";

export interface SubjectStats {
  /** Promedio de las actividades ya calificadas (0-10) o null si no hay ninguna. */
  average: number | null;
  /** Suma de porcentajes de las actividades ya calificadas. */
  evaluatedPercent: number;
  /** Suma de porcentajes de todas las actividades registradas. */
  plannedPercent: number;
  /** Puntos ya ganados sobre la nota final (0-10). */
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

/**
 * Promedio global del ciclo. Si todas las materias con nota tienen unidades
 * valorativas, se pondera por UV; si no, es un promedio simple.
 */
export function cycleAverage(
  subjects: Subject[],
  evaluationsBySubject: Map<string, Evaluation[]>,
): number | null {
  const graded = subjects
    .map((subject) => ({
      subject,
      average: subjectStats(evaluationsBySubject.get(subject.id) ?? []).average,
    }))
    .filter((item): item is { subject: Subject; average: number } => item.average !== null);

  if (graded.length === 0) return null;

  const useCredits = graded.every((item) => (item.subject.credits ?? 0) > 0);
  if (useCredits) {
    const totalCredits = graded.reduce((sum, item) => sum + (item.subject.credits ?? 0), 0);
    const weighted = graded.reduce(
      (sum, item) => sum + item.average * (item.subject.credits ?? 0),
      0,
    );
    return round(weighted / totalCredits);
  }
  return round(graded.reduce((sum, item) => sum + item.average, 0) / graded.length);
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
