import { daysUntil } from "./dates";
import type { Task, TaskPriority, TaskStatus } from "./types";

export const PRIORITY_LABELS: Record<TaskPriority, string> = { alta: "Alta", media: "Media", baja: "Baja" };
export const PRIORITY_ORDER: Record<TaskPriority, number> = { alta: 0, media: 1, baja: 2 };
export const PROGRESS_STEPS = [0, 25, 50, 75, 100] as const;

/** 0% pendiente, 1-99% en progreso, 100% completada (igual que el trigger de la base de datos). */
export function statusForProgress(progress: number): TaskStatus {
  if (progress >= 100) return "completada";
  return progress > 0 ? "en_progreso" : "pendiente";
}

export function clampProgress(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/** Vencida (< 0), hoy (0) o null si no tiene fecha o ya está completada. */
export function taskDueDays(task: Task, now: Date = new Date()): number | null {
  if (!task.due_date || task.status === "completada") return null;
  return daysUntil(task.due_date, now);
}

export function isTaskUrgent(task: Task, now: Date = new Date()): boolean {
  const days = taskDueDays(task, now);
  return days !== null && days <= 0;
}

/** Abiertas primero; luego vencidas/hoy, fecha más cercana, prioridad y antigüedad. */
export function compareTasks(a: Task, b: Task, now: Date = new Date()): number {
  const doneA = a.status === "completada" ? 1 : 0;
  const doneB = b.status === "completada" ? 1 : 0;
  if (doneA !== doneB) return doneA - doneB;
  const urgentA = isTaskUrgent(a, now) ? 0 : 1;
  const urgentB = isTaskUrgent(b, now) ? 0 : 1;
  if (urgentA !== urgentB) return urgentA - urgentB;
  const dateCompare = (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999");
  if (dateCompare !== 0) return dateCompare;
  return PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority] || a.created_at.localeCompare(b.created_at);
}

/** Para "Hoy": tareas abiertas, vencidas/hoy primero, después alta prioridad y fecha más cercana. */
export function priorityTasks(tasks: Task[], limit: number, now: Date = new Date()): Task[] {
  return tasks
    .filter((task) => task.status !== "completada")
    .sort((a, b) => {
      const urgent = (isTaskUrgent(a, now) ? 0 : 1) - (isTaskUrgent(b, now) ? 0 : 1);
      if (urgent !== 0) return urgent;
      const priority = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
      if (priority !== 0) return priority;
      return compareTasks(a, b, now);
    })
    .slice(0, limit);
}
