"use client";

import { useCallback, useEffect, useState } from "react";
import { useData } from "@/components/providers/data-provider";
import { academicGoalState, type AcademicGoalState } from "@/lib/goals";
import type { Goal } from "@/lib/types";

/** URL firmada (privada, temporal) de un archivo del bucket "achievements". */
export function useSignedUrl(path: string | null) {
  const { achievementFileUrl } = useData();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    setUrl(null);
    if (path) achievementFileUrl(path).then((u) => alive && setUrl(u)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [path, achievementFileUrl]);
  return url;
}

/** Estado de una meta académica calculado con las notas actuales. */
export function useAcademicGoalState() {
  const { cycles, subjects, evaluations } = useData();
  return useCallback(
    (goal: Pick<Goal, "kind" | "target_value" | "cycle_id" | "evaluation_id">): AcademicGoalState =>
      academicGoalState(goal, { cycles, subjects, evaluations }),
    [cycles, subjects, evaluations],
  );
}
