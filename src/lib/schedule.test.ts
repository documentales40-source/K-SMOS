import { describe, expect, it } from "vitest";
import { findOverlap, isoWeekday, scheduleStatus, sessionsOn } from "./schedule";
import type { ClassSession, Weekday } from "./types";

const session = (id: string, weekday: Weekday, start_time: string, end_time: string): ClassSession => ({
  id, user_id: "u", subject_id: "s", weekday, start_time, end_time, room: null, created_at: "",
});

// 2026-12-14 es lunes.
const at = (day: number, time: string) => {
  const [h, m] = time.split(":").map(Number);
  return new Date(2026, 11, day, h, m);
};

const week = [
  session("calc", 1, "07:00", "08:40"),
  session("fis", 1, "10:00", "11:40"),
  session("prog", 3, "13:00", "14:40"),
];

describe("isoWeekday", () => {
  it("usa 1 = lunes y 7 = domingo", () => {
    expect(isoWeekday(at(14, "09:00"))).toBe(1);
    expect(isoWeekday(at(20, "09:00"))).toBe(7);
  });
});

describe("sessionsOn", () => {
  it("ordena por hora", () => {
    expect(sessionsOn([week[1], week[0], week[2]], 1).map((s) => s.id)).toEqual(["calc", "fis"]);
  });
});

describe("scheduleStatus", () => {
  it("muestra la clase en curso y la siguiente del día", () => {
    const status = scheduleStatus(week, at(14, "07:30"));
    expect(status.current?.id).toBe("calc");
    expect(status.next).toEqual({ session: week[1], daysAhead: 0 });
  });

  it("la hora de fin ya no cuenta como en curso", () => {
    expect(scheduleStatus(week, at(14, "08:40")).current).toBeNull();
  });

  it("busca en los días siguientes cuando ya no hay clases hoy", () => {
    expect(scheduleStatus(week, at(14, "12:00")).next).toEqual({ session: week[2], daysAhead: 2 });
    // Miércoles por la tarde → lunes siguiente.
    expect(scheduleStatus(week, at(16, "15:00")).next).toEqual({ session: week[0], daysAhead: 5 });
  });

  it("si solo hay una clase a la semana y ya pasó, la siguiente es en 7 días", () => {
    expect(scheduleStatus([week[2]], at(16, "15:00")).next?.daysAhead).toBe(7);
  });

  it("sin clases", () => {
    expect(scheduleStatus([], at(14, "07:30"))).toEqual({ current: null, next: null });
  });
});

describe("findOverlap", () => {
  it("detecta cruces del mismo día", () => {
    expect(findOverlap(week, { weekday: 1, start_time: "08:00", end_time: "09:00" })?.id).toBe("calc");
    expect(findOverlap(week, { weekday: 1, start_time: "08:40", end_time: "10:00" })).toBeNull();
    expect(findOverlap(week, { weekday: 2, start_time: "07:00", end_time: "08:00" })).toBeNull();
  });

  it("ignora la clase que se está editando", () => {
    expect(findOverlap(week, { weekday: 1, start_time: "07:10", end_time: "08:40" }, "calc")).toBeNull();
  });
});
