import type { CalendarEvent, CalendarEventKind } from "./types";

export const EVENT_KINDS: Record<CalendarEventKind, { label: string; color: string }> = {
  reunion: { label: "Reunión", color: "#39D4E2" },
  fiesta: { label: "Fiesta", color: "#FF3D8E" },
  cumpleanos: { label: "Cumpleaños", color: "#FBBF24" },
  personal: { label: "Personal", color: "#A78BFA" },
  importante: { label: "Importante", color: "#F87171" },
  otro: { label: "Otro", color: "#94A3B8" },
};

export const EVENT_KIND_OPTIONS = Object.keys(EVENT_KINDS) as CalendarEventKind[];

/** Primero los de todo el día, luego por hora. */
export function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
  return (a.start_time ?? "").localeCompare(b.start_time ?? "") || a.created_at.localeCompare(b.created_at);
}

/** "14:30" → "2:30 p. m." */
export function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const suffix = h < 12 ? "a. m." : "p. m.";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${suffix}`;
}
