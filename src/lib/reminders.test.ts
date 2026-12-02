import { describe, expect, it } from "vitest";
import { addDaysISO, buildReminder, isoDateInZone, safeTimeZone, type ReminderItem } from "./reminders";

const item = (kind: ReminderItem["kind"], title: string, due_date: string, subject: string | null = null): ReminderItem => ({
  kind,
  title,
  subject,
  due_date,
});

describe("reminders", () => {
  it("usa la fecha de la zona horaria del usuario", () => {
    // 03:00 UTC del 1 de diciembre todavía es 30 de noviembre en El Salvador (UTC-6).
    const date = new Date("2026-12-01T03:00:00Z");
    expect(isoDateInZone(date, "America/El_Salvador")).toBe("2026-11-30");
    expect(isoDateInZone(date, "UTC")).toBe("2026-12-01");
  });

  it("suma días cruzando meses y años", () => {
    expect(addDaysISO("2026-11-30", 1)).toBe("2026-12-01");
    expect(addDaysISO("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("ignora zonas horarias inválidas", () => {
    expect(safeTimeZone("Mars/Base")).toBe("America/El_Salvador");
    expect(safeTimeZone("Europe/Madrid")).toBe("Europe/Madrid");
  });

  it("no avisa si no hay nada para hoy o mañana", () => {
    expect(buildReminder([item("tarea", "Lejana", "2026-12-10")], "2026-11-30")).toBeNull();
  });

  it("resume hoy y mañana, primero las evaluaciones", () => {
    const message = buildReminder(
      [
        item("tarea", "Guía", "2026-12-01"),
        item("tarea", "Ensayo", "2026-11-30"),
        item("evaluacion", "Parcial 2", "2026-11-30", "Cálculo I"),
        item("tarea", "Otra semana", "2026-12-05"),
      ],
      "2026-11-30",
    );
    expect(message).toEqual({
      title: "KÓSMOS · 2 para hoy y 1 para mañana",
      body: "Hoy · Evaluación: Parcial 2 (Cálculo I)\nHoy · Tarea: Ensayo\nMañana · Tarea: Guía",
      url: "/calendario",
    });
  });

  it("abre Tareas si solo hay tareas y recorta la lista", () => {
    const tasks = Array.from({ length: 6 }, (_, i) => item("tarea", `T${i + 1}`, "2026-12-01"));
    const message = buildReminder(tasks, "2026-11-30")!;
    expect(message.title).toBe("KÓSMOS · 6 para mañana");
    expect(message.body.split("\n")).toHaveLength(5);
    expect(message.body).toContain("y 2 más");
    expect(message.url).toBe("/tareas");
  });

  it("incluye eventos después de las evaluaciones y abre el Calendario", () => {
    const message = buildReminder(
      [
        item("tarea", "Guía", "2026-11-30"),
        item("evento", "7:00 p. m. Fiesta de Ana", "2026-11-30", "Casa de Ana"),
        item("evaluacion", "Parcial", "2026-11-30"),
      ],
      "2026-11-30",
    )!;
    expect(message.body.split("\n")).toEqual([
      "Hoy · Evaluación: Parcial",
      "Hoy · Evento: 7:00 p. m. Fiesta de Ana (Casa de Ana)",
      "Hoy · Tarea: Guía",
    ]);
    expect(message.url).toBe("/calendario");
  });
});
