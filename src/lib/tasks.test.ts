import { describe, expect, it } from "vitest";
import { clampProgress, compareTasks, isTaskUrgent, priorityTasks, statusForProgress } from "./tasks";
import type { Task } from "./types";

const NOW = new Date(2026, 10, 27, 10);

const task = (overrides: Partial<Task>): Task => ({
  id: "t",
  user_id: "u",
  subject_id: null,
  title: "Tarea",
  description: null,
  due_date: null,
  priority: "media",
  progress: 0,
  status: "pendiente",
  created_at: "2026-11-01T00:00:00Z",
  ...overrides,
});

describe("statusForProgress", () => {
  it("deriva el estado del avance", () => {
    expect(statusForProgress(0)).toBe("pendiente");
    expect(statusForProgress(25)).toBe("en_progreso");
    expect(statusForProgress(99)).toBe("en_progreso");
    expect(statusForProgress(100)).toBe("completada");
  });

  it("limita el avance a 0-100 entero", () => {
    expect(clampProgress(-5)).toBe(0);
    expect(clampProgress(42.6)).toBe(43);
    expect(clampProgress(140)).toBe(100);
  });
});

describe("urgencia y orden", () => {
  it("vencidas y de hoy son urgentes; completadas nunca", () => {
    expect(isTaskUrgent(task({ due_date: "2026-11-27" }), NOW)).toBe(true);
    expect(isTaskUrgent(task({ due_date: "2026-11-20" }), NOW)).toBe(true);
    expect(isTaskUrgent(task({ due_date: "2026-11-28" }), NOW)).toBe(false);
    expect(isTaskUrgent(task({ due_date: "2026-11-20", status: "completada", progress: 100 }), NOW)).toBe(false);
  });

  it("ordena abiertas por urgencia y fecha, completadas al final", () => {
    const list = [
      task({ id: "done", status: "completada", progress: 100, due_date: "2026-11-01" }),
      task({ id: "later", due_date: "2026-12-10" }),
      task({ id: "nodate" }),
      task({ id: "today", due_date: "2026-11-27" }),
      task({ id: "soon", due_date: "2026-11-29" }),
    ];
    expect(list.sort((a, b) => compareTasks(a, b, NOW)).map((t) => t.id)).toEqual([
      "today", "soon", "later", "nodate", "done",
    ]);
  });

  it("prioritarias: urgentes, luego alta prioridad", () => {
    const list = [
      task({ id: "media-soon", due_date: "2026-11-28" }),
      task({ id: "alta-later", priority: "alta", due_date: "2026-12-20" }),
      task({ id: "baja-overdue", priority: "baja", due_date: "2026-11-25" }),
      task({ id: "done", priority: "alta", status: "completada", progress: 100 }),
    ];
    expect(priorityTasks(list, 5, NOW).map((t) => t.id)).toEqual(["baja-overdue", "alta-later", "media-soon"]);
  });
});
