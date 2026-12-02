"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { EVENT_KINDS, EVENT_KIND_OPTIONS } from "@/lib/calendar-events";
import type { CalendarEvent, CalendarEventKind } from "@/lib/types";

export function EventForm({
  open,
  onClose,
  event,
  defaultDate,
}: {
  open: boolean;
  onClose(): void;
  event?: CalendarEvent | null;
  defaultDate?: string;
}) {
  const { createCalendarEvent, updateCalendarEvent, deleteCalendarEvent } = useData();
  const id = useId();
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<CalendarEventKind>("reunion");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const initial = useRef<CalendarEvent | null>(null);

  useEffect(() => {
    if (!open) return;
    initial.current = event ?? null;
    setTitle(event?.title ?? "");
    setKind(event?.kind ?? "reunion");
    setDate(event?.date ?? defaultDate ?? "");
    setTime(event?.start_time ?? "");
    setLocation(event?.location ?? "");
    setNotes(event?.notes ?? "");
    setError(null);
    // Solo se reinicia al abrir u otro evento, no cuando llegan datos de otro dispositivo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, event?.id, defaultDate]);

  const close = () => {
    if (!busy) onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim()) return setError("Escribe el nombre del evento.");
    if (!date) return setError("Elige la fecha.");
    const values = {
      title: title.trim(),
      kind,
      date,
      start_time: time || null,
      location: location.trim() || null,
      notes: notes.trim() || null,
    };
    setBusy(true);
    try {
      if (event) {
        // Solo se envían los campos cambiados para no pisar ediciones hechas en otro dispositivo.
        const original = initial.current ?? event;
        const patch = Object.fromEntries(
          Object.entries(values).filter(([key, value]) => original[key as keyof typeof values] !== value),
        ) as Partial<typeof values>;
        if (Object.keys(patch).length > 0) await updateCalendarEvent(event.id, patch);
      } else await createCalendarEvent(values);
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
        title={event ? "Editar evento" : "Nuevo evento"}
        footer={
          <>
            {event && (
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
          <Field label="Nombre del evento" htmlFor={`${id}-title`}>
            <Input
              id={`${id}-title`}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Reunión de grupo, Fiesta de Ana"
              maxLength={200}
              autoFocus
            />
          </Field>
          <Field label="Tipo" htmlFor={`${id}-kind`}>
            <Select id={`${id}-kind`} value={kind} onChange={(e) => setKind(e.target.value as CalendarEventKind)}>
              {EVENT_KIND_OPTIONS.map((value) => (
                <option key={value} value={value}>
                  {EVENT_KINDS[value].label}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Fecha" htmlFor={`${id}-date`}>
              <Input id={`${id}-date`} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </Field>
            <Field label="Hora (opcional)" htmlFor={`${id}-time`} hint="Sin hora = todo el día">
              <Input id={`${id}-time`} type="time" value={time} onChange={(e) => setTime(e.target.value)} />
            </Field>
          </div>
          <Field label="Lugar (opcional)" htmlFor={`${id}-location`}>
            <Input
              id={`${id}-location`}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ej. Biblioteca, Zoom, casa de Luis"
              maxLength={200}
            />
          </Field>
          <Field label="Notas (opcional)" htmlFor={`${id}-notes`}>
            <Textarea id={`${id}-notes`} rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <FormError message={error} />
        </form>
      </Modal>
      <ConfirmDialog
        open={confirmDelete}
        title="Eliminar evento"
        message={`¿Eliminar "${event?.title ?? ""}" del calendario?`}
        onConfirm={async () => {
          if (event) await deleteCalendarEvent(event.id);
          onClose();
        }}
        onClose={() => setConfirmDelete(false)}
      />
    </>
  );
}
