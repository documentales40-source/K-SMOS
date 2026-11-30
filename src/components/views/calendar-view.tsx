"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, LayoutGrid, List, Plus } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { CycleManager, CycleSwitcher } from "@/components/academics/cycle-manager";
import { EvaluationForm } from "@/components/academics/evaluation-form";
import { EvaluationItem } from "@/components/academics/evaluation-item";
import { NoActiveCycle } from "@/components/academics/no-cycle";
import { RemindersButton } from "@/components/pwa/reminders-button";
import { PageLoader } from "@/components/academics/page-loader";
import { Button, IconButton } from "@/components/ui/button";
import { Card, EmptyState, PageHeader } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { MONTHS, WEEKDAYS_SHORT, daysUntil, formatLongDate, relativeDays, toISODate, todayISO } from "@/lib/dates";
import type { Evaluation } from "@/lib/types";

type View = "month" | "agenda";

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
  const { loading, activeCycle, activeSubjects, evaluations, subjectById } = useData();
  const [view, setView] = useState<View>("month");
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selected, setSelected] = useState(todayISO);
  const [showPast, setShowPast] = useState(false);
  const [managerOpen, setManagerOpen] = useState(false);
  const [form, setForm] = useState<{ open: boolean; evaluation: Evaluation | null; date?: string }>({
    open: false,
    evaluation: null,
  });

  useEffect(() => {
    if (window.matchMedia("(max-width: 639px)").matches) setView("agenda");
  }, []);

  const byDate = useMemo(() => {
    const subjectIds = new Set(activeSubjects.map((s) => s.id));
    const map = new Map<string, Evaluation[]>();
    for (const evaluation of evaluations) {
      if (!evaluation.due_date || !subjectIds.has(evaluation.subject_id)) continue;
      const list = map.get(evaluation.due_date) ?? [];
      list.push(evaluation);
      map.set(evaluation.due_date, list);
    }
    return map;
  }, [evaluations, activeSubjects]);

  if (loading) return <PageLoader />;

  const today = todayISO();
  const grid = buildMonthGrid(month);
  const selectedEvents = byDate.get(selected) ?? [];
  const agendaDates = [...byDate.keys()].filter((date) => showPast || date >= today).sort();

  const openNew = (date?: string) => setForm({ open: true, evaluation: null, date });
  const openEdit = (evaluation: Evaluation) => setForm({ open: true, evaluation });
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
            {activeCycle && (
            <>
              <div className="inline-flex rounded-xl border border-nebula/15 bg-abyss/60 p-1">
                {([
                  ["month", LayoutGrid, "Mes"],
                  ["agenda", List, "Agenda"],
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
              <Button onClick={() => openNew(view === "month" ? selected : undefined)} disabled={!activeSubjects.length}>
                <Plus className="size-4" /> Evaluación
              </Button>
            </>
            )}
          </>
        }
      />

      {!activeCycle ? (
        <NoActiveCycle />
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
                    aria-label={`${formatLongDate(iso)}${events.length ? `, ${events.length} evaluaciones` : ""}`}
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
                      {events.slice(0, 3).map((event) => (
                        <span
                          key={event.id}
                          className="size-1.5 rounded-full"
                          style={{ backgroundColor: subjectById.get(event.subject_id)?.color }}
                        />
                      ))}
                    </span>
                    <span className="mt-1 hidden space-y-0.5 sm:block">
                      {events.slice(0, 2).map((event) => {
                        const color = subjectById.get(event.subject_id)?.color;
                        return (
                          <span
                            key={event.id}
                            className="block truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium"
                            style={{ backgroundColor: `${color}26`, color }}
                          >
                            {event.name} · {event.weight}%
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
              <IconButton label="Agregar evaluación este día" onClick={() => openNew(selected)} disabled={!activeSubjects.length}>
                <Plus className="size-5" />
              </IconButton>
            </div>
            {selectedEvents.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted">Sin evaluaciones este día.</p>
            ) : (
              <div className="-mx-3">
                {selectedEvents.map((event) => (
                  <EvaluationItem
                    key={event.id}
                    evaluation={event}
                    subject={subjectById.get(event.subject_id)}
                    showDate={false}
                    onClick={() => openEdit(event)}
                  />
                ))}
              </div>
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
            Mostrar evaluaciones pasadas
          </label>
          {agendaDates.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title="No hay evaluaciones próximas"
              description="Las actividades con fecha que agregues en Materias aparecerán aquí automáticamente."
            >
              <Button onClick={() => openNew(today)} disabled={!activeSubjects.length}>
                <Plus className="size-4" /> Agregar evaluación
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
                    {(byDate.get(date) ?? []).map((event) => (
                      <EvaluationItem
                        key={event.id}
                        evaluation={event}
                        subject={subjectById.get(event.subject_id)}
                        showDate={false}
                        onClick={() => openEdit(event)}
                      />
                    ))}
                  </Card>
                </section>
              );
            })
          )}
        </div>
      )}

      <CycleManager open={managerOpen} onClose={() => setManagerOpen(false)} />
      <EvaluationForm
        open={form.open}
        evaluation={form.evaluation}
        defaultDate={form.date}
        onClose={() => setForm({ open: false, evaluation: null })}
      />
    </>
  );
}
