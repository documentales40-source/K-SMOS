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
  credits: number | null;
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
export type NewSubject = Pick<Subject, "cycle_id" | "name" | "code" | "color" | "credits">;
export type NewEvaluation = Pick<Evaluation, "subject_id" | "name" | "weight" | "grade" | "due_date">;
