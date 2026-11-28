import { toISODate } from "./dates";
import type { NewEvaluation, NewSubject } from "./types";

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toISODate(date);
};

export const SAMPLE_CYCLE_NAME = "Ciclo de ejemplo";

export const SAMPLE_SUBJECTS: (Omit<NewSubject, "cycle_id"> & {
  evaluations: Omit<NewEvaluation, "subject_id">[];
})[] = [
  {
    name: "Cálculo I",
    code: "MAT115",
    color: "#6366f1",
    credits: 4,
    evaluations: [
      { name: "Parcial 1", weight: 25, grade: 7.8, due_date: inDays(-20) },
      { name: "Laboratorio 1", weight: 10, grade: 9.2, due_date: inDays(-12) },
      { name: "Parcial 2", weight: 25, grade: null, due_date: inDays(3) },
      { name: "Examen final", weight: 40, grade: null, due_date: inDays(25) },
    ],
  },
  {
    name: "Programación I",
    code: "PRN115",
    color: "#10b981",
    credits: 4,
    evaluations: [
      { name: "Tarea 1", weight: 15, grade: 9.5, due_date: inDays(-15) },
      { name: "Parcial 1", weight: 30, grade: 8.4, due_date: inDays(-8) },
      { name: "Proyecto", weight: 30, grade: null, due_date: inDays(9) },
      { name: "Parcial 2", weight: 25, grade: null, due_date: inDays(16) },
    ],
  },
  {
    name: "Psicología Social",
    code: null,
    color: "#f59e0b",
    credits: 3,
    evaluations: [
      { name: "Ensayo", weight: 20, grade: 8, due_date: inDays(-5) },
      { name: "Exposición", weight: 30, grade: null, due_date: inDays(1) },
      { name: "Parcial", weight: 50, grade: null, due_date: inDays(20) },
    ],
  },
];
