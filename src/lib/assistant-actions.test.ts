import { describe, expect, it } from "vitest";
import { actionStatusNote, countActions, parseAction, splitActions } from "./assistant-actions";
import type { Snapshot } from "./data/repository";

const TODAY = "2026-12-13";

const snapshot = {
  cycles: [],
  subjects: [{ id: "s1", user_id: "u", cycle_id: "c", name: "Cálculo I", code: null, color: "#fff", uv: 4, final_grade: null, created_at: "" }],
  evaluations: [
    { id: "e1", user_id: "u", subject_id: "s1", name: "Parcial 1", weight: 40, grade: null, due_date: "2026-12-20", created_at: "" },
    { id: "e2", user_id: "u", subject_id: "s1", name: "Parcial 2", weight: 40, grade: null, due_date: null, created_at: "" },
  ],
  tasks: [
    { id: "t1", user_id: "u", subject_id: null, title: "Leer capítulo 3", description: null, due_date: null, priority: "media", progress: 0, status: "pendiente", created_at: "" },
  ],
  resources: [],
  transactions: [
    { id: "x1", user_id: "u", type: "gasto", amount: 3.5, category: "Alimentación", description: "Pupusas", date: "2026-12-12", created_at: "" },
  ],
  budgets: [],
  savingsGoals: [],
  academicTargets: [],
  goals: [],
  achievements: [],
  classSessions: [],
  calendarEvents: [
    { id: "ev1", user_id: "u", title: "Reunión de grupo", kind: "reunion", date: "2026-12-18", start_time: "15:00:00", location: null, notes: null, created_at: "" },
  ],
} as Snapshot;

const parse = (value: object | string) => parseAction(typeof value === "string" ? value : JSON.stringify(value), snapshot, TODAY);

describe("splitActions", () => {
  it("separa texto y bloques de cambio", () => {
    const content = 'Te propongo esto:\n\n```kosmos\n{"action":"delete_task","id":"t1"}\n```\n\nY esto:\n```kosmos\n{"action":"delete_event","id":"ev1"}\n```';
    const segments = splitActions(content);
    expect(segments.map((s) => s.kind)).toEqual(["text", "action", "text", "action"]);
    expect(segments[1]).toEqual({ kind: "action", index: 0, raw: '{"action":"delete_task","id":"t1"}' });
    expect(segments[3]).toMatchObject({ kind: "action", index: 1 });
    expect(countActions(content)).toBe(2);
  });

  it("marca como pendiente un bloque que todavía no termina de llegar", () => {
    expect(splitActions('Listo:\n```kosmos\n{"action":"crea').map((s) => s.kind)).toEqual(["text", "pending"]);
  });

  it("deja intactos los bloques de código normales", () => {
    expect(splitActions("```python\nprint(1)\n```")).toEqual([{ kind: "text", text: "```python\nprint(1)\n```" }]);
  });
});

describe("actionStatusNote", () => {
  it("resume qué propuestas se confirmaron", () => {
    const content = '```kosmos\n{}\n```\n```kosmos\n{}\n```\n```kosmos\n{}\n```';
    expect(actionStatusNote(content, { "0": "done", "2": "cancelled" })).toContain("#1 confirmada y guardada, #2 sin confirmar, #3 cancelada");
    expect(actionStatusNote("sin cambios", {})).toBe("");
  });
});

describe("parseAction", () => {
  it("crea un evento con valores por defecto", () => {
    const result = parse({ action: "create_event", data: { title: " Fiesta de Ana ", kind: "fiesta", date: "2026-12-19", start_time: "19:30" } });
    expect(result.ok && result.action).toEqual({
      type: "create_event",
      values: { title: "Fiesta de Ana", kind: "fiesta", date: "2026-12-19", start_time: "19:30", location: null, notes: null },
    });
    expect(result.ok && result.rows.find((r) => r.label === "Hora")?.value).toBe("7:30 p. m.");
  });

  it("exige fecha y valida hora y tipo", () => {
    expect(parse({ action: "create_event", data: { title: "Cita" } })).toMatchObject({ ok: false, error: "Falta la fecha." });
    expect(parse({ action: "create_event", data: { title: "Cita", date: "2026-02-30" } })).toMatchObject({ ok: false });
    expect(parse({ action: "create_event", data: { title: "Cita", date: "2026-12-19", start_time: "25:00" } })).toMatchObject({ ok: false });
    expect(parse({ action: "create_event", data: { title: "Cita", date: "2026-12-19", kind: "concierto" } })).toMatchObject({ ok: false });
  });

  it("edita solo los campos indicados y muestra el antes y el después", () => {
    const result = parse({ action: "update_event", id: "ev1", data: { start_time: "16:00" } });
    expect(result.ok && result.action).toEqual({ type: "update_event", id: "ev1", values: { start_time: "16:00" } });
    expect(result.ok && result.rows).toContainEqual({ label: "Hora", value: "4:00 p. m.", before: "3:00 p. m." });
  });

  it("rechaza ids que no son del usuario y cambios vacíos", () => {
    expect(parse({ action: "delete_event", id: "otro" })).toMatchObject({ ok: false, error: "No encontré ese evento en tus datos." });
    expect(parse({ action: "update_task", id: "t1", data: {} })).toMatchObject({ ok: false });
  });

  it("crea tareas y marca avance", () => {
    expect(parse({ action: "create_task", data: { title: "Guía 4", subject_id: "s1", due_date: "2026-12-15" } })).toMatchObject({
      ok: true,
      action: { values: { title: "Guía 4", priority: "media", progress: 0, subject_id: "s1", description: null } },
    });
    expect(parse({ action: "update_task", id: "t1", data: { progress: 100 } })).toMatchObject({
      ok: true,
      action: { type: "update_task", id: "t1", values: { progress: 100 } },
    });
    expect(parse({ action: "create_task", data: { title: "X", subject_id: "ajena" } })).toMatchObject({ ok: false });
    expect(parse({ action: "update_task", id: "t1", data: { progress: 150 } })).toMatchObject({ ok: false });
  });

  it("registra gastos con categoría válida y la fecha de hoy por defecto", () => {
    expect(parse({ action: "create_transaction", data: { type: "gasto", amount: 2.75, category: "Transporte" } })).toMatchObject({
      ok: true,
      action: { values: { type: "gasto", amount: 2.75, category: "Transporte", date: TODAY, description: null } },
    });
    expect(parse({ action: "create_transaction", data: { type: "gasto", amount: 2.755, category: "Transporte" } })).toMatchObject({ ok: false });
    expect(parse({ action: "create_transaction", data: { type: "ingreso", amount: 5, category: "Ocio" } })).toMatchObject({ ok: false });
    expect(parse({ action: "create_transaction", data: { type: "gasto", amount: -1, category: "Ocio" } })).toMatchObject({ ok: false });
  });

  it("no deja pasar de 100% en una materia", () => {
    expect(parse({ action: "create_evaluation", data: { subject_id: "s1", name: "Final", weight: 20 } })).toMatchObject({ ok: true });
    expect(parse({ action: "create_evaluation", data: { subject_id: "s1", name: "Final", weight: 25 } })).toMatchObject({
      ok: false,
      error: "El porcentaje no puede pasar de 100% en la materia. Disponible: 20%.",
    });
    expect(parse({ action: "update_evaluation", id: "e1", data: { weight: 60 } })).toMatchObject({ ok: true });
  });

  it("registra una nota", () => {
    expect(parse({ action: "update_evaluation", id: "e1", data: { grade: 9.2 } })).toMatchObject({ ok: true, action: { values: { grade: 9.2 } } });
    expect(parse({ action: "update_evaluation", id: "e1", data: { grade: 9.255 } })).toMatchObject({ ok: false });
    const result = parse({ action: "update_evaluation", id: "e1", data: { grade: 8.5 } });
    expect(result.ok && result.action).toEqual({ type: "update_evaluation", id: "e1", values: { grade: 8.5 } });
    expect(result.ok && result.rows).toContainEqual({ label: "Nota", value: "8.50", before: "Sin nota" });
    expect(parse({ action: "update_evaluation", id: "e1", data: { grade: 11 } })).toMatchObject({ ok: false });
  });

  it("rechaza JSON roto y acciones desconocidas", () => {
    expect(parse('{"action":')).toMatchObject({ ok: false });
    expect(parse({ action: "drop_table" })).toMatchObject({ ok: false, error: "El asistente propuso una acción que la app no conoce." });
  });
});
