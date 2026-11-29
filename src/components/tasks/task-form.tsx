"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useData } from "@/components/providers/data-provider";
import { SubjectSelect } from "@/components/academics/subject-select";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Textarea } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { PRIORITY_LABELS, PROGRESS_STEPS, clampProgress } from "@/lib/tasks";
import type { NewTask, Task, TaskPriority } from "@/lib/types";

const PRIORITIES = (["alta", "media", "baja"] as const).map((value) => ({ value, label: PRIORITY_LABELS[value] }));

export function TaskForm({
  open,
  onClose,
  task,
  defaultSubjectId = "",
}: {
  open: boolean;
  onClose(): void;
  task?: Task | null;
  defaultSubjectId?: string;
}) {
  const { createTask, updateTask } = useData();
  const id = useId();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("media");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initial = useRef<Task | null>(null);

  useEffect(() => {
    if (!open) return;
    initial.current = task ?? null;
    setTitle(task?.title ?? "");
    setDescription(task?.description ?? "");
    setSubjectId(task ? task.subject_id ?? "" : defaultSubjectId);
    setDueDate(task?.due_date ?? "");
    setPriority(task?.priority ?? "media");
    setProgress(task?.progress ?? 0);
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, task?.id]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!title.trim()) return setError("Escribe el título de la tarea.");
    const values: NewTask = {
      title: title.trim(),
      description: description.trim() || null,
      subject_id: subjectId || null,
      due_date: dueDate || null,
      priority,
      progress: clampProgress(progress),
    };
    setBusy(true);
    try {
      if (task) {
        // Solo se envían los campos cambiados para no pisar ediciones hechas en otro dispositivo.
        const original = initial.current ?? task;
        const patch = Object.fromEntries(
          Object.entries(values).filter(([key, value]) => original[key as keyof NewTask] !== value),
        ) as Partial<NewTask>;
        if (Object.keys(patch).length > 0) await updateTask(task.id, patch);
      } else await createTask(values);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? "Editar tarea" : "Nueva tarea"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form={id} loading={busy}>
            Guardar
          </Button>
        </>
      }
    >
      <form id={id} onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Field label="Título" htmlFor={`${id}-title`}>
          <Input
            id={`${id}-title`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Resolver guía de ejercicios"
            maxLength={200}
            autoFocus
          />
        </Field>
        <Field label="Descripción (opcional)" htmlFor={`${id}-description`}>
          <Textarea
            id={`${id}-description`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detalles, enlaces o pasos"
            maxLength={2000}
            rows={2}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Materia" htmlFor={`${id}-subject`}>
            <SubjectSelect id={`${id}-subject`} value={subjectId} onChange={setSubjectId} />
          </Field>
          <Field label="Fecha límite (opcional)" htmlFor={`${id}-due`}>
            <Input id={`${id}-due`} type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Prioridad">
          <Segmented label="Prioridad" value={priority} options={PRIORITIES} onChange={setPriority} className="w-full" />
        </Field>
        <Field label={`Avance: ${progress}%`} htmlFor={`${id}-progress`}>
          <input
            id={`${id}-progress`}
            type="range"
            min={0}
            max={100}
            step={5}
            value={progress}
            onChange={(e) => setProgress(Number(e.target.value))}
            className="w-full accent-nebula"
          />
          <Segmented
            label="Avance rápido"
            size="sm"
            value={progress}
            options={PROGRESS_STEPS.map((step) => ({ value: step, label: `${step}%` }))}
            onChange={setProgress}
            className="w-full"
          />
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}
