"use client";

import { CalendarClock, Plus } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Button, IconButton } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { WEEKDAYS, WEEKDAY_LABELS, isoWeekday, sessionsOn } from "@/lib/schedule";
import type { ClassSession, Weekday } from "@/lib/types";
import { ClassItem } from "./class-item";

export function WeekSchedule({ onOpen, onAdd }: { onOpen(session: ClassSession): void; onAdd(weekday?: Weekday): void }) {
  const { activeCycle, activeSubjects, activeClassSessions, subjectById } = useData();
  const today = isoWeekday(new Date());

  if (!activeCycle || activeSubjects.length === 0) {
    return (
      <EmptyState
        href="/materias"
        icon={CalendarClock}
        title="Primero agrega tus materias"
        description="El horario usa las materias del ciclo activo. Agrégalas en Materias y vuelve aquí."
      />
    );
  }

  if (activeClassSessions.length === 0) {
    return (
      <EmptyState
        icon={CalendarClock}
        title="Arma tu horario"
        description="Agrega qué materia tienes cada día, a qué hora y en qué aula. Lo verás en Hoy y en el Calendario."
      >
        <Button onClick={() => onAdd()}>
          <Plus className="size-4" /> Agregar clase
        </Button>
      </EmptyState>
    );
  }

  // De lunes a viernes siempre; sábado y domingo solo si tienen clases.
  const days = WEEKDAYS.filter((day) => day <= 5 || activeClassSessions.some((s) => s.weekday === day));

  return (
    <div
      className="grid gap-3 md:grid-cols-2 xl:grid-cols-3"
    >
      {days.map((day) => {
        const list = sessionsOn(activeClassSessions, day);
        const isToday = day === today;
        return (
          <Card key={day} className={cn("p-2 sm:p-2.5", isToday && "border-nebula/50")}>
            <div className="mb-1 flex items-center justify-between gap-2 px-2 pt-1">
              <h3 className={cn("font-semibold", isToday ? "text-nebula" : "text-fg")}>
                {WEEKDAY_LABELS[day]}
                {isToday && <span className="ml-2 rounded-md bg-nebula/15 px-1.5 py-0.5 text-xs font-medium">Hoy</span>}
              </h3>
              <IconButton label={`Agregar clase el ${WEEKDAY_LABELS[day].toLowerCase()}`} onClick={() => onAdd(day)}>
                <Plus className="size-4" />
              </IconButton>
            </div>
            {list.length === 0 ? (
              <p className="px-2 py-3 text-sm text-muted">Sin clases</p>
            ) : (
              list.map((session) => (
                <ClassItem key={session.id} session={session} subject={subjectById.get(session.subject_id)} onClick={() => onOpen(session)} />
              ))
            )}
          </Card>
        );
      })}
    </div>
  );
}
