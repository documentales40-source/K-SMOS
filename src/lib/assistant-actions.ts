import { EVENT_KINDS } from "./calendar-events";
import type { Snapshot } from "./data/repository";
import { categoriesFor, formatMoney } from "./finance";
import { PRIORITY_LABELS } from "./tasks";
import type {
  AssistantActionStatus,
  CalendarEventKind,
  NewCalendarEvent,
  NewEvaluation,
  NewTask,
  NewTransaction,
  TaskPriority,
  TransactionType,
} from "./types";

/** Lenguaje del bloque de código con el que Gemini propone un cambio. */
export const ACTION_FENCE = "kosmos";
export const MAX_ACTIONS = 5;

export type AssistantAction =
  | { type: "create_event"; values: NewCalendarEvent }
  | { type: "update_event"; id: string; values: Partial<NewCalendarEvent> }
  | { type: "delete_event"; id: string }
  | { type: "create_task"; values: NewTask }
  | { type: "update_task"; id: string; values: Partial<NewTask> }
  | { type: "delete_task"; id: string }
  | { type: "create_transaction"; values: NewTransaction }
  | { type: "delete_transaction"; id: string }
  | { type: "create_evaluation"; values: NewEvaluation }
  | { type: "update_evaluation"; id: string; values: Partial<NewEvaluation> };

export type ActionType = AssistantAction["type"];
export type ActionEntity = "event" | "task" | "transaction" | "evaluation";

export const ACTION_INFO: Record<ActionType, { title: string; entity: ActionEntity; verb: "create" | "update" | "delete" }> = {
  create_event: { title: "Agregar evento", entity: "event", verb: "create" },
  update_event: { title: "Editar evento", entity: "event", verb: "update" },
  delete_event: { title: "Borrar evento", entity: "event", verb: "delete" },
  create_task: { title: "Agregar tarea", entity: "task", verb: "create" },
  update_task: { title: "Editar tarea", entity: "task", verb: "update" },
  delete_task: { title: "Borrar tarea", entity: "task", verb: "delete" },
  create_transaction: { title: "Registrar movimiento", entity: "transaction", verb: "create" },
  delete_transaction: { title: "Borrar movimiento", entity: "transaction", verb: "delete" },
  create_evaluation: { title: "Agregar evaluación", entity: "evaluation", verb: "create" },
  update_evaluation: { title: "Editar evaluación", entity: "evaluation", verb: "update" },
};

export const ENTITY_HREF: Record<ActionEntity, { href: string; label: string }> = {
  event: { href: "/calendario", label: "Ver en Calendario" },
  task: { href: "/tareas", label: "Ver en Tareas" },
  transaction: { href: "/finanzas", label: "Ver en Finanzas" },
  evaluation: { href: "/materias", label: "Ver en Materias" },
};

export type Segment = { kind: "text"; text: string } | { kind: "action"; index: number; raw: string } | { kind: "pending" };

const FENCE = new RegExp("```" + ACTION_FENCE + "[^\\n]*\\n([\\s\\S]*?)```", "g");
const OPEN_FENCE = new RegExp("```" + ACTION_FENCE + "(?![\\s\\S]*```)[\\s\\S]*$");

/** Separa la respuesta en texto y propuestas de cambio. Un bloque sin cerrar (aún llegando) se marca como pendiente. */
export function splitActions(content: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  let index = 0;
  for (const match of content.matchAll(FENCE)) {
    const before = content.slice(last, match.index);
    if (before.trim()) segments.push({ kind: "text", text: before });
    segments.push({ kind: "action", index: index++, raw: match[1].trim() });
    last = match.index + match[0].length;
  }
  const rest = content.slice(last);
  const open = rest.match(OPEN_FENCE);
  const text = open ? rest.slice(0, open.index) : rest;
  if (text.trim()) segments.push({ kind: "text", text });
  if (open) segments.push({ kind: "pending" });
  return segments;
}

export function countActions(content: string): number {
  return [...content.matchAll(FENCE)].length;
}

/** Nota para Gemini con lo que el usuario hizo con cada propuesta. */
export function actionStatusNote(content: string, status: Record<string, AssistantActionStatus> | null | undefined): string {
  const count = countActions(content);
  if (!count) return "";
  const labels = Array.from({ length: count }, (_, i) => {
    const s = status?.[String(i)];
    return `#${i + 1} ${s === "done" ? "confirmada y guardada" : s === "cancelled" ? "cancelada" : "sin confirmar"}`;
  });
  return `\n\n[Estado de las propuestas: ${labels.join(", ")}]`;
}

export interface PreviewRow {
  label: string;
  value: string;
  before?: string;
}

export type ParsedAction =
  | { ok: true; action: AssistantAction; title: string; entity: ActionEntity; rows: PreviewRow[] }
  | { ok: false; title: string; error: string };

class Invalid extends Error {}
const fail = (message: string): never => {
  throw new Invalid(message);
};

type Raw = Record<string, unknown>;

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/;

function isRecord(value: unknown): value is Raw {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(data: Raw, key: string, label: string, max: number, required: true): string;
function text(data: Raw, key: string, label: string, max: number, required?: false): string | null;
function text(data: Raw, key: string, label: string, max: number, required = false): string | null {
  const value = data[key];
  if (value === undefined || value === null || (typeof value === "string" && !value.trim())) {
    return required ? fail(`Falta ${label}.`) : null;
  }
  if (typeof value !== "string") return fail(`${label} no es válido.`);
  const trimmed = value.trim();
  if (trimmed.length > max) fail(`${label} pasa de ${max} caracteres.`);
  return trimmed;
}

function date(data: Raw, key: string, label: string, required: true): string;
function date(data: Raw, key: string, label: string, required?: false): string | null;
function date(data: Raw, key: string, label: string, required = false): string | null {
  const value = data[key];
  if (value === undefined || value === null || value === "") return required ? fail(`Falta ${label}.`) : null;
  if (typeof value !== "string" || !DATE.test(value)) return fail(`${label} no es una fecha válida.`);
  const [y, m, d] = value.split("-").map(Number);
  const parsed = new Date(Date.UTC(y, m - 1, d));
  if (parsed.getUTCFullYear() !== y || parsed.getUTCMonth() !== m - 1 || parsed.getUTCDate() !== d) fail(`${label} no es una fecha válida.`);
  return value;
}

function time(data: Raw): string | null {
  const value = data.start_time;
  if (value === undefined || value === null || value === "") return null;
  if (typeof value !== "string" || !TIME.test(value)) return fail("La hora no es válida (usa HH:MM).");
  return value.slice(0, 5);
}

function number(data: Raw, key: string, label: string, min: number, max: number, decimals: number): number | null {
  const raw = data[key];
  if (raw === undefined || raw === null || raw === "") return null;
  const value = typeof raw === "string" ? Number(raw.replace(",", ".")) : raw;
  if (typeof value !== "number" || !Number.isFinite(value)) return fail(`${label} no es un número.`);
  if (value < min || value > max) fail(`${label} debe estar entre ${min} y ${max}.`);
  const scaled = value * 10 ** decimals;
  if (Math.abs(Math.round(scaled) - scaled) > 1e-6) fail(`${label} admite como máximo ${decimals} decimales.`);
  return value;
}

function oneOf<T extends string>(data: Raw, key: string, label: string, options: readonly T[], fallback?: T): T {
  const value = data[key];
  if ((value === undefined || value === null || value === "") && fallback) return fallback;
  if (typeof value !== "string" || !options.includes(value as T)) return fail(`${label} no es válido.`);
  return value as T;
}

function pick<T extends object>(source: T, data: Raw): Partial<T> {
  const patch: Partial<T> = {};
  for (const key of Object.keys(source) as (keyof T)[]) if (key in data) patch[key] = source[key];
  return patch;
}

const KIND_OPTIONS = Object.keys(EVENT_KINDS) as CalendarEventKind[];
const PRIORITIES: TaskPriority[] = ["alta", "media", "baja"];
const TYPES: TransactionType[] = ["gasto", "ingreso"];

function formatDate(value: string | null | undefined): string {
  if (!value) return "Sin fecha";
  const [y, m, d] = value.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("es", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatTime(value: string | null | undefined): string {
  if (!value) return "Todo el día";
  const [h, m] = value.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "a. m." : "p. m."}`;
}

const grade = (value: number | null | undefined) => (value === null || value === undefined ? "Sin nota" : value.toFixed(2));
const orNone = (value: string | null | undefined) => value || "—";

export function parseAction(raw: string, data: Snapshot, today: string): ParsedAction {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, title: "Cambio propuesto", error: "La propuesta llegó incompleta. Pídele al asistente que la repita." };
  }
  const type = isRecord(json) ? json.action : undefined;
  if (typeof type !== "string" || !(type in ACTION_INFO)) {
    return { ok: false, title: "Cambio propuesto", error: "El asistente propuso una acción que la app no conoce." };
  }
  const actionType = type as ActionType;
  const info = ACTION_INFO[actionType];
  try {
    const body = json as Raw;
    const fields = isRecord(body.data) ? body.data : {};
    const id = typeof body.id === "string" ? body.id : "";
    const subjects = new Map(data.subjects.map((s) => [s.id, s]));
    const subjectName = (subjectId: string | null | undefined) => (subjectId ? subjects.get(subjectId)?.name ?? "—" : "Ninguna");
    const subjectField = (required: boolean) => {
      const value = fields.subject_id;
      if (value === undefined || value === null || value === "") return required ? fail("Falta la materia.") : null;
      if (typeof value !== "string" || !subjects.has(value)) return fail("La materia no existe en tus datos.");
      return value;
    };
    const find = <T extends { id: string }>(list: T[], label: string): T => list.find((x) => x.id === id) ?? fail(`No encontré ${label} en tus datos.`);
    const requirePatch = (patch: object) => {
      if (Object.keys(patch).length === 0) fail("La propuesta no indica qué cambiar.");
    };
    const done = (action: AssistantAction, rows: PreviewRow[]): ParsedAction => ({ ok: true, action, title: info.title, entity: info.entity, rows });

    switch (actionType) {
      case "create_event":
      case "update_event": {
        const existing = actionType === "update_event" ? find(data.calendarEvents, "ese evento") : null;
        const full: NewCalendarEvent = {
          title: "title" in fields || !existing ? text(fields, "title", "el nombre", 200, true) : existing.title,
          kind: "kind" in fields || !existing ? oneOf(fields, "kind", "El tipo", KIND_OPTIONS, "otro") : existing.kind,
          date: "date" in fields || !existing ? date(fields, "date", "la fecha", true) : existing.date,
          start_time: "start_time" in fields || !existing ? time(fields) : existing.start_time,
          location: "location" in fields || !existing ? text(fields, "location", "El lugar", 200) : existing.location,
          notes: "notes" in fields || !existing ? text(fields, "notes", "Las notas", 2000) : existing.notes,
        };
        const rows: [keyof NewCalendarEvent, string, (v: NewCalendarEvent) => string][] = [
          ["title", "Nombre", (v) => v.title],
          ["kind", "Tipo", (v) => EVENT_KINDS[v.kind].label],
          ["date", "Fecha", (v) => formatDate(v.date)],
          ["start_time", "Hora", (v) => formatTime(v.start_time)],
          ["location", "Lugar", (v) => orNone(v.location)],
          ["notes", "Notas", (v) => orNone(v.notes)],
        ];
        if (!existing) return done({ type: "create_event", values: full }, rows.filter(([k]) => k === "title" || k === "kind" || k === "date" || k === "start_time" || full[k]).map(([, label, show]) => ({ label, value: show(full) })));
        const patch = pick(full, fields);
        requirePatch(patch);
        const before: NewCalendarEvent = { ...existing, start_time: existing.start_time?.slice(0, 5) ?? null };
        return done(
          { type: "update_event", id, values: patch },
          [
            { label: "Evento", value: existing.title },
            ...rows.filter(([k]) => k in patch).map(([, label, show]) => ({ label, value: show(full), before: show(before) })),
          ],
        );
      }
      case "delete_event": {
        const event = find(data.calendarEvents, "ese evento");
        return done({ type: actionType, id }, [
          { label: "Evento", value: event.title },
          { label: "Fecha", value: formatDate(event.date) },
          { label: "Hora", value: formatTime(event.start_time) },
        ]);
      }
      case "create_task":
      case "update_task": {
        const existing = actionType === "update_task" ? find(data.tasks, "esa tarea") : null;
        const full: NewTask = {
          title: "title" in fields || !existing ? text(fields, "title", "el título", 200, true) : existing.title,
          description: "description" in fields || !existing ? text(fields, "description", "La descripción", 2000) : existing.description,
          due_date: "due_date" in fields || !existing ? date(fields, "due_date", "La fecha de entrega") : existing.due_date,
          priority: "priority" in fields || !existing ? oneOf(fields, "priority", "La prioridad", PRIORITIES, "media") : existing.priority,
          progress: "progress" in fields || !existing ? Math.round(number(fields, "progress", "El avance", 0, 100, 0) ?? 0) : existing.progress,
          subject_id: "subject_id" in fields || !existing ? subjectField(false) : existing.subject_id,
        };
        const rows: [keyof NewTask, string, (v: NewTask) => string][] = [
          ["title", "Tarea", (v) => v.title],
          ["subject_id", "Materia", (v) => subjectName(v.subject_id)],
          ["due_date", "Entrega", (v) => formatDate(v.due_date)],
          ["priority", "Prioridad", (v) => PRIORITY_LABELS[v.priority]],
          ["progress", "Avance", (v) => `${v.progress}%${v.progress === 100 ? " (completada)" : ""}`],
          ["description", "Descripción", (v) => orNone(v.description)],
        ];
        if (!existing) return done({ type: "create_task", values: full }, rows.filter(([k]) => k !== "description" || full.description).map(([, label, show]) => ({ label, value: show(full) })));
        const patch = pick(full, fields);
        requirePatch(patch);
        return done(
          { type: "update_task", id, values: patch },
          [
            ...(patch.title === undefined ? [{ label: "Tarea", value: existing.title }] : []),
            ...rows.filter(([k]) => k in patch).map(([, label, show]) => ({ label, value: show(full), before: show(existing) })),
          ],
        );
      }
      case "delete_task": {
        const task = find(data.tasks, "esa tarea");
        return done({ type: actionType, id }, [
          { label: "Tarea", value: task.title },
          { label: "Entrega", value: formatDate(task.due_date) },
        ]);
      }
      case "create_transaction": {
        const kind = oneOf(fields, "type", "El tipo", TYPES);
        const amount = number(fields, "amount", "El monto", 0.01, 99_999_999.99, 2) ?? fail("Falta el monto.");
        const category = text(fields, "category", "la categoría", 60, true);
        if (!categoriesFor(kind).includes(category)) fail(`"${category}" no es una categoría de ${kind === "gasto" ? "gastos" : "ingresos"}.`);
        const values: NewTransaction = {
          type: kind,
          amount,
          category,
          date: date(fields, "date", "La fecha") ?? today,
          description: text(fields, "description", "La descripción", 300),
        };
        return done({ type: actionType, values }, [
          { label: "Tipo", value: kind === "gasto" ? "Gasto" : "Ingreso" },
          { label: "Monto", value: formatMoney(amount) },
          { label: "Categoría", value: category },
          { label: "Fecha", value: formatDate(values.date) },
          ...(values.description ? [{ label: "Descripción", value: values.description }] : []),
        ]);
      }
      case "delete_transaction": {
        const t = find(data.transactions, "ese movimiento");
        return done({ type: actionType, id }, [
          { label: "Movimiento", value: `${t.type === "gasto" ? "Gasto" : "Ingreso"} de ${formatMoney(t.amount)}` },
          { label: "Categoría", value: t.category },
          { label: "Fecha", value: formatDate(t.date) },
          ...(t.description ? [{ label: "Descripción", value: t.description }] : []),
        ]);
      }
      case "create_evaluation":
      case "update_evaluation": {
        const existing = actionType === "update_evaluation" ? find(data.evaluations, "esa evaluación") : null;
        const full: NewEvaluation = {
          subject_id: "subject_id" in fields || !existing ? subjectField(true)! : existing.subject_id,
          name: "name" in fields || !existing ? text(fields, "name", "el nombre", 120, true) : existing.name,
          weight: "weight" in fields || !existing ? number(fields, "weight", "El porcentaje", 0.01, 100, 2) ?? fail("Falta el porcentaje.") : existing.weight,
          grade: "grade" in fields || !existing ? number(fields, "grade", "La nota", 0, 10, 2) : existing.grade,
          due_date: "due_date" in fields || !existing ? date(fields, "due_date", "La fecha") : existing.due_date,
        };
        const used = data.evaluations
          .filter((e) => e.subject_id === full.subject_id && e.id !== existing?.id)
          .reduce((sum, e) => sum + Number(e.weight), 0);
        const available = Math.round((100 - used) * 100) / 100;
        if (full.weight > available + 1e-9) fail(`El porcentaje no puede pasar de 100% en la materia. Disponible: ${available}%.`);
        const rows: [keyof NewEvaluation, string, (v: NewEvaluation) => string][] = [
          ["subject_id", "Materia", (v) => subjectName(v.subject_id)],
          ["name", "Evaluación", (v) => v.name],
          ["weight", "Porcentaje", (v) => `${v.weight}%`],
          ["grade", "Nota", (v) => grade(v.grade)],
          ["due_date", "Fecha", (v) => formatDate(v.due_date)],
        ];
        if (!existing) return done({ type: "create_evaluation", values: full }, rows.map(([, label, show]) => ({ label, value: show(full) })));
        const patch = pick(full, fields);
        requirePatch(patch);
        return done(
          { type: "update_evaluation", id, values: patch },
          [
            { label: "Evaluación", value: `${existing.name} · ${subjectName(existing.subject_id)}` },
            ...rows.filter(([k]) => k in patch).map(([, label, show]) => ({ label, value: show(full), before: show(existing) })),
          ],
        );
      }
    }
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, title: info.title, error: error.message };
    throw error;
  }
  return { ok: false, title: info.title, error: "El asistente propuso una acción que la app no conoce." };
}
