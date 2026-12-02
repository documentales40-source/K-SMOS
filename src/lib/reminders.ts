export const DEFAULT_TIMEZONE = "America/El_Salvador";

export type ReminderItem = {
  kind: "evaluacion" | "evento" | "tarea";
  title: string;
  subject: string | null;
  due_date: string;
};

export type ReminderMessage = { title: string; body: string; url: string };

const MAX_LINES = 4;
const KIND_ORDER: Record<ReminderItem["kind"], number> = { evaluacion: 0, evento: 1, tarea: 2 };
const KIND_LABEL: Record<ReminderItem["kind"], string> = { evaluacion: "Evaluación", evento: "Evento", tarea: "Tarea" };

/** Fecha YYYY-MM-DD en la zona horaria indicada. */
export function isoDateInZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function addDaysISO(iso: string, days: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function safeTimeZone(timeZone: string | null | undefined): string {
  if (timeZone) {
    try {
      new Intl.DateTimeFormat("en", { timeZone });
      return timeZone;
    } catch {
      // Zona inválida: se usa la predeterminada.
    }
  }
  return DEFAULT_TIMEZONE;
}

/** Resumen de lo que vence hoy y mañana; `null` si no hay nada. */
export function buildReminder(items: ReminderItem[], today: string): ReminderMessage | null {
  const tomorrow = addDaysISO(today, 1);
  const relevant = items
    .filter((item) => item.due_date === today || item.due_date === tomorrow)
    .sort((a, b) => a.due_date.localeCompare(b.due_date) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind]);
  if (relevant.length === 0) return null;

  const todayCount = relevant.filter((item) => item.due_date === today).length;
  const tomorrowCount = relevant.length - todayCount;
  const counts = [todayCount && `${todayCount} para hoy`, tomorrowCount && `${tomorrowCount} para mañana`].filter(Boolean);

  const lines = relevant.slice(0, MAX_LINES).map((item) => {
    const when = item.due_date === today ? "Hoy" : "Mañana";
    const what = KIND_LABEL[item.kind];
    return `${when} · ${what}: ${item.title}${item.subject ? ` (${item.subject})` : ""}`;
  });
  if (relevant.length > MAX_LINES) lines.push(`y ${relevant.length - MAX_LINES} más`);

  return {
    title: `KÓSMOS · ${counts.join(" y ")}`,
    body: lines.join("\n"),
    url: relevant.some((item) => item.kind !== "tarea") ? "/calendario" : "/tareas",
  };
}
