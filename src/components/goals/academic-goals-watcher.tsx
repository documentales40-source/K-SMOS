"use client";

import { useEffect, useRef, useState } from "react";
import { useData } from "@/components/providers/data-provider";
import type { Goal } from "@/lib/types";
import { CelebrationModal } from "./celebration-modal";
import { useAcademicGoalState } from "./hooks";

/**
 * Mantiene al día el avance de las metas académicas cuando cambian las notas, en cualquier pantalla,
 * y abre la celebración cuando una se cumple. La primera sincronización al abrir la app no celebra.
 */
export function AcademicGoalsWatcher() {
  const { goals, loading, updatePersonalGoal } = useData();
  const stateFor = useAcademicGoalState();
  const synced = useRef(false);
  const pending = useRef(new Set<string>());
  const failed = useRef(new Set<string>());
  const [queue, setQueue] = useState<Goal[]>([]);

  useEffect(() => {
    if (loading) return;
    const celebrate = synced.current;
    synced.current = true;
    for (const goal of goals) {
      if (goal.kind === "personal" || pending.current.has(goal.id) || failed.current.has(goal.id)) continue;
      const state = stateFor(goal);
      if (state.missing || (state.progress === goal.progress && state.status === goal.status)) continue;
      pending.current.add(goal.id);
      updatePersonalGoal(goal.id, { progress: state.progress, status: state.status })
        .then((saved) => {
          if (celebrate && saved.status === "completada" && goal.status !== "completada") setQueue((list) => [...list, saved]);
        })
        .catch(() => failed.current.add(goal.id))
        .finally(() => pending.current.delete(goal.id));
    }
  }, [goals, loading, stateFor, updatePersonalGoal]);

  return <CelebrationModal key={queue[0]?.id} goal={queue[0] ?? null} onClose={() => setQueue((list) => list.slice(1))} />;
}
