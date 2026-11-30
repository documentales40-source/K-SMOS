"use client";

import { useRef, useState } from "react";
import { ImageIcon, RotateCcw } from "lucide-react";
import { AcademicTargetsCard } from "@/components/goals/academic-targets-card";
import { AchievementsSection } from "@/components/goals/achievements-section";
import { fileProblem } from "@/components/goals/file-checks";
import { GoalsSection } from "@/components/goals/goals-section";
import { useSignedUrl } from "@/components/goals/hooks";
import { useData } from "@/components/providers/data-provider";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { IMAGE_ACCEPT, isImageFile } from "@/lib/goals";

export function GoalsView() {
  const { academicTarget, saveAcademicTarget, uploadAchievementFile, removeAchievementFile } = useData();
  const backgroundPath = academicTarget?.goals_background_path ?? null;
  const backgroundUrl = useSignedUrl(backgroundPath);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changeBackground = async (file: File | undefined) => {
    if (input.current) input.current.value = "";
    if (!file) return;
    const problem = fileProblem(file, isImageFile, "JPG, PNG o WEBP");
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    let uploaded: string | null = null;
    try {
      uploaded = await uploadAchievementFile(file);
      await saveAcademicTarget({ goals_background_path: uploaded, goals_background_url: null });
      await removeAchievementFile(backgroundPath);
    } catch (err) {
      if (uploaded) await removeAchievementFile(uploaded);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const restoreBackground = async () => {
    setBusy(true);
    setError(null);
    try {
      await saveAcademicTarget({ goals_background_path: null, goals_background_url: null });
      await removeAchievementFile(backgroundPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {backgroundUrl && (
        <div aria-hidden className="pointer-events-none fixed inset-0 z-0 md:left-64">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={backgroundUrl} alt="" className="size-full object-cover" />
          <div className="absolute inset-0 bg-[#070D12]/75" />
        </div>
      )}
      <div className="relative z-10 space-y-8">
        <div>
          <PageHeader
            title="Logros y Metas"
            subtitle="Tus metas académicas, tus objetivos personales y todo lo que ya conseguiste."
            actions={
              <>
                <Button size="sm" variant="ghost" loading={busy} onClick={() => input.current?.click()} className="text-fg/80">
                  <ImageIcon className="size-4" /> Personalizar fondo
                </Button>
                {backgroundPath && (
                  <Button size="sm" variant="ghost" disabled={busy} onClick={restoreBackground} className="text-fg/80">
                    <RotateCcw className="size-4" /> Restaurar fondo
                  </Button>
                )}
              </>
            }
          />
          <input ref={input} type="file" accept={IMAGE_ACCEPT} className="hidden" onChange={(e) => changeBackground(e.target.files?.[0])} />
          <FormError message={error} />
        </div>
        <AcademicTargetsCard />
        <GoalsSection />
        <AchievementsSection />
      </div>
    </>
  );
}
