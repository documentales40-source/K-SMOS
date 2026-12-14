import { describe, expect, it } from "vitest";
import {
  INLINE_BUDGET_BYTES,
  attachmentsToSend,
  buildAssistantContext,
  parseAttachments,
  conversationTitle,
  geminiErrorMessage,
  systemPrompt,
  textFromGeminiEvent,
  toGeminiContents,
} from "./assistant";
import type { Snapshot } from "./data/repository";
import { geminiTools } from "./server/gemini";

const base = { user_id: "u", created_at: "2026-11-01T00:00:00Z" };

const snapshot = (overrides: Partial<Snapshot> = {}): Snapshot => ({
  cycles: [{ ...base, id: "c1", name: "Ciclo 2", is_active: true }],
  subjects: [{ ...base, id: "s1", cycle_id: "c1", name: "Cálculo I", code: "MAT1", color: "#fff", uv: 4, final_grade: null }],
  evaluations: [
    { ...base, id: "e1", subject_id: "s1", name: "Parcial 1", weight: 30, grade: 8, due_date: "2026-11-20" },
    { ...base, id: "e2", subject_id: "s1", name: "Parcial 2", weight: 30, grade: null, due_date: "2026-12-05" },
  ],
  tasks: [
    { ...base, id: "t1", subject_id: "s1", title: "Guía 3", description: null, due_date: "2026-12-03", priority: "alta", progress: 50, status: "en_progreso" },
    { ...base, id: "t2", subject_id: null, title: "Hecha", description: null, due_date: null, priority: "baja", progress: 100, status: "completada" },
  ],
  resources: [],
  transactions: [
    { ...base, id: "x1", type: "ingreso", amount: 100, category: "Trabajo / Mesada", description: null, date: "2026-12-01" },
    { ...base, id: "x2", type: "gasto", amount: 12.5, category: "Alimentación", description: "Almuerzo", date: "2026-12-02" },
  ],
  budgets: [{ ...base, id: "b1", category: "Alimentación", monthly_limit: 50, month: "2026-12" }],
  savingsGoals: [],
  academicTargets: [],
  goals: [],
  achievements: [],
  classSessions: [
    { ...base, id: "cl1", subject_id: "s1", weekday: 3, start_time: "10:00", end_time: "11:40", room: "3B" },
    { ...base, id: "cl0", subject_id: "s1", weekday: 1, start_time: "07:00", end_time: "08:40", room: null },
  ],
  calendarEvents: [
    { ...base, id: "ev1", title: "Cumple de Ana", kind: "cumpleanos", date: "2026-12-10", start_time: "18:00:00", location: "Casa", notes: null },
    { ...base, id: "ev2", title: "Viejo", kind: "otro", date: "2026-09-01", start_time: null, location: null, notes: null },
  ],
  ...overrides,
});

describe("buildAssistantContext", () => {
  const context = buildAssistantContext(snapshot(), "2026-12-02");

  it("incluye notas, promedios y CUM", () => {
    expect(context).toContain('Ciclo "Ciclo 2" (ACTIVO)');
    expect(context).toContain("Cálculo I (MAT1) [id:s1] · 4 UV · nota: 8.00");
    expect(context).toContain("Parcial 2 [id:e2]: 30% · nota sin nota · fecha 2026-12-05");
    expect(context).toContain("CUM (promedio global de carrera): 8.00");
  });

  it("incluye el horario ordenado por día y hora", () => {
    expect(context).toContain("## Horario semanal de clases (ciclo activo)\n- lunes 07:00-08:40: Cálculo I\n- miércoles 10:00-11:40: Cálculo I · aula 3B");
  });

  it("lista solo tareas pendientes y cuenta las completadas", () => {
    expect(context).toContain("Guía 3 [Cálculo I] [id:t1] · prioridad Alta · avance 50% · vence 2026-12-03");
    expect(context).toContain("Tareas completadas: 1.\n- (completada) Hecha [id:t2]");
    expect(context.split("Tareas completadas")[0]).not.toContain("Hecha");
  });

  it("incluye eventos recientes y futuros, no los viejos", () => {
    expect(context).toContain("2026-12-10: Cumpleaños: Cumple de Ana [id:ev1] a las 18:00 en Casa");
    expect(context).not.toContain("Viejo");
  });

  it("resume las finanzas del mes y los presupuestos", () => {
    expect(context).toContain("mes actual 2026-12");
    expect(context).toContain("Presupuesto Alimentación: gastado $12.50 de $50.00 (25%)");
    expect(context).toContain("Almuerzo");
  });

  it("funciona sin datos", () => {
    const empty = buildAssistantContext(
      snapshot({ cycles: [], subjects: [], evaluations: [], tasks: [], transactions: [], budgets: [], calendarEvents: [] }),
      "2026-12-02",
    );
    expect(empty).toContain("Sin ciclos registrados.");
    expect(empty).toContain("Sin metas.");
  });
});

describe("helpers", () => {
  it("crea títulos cortos", () => {
    expect(conversationTitle("  hola\n mundo ")).toBe("hola mundo");
    expect(conversationTitle("a".repeat(100))).toHaveLength(60);
    const emojiTitle = conversationTitle("a".repeat(58) + "😀".repeat(5));
    expect(emojiTitle).toBe("a".repeat(58) + "😀…");
    expect(emojiTitle.isWellFormed()).toBe(true);
  });

  it("convierte el historial al formato de Gemini", () => {
    expect(toGeminiContents([{ role: "user", content: "hola" }])).toEqual([{ role: "user", parts: [{ text: "hola" }] }]);
  });

  it("extrae el texto de los eventos SSE e ignora los pensamientos", () => {
    const event = JSON.stringify({ candidates: [{ content: { parts: [{ text: "x", thought: true }, { text: "Hola" }, { thoughtSignature: "z" }] } }] });
    expect(textFromGeminiEvent(event)).toBe("Hola");
    expect(textFromGeminiEvent("no json")).toBe("");
  });

  it("explica los errores de Gemini", () => {
    expect(geminiErrorMessage(429)).toMatch(/límite/);
    expect(geminiErrorMessage(503)).toMatch(/no está disponible/);
  });

  it("incluye la fecha y los datos en el prompt", () => {
    const prompt = systemPrompt("DATOS", "2026-12-02", "America/El_Salvador");
    expect(prompt).toContain("2026-12-02");
    expect(prompt).toContain("DATOS");
  });
});

describe("herramientas y adjuntos", () => {
  const file = (path: string, size = 1000) => ({ path, name: "foto.png", mime_type: "image/png", size });

  it("muestra el código ejecutado y su resultado, sin pensamientos", () => {
    const event = JSON.stringify({
      candidates: [
        {
          content: {
            parts: [
              { text: "secreto", thought: true },
              { executableCode: { language: "PYTHON", code: "print(2**10)\n" } },
              { codeExecutionResult: { outcome: "OUTCOME_OK", output: "1024\n" } },
              { text: "Listo" },
            ],
          },
        },
      ],
    });
    const text = textFromGeminiEvent(event);
    expect(text).toContain("```python\nprint(2**10)\n```");
    expect(text).toContain("**Resultado:**");
    expect(text).toContain("```text\n1024\n```");
    expect(text).not.toContain("secreto");
    expect(text.endsWith("Listo")).toBe(true);
  });

  it("valida rutas, tipos, tamaños y cantidad de adjuntos", () => {
    expect(parseAttachments(undefined, "u1")).toEqual([]);
    expect(parseAttachments([file("u1/a.png")], "u1")).toEqual([file("u1/a.png")]);
    expect(parseAttachments([file("u2/a.png")], "u1")).toBeNull();
    expect(parseAttachments([file("u1/../u2/a.png")], "u1")).toBeNull();
    expect(parseAttachments([file("u1/x-Guia...-parcial.pdf")], "u1")).toHaveLength(1);
    expect(parseAttachments([{ ...file("u1/a.exe"), mime_type: "application/x-msdownload" }], "u1")).toBeNull();
    expect(parseAttachments([file("u1/a.png", 11 * 1024 * 1024)], "u1")).toBeNull();
    expect(parseAttachments([1, 2, 3, 4].map((n) => file(`u1/${n}.png`)), "u1")).toBeNull();
    expect(parseAttachments("x", "u1")).toBeNull();
    const mb = 1024 * 1024;
    expect(parseAttachments([file("u1/a.pdf", 9 * mb), file("u1/b.pdf", 9 * mb)], "u1")).toBeNull();
  });

  it("reenvía primero los adjuntos más recientes sin pasar del presupuesto", () => {
    const mb = 1024 * 1024;
    const chosen = attachmentsToSend([
      { attachments: [file("u/viejo.png", 6 * mb)] },
      { attachments: [] },
      { attachments: [file("u/medio.pdf", 5 * mb)] },
      { attachments: [file("u/nuevo.png", 5 * mb)] },
    ]);
    expect([...chosen]).toEqual(["u/nuevo.png", "u/medio.pdf"]);
    expect(INLINE_BUDGET_BYTES).toBeLessThan(15 * mb);
  });

  it("pone los archivos antes del texto y avisa de los que ya no se reenvían", () => {
    const image = { inlineData: { mimeType: "image/png", data: "AAA" } };
    expect(
      toGeminiContents([
        { role: "user", content: "mira", files: [image] },
        { role: "user", content: "otro", skippedFiles: ["viejo.pdf"] },
      ]),
    ).toEqual([
      { role: "user", parts: [image, { text: "mira" }] },
      { role: "user", parts: [{ text: "otro\n\n[Archivos adjuntos antes, ya no disponibles: viejo.pdf]" }] },
    ]);
  });
});

describe("geminiTools", () => {
  it("quita la ejecución de código cuando hay un PDF en la conversación", () => {
    const pdf = { role: "user" as const, parts: [{ inlineData: { mimeType: "application/pdf", data: "AAA" } }, { text: "hola" }] };
    const image = { role: "user" as const, parts: [{ inlineData: { mimeType: "image/png", data: "AAA" } }, { text: "hola" }] };
    expect(geminiTools([image])).toEqual([{ url_context: {} }, { code_execution: {} }]);
    expect(geminiTools([pdf, image])).toEqual([{ url_context: {} }]);
  });
});
