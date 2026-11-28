"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./auth-provider";
import { getSupabase } from "@/lib/supabase";
import { createDemoRepository } from "@/lib/data/demo-repository";
import { createSupabaseRepository } from "@/lib/data/supabase-repository";
import { friendlyError, type Repository, type Snapshot } from "@/lib/data/repository";
import { SAMPLE_CYCLE_NAME, SAMPLE_SUBJECTS } from "@/lib/sample-data";
import type { AcademicCycle, Evaluation, NewEvaluation, NewSubject, Subject } from "@/lib/types";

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
  loadSampleData(): Promise<void>;
}

const DataContext = createContext<DataContextValue | null>(null);

const EMPTY: Snapshot = { cycles: [], subjects: [], evaluations: [] };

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
        cycles: s.cycles.filter((c) => c.id !== id),
        subjects: s.subjects.filter((sub) => !subjectIds.has(sub.id)),
        evaluations: s.evaluations.filter((e) => !subjectIds.has(e.subject_id)),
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

  const loadSampleData = useCallback(async () => {
    const cycle = await createCycle(SAMPLE_CYCLE_NAME, true);
    for (const { evaluations, ...subjectValues } of SAMPLE_SUBJECTS) {
      const subject = await createSubject({ ...subjectValues, cycle_id: cycle.id });
      for (const evaluation of evaluations) {
        await createEvaluation({ ...evaluation, subject_id: subject.id });
      }
    }
  }, [createCycle, createSubject, createEvaluation]);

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
      loadSampleData,
    };
  }, [snapshot, loading, error, refresh, createCycle, renameCycle, deleteCycle, setActiveCycle,
    createSubject, updateSubject, deleteSubject, createEvaluation, updateEvaluation, deleteEvaluation,
    loadSampleData]);

  return <DataContext.Provider value={value}>{children}</DataContext.Provider>;
}

export function useData() {
  const context = useContext(DataContext);
  if (!context) throw new Error("useData debe usarse dentro de DataProvider");
  return context;
}
