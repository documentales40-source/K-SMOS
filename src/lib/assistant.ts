import type { Snapshot } from "./data/repository";
import { EVENT_KINDS } from "./calendar-events";
import { budgetUsage, currentMonth, expensesByCategory, formatMoney, goalPercent, monthSummary, monthlyTrend } from "./finance";
import { GOAL_KINDS, academicGoalState, withGoalProgress } from "./goals";
import { careerSummary, cycleSummary, formatGrade, subjectGrade } from "./grades";
import { addDaysISO } from "./reminders";
import { PRIORITY_LABELS } from "./tasks";
import type { AssistantMessage, Evaluation } from "./types";

export const MAX_USER_MESSAGE = 8000;
export const HISTORY_LIMIT = 40;
export const TITLE_LENGTH = 60;

export function conversationTitle(message: string): string {
  const chars = Array.from(message.replace(/\s+/g, " ").trim());
  return chars.length > TITLE_LENGTH ? `${chars.slice(0, TITLE_LENGTH - 1).join("").trimEnd()}…` : chars.join("") || "Conversación";
}

const grade = (value: number | null) => (value === null ? "sin nota" : formatGrade(value));

function groupBy<T>(items: T[], key: (item: T) => string): Map<string, T[]> {
  const map = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    map.set(k, [...(map.get(k) ?? []), item]);
  }
  return map;
}

/** Resumen en texto de todos los datos del usuario para dárselo a Gemini como contexto. */
export function buildAssistantContext(data: Snapshot, today: string): string {
  const lines: string[] = [];
  const evaluationsBySubject = groupBy(data.evaluations, (e) => e.subject_id);
  const subjectsById = new Map(data.subjects.map((s) => [s.id, s]));
  const cyclesById = new Map(data.cycles.map((c) => [c.id, c]));

  // Académico
  lines.push("## Académico");
  const career = careerSummary(data.subjects, evaluationsBySubject);
  lines.push(`CUM (promedio global de carrera): ${grade(career.average)} · UV aprobadas: ${career.approvedUV} · UV con nota: ${career.totalUV}`);
  if (data.cycles.length === 0) lines.push("Sin ciclos registrados.");
  const cycles = [...data.cycles].sort((a, b) => Number(b.is_active) - Number(a.is_active) || a.created_at.localeCompare(b.created_at));
  for (const cycle of cycles) {
    const subjects = data.subjects.filter((s) => s.cycle_id === cycle.id);
    const summary = cycleSummary(subjects, evaluationsBySubject);
    lines.push(`\n### Ciclo "${cycle.name}"${cycle.is_active ? " (ACTIVO)" : ""} · promedio ponderado por UV: ${grade(summary.average)}`);
    for (const subject of subjects) {
      const evaluations = evaluationsBySubject.get(subject.id) ?? [];
      const final = subjectGrade(subject, evaluations);
      lines.push(`- ${subject.name}${subject.code ? ` (${subject.code})` : ""} · ${subject.uv} UV · nota: ${grade(final)}${subject.final_grade !== null ? " (final registrada)" : ""}`);
      for (const ev of evaluations.sort(compareEvaluations)) {
        lines.push(`  - ${ev.name}: ${ev.weight}% · nota ${grade(ev.grade)}${ev.due_date ? ` · fecha ${ev.due_date}` : ""}`);
      }
    }
  }
  lines.push("Escala de notas 0-10, se aprueba con 6.00. Promedio de materia = Σ(nota × %)/Σ% de las actividades con nota.");

  // Tareas
  lines.push("\n## Tareas pendientes");
  const open = data.tasks.filter((t) => t.status !== "completada");
  if (open.length === 0) lines.push("Ninguna.");
  for (const task of open.sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")).slice(0, 60)) {
    const subject = task.subject_id ? subjectsById.get(task.subject_id)?.name : null;
    lines.push(`- ${task.title}${subject ? ` [${subject}]` : ""} · prioridad ${PRIORITY_LABELS[task.priority]} · avance ${task.progress}%${task.due_date ? ` · vence ${task.due_date}` : ""}${task.description ? ` · ${clip(task.description, 200)}` : ""}`);
  }
  lines.push(`Tareas completadas: ${data.tasks.length - open.length}.`);

  // Calendario
  lines.push("\n## Calendario (desde hace 30 días)");
  const since = addDaysISO(today, -30);
  const entries = [
    ...data.evaluations
      .filter((e) => e.due_date && e.due_date >= since)
      .map((e) => ({ date: e.due_date!, text: `Evaluación: ${e.name} (${subjectsById.get(e.subject_id)?.name ?? "materia"}) · nota ${grade(e.grade)}` })),
    ...data.calendarEvents
      .filter((e) => e.date >= since)
      .map((e) => ({
        date: e.date,
        text: `${EVENT_KINDS[e.kind].label}: ${e.title}${e.start_time ? ` a las ${e.start_time.slice(0, 5)}` : " (todo el día)"}${e.location ? ` en ${e.location}` : ""}${e.notes ? ` · ${clip(e.notes, 200)}` : ""}`,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  if (entries.length === 0) lines.push("Sin fechas.");
  for (const entry of entries.slice(0, 80)) lines.push(`- ${entry.date}: ${entry.text}`);

  // Finanzas
  const month = today.slice(0, 7) || currentMonth();
  const summary = monthSummary(data.transactions, data.budgets, month);
  lines.push(`\n## Finanzas (USD) · mes actual ${month}`);
  lines.push(`Ingresos ${formatMoney(summary.income)} · gastos ${formatMoney(summary.expense)} · neto ${formatMoney(summary.net)} · saldo acumulado ${formatMoney(summary.balance)}`);
  const categories = expensesByCategory(data.transactions, month);
  if (categories.length) lines.push(`Gastos por categoría: ${categories.map((c) => `${c.category} ${formatMoney(c.amount)}`).join(", ")}`);
  for (const usage of budgetUsage(data.budgets, data.transactions, month)) {
    lines.push(`- Presupuesto ${usage.budget.category}: gastado ${formatMoney(usage.spent)} de ${formatMoney(usage.budget.monthly_limit)} (${Math.round(usage.percent)}%)`);
  }
  lines.push(`Últimos 6 meses: ${monthlyTrend(data.transactions, month).map((m) => `${m.month} ingresos ${formatMoney(m.income)} / gastos ${formatMoney(m.expense)}`).join("; ")}`);
  const recent = [...data.transactions].sort((a, b) => b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)).slice(0, 60);
  if (recent.length) lines.push("Movimientos recientes:");
  for (const t of recent) lines.push(`- ${t.date} ${t.type} ${formatMoney(t.amount)} · ${t.category}${t.description ? ` · ${clip(t.description, 100)}` : ""}`);
  for (const goal of data.savingsGoals) {
    lines.push(`- Meta de ahorro "${goal.title}": ${formatMoney(goal.current_amount)} de ${formatMoney(goal.target_amount)} (${Math.round(goalPercent(goal))}%)${goal.deadline ? ` · fecha límite ${goal.deadline}` : ""}`);
  }

  // Metas y logros
  lines.push("\n## Metas");
  if (data.goals.length === 0) lines.push("Sin metas.");
  for (const goal of data.goals) {
    if (goal.kind === "personal") {
      const g = withGoalProgress(goal);
      const steps = goal.milestones.length ? ` · sub-pasos: ${goal.milestones.map((m) => `${m.done ? "✔" : "○"} ${m.title}`).join(", ")}` : "";
      lines.push(`- ${goal.title} (personal) · avance ${g.progress}% · ${g.status === "completada" ? "cumplida" : "en progreso"}${goal.target_date ? ` · fecha ${goal.target_date}` : ""}${steps}`);
    } else {
      const state = academicGoalState(goal, data);
      const where = goal.cycle_id ? cyclesById.get(goal.cycle_id)?.name : goal.evaluation_id ? evaluationName(data.evaluations, goal.evaluation_id) : null;
      lines.push(`- ${goal.title} (${GOAL_KINDS[goal.kind]}${where ? `: ${where}` : ""}) · meta ${grade(goal.target_value)} · actual ${grade(state.current)} · ${state.status === "completada" ? "cumplida" : "en progreso"}`);
    }
  }
  if (data.achievements.length) {
    lines.push("\n## Logros y certificados");
    for (const a of data.achievements) lines.push(`- ${a.title}${a.issuer ? ` · ${a.issuer}` : ""}${a.issue_date ? ` · ${a.issue_date}` : ""}`);
  }
  if (data.resources.length) {
    lines.push("\n## Banco de recursos (solo títulos)");
    for (const r of data.resources.slice(0, 80)) {
      const subject = r.subject_id ? subjectsById.get(r.subject_id)?.name : null;
      lines.push(`- ${r.title}${subject ? ` [${subject}]` : ""}${r.tags.length ? ` · etiquetas: ${r.tags.join(", ")}` : ""}`);
    }
  }
  return lines.join("\n");
}

function compareEvaluations(a: Evaluation, b: Evaluation) {
  return (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.created_at.localeCompare(b.created_at);
}

function evaluationName(evaluations: Evaluation[], id: string) {
  return evaluations.find((e) => e.id === id)?.name ?? null;
}

function clip(text: string, max: number) {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

export function systemPrompt(context: string, today: string, timeZone: string): string {
  return [
    "Eres el asistente personal de KÓSMOS, la app de organización universitaria y financiera de un estudiante universitario de El Salvador.",
    "Responde siempre en español, de forma clara, cálida y concisa. Usa Markdown (listas, negritas, tablas) cuando ayude a leer.",
    "Tienes acceso de solo lectura a sus datos de la app (abajo). Úsalos para responder preguntas sobre notas, promedios, CUM, tareas, calendario, gastos y metas.",
    "Cuando calcules notas necesarias, muestra el cálculo brevemente. Si un dato no aparece, dilo en lugar de inventarlo.",
    "No uses LaTeX ni signos $ para fórmulas: escríbelas en texto normal, por ejemplo (6.00 − 2.50) ÷ 0.50 = 7.00.",
    "No puedes modificar datos de la app: si te pide crear o cambiar algo, explícale dónde hacerlo en la app.",
    "También puedes ayudar con cualquier tema general: explicar materias, resolver ejercicios, redactar o planificar estudio.",
    `Fecha de hoy: ${today} (zona horaria ${timeZone}).`,
    "",
    "# Datos del usuario",
    context,
  ].join("\n");
}

export interface GeminiContent {
  role: "user" | "model";
  parts: { text: string }[];
}

export function toGeminiContents(history: Pick<AssistantMessage, "role" | "content">[]): GeminiContent[] {
  return history.map((m) => ({ role: m.role, parts: [{ text: m.content }] }));
}

/** Extrae el texto de un evento SSE de `streamGenerateContent?alt=sse`. */
export function textFromGeminiEvent(data: string): string {
  try {
    const parsed = JSON.parse(data) as { candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[] };
    return (parsed.candidates?.[0]?.content?.parts ?? [])
      .filter((p) => !p.thought && typeof p.text === "string")
      .map((p) => p.text)
      .join("");
  } catch {
    return "";
  }
}

export function geminiErrorMessage(status: number): string {
  if (status === 429) return "Llegaste al límite de uso de Gemini por ahora. Espera un rato e inténtalo de nuevo.";
  if (status === 400 || status === 403) return "Google rechazó la solicitud. Revisa que la clave de Gemini sea válida.";
  if (status >= 500) return "Gemini no está disponible en este momento. Inténtalo de nuevo en unos minutos.";
  return "No se pudo obtener respuesta de Gemini.";
}
