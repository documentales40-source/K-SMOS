"use client";

import { useEffect, useRef, useId, useState } from "react";
import { Check } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { SUBJECT_COLORS } from "@/lib/colors";
import type { Subject } from "@/lib/types";

export function SubjectForm({
  open,
  onClose,
  subject,
  cycleId,
}: {
  open: boolean;
  onClose(): void;
  subject?: Subject | null;
  cycleId: string;
}) {
  const { createSubject, updateSubject, subjects } = useData();
  const id = useId();
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [color, setColor] = useState(SUBJECT_COLORS[0]);
  const [uv, setUV] = useState("4");
  const [finalGrade, setFinalGrade] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const initial = useRef<Subject | null>(null);

  useEffect(() => {
    if (!open) return;
    initial.current = subject ?? null;
    const used = new Set(subjects.filter((s) => s.cycle_id === cycleId).map((s) => s.color));
    setName(subject?.name ?? "");
    setCode(subject?.code ?? "");
    setColor(subject?.color ?? SUBJECT_COLORS.find((c) => !used.has(c)) ?? SUBJECT_COLORS[0]);
    setUV(String(subject?.uv ?? 4));
    setFinalGrade(subject?.final_grade == null ? "" : subject.final_grade.toFixed(2));
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, subject?.id, cycleId]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    if (!name.trim()) return setError("Escribe el nombre de la materia.");
    const uvValue = Number(uv.trim());
    if (!/^\d+$/.test(uv.trim()) || uvValue < 1 || uvValue > 99) {
      return setError("Las UV deben ser un número entero entre 1 y 99.");
    }
    const gradeText = finalGrade.trim().replace(",", ".");
    if (gradeText && (!/^\d{1,2}(\.\d{1,2})?$/.test(gradeText) || Number(gradeText) > 10)) {
      return setError("La nota final debe estar entre 0.00 y 10.00 (máximo 2 decimales).");
    }
    const values = {
      cycle_id: cycleId,
      name: name.trim(),
      code: code.trim() || null,
      color,
      uv: uvValue,
      final_grade: gradeText ? Number(gradeText) : null,
    };
    setBusy(true);
    try {
      if (subject) {
        // Solo se envían los campos cambiados para no pisar ediciones hechas en otro dispositivo.
        const original = initial.current ?? subject;
        const patch = Object.fromEntries(
          Object.entries(values).filter(([key, value]) => (original[key as keyof typeof values] ?? null) !== value),
        ) as Partial<typeof values>;
        if (Object.keys(patch).length > 0) await updateSubject(subject.id, patch);
      } else await createSubject(values);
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
      title={subject ? "Editar materia" : "Nueva materia"}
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
        <Field label="Nombre" htmlFor={`${id}-name`}>
          <Input
            id={`${id}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Ej. Cálculo I"
            maxLength={120}
            autoFocus
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Código (opcional)" htmlFor={`${id}-code`}>
            <Input
              id={`${id}-code`}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="MAT115"
              maxLength={30}
            />
          </Field>
          <Field label="UV (Unidades Valorativas)" htmlFor={`${id}-uv`}>
            <Input
              id={`${id}-uv`}
              inputMode="numeric"
              value={uv}
              onChange={(e) => setUV(e.target.value)}
              placeholder="4"
            />
          </Field>
        </div>
        <Field
          label="Nota final (opcional)"
          htmlFor={`${id}-final`}
          hint="Para materias ya cursadas. Si la dejas vacía, se usa el promedio de las actividades."
        >
          <Input
            id={`${id}-final`}
            inputMode="decimal"
            value={finalGrade}
            onChange={(e) => setFinalGrade(e.target.value)}
            placeholder="Ej. 8.50"
          />
        </Field>
        <Field label="Color">
          <div className="flex flex-wrap gap-2">
            {SUBJECT_COLORS.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setColor(option)}
                aria-label={`Color ${option}`}
                aria-pressed={color === option}
                className="flex size-9 items-center justify-center rounded-full ring-offset-2 ring-offset-abyss transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-nebula"
                style={{ backgroundColor: option, boxShadow: color === option ? `0 0 0 3px #0f2d3a, 0 0 0 5px ${option}` : undefined }}
              >
                {color === option && <Check className="size-4 text-white" />}
              </button>
            ))}
          </div>
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}
