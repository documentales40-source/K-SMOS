import type { Snapshot } from "./data/repository";
import { WEEKDAY_LABELS, compareSessions } from "./schedule";
import { EVENT_KINDS } from "./calendar-events";
import { ACTION_FENCE, MAX_ACTIONS } from "./assistant-actions";
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, budgetUsage, currentMonth, expensesByCategory, formatMoney, goalPercent, monthSummary, monthlyTrend } from "./finance";
import { GOAL_KINDS, academicGoalState, withGoalProgress } from "./goals";
import { careerSummary, cycleSummary, formatGrade, subjectGrade } from "./grades";
import { addDaysISO } from "./reminders";
import { PRIORITY_LABELS } from "./tasks";
import type { AssistantAttachment, AssistantMessage, Evaluation } from "./types";

export const MAX_USER_MESSAGE = 8000;
export const HISTORY_LIMIT = 40;
export const TITLE_LENGTH = 60;

export const ASSISTANT_BUCKET = "assistant";
export const ASSISTANT_FILE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/heic", "image/heif", "application/pdf"];
export const MAX_ATTACHMENTS = 3;
export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
// Gemini acepta hasta 20 MB por solicitud y los archivos van en base64 (+33%).
export const INLINE_BUDGET_BYTES = 14 * 1024 * 1024;
export const ATTACHMENT_ONLY_MESSAGE = "Revisa el archivo adjunto.";

/** Valida los adjuntos que manda el navegador: solo rutas propias, tipos y tamaños permitidos. */
export function parseAttachments(value: unknown, userId: string): AssistantAttachment[] | null {
  if (value == null) return [];
  if (!Array.isArray(value) || value.length > MAX_ATTACHMENTS) return null;
  const result: AssistantAttachment[] = [];
  for (const item of value) {
    const { path, name, mime_type, size } = (item ?? {}) as Record<string, unknown>;
    if (
      typeof path !== "string" ||
      !path.startsWith(`${userId}/`) ||
      !/^[^/]+$/.test(path.slice(userId.length + 1)) ||
      path.endsWith("/..") ||
      path.length > 300 ||
      typeof name !== "string" ||
      !name.trim() ||
      typeof mime_type !== "string" ||
      !ASSISTANT_FILE_TYPES.includes(mime_type) ||
      typeof size !== "number" ||
      !Number.isFinite(size) ||
      size <= 0 ||
      size > MAX_ATTACHMENT_BYTES
    ) {
      return null;
    }
    result.push({ path, name: Array.from(name.trim()).slice(0, 120).join(""), mime_type, size });
  }
  return result.reduce((sum, f) => sum + f.size, 0) > INLINE_BUDGET_BYTES ? null : result;
}

/** Elige qué adjuntos del historial reenviar a Gemini: primero los más recientes, sin pasar del presupuesto. */
export function attachmentsToSend(history: Pick<AssistantMessage, "attachments">[], budget = INLINE_BUDGET_BYTES): Set<string> {
  const chosen = new Set<string>();
  let used = 0;
  for (let i = history.length - 1; i >= 0; i--) {
    for (const file of history[i].attachments ?? []) {
      if (used + file.size > budget) return chosen;
      used += file.size;
      chosen.add(file.path);
    }
  }
  return chosen;
}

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
      lines.push(`- ${subject.name}${subject.code ? ` (${subject.code})` : ""} [id:${subject.id}] · ${subject.uv} UV · nota: ${grade(final)}${subject.final_grade !== null ? " (final registrada)" : ""}`);
      for (const ev of evaluations.sort(compareEvaluations)) {
        lines.push(`  - ${ev.name} [id:${ev.id}]: ${ev.weight}% · nota ${grade(ev.grade)}${ev.due_date ? ` · fecha ${ev.due_date}` : ""}`);
      }
    }
  }
  lines.push("Escala de notas 0-10, se aprueba con 6.00. Promedio de materia = Σ(nota × %)/Σ% de las actividades con nota.");

  // Horario
  lines.push("\n## Horario semanal de clases (ciclo activo)");
  const activeCycle = data.cycles.find((c) => c.is_active);
  const classes = data.classSessions
    .filter((c) => subjectsById.get(c.subject_id)?.cycle_id === activeCycle?.id)
    .sort(compareSessions);
  if (classes.length === 0) lines.push("Sin horario registrado.");
  for (const c of classes) {
    lines.push(`- ${WEEKDAY_LABELS[c.weekday].toLowerCase()} ${c.start_time.slice(0, 5)}-${c.end_time.slice(0, 5)}: ${subjectsById.get(c.subject_id)?.name ?? "materia"}${c.room ? ` · aula ${c.room}` : ""}`);
  }

  // Tareas
  lines.push("\n## Tareas pendientes");
  const open = data.tasks.filter((t) => t.status !== "completada");
  if (open.length === 0) lines.push("Ninguna.");
  for (const task of open.sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")).slice(0, 60)) {
    const subject = task.subject_id ? subjectsById.get(task.subject_id)?.name : null;
    lines.push(`- ${task.title}${subject ? ` [${subject}]` : ""} [id:${task.id}] · prioridad ${PRIORITY_LABELS[task.priority]} · avance ${task.progress}%${task.due_date ? ` · vence ${task.due_date}` : ""}${task.description ? ` · ${clip(task.description, 200)}` : ""}`);
  }
  const finished = data.tasks.filter((t) => t.status === "completada");
  lines.push(`Tareas completadas: ${finished.length}.`);
  for (const task of finished.sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 20)) {
    lines.push(`- (completada) ${task.title} [id:${task.id}]${task.due_date ? ` · vencía ${task.due_date}` : ""}`);
  }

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
        text: `${EVENT_KINDS[e.kind].label}: ${e.title} [id:${e.id}]${e.start_time ? ` a las ${e.start_time.slice(0, 5)}` : " (todo el día)"}${e.location ? ` en ${e.location}` : ""}${e.notes ? ` · ${clip(e.notes, 200)}` : ""}`,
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
  for (const t of recent) lines.push(`- ${t.date} ${t.type} ${formatMoney(t.amount)} · ${t.category}${t.description ? ` · ${clip(t.description, 100)}` : ""} [id:${t.id}]`);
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

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

export function weekdayOf(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] ?? "";
}

const ACTION_INSTRUCTIONS = [
  "",
  "# Cambios en la app",
  "Puedes proponer cambios en sus datos. La app le muestra cada propuesta como una tarjeta y solo se guarda si él toca Confirmar: tú no guardas nada.",
  `Para proponer un cambio escribe una frase corta y después un bloque de código con el lenguaje ${ACTION_FENCE} que contenga un solo objeto JSON (un bloque por cambio, máximo ${MAX_ACTIONS} por respuesta). Ejemplo:`,
  "```" + ACTION_FENCE,
  '{"action":"create_event","data":{"title":"Reunión de grupo","kind":"reunion","date":"2026-12-18","start_time":"15:00","location":"Biblioteca","notes":null}}',
  "```",
  "Acciones (los update y delete llevan \"id\" fuera de \"data\"; en update pon en data solo los campos que cambian):",
  "- create_event, update_event, delete_event · data: title, kind (reunion | fiesta | cumpleanos | personal | importante | otro), date (AAAA-MM-DD), start_time (HH:MM en 24 h, o null si es todo el día), location, notes.",
  "- create_task, update_task, delete_task · data: title, due_date (AAAA-MM-DD o null), priority (alta | media | baja), progress (0-100; 100 = completada), subject_id, description.",
  `- create_transaction, delete_transaction · data: type (gasto | ingreso), amount (USD, número), category (gastos: ${EXPENSE_CATEGORIES.join(", ")}; ingresos: ${INCOME_CATEGORIES.join(", ")}), date (AAAA-MM-DD), description.`,
  "- create_evaluation, update_evaluation · data: subject_id, name, weight (porcentaje), grade (0-10 o null), due_date (AAAA-MM-DD o null). Para registrar una nota usa update_evaluation con grade.",
  "Usa los [id:…] que aparecen en sus datos; nunca inventes un id. Convierte fechas como \"el viernes\" o \"mañana\" a AAAA-MM-DD a partir de la fecha de hoy (sin ejecutar código para eso).",
  "Si falta un dato obligatorio (por ejemplo la fecha de un evento o el monto de un gasto) o no está claro a qué registro se refiere, pregúntale antes de proponer el cambio.",
  "No digas que el cambio ya quedó hecho o registrado: dile que lo revise y toque Confirmar. Los mensajes anteriores indican entre corchetes qué propuestas confirmó o canceló.",
  "No puedes cambiar otras cosas (materias, ciclos, horario de clases, presupuestos, metas, logros, recursos): explícale dónde hacerlo en la app.",
  "",
];

export function systemPrompt(context: string, today: string, timeZone: string): string {
  return [
    "Eres el asistente personal de KÓSMOS, la app de organización universitaria y financiera de un estudiante universitario de El Salvador.",
    "Responde siempre en español, de forma clara, cálida y concisa. Usa Markdown (listas, negritas, tablas) cuando ayude a leer.",
    "Conoces sus datos de la app (abajo). Úsalos para responder preguntas sobre notas, promedios, CUM, tareas, calendario, gastos y metas.",
    "Cuando calcules notas necesarias, muestra el cálculo brevemente. Si un dato no aparece, dilo en lugar de inventarlo.",
    "No uses LaTeX ni signos $ para fórmulas: escríbelas en texto normal, por ejemplo (6.00 − 2.50) ÷ 0.50 = 7.00.",
    ...ACTION_INSTRUCTIONS,
    "También puedes ayudar con cualquier tema general: explicar materias, resolver ejercicios, redactar o planificar estudio.",
    "Herramientas: puedes leer las páginas web cuyos enlaces te pase y ejecutar código Python; úsalo para cuentas exactas en ejercicios numéricos. Si adjunta fotos o PDF (por ejemplo un ejercicio o sus apuntes), analízalos.",
    "No puedes buscar en Google ni navegar por tu cuenta: si te pide información reciente que no conoces, díselo y sugiérele pegarte un enlace.",
    `Fecha de hoy: ${today}, ${weekdayOf(today)} (zona horaria ${timeZone}).`,
    "",
    "# Datos del usuario",
    context,
  ].join("\n");
}

export type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

export interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

type HistoryItem = Pick<AssistantMessage, "role" | "content"> & { files?: GeminiPart[]; skippedFiles?: string[] };

export function toGeminiContents(history: HistoryItem[]): GeminiContent[] {
  return history.map((m) => {
    const note = m.skippedFiles?.length ? `\n\n[Archivos adjuntos antes, ya no disponibles: ${m.skippedFiles.join(", ")}]` : "";
    return { role: m.role, parts: [...(m.files ?? []), { text: m.content + note }] };
  });
}

type GeminiEventPart = {
  text?: string;
  thought?: boolean;
  executableCode?: { code?: string };
  codeExecutionResult?: { outcome?: string; output?: string };
};

function partText(part: GeminiEventPart): string {
  if (part.thought) return "";
  if (typeof part.text === "string") return part.text;
  if (part.executableCode?.code) return `\n\n\`\`\`python\n${part.executableCode.code.trimEnd()}\n\`\`\`\n\n`;
  if (part.codeExecutionResult) {
    const ok = part.codeExecutionResult.outcome === "OUTCOME_OK";
    const output = part.codeExecutionResult.output?.trimEnd() || (ok ? "(sin salida)" : "Error al ejecutar el código.");
    return `**${ok ? "Resultado" : "Error"}:**\n\n\`\`\`text\n${output}\n\`\`\`\n\n`;
  }
  return "";
}

/** Extrae el texto de un evento SSE de `streamGenerateContent?alt=sse`. */
export function textFromGeminiEvent(data: string): string {
  try {
    const parsed = JSON.parse(data) as { candidates?: { content?: { parts?: GeminiEventPart[] } }[] };
    return (parsed.candidates?.[0]?.content?.parts ?? []).map(partText).join("");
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
