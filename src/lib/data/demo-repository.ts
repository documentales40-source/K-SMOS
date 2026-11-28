import type { Subject } from "@/lib/types";
import type { Repository, Snapshot, TableName, TableRows } from "./repository";

const STORAGE_KEY = "unihub-demo-data-v1";
export const DEMO_USER_ID = "demo-user";

const empty = (): Snapshot => ({ cycles: [], subjects: [], evaluations: [] });

const KEY_BY_TABLE = {
  academic_cycles: "cycles",
  subjects: "subjects",
  evaluations: "evaluations",
} as const satisfies Record<TableName, keyof Snapshot>;

// Datos demo guardados antes usaban "credits" (decimal opcional).
function withUV(subject: Subject & { credits?: number | null }): Subject {
  if (typeof subject.uv === "number") return subject;
  const { credits, ...rest } = subject;
  return { ...rest, uv: Math.min(99, Math.max(1, Math.round(credits ?? 4))) };
}

function read(): Snapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty();
    const snapshot: Snapshot = { ...empty(), ...JSON.parse(raw) };
    snapshot.subjects = snapshot.subjects.map(withUV);
    return snapshot;
  } catch {
    return empty();
  }
}

function write(snapshot: Snapshot) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
}

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function rows<K extends TableName>(snapshot: Snapshot, table: K): TableRows[K][] {
  return snapshot[KEY_BY_TABLE[table]] as unknown as TableRows[K][];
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
      const defaults: Record<string, unknown> =
        table === "academic_cycles" ? { is_active: false } : {};
      const row = {
        ...defaults,
        ...values,
        id: newId(),
        user_id: DEMO_USER_ID,
        created_at: new Date().toISOString(),
      } as unknown as TableRows[typeof table];
      if (table === "evaluations") {
        const evaluation = row as TableRows["evaluations"];
        assertWeights(snapshot, evaluation.subject_id, evaluation.weight);
      }
      rows(snapshot, table).push(row);
      write(snapshot);
      return row;
    },

    async update(table, id, patch) {
      const snapshot = read();
      const list = rows(snapshot, table);
      const index = list.findIndex((row) => row.id === id);
      if (index === -1) throw new Error("El registro ya no existe.");
      const updated = { ...list[index], ...patch } as TableRows[typeof table];
      if (table === "evaluations") {
        const evaluation = updated as TableRows["evaluations"];
        assertWeights(snapshot, evaluation.subject_id, evaluation.weight, id);
      }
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
      } else if (table === "subjects") {
        snapshot.subjects = snapshot.subjects.filter((s) => s.id !== id);
        snapshot.evaluations = snapshot.evaluations.filter((e) => e.subject_id !== id);
      } else {
        snapshot.evaluations = snapshot.evaluations.filter((e) => e.id !== id);
      }
      write(snapshot);
    },

    async setActiveCycle(id) {
      const snapshot = read();
      snapshot.cycles = snapshot.cycles.map((c) => ({ ...c, is_active: c.id === id }));
      write(snapshot);
    },

    subscribe(onChange) {
      const handler = (event: StorageEvent) => {
        if (event.key === STORAGE_KEY) onChange();
      };
      window.addEventListener("storage", handler);
      return () => window.removeEventListener("storage", handler);
    },
  };
}
