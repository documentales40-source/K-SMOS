"use client";

import { useEffect, useId, useState } from "react";
import { Trash2 } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { formatTime } from "@/lib/calendar-events";
import { cn } from "@/lib/cn";
import { WEEKDAYS, WEEKDAY_LABELS, WEEKDAY_SHORT, findOverlap } from "@/lib/schedule";
import type { ClassSession, Weekday } from "@/lib/types";

export function ClassForm({
  open,
  onClose,
  session,
  defaultWeekday,
}: {
  open: boolean;
  onClose(): void;
  session?: ClassSession | null;
  defaultWeekday?: Weekday;
}) {
  const { activeSubjects, activeClassSessions, subjectById, createClassSession, updateClassSession, deleteClassSession } = useData();
  const id = useId();
  const [subjectId, setSubjectId] = useState("");
  const [days, setDays] = useState<Weekday[]>([]);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [room, setRoom] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open) return;
    setSubjectId(session?.subject_id ?? activeSubjects[0]?.id ?? "");
    setDays(session ? [session.weekday] : defaultWeekday ? [defaultWeekday] : []);
    setStart(session?.start_time ?? "");
    setEnd(session?.end_time ?? "");
    setRoom(session?.room ?? "");
    setError(null);
    // Solo se reinicia al abrir u otra clase, no cuando llegan datos de otro dispositivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, session?.id, defaultWeekday]);

  const close = () => {
    if (!busy) onClose();
  };

  const toggleDay = (day: Weekday) => {
    if (session) return setDays([day]);
    setDays((current) => (current.includes(day) ? current.filter((d) => d !== day) : [...current, day].sort()));
  };

  const overlaps =
    start && end && end > start
      ? days
          .map((weekday) => findOverlap(activeClassSessions, { weekday, start_time: start, end_time: end }, session?.id))
          .filter((s): s is ClassSession => s !== null)
      : [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!subjectId) return setError("Elige la materia.");
    if (days.length === 0) return setError("Elige al menos un día.");
    if (!start || !end) return setError("Escribe la hora de inicio y la de fin.");
    if (end <= start) return setError("La hora de fin debe ser después de la hora de inicio.");
    const base = { subject_id: subjectId, start_time: start, end_time: end, room: room.trim() || null };
    setBusy(true);
    try {
      if (session) {
        const values = { ...base, weekday: days[0] };
        const patch = Object.fromEntries(
          Object.entries(values).filter(([key, value]) => session[key as keyof typeof values] !== value),
        ) as Partial<typeof values>;
        if (Object.keys(patch).length > 0) await updateClassSession(session.id, patch);
      } else {
        for (const weekday of days) {
          await createClassSession({ ...base, weekday });
          setDays((current) => current.filter((d) => d !== weekday));
        }
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal
        open={open}
        onClose={close}
        title={session ? "Editar clase" : "Nueva clase"}
        footer={
          <>
            {session && (
              <Button variant="ghost" className="mr-auto text-pulse" onClick={() => setConfirmDelete(true)} disabled={busy}>
                <Trash2 className="size-4" /> Eliminar
              </Button>
            )}
            <Button variant="secondary" onClick={close} disabled={busy}>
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
            <Select id={`${id}-subject`} value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
              {activeSubjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="space-y-1.5">
            <p className="text-sm font-medium text-fg/90" id={`${id}-days`}>
              {session ? "Día" : "Días"}
            </p>
            <div role="group" aria-labelledby={`${id}-days`} className="grid grid-cols-7 gap-1.5">
              {WEEKDAYS.map((day) => {
                const active = days.includes(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    aria-pressed={active}
                    aria-label={WEEKDAY_LABELS[day]}
                    className={cn(
                      "rounded-xl border py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-nebula",
                      active ? "border-nebula/60 bg-nebula/15 text-nebula" : "border-nebula/15 bg-deep/60 text-fg/80 hover:text-fg",
                    )}
                  >
                    {WEEKDAY_SHORT[day]}
                  </button>
                );
              })}
            </div>
            {!session && <p className="text-xs text-muted">Puedes elegir varios días si la clase se repite a la misma hora.</p>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Inicio" htmlFor={`${id}-start`}>
              <Input id={`${id}-start`} type="time" value={start} onChange={(e) => setStart(e.target.value)} />
            </Field>
            <Field label="Fin" htmlFor={`${id}-end`}>
              <Input id={`${id}-end`} type="time" value={end} onChange={(e) => setEnd(e.target.value)} />
            </Field>
          </div>
          <Field label="Aula (opcional)" htmlFor={`${id}-room`}>
            <Input
              id={`${id}-room`}
              value={room}
              onChange={(e) => setRoom(e.target.value)}
              placeholder="Ej. 3B, Laboratorio 2, Zoom"
              maxLength={80}
            />
          </Field>
          {overlaps.length > 0 && (
            <p className="rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm text-amber-200">
              Se cruza con {overlaps
                .map((s) => `${subjectById.get(s.subject_id)?.name ?? "otra clase"} (${WEEKDAY_LABELS[s.weekday].toLowerCase()} ${formatTime(s.start_time)})`)
                .join(", ")}. Puedes guardarla igual.
            </p>
          )}
          <FormError message={error} />
        </form>
      </Modal>
      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar clase"
        message={`¿Eliminar la clase de ${session ? subjectById.get(session.subject_id)?.name ?? "esta materia" : ""} del ${session ? WEEKDAY_LABELS[session.weekday].toLowerCase() : ""}?`}
        onConfirm={async () => {
          if (session) await deleteClassSession(session.id);
          onClose();
        }}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}
