import { describe, expect, it } from "vitest";
import { academicGoalState, academicGoalTitle, compareTarget, isCertificateFile, isImageFile, mediaTypeFor, milestoneProgress, withGoalProgress } from "./goals";

const m = (done: boolean) => ({ id: String(Math.random()), title: "Paso", done });

describe("goals", () => {
  it("calcula el avance con los sub-pasos", () => {
    expect(milestoneProgress([])).toBeNull();
    expect(milestoneProgress([m(true), m(false), m(false)])).toBe(33);
    expect(withGoalProgress({ milestones: [m(true), m(true)], progress: 10 })).toEqual(
      expect.objectContaining({ progress: 100, status: "completada" }),
    );
  });

  it("usa el avance manual si no hay sub-pasos", () => {
    expect(withGoalProgress({ milestones: [], progress: 40 })).toEqual(
      expect.objectContaining({ progress: 40, status: "en_progreso" }),
    );
    expect(withGoalProgress({ milestones: [], progress: 140 }).progress).toBe(100);
  });

  it("compara el promedio con la meta", () => {
    expect(compareTarget(8, null)).toBeNull();
    expect(compareTarget(null, 8)).toEqual({ percent: 0, gap: null, reached: false });
    expect(compareTarget(7.2, 8)).toEqual({ percent: 90, gap: 0.8, reached: false });
    expect(compareTarget(8.5, 8)).toEqual({ percent: 100, gap: -0.5, reached: true });
  });

  it("reconoce los tipos de archivo", () => {
    expect(mediaTypeFor({ name: "a.mp3", type: "" })).toBe("audio");
    expect(mediaTypeFor({ name: "a.bin", type: "video/webm" })).toBe("video");
    expect(mediaTypeFor({ name: "a.mov", type: "video/quicktime" })).toBeNull();
    expect(isImageFile({ name: "f.WEBP", type: "" })).toBe(true);
    expect(isCertificateFile({ name: "c.pdf", type: "application/pdf" })).toBe(true);
    expect(isCertificateFile({ name: "c.docx", type: "" })).toBe(false);
  });
});

describe("metas académicas", () => {
  const cycle = { id: "c1", user_id: "u", name: "Ciclo 3", is_active: true, created_at: "" };
  const subject = (id: string, uv: number, final_grade: number | null = null) => ({
    id, user_id: "u", cycle_id: "c1", name: id, code: null, color: "#39D4E2", uv, final_grade, created_at: "",
  });
  const evaluation = (id: string, subject_id: string, weight: number, grade: number | null) => ({
    id, user_id: "u", subject_id, name: id, weight, grade, due_date: null, created_at: "",
  });

  it("la meta de evaluación se cumple con una nota igual o mayor", () => {
    const data = { cycles: [cycle], subjects: [subject("s1", 4)], evaluations: [evaluation("e1", "s1", 30, null)] };
    const goal = { kind: "evaluacion" as const, target_value: 10, cycle_id: null, evaluation_id: "e1" };
    expect(academicGoalState(goal, data)).toEqual(expect.objectContaining({ progress: 0, status: "en_progreso" }));
    data.evaluations[0].grade = 8 as never;
    expect(academicGoalState(goal, data)).toEqual(expect.objectContaining({ current: 8, progress: 80, status: "en_progreso" }));
    data.evaluations[0].grade = 10 as never;
    expect(academicGoalState(goal, data)).toEqual(expect.objectContaining({ progress: 100, status: "completada" }));
    expect(academicGoalState({ ...goal, evaluation_id: "x" }, data).missing).toBe(true);
  });

  it("la meta de promedio avanza con lo calificado y se cumple al cerrar el ciclo", () => {
    const data = {
      cycles: [cycle],
      subjects: [subject("s1", 4), subject("s2", 4)],
      evaluations: [evaluation("e1", "s1", 50, 10), evaluation("e2", "s1", 50, null), evaluation("e3", "s2", 100, null)],
    };
    const goal = { kind: "promedio_ciclo" as const, target_value: 9, cycle_id: "c1", evaluation_id: null };
    expect(academicGoalState(goal, data)).toEqual(expect.objectContaining({ current: 10, progress: 25, status: "en_progreso", finished: false }));
    data.evaluations[1].grade = 9 as never;
    data.evaluations[2].grade = 9 as never;
    expect(academicGoalState(goal, data)).toEqual(expect.objectContaining({ current: 9.25, progress: 100, status: "completada" }));
    expect(academicGoalState({ ...goal, target_value: 9.5 }, data)).toEqual(
      expect.objectContaining({ progress: 100, status: "en_progreso", finished: true }),
    );
  });

  it("la meta de CUM usa el ciclo y los anteriores; una materia con nota final cuenta completa", () => {
    const cycles = [
      { ...cycle, id: "c0", name: "Ciclo 2", is_active: false, created_at: "2026-01-01" },
      { ...cycle, created_at: "2026-06-01" },
      { ...cycle, id: "c2", name: "Ciclo 4", is_active: false, created_at: "2026-12-01" },
    ];
    const past = { ...subject("p1", 4, 7), cycle_id: "c0" };
    const later = { ...subject("l1", 4, 2), cycle_id: "c2" };
    const data = { cycles, subjects: [past, subject("s1", 4, 9), later], evaluations: [] };
    const goal = { kind: "cum" as const, target_value: 8, cycle_id: "c1", evaluation_id: null };
    expect(academicGoalState(goal, data)).toEqual(expect.objectContaining({ current: 8, status: "completada" }));
    expect(academicGoalTitle("cum", 8, "Ciclo 3")).toBe("CUM de 8.00 al cerrar Ciclo 3");
  });
});
