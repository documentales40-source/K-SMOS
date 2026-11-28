import type { AcademicCycle, Evaluation, Subject } from "../types";

export interface Snapshot {
  cycles: AcademicCycle[];
  subjects: Subject[];
  evaluations: Evaluation[];
}

export interface TableRows {
  academic_cycles: AcademicCycle;
  subjects: Subject;
  evaluations: Evaluation;
}

export type TableName = keyof TableRows;

type Editable<T> = Omit<T, "id" | "user_id" | "created_at">;

export interface Repository {
  loadAll(): Promise<Snapshot>;
  insert<K extends TableName>(table: K, values: Partial<Editable<TableRows[K]>>): Promise<TableRows[K]>;
  update<K extends TableName>(table: K, id: string, patch: Partial<Editable<TableRows[K]>>): Promise<TableRows[K]>;
  remove(table: TableName, id: string): Promise<void>;
  setActiveCycle(id: string): Promise<void>;
  /** Avisa cuando los datos cambian en otro dispositivo o pestaña. */
  subscribe(onChange: () => void): () => void;
}

export function friendlyError(error: unknown): string {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error && "message" in error
        ? String((error as { message: unknown }).message)
        : String(error);
  if (/Failed to fetch|NetworkError|network/i.test(message)) {
    return "No hay conexión. Revisa tu internet e inténtalo de nuevo.";
  }
  return message;
}
