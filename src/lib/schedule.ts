import type { ClassSession, Weekday } from "./types";

export const WEEKDAYS: Weekday[] = [1, 2, 3, 4, 5, 6, 7];
export const WEEKDAY_LABELS: Record<Weekday, string> = {
  1: "Lunes", 2: "Martes", 3: "Miércoles", 4: "Jueves", 5: "Viernes", 6: "Sábado", 7: "Domingo",
};
export const WEEKDAY_SHORT: Record<Weekday, string> = {
  1: "Lun", 2: "Mar", 3: "Mié", 4: "Jue", 5: "Vie", 6: "Sáb", 7: "Dom",
};

/** Día de la semana de una fecha local (1 = lunes … 7 = domingo). */
export function isoWeekday(date: Date): Weekday {
  return (((date.getDay() + 6) % 7) + 1) as Weekday;
}

/** "HH:MM" de una fecha local. */
export function clockTime(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function compareSessions(a: ClassSession, b: ClassSession): number {
  return a.weekday - b.weekday || a.start_time.localeCompare(b.start_time) || a.end_time.localeCompare(b.end_time);
}

export function sessionsOn(sessions: ClassSession[], weekday: Weekday): ClassSession[] {
  return sessions.filter((s) => s.weekday === weekday).sort(compareSessions);
}

export interface ScheduleStatus {
  /** Clase en curso ahora mismo. */
  current: ClassSession | null;
  /** Próxima clase; `daysAhead` = 0 si es hoy, 1 si es mañana… */
  next: { session: ClassSession; daysAhead: number } | null;
}

export function scheduleStatus(sessions: ClassSession[], now: Date): ScheduleStatus {
  const today = isoWeekday(now);
  const time = clockTime(now);
  const todays = sessionsOn(sessions, today);
  const current = todays.find((s) => s.start_time <= time && time < s.end_time) ?? null;
  const laterToday = todays.find((s) => s.start_time > time);
  if (laterToday) return { current, next: { session: laterToday, daysAhead: 0 } };
  for (let daysAhead = 1; daysAhead <= 7; daysAhead++) {
    const weekday = ((((today - 1) + daysAhead) % 7) + 1) as Weekday;
    const first = sessionsOn(sessions, weekday)[0];
    if (first) return { current, next: { session: first, daysAhead } };
  }
  return { current, next: null };
}

/** Clase del mismo día que se cruza con el horario dado (para avisar, no para bloquear). */
export function findOverlap(
  sessions: ClassSession[],
  candidate: Pick<ClassSession, "weekday" | "start_time" | "end_time">,
  excludeId?: string,
): ClassSession | null {
  return (
    sessions.find(
      (s) =>
        s.id !== excludeId &&
        s.weekday === candidate.weekday &&
        s.start_time < candidate.end_time &&
        candidate.start_time < s.end_time,
    ) ?? null
  );
}
