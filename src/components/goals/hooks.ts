"use client";

import { useEffect, useState } from "react";
import { useData } from "@/components/providers/data-provider";
import { compareTarget } from "@/lib/goals";
import { careerSummary, cycleSummary } from "@/lib/grades";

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

/** Promedio del ciclo activo y CUM comparados con las metas del usuario. */
export function useAcademicProgress() {
  const { subjects, activeCycle, evaluationsBySubject, academicTarget } = useData();
  const cycleAverage = activeCycle
    ? cycleSummary(subjects.filter((s) => s.cycle_id === activeCycle.id), evaluationsBySubject).average
    : null;
  const career = careerSummary(subjects, evaluationsBySubject);
  return {
    activeCycle,
    cycleAverage,
    cum: career.average,
    target: academicTarget,
    cycle: compareTarget(cycleAverage, academicTarget?.target_cycle_average ?? null),
    career: compareTarget(career.average, academicTarget?.target_cum ?? null),
  };
}
