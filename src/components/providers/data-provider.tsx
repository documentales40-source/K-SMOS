"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./auth-provider";
import { getSupabase } from "@/lib/supabase";
import { createDemoRepository } from "@/lib/data/demo-repository";
import { createSupabaseRepository } from "@/lib/data/supabase-repository";
import { friendlyError, type Repository, type Snapshot, type TableRows } from "@/lib/data/repository";
import { SAMPLE_BUDGETS, SAMPLE_CYCLE_NAME, SAMPLE_GOALS, SAMPLE_PAST_CYCLE_NAME, SAMPLE_PAST_SUBJECTS, SAMPLE_RESOURCES, SAMPLE_SUBJECTS, SAMPLE_TRANSACTIONS } from "@/lib/sample-data";
import type {
  AcademicCycle,
  AcademicTarget,
  Achievement,
  Goal,
  NewAcademicTarget,
  NewAchievement,
  NewGoal,
  Budget,
  CalendarEvent,
  ClassSession,
  Evaluation,
  NewCalendarEvent,
  NewClassSession,
  NewBudget,
  NewEvaluation,
  NewResource,
  NewSavingsGoal,
  NewSubject,
  NewTask,
  NewTransaction,
  Resource,
  SavingsGoal,
  Subject,
  Task,
  Transaction,
} from "@/lib/types";

/** Datos de un recurso nuevo; los del archivo (ruta, nombre, tamaño, tipo) se completan al subirlo. */
export type ResourceDraft = Pick<NewResource, "subject_id" | "title" | "type" | "file_url" | "tags">;
export type ResourcePatch = Partial<Pick<NewResource, "subject_id" | "title" | "file_url" | "tags">>;

interface DataContextValue extends Snapshot {
  loading: boolean;
  error: string | null;
  activeCycle: AcademicCycle | null;
  activeSubjects: Subject[];
  evaluationsBySubject: Map<string, Evaluation[]>;
  subjectById: Map<string, Subject>;
  refresh(): Promise<void>;
  createCycle(name: string, makeActive: boolean): Promise<AcademicCycle>;
  renameCycle(id: string, name: string): Promise<void>;
  deleteCycle(id: string): Promise<void>;
  setActiveCycle(id: string): Promise<void>;
  createSubject(values: NewSubject): Promise<Subject>;
  updateSubject(id: string, values: Partial<NewSubject>): Promise<void>;
  deleteSubject(id: string): Promise<void>;
  createEvaluation(values: NewEvaluation): Promise<Evaluation>;
  updateEvaluation(id: string, values: Partial<NewEvaluation>): Promise<void>;
  deleteEvaluation(id: string): Promise<void>;
  createTask(values: NewTask): Promise<Task>;
  updateTask(id: string, values: Partial<NewTask>): Promise<void>;
  deleteTask(id: string): Promise<void>;
  createResource(values: ResourceDraft, file?: File): Promise<Resource>;
  updateResource(id: string, values: ResourcePatch): Promise<void>;
  deleteResource(resource: Resource): Promise<void>;
  /** URL temporal del archivo; con download = true el navegador lo descarga con su nombre original. */
  resourceFileUrl(resource: Resource, download?: boolean): Promise<string>;
  createTransaction(values: NewTransaction): Promise<Transaction>;
  updateTransaction(id: string, values: Partial<NewTransaction>): Promise<void>;
  deleteTransaction(id: string): Promise<void>;
  createBudget(values: NewBudget): Promise<Budget>;
  updateBudget(id: string, values: Partial<NewBudget>): Promise<void>;
  deleteBudget(id: string): Promise<void>;
  /** Copia al mes `to` los presupuestos de `from` que aún no existan en `to`. */
  copyBudgets(from: string, to: string): Promise<number>;
  createGoal(values: NewSavingsGoal): Promise<SavingsGoal>;
  updateGoal(id: string, values: Partial<NewSavingsGoal>): Promise<void>;
  deleteGoal(id: string): Promise<void>;
  /** Abona (o retira, con monto negativo) a una meta de ahorro. */
  addToGoal(id: string, delta: number): Promise<void>;
  loadSampleData(): Promise<void>;
  academicTarget: AcademicTarget | null;
  saveAcademicTarget(values: Partial<NewAcademicTarget>): Promise<void>;
  createPersonalGoal(values: Partial<NewGoal>): Promise<Goal>;
  updatePersonalGoal(id: string, values: Partial<NewGoal>): Promise<Goal>;
  /** Borra la meta y su audio/video de celebración. */
  deletePersonalGoal(goal: Goal): Promise<void>;
  createAchievement(values: Partial<NewAchievement>): Promise<Achievement>;
  updateAchievement(id: string, values: Partial<NewAchievement>): Promise<void>;
  /** Borra el logro, su constancia y su trofeo personalizado. */
  deleteAchievement(achievement: Achievement): Promise<void>;
  /** Archivos del bucket privado "achievements" (constancias, fondo, celebraciones, trofeos). */
  uploadAchievementFile(file: File): Promise<string>;
  achievementFileUrl(path: string, downloadName?: string): Promise<string>;
  removeAchievementFile(path: string | null): Promise<void>;
  createCalendarEvent(values: NewCalendarEvent): Promise<CalendarEvent>;
  updateCalendarEvent(id: string, values: Partial<NewCalendarEvent>): Promise<void>;
  deleteCalendarEvent(id: string): Promise<void>;
  /** Clases del horario de las materias del ciclo activo. */
  activeClassSessions: ClassSession[];
  createClassSession(values: NewClassSession): Promise<ClassSession>;
  updateClassSession(id: string, values: Partial<NewClassSession>): Promise<void>;
  deleteClassSession(id: string): Promise<void>;
}

type FinanceTable = "transactions" | "budgets" | "savings_goals" | "academic_targets" | "goals" | "achievements" | "calendar_events" | "class_sessions";
const FINANCE_KEYS = {
  transactions: "transactions",
  budgets: "budgets",
  savings_goals: "savingsGoals",
  academic_targets: "academicTargets",
  goals: "goals",
  achievements: "achievements",
  calendar_events: "calendarEvents",
  class_sessions: "classSessions",
} as const;

const DataContext = createContext<DataContextValue | null>(null);

const EMPTY: Snapshot = {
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
};

const detachSubjects = <T extends { subject_id: string | null }>(rows: T[], subjectIds: Set<string>): T[] =>
  rows.map((row) => (row.subject_id && subjectIds.has(row.subject_id) ? { ...row, subject_id: null } : row));

const byDateThenCreated = (a: Evaluation, b: Evaluation) =>
  (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") || a.created_at.localeCompare(b.created_at);

export function DataProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [snapshot, setSnapshot] = useState<Snapshot>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const repository = useMemo<Repository | null>(() => {
    if (!user) return null;
    if (user.isDemo) return createDemoRepository();
    const supabase = getSupabase();
    return supabase ? createSupabaseRepository(supabase, user.id) : null;
  }, [user]);

  const repoRef = useRef(repository);
  repoRef.current = repository;

  const refresh = useCallback(async () => {
    const repo = repoRef.current;
    if (!repo) return;
    try {
      const data = await repo.loadAll();
      if (repoRef.current === repo) {
        setSnapshot(data);
        setError(null);
      }
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSnapshot(EMPTY);
    if (!repository) {
      setLoading(false);
      return;
    }
    setLoading(true);
    void refresh();

    let timer: ReturnType<typeof setTimeout> | undefined;
    const scheduleRefresh = () => {
      clearTimeout(timer);
      timer = setTimeout(() => void refresh(), 250);
    };
    const unsubscribe = repository.subscribe(scheduleRefresh);
    const onVisible = () => {
      if (document.visibilityState === "visible") scheduleRefresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", scheduleRefresh);
    return () => {
      clearTimeout(timer);
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", scheduleRefresh);
    };
  }, [repository, refresh]);

  const requireRepo = useCallback(() => {
    if (!repoRef.current) throw new Error("No hay sesión activa.");
    return repoRef.current;
  }, []);

  const run = useCallback(async <T,>(action: (repo: Repository) => Promise<T>): Promise<T> => {
    try {
      return await action(requireRepo());
    } catch (err) {
      throw new Error(friendlyError(err));
    }
  }, [requireRepo]);

  const setActiveCycle = useCallback(async (id: string) => {
    await run((repo) => repo.setActiveCycle(id));
    setSnapshot((s) => ({ ...s, cycles: s.cycles.map((c) => ({ ...c, is_active: c.id === id })) }));
  }, [run]);

  const createCycle = useCallback(async (name: string, makeActive: boolean) => {
    const cycle = await run((repo) => repo.insert("academic_cycles", { name, is_active: false }));
    setSnapshot((s) => ({ ...s, cycles: [...s.cycles, cycle] }));
    if (makeActive) await setActiveCycle(cycle.id);
    return { ...cycle, is_active: makeActive };
  }, [run, setActiveCycle]);

  const renameCycle = useCallback(async (id: string, name: string) => {
    const cycle = await run((repo) => repo.update("academic_cycles", id, { name }));
    setSnapshot((s) => ({ ...s, cycles: s.cycles.map((c) => (c.id === id ? cycle : c)) }));
  }, [run]);

  const deleteCycle = useCallback(async (id: string) => {
    await run((repo) => repo.remove("academic_cycles", id));
    setSnapshot((s) => {
      const subjectIds = new Set(s.subjects.filter((sub) => sub.cycle_id === id).map((sub) => sub.id));
      return {
        ...s,
        cycles: s.cycles.filter((c) => c.id !== id),
        subjects: s.subjects.filter((sub) => !subjectIds.has(sub.id)),
        evaluations: s.evaluations.filter((e) => !subjectIds.has(e.subject_id)),
        classSessions: s.classSessions.filter((c) => !subjectIds.has(c.subject_id)),
        tasks: detachSubjects(s.tasks, subjectIds),
        resources: detachSubjects(s.resources, subjectIds),
      };
    });
  }, [run]);

  const createSubject = useCallback(async (values: NewSubject) => {
    const subject = await run((repo) => repo.insert("subjects", values));
    setSnapshot((s) => ({ ...s, subjects: [...s.subjects, subject] }));
    return subject;
  }, [run]);

  const updateSubject = useCallback(async (id: string, values: Partial<NewSubject>) => {
    const subject = await run((repo) => repo.update("subjects", id, values));
    setSnapshot((s) => ({ ...s, subjects: s.subjects.map((sub) => (sub.id === id ? subject : sub)) }));
  }, [run]);

  const deleteSubject = useCallback(async (id: string) => {
    await run((repo) => repo.remove("subjects", id));
    setSnapshot((s) => ({
      ...s,
      subjects: s.subjects.filter((sub) => sub.id !== id),
      evaluations: s.evaluations.filter((e) => e.subject_id !== id),
      classSessions: s.classSessions.filter((c) => c.subject_id !== id),
      tasks: detachSubjects(s.tasks, new Set([id])),
      resources: detachSubjects(s.resources, new Set([id])),
    }));
  }, [run]);

  const createEvaluation = useCallback(async (values: NewEvaluation) => {
    const evaluation = await run((repo) => repo.insert("evaluations", values));
    setSnapshot((s) => ({ ...s, evaluations: [...s.evaluations, evaluation] }));
    return evaluation;
  }, [run]);

  const updateEvaluation = useCallback(async (id: string, values: Partial<NewEvaluation>) => {
    const evaluation = await run((repo) => repo.update("evaluations", id, values));
    setSnapshot((s) => ({ ...s, evaluations: s.evaluations.map((e) => (e.id === id ? evaluation : e)) }));
  }, [run]);

  const deleteEvaluation = useCallback(async (id: string) => {
    await run((repo) => repo.remove("evaluations", id));
    setSnapshot((s) => ({ ...s, evaluations: s.evaluations.filter((e) => e.id !== id) }));
  }, [run]);

  const createTask = useCallback(async (values: NewTask) => {
    const task = await run((repo) => repo.insert("tasks", values));
    setSnapshot((s) => ({ ...s, tasks: [...s.tasks, task] }));
    return task;
  }, [run]);

  const updateTask = useCallback(async (id: string, values: Partial<NewTask>) => {
    const task = await run((repo) => repo.update("tasks", id, values));
    setSnapshot((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? task : t)) }));
  }, [run]);

  const deleteTask = useCallback(async (id: string) => {
    await run((repo) => repo.remove("tasks", id));
    setSnapshot((s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }));
  }, [run]);

  const createResource = useCallback(async (values: ResourceDraft, file?: File) => {
    const resource = await run(async (repo) => {
      if (!file) return repo.insert("resources", { ...values, type: "enlace" });
      const path = await repo.uploadFile(file);
      try {
        return await repo.insert("resources", {
          ...values,
          type: "archivo",
          file_url: null,
          storage_path: path,
          file_name: file.name,
          file_size: file.size,
          mime_type: file.type || null,
        });
      } catch (err) {
        // Sin registro el archivo quedaría huérfano en Storage.
        await repo.removeFile(path).catch(() => undefined);
        throw err;
      }
    });
    setSnapshot((s) => ({ ...s, resources: [...s.resources, resource] }));
    return resource;
  }, [run]);

  const updateResource = useCallback(async (id: string, values: ResourcePatch) => {
    const resource = await run((repo) => repo.update("resources", id, values));
    setSnapshot((s) => ({ ...s, resources: s.resources.map((r) => (r.id === id ? resource : r)) }));
  }, [run]);

  const deleteResource = useCallback(async (resource: Resource) => {
    await run(async (repo) => {
      await repo.remove("resources", resource.id);
      if (resource.storage_path) await repo.removeFile(resource.storage_path);
    });
    setSnapshot((s) => ({ ...s, resources: s.resources.filter((r) => r.id !== resource.id) }));
  }, [run]);

  const resourceFileUrl = useCallback(async (resource: Resource, download = false) => {
    if (!resource.storage_path) return resource.file_url ?? "";
    const path = resource.storage_path;
    return run((repo) => repo.fileUrl(path, download ? resource.file_name ?? undefined : undefined));
  }, [run]);

  const insertRow = useCallback(async <K extends FinanceTable>(table: K, values: Partial<TableRows[K]>) => {
    const row = await run((repo) => repo.insert(table, values));
    const key = FINANCE_KEYS[table];
    setSnapshot((s) => ({ ...s, [key]: [...(s[key] as TableRows[K][]), row] }));
    return row;
  }, [run]);

  const updateRow = useCallback(async <K extends FinanceTable>(table: K, id: string, values: Partial<TableRows[K]>) => {
    const row = await run((repo) => repo.update(table, id, values));
    const key = FINANCE_KEYS[table];
    setSnapshot((s) => ({ ...s, [key]: (s[key] as TableRows[K][]).map((r) => (r.id === id ? row : r)) }));
    return row;
  }, [run]);

  const removeRow = useCallback(async (table: FinanceTable, id: string) => {
    await run((repo) => repo.remove(table, id));
    const key = FINANCE_KEYS[table];
    setSnapshot((s) => ({ ...s, [key]: (s[key] as { id: string }[]).filter((r) => r.id !== id) }));
  }, [run]);

  const copyBudgets = useCallback(async (from: string, to: string) => {
    const existing = new Set(snapshot.budgets.filter((b) => b.month === to).map((b) => b.category));
    const source = snapshot.budgets.filter((b) => b.month === from && !existing.has(b.category));
    for (const budget of source) {
      await insertRow("budgets", { category: budget.category, monthly_limit: budget.monthly_limit, month: to });
    }
    return source.length;
  }, [snapshot.budgets, insertRow]);

  const addToGoal = useCallback(async (id: string, delta: number) => {
    const goal = await run((repo) => repo.addToGoal(id, delta));
    setSnapshot((s) => ({ ...s, savingsGoals: s.savingsGoals.map((g) => (g.id === id ? goal : g)) }));
  }, [run]);

  const academicTarget = snapshot.academicTargets[0] ?? null;

  const saveAcademicTarget = useCallback(async (values: Partial<NewAcademicTarget>) => {
    const patch = { ...values, updated_at: new Date().toISOString() };
    if (academicTarget) await updateRow("academic_targets", academicTarget.id, patch);
    else await insertRow("academic_targets", patch);
  }, [academicTarget, insertRow, updateRow]);

  const removeAchievementFile = useCallback(async (path: string | null) => {
    if (path) await repoRef.current?.removeFile(path, "achievements").catch(() => undefined);
  }, []);

  const deletePersonalGoal = useCallback(async (goal: Goal) => {
    await removeRow("goals", goal.id);
    await removeAchievementFile(goal.celebration_media_path);
  }, [removeRow, removeAchievementFile]);

  const deleteAchievement = useCallback(async (achievement: Achievement) => {
    await removeRow("achievements", achievement.id);
    await removeAchievementFile(achievement.storage_path);
    await removeAchievementFile(achievement.trophy_storage_path);
  }, [removeRow, removeAchievementFile]);

  const uploadAchievementFile = useCallback((file: File) => run((repo) => repo.uploadFile(file, "achievements")), [run]);
  const achievementFileUrl = useCallback(
    (path: string, downloadName?: string) => run((repo) => repo.fileUrl(path, downloadName, "achievements")),
    [run],
  );

  const loadSampleData = useCallback(async () => {
    const pastCycle = await createCycle(SAMPLE_PAST_CYCLE_NAME, false);
    for (const subjectValues of SAMPLE_PAST_SUBJECTS) {
      await createSubject({ ...subjectValues, cycle_id: pastCycle.id });
    }
    const cycle = await createCycle(SAMPLE_CYCLE_NAME, true);
    for (const { evaluations, tasks, ...subjectValues } of SAMPLE_SUBJECTS) {
      const subject = await createSubject({ ...subjectValues, cycle_id: cycle.id });
      for (const evaluation of evaluations) {
        await createEvaluation({ ...evaluation, subject_id: subject.id });
      }
      for (const task of tasks) {
        await createTask({ ...task, subject_id: subject.id });
      }
    }
    for (const resource of SAMPLE_RESOURCES) {
      await createResource(resource);
    }
    // Los movimientos de ejemplo alterarían un balance real: solo se agregan si Finanzas está vacío.
    if (snapshot.transactions.length === 0 && snapshot.budgets.length === 0 && snapshot.savingsGoals.length === 0) {
      for (const transaction of SAMPLE_TRANSACTIONS()) await insertRow("transactions", transaction);
      for (const budget of SAMPLE_BUDGETS()) await insertRow("budgets", budget);
      for (const goal of SAMPLE_GOALS) await insertRow("savings_goals", goal);
    }
  }, [createCycle, createSubject, createEvaluation, createTask, createResource, insertRow,
    snapshot.transactions.length, snapshot.budgets.length, snapshot.savingsGoals.length]);

  const value = useMemo<DataContextValue>(() => {
    const activeCycle = snapshot.cycles.find((c) => c.is_active) ?? null;
    const activeSubjects = activeCycle
      ? snapshot.subjects.filter((s) => s.cycle_id === activeCycle.id)
      : [];
    const evaluationsBySubject = new Map<string, Evaluation[]>();
    for (const evaluation of [...snapshot.evaluations].sort(byDateThenCreated)) {
      const list = evaluationsBySubject.get(evaluation.subject_id) ?? [];
      list.push(evaluation);
      evaluationsBySubject.set(evaluation.subject_id, list);
    }
    return {
      ...snapshot,
      loading,
      error,
      activeCycle,
      activeSubjects,
      activeClassSessions: snapshot.classSessions.filter((c) => activeSubjects.some((s) => s.id === c.subject_id)),
      evaluationsBySubject,
      subjectById: new Map(snapshot.subjects.map((s) => [s.id, s])),
      refresh,
      createCycle,
      renameCycle,
      deleteCycle,
      setActiveCycle,
      createSubject,
      updateSubject,
      deleteSubject,
      createEvaluation,
      updateEvaluation,
      deleteEvaluation,
      createTask,
      updateTask,
      deleteTask,
      createResource,
      updateResource,
      deleteResource,
      resourceFileUrl,
      createTransaction: (values) => insertRow("transactions", values),
      updateTransaction: async (id, values) => void (await updateRow("transactions", id, values)),
      deleteTransaction: (id) => removeRow("transactions", id),
      createBudget: (values) => insertRow("budgets", values),
      updateBudget: async (id, values) => void (await updateRow("budgets", id, values)),
      deleteBudget: (id) => removeRow("budgets", id),
      copyBudgets,
      createGoal: (values) => insertRow("savings_goals", values),
      updateGoal: async (id, values) => void (await updateRow("savings_goals", id, values)),
      deleteGoal: (id) => removeRow("savings_goals", id),
      addToGoal,
      loadSampleData,
      academicTarget,
      saveAcademicTarget,
      createPersonalGoal: (values) => insertRow("goals", values),
      updatePersonalGoal: (id, values) => updateRow("goals", id, values),
      deletePersonalGoal,
      createAchievement: (values) => insertRow("achievements", values),
      updateAchievement: async (id, values) => void (await updateRow("achievements", id, values)),
      deleteAchievement,
      uploadAchievementFile,
      achievementFileUrl,
      removeAchievementFile,
      createCalendarEvent: (values) => insertRow("calendar_events", values),
      updateCalendarEvent: async (id, values) => void (await updateRow("calendar_events", id, values)),
      deleteCalendarEvent: (id) => removeRow("calendar_events", id),
      createClassSession: (values) => insertRow("class_sessions", values),
      updateClassSession: async (id, values) => void (await updateRow("class_sessions", id, values)),
      deleteClassSession: (id) => removeRow("class_sessions", id),
    };
  }, [snapshot, loading, error, refresh, createCycle, renameCycle, deleteCycle, setActiveCycle,
    createSubject, updateSubject, deleteSubject, createEvaluation, updateEvaluation, deleteEvaluation,
    createTask, updateTask, deleteTask, createResource, updateResource, deleteResource, resourceFileUrl,
    insertRow, updateRow, removeRow, copyBudgets, addToGoal, loadSampleData, academicTarget, saveAcademicTarget,
    deletePersonalGoal, deleteAchievement, uploadAchievementFile, achievementFileUrl, removeAchievementFile]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) throw new Error("useData debe usarse dentro de DataProvider");
  return context;
}
