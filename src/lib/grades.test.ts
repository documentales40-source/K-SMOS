import { describe, expect, it } from "vitest";
import { cycleAverage, remainingPercent, subjectStats } from "./grades";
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
  credits: null,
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

describe("cycleAverage", () => {
  it("pondera por UV cuando todas las materias las tienen", () => {
    const subjects = [subject({ id: "a", credits: 4 }), subject({ id: "b", credits: 2 })];
    const map = new Map([
      ["a", [evaluation({ subject_id: "a", grade: 9 })]],
      ["b", [evaluation({ subject_id: "b", grade: 6 })]],
    ]);
    expect(cycleAverage(subjects, map)).toBe(8);
  });

  it("usa promedio simple si falta alguna UV e ignora materias sin notas", () => {
    const subjects = [
      subject({ id: "a", credits: 4 }),
      subject({ id: "b" }),
      subject({ id: "c", credits: 3 }),
    ];
    const map = new Map([
      ["a", [evaluation({ subject_id: "a", grade: 9 })]],
      ["b", [evaluation({ subject_id: "b", grade: 6 })]],
    ]);
    expect(cycleAverage(subjects, map)).toBe(7.5);
  });

  it("devuelve null sin notas", () => {
    expect(cycleAverage([subject({})], new Map())).toBeNull();
  });
});

describe("remainingPercent", () => {
  it("calcula el porcentaje disponible excluyendo la actividad editada", () => {
    const evaluations = [evaluation({ id: "x", weight: 30 }), evaluation({ id: "y", weight: 50 })];
    expect(remainingPercent(evaluations)).toBe(20);
    expect(remainingPercent(evaluations, "y")).toBe(70);
  });
});
