import { describe, expect, it } from "vitest";
import { compareEvents, formatTime } from "./calendar-events";
import type { CalendarEvent } from "./types";

const ev = (start_time: string | null, created_at: string) =>
  ({ id: created_at, start_time, created_at }) as CalendarEvent;

describe("calendar events", () => {
  it("formatea la hora en 12 horas", () => {
    expect(formatTime("00:05")).toBe("12:05 a. m.");
    expect(formatTime("12:00")).toBe("12:00 p. m.");
    expect(formatTime("19:30")).toBe("7:30 p. m.");
  });

  it("ordena primero los de todo el día y luego por hora", () => {
    const sorted = [ev("18:00", "a"), ev(null, "b"), ev("09:00", "c")].sort(compareEvents);
    expect(sorted.map((e) => e.id)).toEqual(["b", "c", "a"]);
  });
});
