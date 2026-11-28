"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { BookOpen, CalendarClock, ChevronRight, Hourglass, TrendingUp } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import { EvaluationItem } from "@/components/academics/evaluation-item";
import { GradeBadge } from "@/components/academics/grade-badge";
import { NoActiveCycle } from "@/components/academics/no-cycle";
import { PageLoader } from "@/components/academics/page-loader";
import { Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { formatLongDate, parseISODate, relativeDays, daysUntil, toISODate } from "@/lib/dates";
import { cycleAverage, formatGrade, subjectStats } from "@/lib/grades";

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

function countdown(dueDate: string, now: Date) {
  const diff = parseISODate(dueDate).getTime() - now.getTime();
  if (diff <= 0) return "¡Es hoy!";
  const totalMinutes = Math.floor(diff / 60_000);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor((totalMinutes % 1440) / 60);
  const minutes = totalMinutes % 60;
  return days > 0 ? `${days} d ${hours} h` : `${hours} h ${minutes} min`;
}

function StatCard({
  icon: Icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
  detail?: React.ReactNode;
  tone: string;
}) {
  return (
    <Card className="flex items-start gap-3">
      <div className={cn("flex size-11 shrink-0 items-center justify-center rounded-xl", tone)}>
        <Icon className="size-5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="truncate text-2xl font-bold tabular-nums text-slate-900">{value}</p>
        {detail && <p className="truncate text-xs text-slate-500">{detail}</p>}
      </div>
    </Card>
  );
}

export function DashboardView() {
  const { user } = useAuth();
  const { loading, activeCycle, activeSubjects, evaluationsBySubject, subjectById } = useData();
  const now = useNow(30_000);

  if (loading) return <PageLoader />;

  const today = toISODate(now);
  const hour = now.getHours();
  const greeting = hour < 12 ? "Buenos días" : hour < 19 ? "Buenas tardes" : "Buenas noches";
  const name = user?.email ? user.email.split("@")[0] : null;

  const header = (
    <PageHeader
      title={name ? `${greeting}, ${name}` : greeting}
      subtitle={<span className="capitalize">{formatLongDate(today)}{activeCycle ? ` · ${activeCycle.name}` : ""}</span>}
    />
  );

  if (!activeCycle) {
    return (
      <>
        {header}
        <NoActiveCycle />
      </>
    );
  }

  const average = cycleAverage(activeSubjects, evaluationsBySubject);
  const upcoming = activeSubjects
    .flatMap((subject) => evaluationsBySubject.get(subject.id) ?? [])
    .filter((evaluation) => evaluation.due_date && evaluation.due_date >= today && evaluation.grade === null)
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!))
    .slice(0, 5);
  const next = upcoming[0];
  const nextSubject = next ? subjectById.get(next.subject_id) : undefined;

  return (
    <>
      {header}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          icon={TrendingUp}
          label="Promedio global del ciclo"
          value={formatGrade(average)}
          detail={average === null ? "Aún sin notas" : "Según actividades calificadas"}
          tone="bg-indigo-50 text-indigo-600"
        />
        <StatCard
          icon={BookOpen}
          label="Materias activas"
          value={activeSubjects.length}
          detail={activeCycle.name}
          tone="bg-emerald-50 text-emerald-600"
        />
        <StatCard
          icon={Hourglass}
          label="Próxima evaluación"
          value={next ? countdown(next.due_date!, now) : "—"}
          detail={next ? `${next.name} · ${nextSubject?.name ?? ""}` : "Nada pendiente con fecha"}
          tone="bg-amber-50 text-amber-600"
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Próximas evaluaciones</h2>
            <Link href="/calendario" className="inline-flex items-center text-sm font-medium text-indigo-600">
              Calendario <ChevronRight className="size-4" />
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState icon={CalendarClock} title="Todo al día" description="No tienes evaluaciones pendientes con fecha." />
          ) : (
            <div className="-mx-3">
              {upcoming.map((evaluation) => {
                const days = daysUntil(evaluation.due_date!, now);
                return (
                  <EvaluationItem
                    key={evaluation.id}
                    evaluation={evaluation}
                    subject={subjectById.get(evaluation.subject_id)}
                    trailing={
                      <span
                        className={cn(
                          "shrink-0 rounded-lg px-2 py-0.5 text-xs font-semibold",
                          days <= 2 ? "bg-red-50 text-red-600" : "bg-slate-100 text-slate-600",
                        )}
                      >
                        {relativeDays(days)}
                      </span>
                    }
                  />
                );
              })}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-slate-900">Progreso por materia</h2>
            <Link href="/materias" className="inline-flex items-center text-sm font-medium text-indigo-600">
              Materias <ChevronRight className="size-4" />
            </Link>
          </div>
          {activeSubjects.length === 0 ? (
            <EmptyState icon={BookOpen} title="Sin materias" description="Agrega materias al ciclo activo para ver tu progreso." />
          ) : (
            <ul className="space-y-4">
              {activeSubjects.map((subject) => {
                const stats = subjectStats(evaluationsBySubject.get(subject.id) ?? []);
                return (
                  <li key={subject.id}>
                    <Link href={`/materias/${subject.id}`} className="block">
                      <div className="mb-1.5 flex items-center gap-2">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: subject.color }} />
                        <span className="flex-1 truncate text-sm font-medium text-slate-800">{subject.name}</span>
                        <span className="text-xs text-slate-500">{stats.evaluatedPercent}% evaluado</span>
                        <GradeBadge value={stats.average} />
                      </div>
                      <ProgressBar value={stats.evaluatedPercent} color={subject.color} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
