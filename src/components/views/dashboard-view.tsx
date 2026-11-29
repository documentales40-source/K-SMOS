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
import { PriorityTasksCard } from "@/components/tasks/priority-tasks-card";
import { Card, EmptyState, PageHeader, ProgressBar } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { formatLongDate, parseISODate, relativeDays, daysUntil, toISODate } from "@/lib/dates";
import { cycleSummary, formatGrade, subjectStats } from "@/lib/grades";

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
        <p className="text-xs font-medium text-muted">{label}</p>
        <p className="truncate text-2xl font-bold tabular-nums text-fg">{value}</p>
        {detail && <p className="truncate text-xs text-muted">{detail}</p>}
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
    <>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-24 -z-10 h-96 md:-top-32"
        style={{
          background:
            "radial-gradient(55% 70% at 50% 0%, rgba(57, 212, 226, 0.13), transparent 70%), radial-gradient(45% 90% at 12% 0%, rgba(15, 45, 58, 0.9), transparent 70%)",
        }}
      />
      <PageHeader
      title={name ? `${greeting}, ${name}` : greeting}
      subtitle={<span className="capitalize">{formatLongDate(today)}{activeCycle ? ` · ${activeCycle.name}` : ""}</span>}
      />
    </>
  );

  if (!activeCycle) {
    return (
      <>
        {header}
        <NoActiveCycle />
        <PriorityTasksCard now={now} className="mt-5" />
      </>
    );
  }

  const summary = cycleSummary(activeSubjects, evaluationsBySubject);
  const upcoming = activeSubjects
    .flatMap((subject) => evaluationsBySubject.get(subject.id) ?? [])
    .filter((evaluation) => evaluation.due_date && evaluation.due_date >= today && evaluation.grade === null)
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!))
    .slice(0, 5);
  const next = upcoming[0];
  const nextSubject = next ? subjectById.get(next.subject_id) : undefined;
  const nextIsUrgent = next ? daysUntil(next.due_date!, now) <= 2 : false;

  return (
    <>
      {header}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard
          icon={TrendingUp}
          label="Promedio ponderado del ciclo"
          value={formatGrade(summary.average)}
          detail={
            summary.average === null
              ? "Aún sin notas"
              : `${summary.totalUV} UV · ${summary.gradedSubjects} de ${activeSubjects.length} materias con nota`
          }
          tone="bg-nebula/15 text-nebula"
        />
        <StatCard
          icon={BookOpen}
          label="Materias activas"
          value={activeSubjects.length}
          detail={activeCycle.name}
          tone="bg-nebula/15 text-nebula"
        />
        <StatCard
          icon={Hourglass}
          label="Próxima evaluación"
          value={next ? countdown(next.due_date!, now) : "—"}
          detail={next ? `${next.name} · ${nextSubject?.name ?? ""}` : "Nada pendiente con fecha"}
          tone={nextIsUrgent ? "bg-pulse/15 text-pulse" : "bg-nebula/15 text-nebula"}
        />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <Card>
          <div className="mb-2 flex items-center justify-between">
            <h2 className="font-semibold text-fg">Próximas evaluaciones</h2>
            <Link href="/calendario" className="inline-flex items-center text-sm font-medium text-nebula">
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
                          days <= 2 ? "bg-pulse/15 text-pulse" : "bg-white/5 text-muted",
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

        <PriorityTasksCard now={now} />

        <Card className="lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold text-fg">Progreso por materia</h2>
            <Link href="/materias" className="inline-flex items-center text-sm font-medium text-nebula">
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
                        <span className="flex-1 truncate text-sm font-medium text-fg">{subject.name}</span>
                        <span className="text-xs text-muted">{stats.evaluatedPercent}% evaluado</span>
                        <GradeBadge value={stats.average} />
                      </div>
                      <ProgressBar value={stats.evaluatedPercent} />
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
