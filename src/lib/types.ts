export interface AcademicCycle {
  id: string;
  user_id: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface Subject {
  id: string;
  user_id: string;
  cycle_id: string;
  name: string;
  code: string | null;
  color: string;
  /** Unidades valorativas (entero positivo). */
  uv: number;
  /** Nota final registrada a mano (0-10); si es null se usa el promedio de las actividades. */
  final_grade: number | null;
  created_at: string;
}

export interface Evaluation {
  id: string;
  user_id: string;
  subject_id: string;
  name: string;
  weight: number;
  grade: number | null;
  due_date: string | null;
  created_at: string;
}

export type NewCycle = Pick<AcademicCycle, "name">;
export type NewSubject = Pick<Subject, "cycle_id" | "name" | "code" | "color" | "uv"> &
  Partial<Pick<Subject, "final_grade">>;
export type NewEvaluation = Pick<Evaluation, "subject_id" | "name" | "weight" | "grade" | "due_date">;

export type TaskPriority = "alta" | "media" | "baja";
export type TaskStatus = "pendiente" | "en_progreso" | "completada";

export interface Task {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  priority: TaskPriority;
  /** Avance entero de 0 a 100. El estado se deriva de este valor. */
  progress: number;
  status: TaskStatus;
  created_at: string;
}

export type ResourceType = "archivo" | "enlace";

export interface Resource {
  id: string;
  user_id: string;
  subject_id: string | null;
  title: string;
  type: ResourceType;
  /** Enlace externo (solo type = "enlace"). */
  file_url: string | null;
  /** Ruta en el bucket "resources" de Supabase Storage (solo type = "archivo"). */
  storage_path: string | null;
  file_name: string | null;
  file_size: number | null;
  mime_type: string | null;
  tags: string[];
  created_at: string;
}

export type NewTask = Pick<Task, "subject_id" | "title" | "description" | "due_date" | "priority" | "progress">;
export type NewResource = Pick<
  Resource,
  "subject_id" | "title" | "type" | "file_url" | "storage_path" | "file_name" | "file_size" | "mime_type" | "tags"
>;

export type TransactionType = "ingreso" | "gasto";

export interface Transaction {
  id: string;
  user_id: string;
  type: TransactionType;
  /** Monto positivo en USD con 2 decimales. */
  amount: number;
  category: string;
  description: string | null;
  /** Fecha del movimiento (YYYY-MM-DD). */
  date: string;
  created_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  category: string;
  monthly_limit: number;
  /** Mes en formato YYYY-MM. */
  month: string;
  created_at: string;
}

export interface SavingsGoal {
  id: string;
  user_id: string;
  title: string;
  target_amount: number;
  current_amount: number;
  deadline: string | null;
  created_at: string;
}

export type NewTransaction = Pick<Transaction, "type" | "amount" | "category" | "description" | "date">;
export type NewBudget = Pick<Budget, "category" | "monthly_limit" | "month">;
export type NewSavingsGoal = Pick<SavingsGoal, "title" | "target_amount" | "current_amount" | "deadline">;
