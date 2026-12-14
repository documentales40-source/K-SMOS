"use client";

import Link from "next/link";
import { CalendarClock, ChevronRight } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Card, EmptyState } from "@/components/ui/card";
import { formatTime } from "@/lib/calendar-events";
import { cn } from "@/lib/cn";
import { WEEKDAY_LABELS, clockTime, isoWeekday, scheduleStatus, sessionsOn } from "@/lib/schedule";
import type { ClassSession } from "@/lib/types";
import { ClassItem } from "./class-item";

export function TodayClassesCard({ now, className }: { now: Date; className?: string }) {
  const { activeClassSessions, subjectById } = useData();
  const todays = sessionsOn(activeClassSessions, isoWeekday(now));
  const time = clockTime(now);
  const { current, next } = scheduleStatus(activeClassSessions, now);

  const describe = (session: ClassSession) => {
    const name = subjectById.get(session.subject_id)?.name ?? "Materia";
    return session.room ? `${name} · aula ${session.room}` : name;
  };
  const nextWhen = next
    ? next.daysAhead === 0
      ? formatTime(next.session.start_time)
      : `${next.daysAhead === 1 ? "mañana" : WEEKDAY_LABELS[next.session.weekday].toLowerCase()} ${formatTime(next.session.start_time)}`
    : null;

  return (
    <Card className={className}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="font-semibold text-fg">Clases de hoy</h2>
        <Link href="/calendario#horario" className="inline-flex items-center text-sm font-medium text-nebula">
          Horario <ChevronRight className="size-4" />
        </Link>
      </div>
      {activeClassSessions.length === 0 ? (
        <EmptyState
          href="/calendario#horario"
          icon={CalendarClock}
          title="Sin horario"
          description="Agrega tus clases para ver aquí qué materia tienes ahora y cuál sigue."
        />
      ) : (
        <>
          <div className="mb-2 grid gap-2 sm:grid-cols-2">
            <div className={cn("rounded-xl border px-3 py-2.5", current ? "border-pulse/40 bg-pulse/10" : "border-nebula/15 bg-deep/50")}>
              <p className={cn("text-xs font-semibold uppercase tracking-wide", current ? "text-pulse" : "text-fg/70")}>Ahora</p>
              <p className="mt-0.5 text-sm font-medium text-fg">
                {current ? describe(current) : "Sin clase"}
              </p>
              {current && <p className="text-xs text-fg/70">Termina a las {formatTime(current.end_time)}</p>}
            </div>
            <div className="rounded-xl border border-nebula/25 bg-nebula/10 px-3 py-2.5">
              <p className="text-xs font-semibold uppercase tracking-wide text-nebula">Siguiente</p>
              <p className="mt-0.5 text-sm font-medium text-fg">{next ? describe(next.session) : "—"}</p>
              {nextWhen && <p className="text-xs text-fg/70 first-letter:uppercase">{nextWhen}</p>}
            </div>
          </div>
          {todays.length === 0 ? (
            <p className="py-3 text-center text-sm text-muted">Hoy no tienes clases.</p>
          ) : (
            <div className="-mx-3">
              {todays.map((session) => (
                <ClassItem
                  key={session.id}
                  session={session}
                  subject={subjectById.get(session.subject_id)}
                  dimmed={session.end_time <= time}
                  trailing={
                    session === current ? (
                      <span className="shrink-0 rounded-lg bg-pulse/15 px-2 py-0.5 text-xs font-semibold text-pulse">Ahora</span>
                    ) : undefined
                  }
                />
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  );
}
