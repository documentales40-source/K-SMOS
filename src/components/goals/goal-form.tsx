"use client";

import { useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Button, IconButton } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { GOAL_CATEGORIES, MEDIA_ACCEPT, mediaTypeFor, milestoneProgress, withGoalProgress } from "@/lib/goals";
import type { Goal, GoalCategory, Milestone } from "@/lib/types";
import { fileProblem } from "./file-checks";

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Date.now() + Math.random()));

export function GoalForm({
  open,
  goal,
  onClose,
  onCompleted,
}: {
  open: boolean;
  goal: Goal | null;
  onClose(): void;
  onCompleted(goal: Goal): void;
}) {
  const { createPersonalGoal, updatePersonalGoal, uploadAchievementFile, removeAchievementFile } = useData();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<GoalCategory>("certificacion");
  const [description, setDescription] = useState("");
  const [note, setNote] = useState("");
  const [targetDate, setTargetDate] = useState("");
  const [progress, setProgress] = useState(0);
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [step, setStep] = useState("");
  const [media, setMedia] = useState<File | null>(null);
  const [removeMedia, setRemoveMedia] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(goal?.title ?? "");
    setCategory(goal?.category ?? "certificacion");
    setDescription(goal?.description ?? "");
    setNote(goal?.motivation_note ?? "");
    setTargetDate(goal?.target_date ?? "");
    setProgress(goal?.progress ?? 0);
    setMilestones(goal?.milestones ?? []);
    setStep("");
    setMedia(null);
    setRemoveMedia(false);
    setFileError(null);
    setError(null);
  }, [open, goal]);

  const auto = milestoneProgress(milestones);

  const addStep = () => {
    const value = step.trim();
    if (!value) return;
    setMilestones((list) => [...list, { id: newId(), title: value.slice(0, 160), done: false }]);
    setStep("");
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return setError("Escribe el título de la meta.");
    if (fileError) return setError(fileError);
    setBusy(true);
    setError(null);
    let uploaded: string | null = null;
    try {
      const keepOld = !media && !removeMedia;
      if (media) uploaded = await uploadAchievementFile(media);
      const values = withGoalProgress({
        title: title.trim(),
        category,
        description: description.trim() || null,
        motivation_note: note.trim() || null,
        target_date: targetDate || null,
        progress,
        milestones: milestones.filter((m) => m.title.trim()),
        celebration_media_url: null,
        celebration_media_path: keepOld ? (goal?.celebration_media_path ?? null) : uploaded,
        celebration_media_type: keepOld ? (goal?.celebration_media_type ?? null) : media ? mediaTypeFor(media) : null,
      });
      const saved = goal ? await updatePersonalGoal(goal.id, values) : await createPersonalGoal(values);
      if (goal && !keepOld) await removeAchievementFile(goal.celebration_media_path);
      onClose();
      if (saved.status === "completada" && goal?.status !== "completada") onCompleted(saved);
    } catch (err) {
      if (uploaded) await removeAchievementFile(uploaded);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const currentMedia = !removeMedia && !media && goal?.celebration_media_path;

  return (
    <Modal
      open={open}
      title={goal ? "Editar meta" : "Nueva meta"}
      onClose={() => !busy && onClose()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancelar</Button>
          <Button type="submit" form="goal-form" loading={busy}>Guardar</Button>
        </>
      }
    >
      <form id="goal-form" onSubmit={submit} className="space-y-4">
        <Field label="Título" htmlFor="goal-title">
          <Input id="goal-title" maxLength={160} placeholder="Certificación AWS Cloud Practitioner" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Categoría" htmlFor="goal-category">
            <Select id="goal-category" value={category} onChange={(e) => setCategory(e.target.value as GoalCategory)}>
              {Object.entries(GOAL_CATEGORIES).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Fecha objetivo (opcional)" htmlFor="goal-date">
            <Input id="goal-date" type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Descripción (opcional)" htmlFor="goal-description">
          <Textarea id="goal-description" rows={2} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
        </Field>
        <Field label="Nota de motivación (opcional)" htmlFor="goal-note" hint="La verás al cumplir la meta.">
          <Textarea id="goal-note" rows={2} maxLength={1000} placeholder="Hazlo por tu yo del futuro." value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>

        <div className="space-y-2">
          <p className="text-sm font-medium text-fg/90">Sub-pasos (opcional)</p>
          {milestones.map((m, index) => (
            <div key={m.id} className="flex items-center gap-2">
              <input
                type="checkbox"
                aria-label={`Completado: ${m.title}`}
                checked={m.done}
                onChange={(e) => setMilestones((list) => list.map((x, i) => (i === index ? { ...x, done: e.target.checked } : x)))}
                className="size-4 accent-[#39D4E2]"
              />
              <Input
                aria-label={`Sub-paso ${index + 1}`}
                value={m.title}
                maxLength={160}
                onChange={(e) => setMilestones((list) => list.map((x, i) => (i === index ? { ...x, title: e.target.value } : x)))}
              />
              <IconButton label="Quitar sub-paso" onClick={() => setMilestones((list) => list.filter((_, i) => i !== index))}>
                <X className="size-4" />
              </IconButton>
            </div>
          ))}
          <div className="flex gap-2">
            <Input
              aria-label="Nuevo sub-paso"
              placeholder="Ej. Terminar el módulo 1"
              value={step}
              onChange={(e) => setStep(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addStep();
                }
              }}
            />
            <Button type="button" variant="secondary" onClick={addStep}>
              <Plus className="size-4" /> Agregar
            </Button>
          </div>
        </div>

        <Field
          label={`Avance: ${auto ?? progress}%`}
          htmlFor="goal-progress"
          hint={auto !== null ? "Se calcula con los sub-pasos marcados." : "Muévelo a 100% para marcarla como completada."}
        >
          <input
            id="goal-progress"
            type="range"
            min={0}
            max={100}
            step={5}
            value={auto ?? progress}
            disabled={auto !== null}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="w-full accent-[#39D4E2] disabled:opacity-50"
          />
        </Field>

        <Field label="Recompensa al cumplirla (opcional)" htmlFor="goal-media" hint="Audio MP3, WAV u OGG, o video MP4 o WEBM. Máximo 25 MB.">
          {currentMedia ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-nebula/15 bg-deep/60 px-3 py-2 text-sm text-fg">
              <span>{goal?.celebration_media_type === "video" ? "Video" : "Audio"} guardado</span>
              <Button type="button" size="sm" variant="ghost" onClick={() => setRemoveMedia(true)}>Quitar</Button>
            </div>
          ) : (
            <Input
              id="goal-media"
              type="file"
              accept={MEDIA_ACCEPT}
              onChange={(e) => {
                const file = e.target.files?.[0] ?? null;
                const problem = file && fileProblem(file, (f) => mediaTypeFor(f) !== null, "MP3, WAV, OGG, MP4 o WEBM");
                if (problem) {
                  e.target.value = "";
                  setMedia(null);
                  setFileError(problem);
                  return setError(problem);
                }
                setFileError(null);
                setError(null);
                setMedia(file);
              }}
            />
          )}
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}
