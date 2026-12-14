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

export interface AcademicTarget {
  id: string;
  user_id: string;
  target_cycle_average: number | null;
  target_cum: number | null;
  goals_background_url: string | null;
  /** Ruta en el bucket "achievements" de la imagen de fondo de Logros y Metas. */
  goals_background_path: string | null;
  created_at: string;
  updated_at: string;
}

export type GoalCategory = "certificacion" | "diplomado" | "concurso" | "academico" | "otro";
export type GoalStatus = "en_progreso" | "completada";
/** personal: avance manual o por sub-pasos; el resto avanza solo con las notas. */
export type GoalKind = "personal" | "promedio_ciclo" | "cum" | "evaluacion";
export type MediaType = "audio" | "video";

export interface Milestone {
  id: string;
  title: string;
  done: boolean;
}

export interface Goal {
  id: string;
  user_id: string;
  title: string;
  category: GoalCategory;
  kind: GoalKind;
  /** Nota meta (0-10) de las metas académicas. */
  target_value: number | null;
  cycle_id: string | null;
  evaluation_id: string | null;
  description: string | null;
  motivation_note: string | null;
  target_date: string | null;
  /** Avance manual (0-100); si hay sub-pasos se calcula con ellos. */
  progress: number;
  status: GoalStatus;
  milestones: Milestone[];
  celebration_media_url: string | null;
  celebration_media_path: string | null;
  celebration_media_type: MediaType | null;
  created_at: string;
}

export type AchievementCategory = "certificado" | "diploma" | "concurso" | "reconocimiento";

export interface Achievement {
  id: string;
  user_id: string;
  title: string;
  issuer: string | null;
  issue_date: string | null;
  category: AchievementCategory;
  file_url: string | null;
  storage_path: string | null;
  file_name: string | null;
  file_size: number | null;
  mime_type: string | null;
  notes: string | null;
  is_featured: boolean;
  trophy_image_url: string | null;
  trophy_storage_path: string | null;
  created_at: string;
}

export type NewAcademicTarget = Omit<AcademicTarget, "id" | "user_id" | "created_at">;
export type NewGoal = Omit<Goal, "id" | "user_id" | "created_at">;
export type NewAchievement = Omit<Achievement, "id" | "user_id" | "created_at">;

export type CalendarEventKind = "reunion" | "fiesta" | "cumpleanos" | "personal" | "importante" | "otro";

/** Evento propio del calendario (no ligado a una materia). */
export interface CalendarEvent {
  id: string;
  user_id: string;
  title: string;
  kind: CalendarEventKind;
  date: string;
  /** "HH:MM" o null si dura todo el día. */
  start_time: string | null;
  location: string | null;
  notes: string | null;
  created_at: string;
}

export type NewCalendarEvent = Pick<CalendarEvent, "title" | "kind" | "date" | "start_time" | "location" | "notes">;

/** 1 = lunes … 7 = domingo. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Clase del horario semanal; se repite cada semana mientras la materia esté en el ciclo activo. */
export interface ClassSession {
  id: string;
  user_id: string;
  subject_id: string;
  weekday: Weekday;
  /** "HH:MM" */
  start_time: string;
  end_time: string;
  room: string | null;
  created_at: string;
}

export type NewClassSession = Pick<ClassSession, "subject_id" | "weekday" | "start_time" | "end_time" | "room">;

export type AssistantRole = "user" | "model";

export interface AssistantConversation {
  id: string;
  user_id: string;
  title: string;
  created_at: string;
  updated_at: string;
}

export interface AssistantAttachment {
  path: string;
  name: string;
  mime_type: string;
  size: number;
}

export type AssistantActionStatus = "done" | "cancelled";

export interface AssistantMessage {
  id: string;
  user_id: string;
  conversation_id: string;
  role: AssistantRole;
  content: string;
  attachments: AssistantAttachment[];
  /** Qué hizo el usuario con cada propuesta de cambio, por posición ("0", "1"…). */
  action_status: Record<string, AssistantActionStatus>;
  created_at: string;
}
