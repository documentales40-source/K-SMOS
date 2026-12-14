"use client";

import { useEffect, useMemo, useState } from "react";
import { BookOpen, CalendarClock, CalendarDays, ChevronLeft, ChevronRight, GraduationCap, LayoutGrid, List, PartyPopper, Plus } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { CycleManager, CycleSwitcher } from "@/components/academics/cycle-manager";
import { EvaluationForm } from "@/components/academics/evaluation-form";
import { EvaluationItem } from "@/components/academics/evaluation-item";
import { EventForm } from "@/components/calendar/event-form";
import { EventItem } from "@/components/calendar/event-item";
import { ClassForm } from "@/components/schedule/class-form";
import { ClassItem } from "@/components/schedule/class-item";
import { WeekSchedule } from "@/components/schedule/week-schedule";
import { RemindersButton } from "@/components/pwa/reminders-button";
import { PageLoader } from "@/components/academics/page-loader";
import { Button, IconButton } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { EVENT_KINDS, compareEvents, formatTime } from "@/lib/calendar-events";
import { cn } from "@/lib/cn";
import { MONTHS, WEEKDAYS_SHORT, daysUntil, formatLongDate, parseISODate, relativeDays, toISODate, todayISO } from "@/lib/dates";
import { isoWeekday, sessionsOn } from "@/lib/schedule";
import type { CalendarEvent, ClassSession, Evaluation, Weekday } from "@/lib/types";

type View = "month" | "agenda" | "schedule";
type Entry = { type: "evaluation"; item: Evaluation } | { type: "event"; item: CalendarEvent };
type FormState =
  | { kind: "closed" }
  | { kind: "choose"; date?: string }
  | { kind: "evaluation"; evaluation: Evaluation | null; date?: string }
  | { kind: "event"; event: CalendarEvent | null; date?: string }
  | { kind: "class"; session: ClassSession | null; weekday?: Weekday };

function buildMonthGrid(month: Date): Date[] {
  const first = new Date(month.getFullYear(), month.getMonth(), 1);
  const offset = (first.getDay() + 6) % 7;
  const start = new Date(first);
  start.setDate(first.getDate() - offset);
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({ length: cells }, (_, i) => {
    const date = new Date(start);
    date.setDate(start.getDate() + i);
    return date;
  });
}

export function CalendarView() {
  const { loading, activeSubjects, activeClassSessions, evaluations, calendarEvents, subjectById } = useData();
  const [view, setView] = useState<View>("month");
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selected, setSelected] = useState(todayISO);
  const [showPast, setShowPast] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [form, setForm] = useState<FormState>({ kind: "closed" });

  useEffect(() => {
    if (window.location.hash === "#horario") setView("schedule");
    else if (window.matchMedia("(max-width: 639px)").matches) setView("agenda");
  }, []);

  const byDate = useMemo(() => {
    const subjectIds = new Set(activeSubjects.map((s) => s.id));
    const map = new Map<string, Entry[]>();
    const add = (date: string, entry: Entry) => map.set(date, [...(map.get(date) ?? []), entry]);
    for (const evaluation of evaluations) {
      if (evaluation.due_date && subjectIds.has(evaluation.subject_id)) add(evaluation.due_date, { type: "evaluation", item: evaluation });
    }
    for (const event of [...calendarEvents].sort(compareEvents)) add(event.date, { type: "event", item: event });
    return map;
  }, [evaluations, calendarEvents, activeSubjects]);

  if (loading) return <PageLoader />;

  const today = todayISO();
  const grid = buildMonthGrid(month);
  const selectedEvents = byDate.get(selected) ?? [];
  const selectedClasses = sessionsOn(activeClassSessions, isoWeekday(parseISODate(selected)));
  const agendaDates = [...byDate.keys()].filter((date) => showPast || date >= today).sort();

  const openNew = (date?: string) => setForm({ kind: "choose", date });
  const openClass = (session: ClassSession | null, weekday?: Weekday) => setForm({ kind: "class", session, weekday });
  const openEntry = (entry: Entry) =>
    setForm(entry.type === "evaluation" ? { kind: "evaluation", evaluation: entry.item } : { kind: "event", event: entry.item });
  const closeForm = () => setForm({ kind: "closed" });
  const entryColor = (entry: Entry) =>
    entry.type === "evaluation"
      ? subjectById.get(entry.item.subject_id)?.color ?? "#94a3b8"
      : (EVENT_KINDS[entry.item.kind] ?? EVENT_KINDS.otro).color;
  const entryLabel = (entry: Entry) =>
    entry.type === "evaluation"
      ? `${entry.item.name} · ${entry.item.weight}%`
      : `${entry.item.start_time ? `${formatTime(entry.item.start_time)} ` : ""}${entry.item.title}`;
  const renderEntry = (entry: Entry) =>
    entry.type === "evaluation" ? (
      <EvaluationItem
        key={entry.item.id}
        evaluation={entry.item}
        subject={subjectById.get(entry.item.subject_id)}
        showDate={false}
        onClick={() => openEntry(entry)}
      />
    ) : (
      <EventItem key={entry.item.id} event={entry.item} onClick={() => openEntry(entry)} />
    );
  const shiftMonth = (delta: number) => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + delta, 1));
  const goToday = () => {
    const now = new Date();
    setMonth(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelected(today);
  };

  return (
    <>
      <PageHeader
        title="Calendario"
        subtitle={<CycleSwitcher onOpen={() => setManagerOpen(true)} />}
        actions={
          <>
            <RemindersButton />
              <div className="inline-flex rounded-xl border border-nebula/15 bg-abyss/60 p-1">
                {([
                  ["month", LayoutGrid, "Mes"],
                  ["agenda", List, "Agenda"],
                  ["schedule", CalendarClock, "Horario"],
                ] as const).map(([value, Icon, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setView(value)}
                    aria-pressed={view === value}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                      view === value ? "bg-nebula/15 text-nebula" : "text-muted hover:text-fg",
                    )}
                  >
                    <Icon className="size-4" /> {label}
                  </button>
                ))}
              </div>
              <Button onClick={() => (view === "schedule" ? openClass(null) : openNew(view === "month" ? selected : today))}>
                <Plus className="size-4" /> Agregar
              </Button>
          </>
        }
      />

      {view === "schedule" ? (
        <WeekSchedule onOpen={(session) => openClass(session)} onAdd={(weekday) => openClass(null, weekday)} />
      ) : view === "month" ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <Card className="p-3 sm:p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-lg font-semibold capitalize text-fg">
                {MONTHS[month.getMonth()]} {month.getFullYear()}
              </h2>
              <div className="flex items-center gap-1">
                <Button variant="ghost" size="sm" onClick={goToday}>
                  Hoy
                </Button>
                <IconButton label="Mes anterior" onClick={() => shiftMonth(-1)}>
                  <ChevronLeft className="size-5" />
                </IconButton>
                <IconButton label="Mes siguiente" onClick={() => shiftMonth(1)}>
                  <ChevronRight className="size-5" />
                </IconButton>
              </div>
            </div>
            <div className="grid grid-cols-7 text-center text-xs font-medium text-muted">
              {WEEKDAYS_SHORT.map((day) => (
                <div key={day} className="py-1.5">
                  {day}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {grid.map((date) => {
                const iso = toISODate(date);
                const events = byDate.get(iso) ?? [];
                const inMonth = date.getMonth() === month.getMonth();
                const isToday = iso === today;
                const isSelected = iso === selected;
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelected(iso)}
                    onDoubleClick={() => openNew(iso)}
                    aria-label={`${formatLongDate(iso)}${events.length ? `, ${events.length} ${events.length === 1 ? "fecha" : "fechas"}` : ""}`}
                    aria-pressed={isSelected}
                    className={cn(
                      "flex min-h-14 flex-col items-stretch rounded-xl border p-1 text-left transition-colors sm:min-h-24 sm:p-1.5",
                      isSelected ? "border-nebula/60 bg-nebula/10" : "border-transparent hover:bg-nebula/5",
                      !inMonth && "opacity-40",
                    )}
                  >
                    <span
                      className={cn(
                        "mx-auto flex size-7 items-center justify-center rounded-full text-sm sm:mx-0",
                        isToday ? "bg-pulse font-semibold text-deep shadow-[0_0_14px_rgba(255,61,142,0.65)]" : "text-fg/90",
                      )}
                    >
                      {date.getDate()}
                    </span>
                    <span className="mt-1 flex flex-wrap justify-center gap-0.5 sm:hidden">
                      {events.slice(0, 3).map((entry) => (
                        <span key={entry.item.id} className="size-1.5 rounded-full" style={{ backgroundColor: entryColor(entry) }} />
                      ))}
                    </span>
                    <span className="mt-1 hidden space-y-0.5 sm:block">
                      {events.slice(0, 2).map((entry) => {
                        const color = entryColor(entry);
                        return (
                          <span
                            key={entry.item.id}
                            className="block truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium"
                            style={{ backgroundColor: `${color}26`, color }}
                          >
                            {entryLabel(entry)}
                          </span>
                        );
                      })}
                      {events.length > 2 && (
                        <span className="block px-1 text-[11px] text-muted">+{events.length - 2} más</span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="h-fit">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-nebula">
                  {relativeDays(daysUntil(selected))}
                </p>
                <h3 className="font-semibold capitalize text-fg">{formatLongDate(selected)}</h3>
              </div>
              <IconButton label="Agregar en este día" onClick={() => openNew(selected)}>
                <Plus className="size-5" />
              </IconButton>
            </div>
            {selectedEvents.length === 0 && selectedClasses.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">Nada para este día.</p>
            ) : (
              <div className="-mx-3">
                {selectedEvents.map(renderEntry)}
              </div>
            )}
            {selectedClasses.length > 0 && (
              <>
                <p className="mt-3 mb-1 text-xs font-semibold uppercase tracking-wide text-fg/70">Clases</p>
                <div className="-mx-3">
                  {selectedClasses.map((session) => (
                    <ClassItem
                      key={session.id}
                      session={session}
                      subject={subjectById.get(session.subject_id)}
                      onClick={() => openClass(session)}
                    />
                  ))}
                </div>
              </>
            )}
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          <label className="flex items-center gap-2 text-sm text-muted">
            <input
              type="checkbox"
              checked={showPast}
              onChange={(e) => setShowPast(e.target.checked)}
              className="size-4 rounded border-nebula/25 accent-nebula"
            />
            Mostrar fechas pasadas
          </label>
          {agendaDates.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No hay fechas próximas"
              description="Aquí aparecen tus evaluaciones con fecha y tus eventos, como reuniones, fiestas o cumpleaños."
            >
              <Button onClick={() => openNew(today)}>
                <Plus className="size-4" /> Agregar
              </Button>
            </EmptyState>
          ) : (
            agendaDates.map((date) => {
              const days = daysUntil(date);
              return (
                <section key={date}>
                  <h3 className="mb-1.5 flex items-baseline gap-2 px-1">
                    <span className="font-semibold capitalize text-fg">{formatLongDate(date)}</span>
                    <span className={cn("text-xs font-medium", days < 0 ? "text-muted/70" : days <= 2 ? "text-pulse" : "text-nebula")}>
                      {relativeDays(days)}
                    </span>
                  </h3>
                  <Card className="p-1 sm:p-1.5">
                    {(byDate.get(date) ?? []).map(renderEntry)}
                  </Card>
                </section>
              );
            })
          )}
        </div>
      )}

      <CycleManager open={managerOpen} onClose={() => setManagerOpen(false)} />
      <Modal open={form.kind === "choose"} onClose={closeForm} title="¿Qué quieres agregar?">
        <div className="grid gap-3 sm:grid-cols-3">
          {([
            {
              type: "evaluation",
              Icon: GraduationCap,
              title: "Evaluación",
              text: activeSubjects.length ? "Parcial, laboratorio o tarea con nota de una materia." : "Primero agrega una materia en el ciclo activo.",
              color: "text-nebula",
              ring: "hover:border-nebula/50 hover:bg-nebula/10",
              disabled: !activeSubjects.length,
            },
            {
              type: "event",
              Icon: PartyPopper,
              title: "Evento",
              text: "Reunión, fiesta, cumpleaños o cualquier fecha que quieras recordar.",
              color: "text-pulse",
              ring: "hover:border-pulse/50 hover:bg-pulse/10",
              disabled: false,
            },
            {
              type: "class",
              Icon: BookOpen,
              title: "Clase",
              text: activeSubjects.length ? "Una clase de tu horario semanal, con hora y aula." : "Primero agrega una materia en el ciclo activo.",
              color: "text-nebula",
              ring: "hover:border-nebula/50 hover:bg-nebula/10",
              disabled: !activeSubjects.length,
            },
          ] as const).map(({ type, Icon, title, text, color, ring, disabled }) => (
            <button
              key={type}
              type="button"
              disabled={disabled}
              onClick={() => {
                const date = form.kind === "choose" ? form.date : undefined;
                setForm(
                  type === "evaluation"
                    ? { kind: "evaluation", evaluation: null, date }
                    : type === "event"
                      ? { kind: "event", event: null, date }
                      : { kind: "class", session: null, weekday: date ? isoWeekday(parseISODate(date)) : undefined },
                );
              }}
              className={cn(
                "flex flex-col items-start gap-2 rounded-2xl border border-nebula/15 bg-deep/60 p-4 text-left transition-colors",
                "focus-visible:outline-2 focus-visible:outline-nebula disabled:cursor-not-allowed disabled:opacity-50",
                !disabled && ring,
              )}
            >
              <Icon className={cn("size-6", color)} />
              <span className="text-base font-semibold text-fg">{title}</span>
              <span className="text-sm text-fg/75">{text}</span>
            </button>
          ))}
        </div>
      </Modal>
      <EvaluationForm
        open={form.kind === "evaluation"}
        evaluation={form.kind === "evaluation" ? form.evaluation : null}
        defaultDate={form.kind === "evaluation" ? form.date : undefined}
        onClose={closeForm}
      />
      <ClassForm
        open={form.kind === "class"}
        session={form.kind === "class" ? form.session : null}
        defaultWeekday={form.kind === "class" ? form.weekday : undefined}
        onClose={closeForm}
      />
      <EventForm
        open={form.kind === "event"}
        event={form.kind === "event" ? form.event : null}
        defaultDate={form.kind === "event" ? form.date : undefined}
        onClose={closeForm}
      />
    </>
  );
}
