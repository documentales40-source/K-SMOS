import { sumMoney } from "@/lib/finance";
import { statusForProgress } from "@/lib/tasks";
import type { Subject } from "@/lib/types";
import type { Repository, Snapshot, TableName, TableRows } from "./repository";

/** Se conserva el nombre de antes del cambio a KÓSMOS para no perder los datos demo guardados. */
const STORAGE_KEY = "unihub-demo-data-v1";
export const DEMO_USER_ID = "demo-user";

const empty = (): Snapshot => ({
  cycles: [],
  subjects: [],
  evaluations: [],
  tasks: [],
  resources: [],
  transactions: [],
  budgets: [],
  savingsGoals: [],
  academicTargets: [],
  goals: [],
  achievements: [],
  calendarEvents: [],
  classSessions: [],
});

const KEY_BY_TABLE = {
  academic_cycles: "cycles",
  subjects: "subjects",
  evaluations: "evaluations",
  tasks: "tasks",
  resources: "resources",
  transactions: "transactions",
  budgets: "budgets",
  savings_goals: "savingsGoals",
  academic_targets: "academicTargets",
  goals: "goals",
  achievements: "achievements",
  calendar_events: "calendarEvents",
  class_sessions: "classSessions",
} as const satisfies Record<TableName, keyof Snapshot>;

// Datos demo guardados antes usaban "credits" (decimal opcional).
// y no tenían "final_grade".
function withUV(subject: Subject & { credits?: number | null }): Subject {
  const final_grade = subject.final_grade ?? null;
  if (typeof subject.uv === "number") return { ...subject, final_grade };
  const { credits, ...rest } = subject;
  return { ...rest, final_grade, uv: Math.min(99, Math.max(1, Math.round(credits ?? 4))) };
}

function read(): Snapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty();
    const snapshot: Snapshot = { ...empty(), ...JSON.parse(raw) };
    snapshot.subjects = snapshot.subjects.map(withUV);
    snapshot.goals = snapshot.goals.map((goal) => ({ ...goal, kind: goal.kind ?? "personal", target_value: goal.target_value ?? null, cycle_id: goal.cycle_id ?? null, evaluation_id: goal.evaluation_id ?? null }));
    return snapshot;
  } catch {
    return empty();
  }
}

function write(snapshot: Snapshot) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
}

const DEFAULTS: Partial<Record<TableName, Record<string, unknown>>> = {
  academic_cycles: { is_active: false },
  class_sessions: { room: null },
  calendar_events: { kind: "otro", start_time: null, location: null, notes: null },
  tasks: { subject_id: null, description: null, due_date: null, priority: "media", progress: 0 },
  resources: { subject_id: null, file_url: null, storage_path: null, file_name: null, file_size: null, mime_type: null, tags: [] },
  transactions: { description: null },
  savings_goals: { current_amount: 0, deadline: null },
  academic_targets: { target_cycle_average: null, target_cum: null, goals_background_url: null, goals_background_path: null },
  goals: {
    category: "otro", kind: "personal", target_value: null, cycle_id: null, evaluation_id: null, description: null, motivation_note: null, target_date: null, progress: 0, status: "en_progreso",
    milestones: [], celebration_media_url: null, celebration_media_path: null, celebration_media_type: null,
  },
  achievements: {
    issuer: null, issue_date: null, category: "certificado", file_url: null, storage_path: null, file_name: null,
    file_size: null, mime_type: null, notes: null, is_featured: false, trophy_image_url: null, trophy_storage_path: null,
  },
};

/** Igual que el trigger de Supabase: el estado de la tarea sigue al avance. */
function withDerived<K extends TableName>(table: K, row: TableRows[K]): TableRows[K] {
  if (table !== "tasks") return row;
  const task = row as TableRows["tasks"];
  return { ...task, status: statusForProgress(task.progress) } as TableRows[K];
}

/** Al borrar materias, sus tareas y recursos quedan como "General" (on delete set null). */
function detachSubjects(snapshot: Snapshot, subjectIds: Set<string>) {
  const detach = <T extends { subject_id: string | null }>(row: T): T =>
    row.subject_id && subjectIds.has(row.subject_id) ? { ...row, subject_id: null } : row;
  snapshot.tasks = snapshot.tasks.map(detach);
  snapshot.resources = snapshot.resources.map(detach);
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function rows<K extends TableName>(snapshot: Snapshot, table: K): TableRows[K][] {
  return snapshot[KEY_BY_TABLE[table]] as unknown as TableRows[K][];
}

/** Igual que la restricción única de Supabase: un presupuesto por categoría y mes. */
function assertUniqueBudget(snapshot: Snapshot, budget: TableRows["budgets"]) {
  if (snapshot.budgets.some((b) => b.id !== budget.id && b.category === budget.category && b.month === budget.month)) {
    throw new Error("Ya tienes un presupuesto para esa categoría en ese mes.");
  }
}

function assertWeights(snapshot: Snapshot, subjectId: string, weight: number, excludeId?: string) {
  const used = snapshot.evaluations
    .filter((e) => e.subject_id === subjectId && e.id !== excludeId)
    .reduce((sum, e) => sum + e.weight, 0);
  if (used + weight > 100 + 1e-9) {
    throw new Error(
      `La suma de porcentajes de la materia no puede superar 100% (disponible: ${Math.max(0, 100 - used)}%)`,
    );
  }
}

export function createDemoRepository(): Repository {
  return {
    async loadAll() {
      return read();
    },

    async insert(table, values) {
      const snapshot = read();
      const row = withDerived(table, {
        ...DEFAULTS[table],
        ...values,
        id: newId(),
        user_id: DEMO_USER_ID,
        created_at: new Date().toISOString(),
      } as unknown as TableRows[typeof table]);
      if (table === "evaluations") {
        const evaluation = row as TableRows["evaluations"];
        assertWeights(snapshot, evaluation.subject_id, evaluation.weight);
      }
      if (table === "budgets") assertUniqueBudget(snapshot, row as TableRows["budgets"]);
      rows(snapshot, table).push(row);
      write(snapshot);
      return row;
    },

    async update(table, id, patch) {
      const snapshot = read();
      const list = rows(snapshot, table);
      const index = list.findIndex((row) => row.id === id);
      if (index === -1) throw new Error("El registro ya no existe.");
      const updated = withDerived(table, { ...list[index], ...patch } as TableRows[typeof table]);
      if (table === "evaluations") {
        const evaluation = updated as TableRows["evaluations"];
        assertWeights(snapshot, evaluation.subject_id, evaluation.weight, id);
      }
      if (table === "budgets") assertUniqueBudget(snapshot, updated as TableRows["budgets"]);
      list[index] = updated;
      write(snapshot);
      return updated;
    },

    async remove(table, id) {
      const snapshot = read();
      if (table === "academic_cycles") {
        const subjectIds = new Set(snapshot.subjects.filter((s) => s.cycle_id === id).map((s) => s.id));
        snapshot.cycles = snapshot.cycles.filter((c) => c.id !== id);
        snapshot.subjects = snapshot.subjects.filter((s) => !subjectIds.has(s.id));
        snapshot.evaluations = snapshot.evaluations.filter((e) => !subjectIds.has(e.subject_id));
        snapshot.classSessions = snapshot.classSessions.filter((c) => !subjectIds.has(c.subject_id));
        detachSubjects(snapshot, subjectIds);
      } else if (table === "subjects") {
        snapshot.subjects = snapshot.subjects.filter((s) => s.id !== id);
        snapshot.evaluations = snapshot.evaluations.filter((e) => e.subject_id !== id);
        snapshot.classSessions = snapshot.classSessions.filter((c) => c.subject_id !== id);
        detachSubjects(snapshot, new Set([id]));
      } else {
        const key = KEY_BY_TABLE[table];
        (snapshot[key] as { id: string }[]) = (snapshot[key] as { id: string }[]).filter((row) => row.id !== id);
      }
      write(snapshot);
    },

    async setActiveCycle(id) {
      const snapshot = read();
      snapshot.cycles = snapshot.cycles.map((c) => ({ ...c, is_active: c.id === id }));
      write(snapshot);
    },

    async addToGoal(id, delta) {
      const snapshot = read();
      const index = snapshot.savingsGoals.findIndex((goal) => goal.id === id);
      if (index === -1) throw new Error("La meta ya no existe.");
      const current_amount = sumMoney([snapshot.savingsGoals[index].current_amount, delta]);
      if (current_amount < 0) throw new Error("No puedes retirar más de lo ahorrado en la meta.");
      const updated = { ...snapshot.savingsGoals[index], current_amount };
      snapshot.savingsGoals[index] = updated;
      write(snapshot);
      return updated;
    },

    async uploadFile() {
      throw new Error("En modo demo solo puedes guardar enlaces. Inicia sesión con tu cuenta para subir archivos.");
    },

    async fileUrl() {
      throw new Error("Los archivos solo están disponibles con tu cuenta.");
    },

    async removeFile() {},

    subscribe(onChange) {
      const handler = (event: StorageEvent) => {
        if (event.key === STORAGE_KEY) onChange();
      };
      window.addEventListener("storage", handler);
      return () => window.removeEventListener("storage", handler);
    },
  };
}
