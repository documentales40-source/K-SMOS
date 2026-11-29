import { toISODate } from "./dates";
import { currentMonth } from "./finance";
import type { NewBudget, NewEvaluation, NewSavingsGoal, NewSubject, NewTask, NewTransaction } from "./types";
import type { ResourceDraft } from "@/components/providers/data-provider";

const inDays = (days: number) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toISODate(date);
};

export const SAMPLE_CYCLE_NAME = "Ciclo de ejemplo";
export const SAMPLE_PAST_CYCLE_NAME = "Ciclo anterior (ejemplo)";

/** Materias ya cursadas: solo nota final y UV, para que el CUM muestre historial. */
export const SAMPLE_PAST_SUBJECTS: Omit<NewSubject, "cycle_id">[] = [
  { name: "Precálculo", code: "MAT105", color: "#39d4e2", uv: 4, final_grade: 8.2 },
  { name: "Química General", code: "QUI101", color: "#f59e0b", uv: 4, final_grade: 7.4 },
  { name: "Técnicas de Comunicación", code: "LEN101", color: "#10b981", uv: 3, final_grade: 9.1 },
];

export const SAMPLE_SUBJECTS: (Omit<NewSubject, "cycle_id"> & {
  evaluations: Omit<NewEvaluation, "subject_id">[];
  tasks: Omit<NewTask, "subject_id">[];
})[] = [
  {
    name: "Cálculo I",
    code: "MAT115",
    color: "#39d4e2",
    uv: 4,
    evaluations: [
      { name: "Parcial 1", weight: 25, grade: 7.8, due_date: inDays(-20) },
      { name: "Laboratorio 1", weight: 10, grade: 9.2, due_date: inDays(-12) },
      { name: "Parcial 2", weight: 25, grade: null, due_date: inDays(3) },
      { name: "Examen final", weight: 40, grade: null, due_date: inDays(25) },
    ],
    tasks: [
      { title: "Guía de ejercicios de derivadas", description: "Ejercicios 1 al 20 del capítulo 3.", due_date: inDays(0), priority: "alta", progress: 50 },
      { title: "Repasar límites para el parcial", description: null, due_date: inDays(2), priority: "media", progress: 0 },
    ],
  },
  {
    name: "Programación I",
    code: "PRN115",
    color: "#10b981",
    uv: 4,
    evaluations: [
      { name: "Tarea 1", weight: 15, grade: 9.5, due_date: inDays(-15) },
      { name: "Parcial 1", weight: 30, grade: 8.4, due_date: inDays(-8) },
      { name: "Proyecto", weight: 30, grade: null, due_date: inDays(9) },
      { name: "Parcial 2", weight: 25, grade: null, due_date: inDays(16) },
    ],
    tasks: [
      { title: "Avance del proyecto: diseño de clases", description: "Diagrama UML y repositorio inicial.", due_date: inDays(6), priority: "alta", progress: 25 },
      { title: "Configurar entorno de desarrollo", description: null, due_date: inDays(-3), priority: "baja", progress: 100 },
    ],
  },
  {
    name: "Psicología Social",
    code: null,
    color: "#f59e0b",
    uv: 3,
    evaluations: [
      { name: "Ensayo", weight: 20, grade: 8, due_date: inDays(-5) },
      { name: "Exposición", weight: 30, grade: null, due_date: inDays(1) },
      { name: "Parcial", weight: 50, grade: null, due_date: inDays(20) },
    ],
    tasks: [
      { title: "Preparar diapositivas de la exposición", description: null, due_date: inDays(-1), priority: "media", progress: 75 },
    ],
  },
];

export const SAMPLE_RESOURCES: ResourceDraft[] = [
  {
    title: "Khan Academy: Cálculo diferencial",
    type: "enlace",
    file_url: "https://es.khanacademy.org/math/differential-calculus",
    subject_id: null,
    tags: ["videos", "repaso"],
  },
  {
    title: "Documentación oficial de Python",
    type: "enlace",
    file_url: "https://docs.python.org/es/3/",
    subject_id: null,
    tags: ["programación", "referencia"],
  },
];

/** Movimientos del mes actual (las fechas nunca pasan de hoy ni salen del mes). */
export const SAMPLE_TRANSACTIONS = (): NewTransaction[] => {
  const today = new Date();
  const day = (n: number) => toISODate(new Date(today.getFullYear(), today.getMonth(), Math.min(n, today.getDate())));
  return [
    { type: "ingreso", amount: 350, category: "Trabajo / Mesada", description: "Mesada del mes", date: day(1) },
    { type: "gasto", amount: 42.75, category: "Alimentación", description: "Supermercado", date: day(3) },
    { type: "gasto", amount: 18, category: "Transporte", description: "Recarga de tarjeta de bus", date: day(5) },
    { type: "gasto", amount: 25.5, category: "Universidad / Materiales", description: "Copias y cuaderno", date: day(8) },
    { type: "gasto", amount: 12.99, category: "Ocio", description: "Suscripción de streaming", date: day(10) },
    { type: "gasto", amount: 21.4, category: "Alimentación", description: "Almuerzos en la U", date: day(12) },
  ];
};

export const SAMPLE_BUDGETS = (): NewBudget[] => [
  { category: "Alimentación", monthly_limit: 80, month: currentMonth() },
  { category: "Transporte", monthly_limit: 30, month: currentMonth() },
  { category: "Ocio", monthly_limit: 40, month: currentMonth() },
];

export const SAMPLE_GOALS: NewSavingsGoal[] = [
  { title: "Laptop nueva", target_amount: 800, current_amount: 220, deadline: null },
  { title: "Fondo de emergencia", target_amount: 300, current_amount: 90, deadline: null },
];
