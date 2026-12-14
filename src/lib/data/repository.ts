import type {
  AcademicCycle, AcademicTarget, Achievement, Budget, CalendarEvent, ClassSession, Evaluation, Goal, Resource, SavingsGoal, Subject, Task, Transaction,
} from "../types";

export type Bucket = "resources" | "achievements";

export interface Snapshot {
  cycles: AcademicCycle[];
  subjects: Subject[];
  evaluations: Evaluation[];
  tasks: Task[];
  resources: Resource[];
  transactions: Transaction[];
  budgets: Budget[];
  savingsGoals: SavingsGoal[];
  academicTargets: AcademicTarget[];
  goals: Goal[];
  achievements: Achievement[];
  calendarEvents: CalendarEvent[];
  classSessions: ClassSession[];
}

export interface TableRows {
  academic_cycles: AcademicCycle;
  subjects: Subject;
  evaluations: Evaluation;
  tasks: Task;
  resources: Resource;
  transactions: Transaction;
  budgets: Budget;
  savings_goals: SavingsGoal;
  academic_targets: AcademicTarget;
  goals: Goal;
  achievements: Achievement;
  calendar_events: CalendarEvent;
  class_sessions: ClassSession;
}

export type TableName = keyof TableRows;

type Editable<T> = Omit<T, "id" | "user_id" | "created_at">;

export interface Repository {
  loadAll(): Promise<Snapshot>;
  insert<K extends TableName>(table: K, values: Partial<Editable<TableRows[K]>>): Promise<TableRows[K]>;
  update<K extends TableName>(table: K, id: string, patch: Partial<Editable<TableRows[K]>>): Promise<TableRows[K]>;
  remove(table: TableName, id: string): Promise<void>;
  setActiveCycle(id: string): Promise<void>;
  /** Suma (o resta, si es negativo) un monto a una meta de ahorro de forma atómica. */
  addToGoal(id: string, delta: number): Promise<SavingsGoal>;
  /** Sube un archivo al bucket privado y devuelve su ruta "<user_id>/...". */
  uploadFile(file: File, bucket?: Bucket): Promise<string>;
  /** URL temporal para abrir (o descargar, si se pasa el nombre) un archivo propio. */
  fileUrl(path: string, downloadName?: string, bucket?: Bucket): Promise<string>;
  removeFile(path: string, bucket?: Bucket): Promise<void>;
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
  if (/budgets_unique_category_month/.test(message)) {
    return "Ya tienes un presupuesto para esa categoría en ese mes.";
  }
  if (/savings_goals_current_amount_check/.test(message)) {
    return "No puedes retirar más de lo ahorrado en la meta.";
  }
  if (/achievements_featured_limit/.test(message)) {
    return "Solo puedes destacar 3 logros. Quita la estrella de otro primero.";
  }
  if (/class_sessions_time_order/.test(message)) {
    return "La hora de fin debe ser después de la hora de inicio.";
  }
  if (/exceeded the maximum allowed size|Payload too large/i.test(message)) {
    return "El archivo es demasiado grande (máximo 25 MB).";
  }
  return message;
}
