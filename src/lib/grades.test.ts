import { describe, expect, it } from "vitest";
import { cycleSummary, remainingPercent, subjectStats } from "./grades";
import type { Evaluation, Subject } from "./types";

const evaluation = (overrides: Partial<Evaluation>): Evaluation => ({
  id: Math.random().toString(36),
  user_id: "u",
  subject_id: "s1",
  name: "Parcial",
  weight: 25,
  grade: null,
  due_date: null,
  created_at: "",
  ...overrides,
});

const subject = (overrides: Partial<Subject>): Subject => ({
  id: "s1",
  user_id: "u",
  cycle_id: "c",
  name: "Materia",
  code: null,
  color: "#6366f1",
  uv: 4,
  created_at: "",
  ...overrides,
});

describe("subjectStats", () => {
  it("redondea medios centésimos hacia arriba", () => {
    const stats = subjectStats([
      evaluation({ weight: 50, grade: 8.05 }),
      evaluation({ weight: 50, grade: 8.1 }),
    ]);
    expect(stats.average).toBe(8.08);
  });

  it("promedia solo las actividades calificadas", () => {
    const stats = subjectStats([
      evaluation({ weight: 20, grade: 8 }),
      evaluation({ weight: 40, grade: 9 }),
      evaluation({ weight: 40, grade: null }),
    ]);
    expect(stats.average).toBe(8.67);
    expect(stats.evaluatedPercent).toBe(60);
    expect(stats.plannedPercent).toBe(100);
    expect(stats.earnedPoints).toBe(5.2);
  });

  it("devuelve null si no hay notas", () => {
    expect(subjectStats([evaluation({ grade: null })]).average).toBeNull();
    expect(subjectStats([]).evaluatedPercent).toBe(0);
  });
});

describe("cycleSummary", () => {
  it("pondera por UV: Σ(nota × UV) / Σ UV", () => {
    const subjects = [subject({ id: "a", uv: 4 }), subject({ id: "b", uv: 2 })];
    const map = new Map([
      ["a", [evaluation({ subject_id: "a", grade: 9 })]],
      ["b", [evaluation({ subject_id: "b", grade: 6 })]],
    ]);
    expect(cycleSummary(subjects, map)).toEqual({ average: 8, totalUV: 6, gradedSubjects: 2 });
  });

  it("ignora materias sin notas y sus UV", () => {
    const subjects = [subject({ id: "a", uv: 4 }), subject({ id: "b", uv: 3 }), subject({ id: "c", uv: 5 })];
    const map = new Map([
      ["a", [evaluation({ subject_id: "a", grade: 9 })]],
      ["b", [evaluation({ subject_id: "b", grade: 6 })]],
      ["c", [evaluation({ subject_id: "c", grade: null })]],
    ]);
    expect(cycleSummary(subjects, map)).toEqual({ average: 7.71, totalUV: 7, gradedSubjects: 2 });
  });

  it("devuelve null y 0 UV sin notas", () => {
    expect(cycleSummary([subject({})], new Map())).toEqual({ average: null, totalUV: 0, gradedSubjects: 0 });
  });
});

describe("remainingPercent", () => {
  it("calcula el porcentaje disponible excluyendo la actividad editada", () => {
    const evaluations = [evaluation({ id: "x", weight: 30 }), evaluation({ id: "y", weight: 50 })];
    expect(remainingPercent(evaluations)).toBe(20);
    expect(remainingPercent(evaluations, "y")).toBe(70);
  });
});
