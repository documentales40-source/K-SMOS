"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useData } from "@/components/providers/data-provider";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { remainingPercent } from "@/lib/grades";
import { decimalPlaces, parseDecimal } from "@/lib/parse";
import type { Evaluation } from "@/lib/types";

interface EvaluationFormProps {
  open: boolean;
  onClose(): void;
  evaluation?: Evaluation | null;
  subjectId?: string;
  defaultDate?: string;
}

export function EvaluationForm({ open, onClose, evaluation, subjectId, defaultDate }: EvaluationFormProps) {
  const { activeSubjects, evaluationsBySubject, subjectById, createEvaluation, updateEvaluation } = useData();
  const id = useId();
  const [selectedSubject, setSelectedSubject] = useState("");
  const [name, setName] = useState("");
  const [weight, setWeight] = useState("");
  const [grade, setGrade] = useState("");
  const [date, setDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initial = useRef<Evaluation | null>(null);

  useEffect(() => {
    if (!open) return;
    initial.current = evaluation ?? null;
    setSelectedSubject(evaluation?.subject_id ?? subjectId ?? activeSubjects[0]?.id ?? "");
    setName(evaluation?.name ?? "");
    setWeight(evaluation ? String(evaluation.weight) : "");
    setGrade(evaluation?.grade != null ? evaluation.grade.toFixed(2) : "");
    setDate(evaluation?.due_date ?? defaultDate ?? "");
    setError(null);
    // Solo se reinicia al abrir u otra actividad, no cuando llegan datos de otro dispositivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, evaluation?.id, subjectId, defaultDate]);

  const subjectLocked = Boolean(evaluation || subjectId);
  const available = useMemo(
    () => remainingPercent(evaluationsBySubject.get(selectedSubject) ?? [], evaluation?.id),
    [evaluationsBySubject, selectedSubject, evaluation],
  );

  const weightValue = parseDecimal(weight);
  const gradeValue = parseDecimal(grade);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!selectedSubject) return setError("Elige una materia.");
    if (!name.trim()) return setError("Escribe el nombre de la actividad.");
    if (weightValue === null || Number.isNaN(weightValue) || weightValue <= 0) {
      return setError("El porcentaje debe ser un número mayor que 0.");
    }
    if (decimalPlaces(weight) > 2) return setError("El porcentaje admite como máximo 2 decimales.");
    if (weightValue > available + 1e-9) {
      return setError(`El porcentaje no puede pasar de 100% en la materia. Disponible: ${available}%.`);
    }
    if (gradeValue !== null && (Number.isNaN(gradeValue) || gradeValue < 0 || gradeValue > 10)) {
      return setError("La nota debe estar entre 0.00 y 10.00.");
    }
    if (gradeValue !== null && decimalPlaces(grade) > 2) return setError("La nota admite como máximo 2 decimales.");

    const values = {
      subject_id: selectedSubject,
      name: name.trim(),
      weight: weightValue,
      grade: gradeValue,
      due_date: date || null,
    };
    setBusy(true);
    try {
      if (evaluation) {
        // Solo se envían los campos cambiados para no pisar ediciones hechas en otro dispositivo.
        const original = initial.current ?? evaluation;
        const patch = Object.fromEntries(
          Object.entries(values).filter(([key, value]) => original[key as keyof typeof values] !== value),
        ) as Partial<typeof values>;
        if (Object.keys(patch).length > 0) await updateEvaluation(evaluation.id, patch);
      } else await createEvaluation(values);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const lockedSubject = subjectById.get(selectedSubject);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={evaluation ? "Editar actividad" : "Nueva actividad evaluada"}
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
        <Field label="Materia" htmlFor={`${id}-subject`}>
          {subjectLocked && lockedSubject ? (
            <div className="flex items-center gap-2 rounded-xl border border-nebula/15 bg-deep/60 px-3 py-2.5 text-sm">
              <span className="size-3 rounded-full" style={{ backgroundColor: lockedSubject.color }} />
              {lockedSubject.name}
            </div>
          ) : activeSubjects.length === 0 ? (
            <p className="rounded-xl bg-amber-400/10 px-3 py-2.5 text-sm text-amber-200">
              Primero agrega una materia en el ciclo activo.
            </p>
          ) : (
            <Select
              id={`${id}-subject`}
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
            >
              {activeSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Nombre de la actividad" htmlFor={`${id}-name`}>
          <Input
            id={`${id}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Parcial 1, Laboratorio, Proyecto"
            maxLength={120}
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Porcentaje (%)" htmlFor={`${id}-weight`} hint={`Disponible: ${available}%`}>
            <Input
              id={`${id}-weight`}
              inputMode="decimal"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="25"
            />
          </Field>
          <Field label="Nota (0 - 10)" htmlFor={`${id}-grade`} hint="Déjala vacía si está pendiente">
            <Input
              id={`${id}-grade`}
              inputMode="decimal"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              placeholder="Pendiente"
            />
          </Field>
        </div>
        <Field label="Fecha de evaluación (opcional)" htmlFor={`${id}-date`} hint="Con fecha, aparecerá en tu calendario.">
          <Input id={`${id}-date`} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}
