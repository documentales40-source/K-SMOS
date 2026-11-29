"use client";

import { useEffect, useState } from "react";
import { ListChecks, Plus, SearchX } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { PageLoader } from "@/components/academics/page-loader";
import { SubjectSelect } from "@/components/academics/subject-select";
import { TaskCard } from "@/components/tasks/task-card";
import { TaskForm } from "@/components/tasks/task-form";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { Select } from "@/components/ui/form";
import { ConfirmDialog } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { PRIORITY_LABELS, compareTasks } from "@/lib/tasks";
import type { Task, TaskPriority } from "@/lib/types";

type StatusFilter = "todas" | "pendientes" | "completadas";

const STATUS_OPTIONS = [
  { value: "todas", label: "Todas" },
  { value: "pendientes", label: "Pendientes" },
  { value: "completadas", label: "Completadas" },
] as const;

function useNow(intervalMs: number) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export function TasksView() {
  const { loading, tasks, deleteTask } = useData();
  const now = useNow(60_000);
  const [status, setStatus] = useState<StatusFilter>("pendientes");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState<TaskPriority | "all">("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [deleting, setDeleting] = useState<Task | null>(null);

  if (loading) return <PageLoader />;

  const openCount = tasks.filter((task) => task.status !== "completada").length;
  const doneCount = tasks.length - openCount;
  const visible = tasks
    .filter((task) =>
      status === "todas" ? true : status === "completadas" ? task.status === "completada" : task.status !== "completada",
    )
    .filter((task) => subjectFilter === "all" || (task.subject_id ?? "") === subjectFilter)
    .filter((task) => priorityFilter === "all" || task.priority === priorityFilter)
    .sort((a, b) => compareTasks(a, b, now));

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  return (
    <>
      <PageHeader
        title="Tracker de Tareas"
        subtitle={`${openCount} ${openCount === 1 ? "pendiente" : "pendientes"} · ${doneCount} ${doneCount === 1 ? "completada" : "completadas"}`}
        actions={
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nueva tarea
          </Button>
        }
      />

      {tasks.length === 0 ? (
        <EmptyState icon={ListChecks} title="Aún no tienes tareas" description="Crea tu primera tarea, asígnale una materia, fecha y prioridad, y ve marcando tu avance.">
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nueva tarea
          </Button>
        </EmptyState>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <Segmented label="Estado" value={status} options={STATUS_OPTIONS} onChange={setStatus} className="w-full sm:w-auto" />
            <div className="grid grid-cols-2 gap-2 sm:flex">
              <SubjectSelect
                value={subjectFilter}
                onChange={setSubjectFilter}
                allLabel="Todas las materias"
                ariaLabel="Filtrar por materia"
                className={subjectFilter !== "all" ? "border-nebula/60 text-nebula sm:w-56" : "sm:w-56"}
              />
              <Select
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as TaskPriority | "all")}
                aria-label="Filtrar por prioridad"
                className={priorityFilter !== "all" ? "border-nebula/60 text-nebula sm:w-44" : "sm:w-44"}
              >
                <option value="all">Toda prioridad</option>
                {(["alta", "media", "baja"] as const).map((value) => (
                  <option key={value} value={value}>
                    Prioridad {PRIORITY_LABELS[value].toLowerCase()}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          {visible.length === 0 ? (
            <EmptyState icon={SearchX} title="Nada por aquí" description="No hay tareas con estos filtros." />
          ) : (
            <div className="grid gap-3 lg:grid-cols-2">
              {visible.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  now={now}
                  onEdit={() => {
                    setEditing(task);
                    setFormOpen(true);
                  }}
                  onDelete={() => setDeleting(task)}
                />
              ))}
            </div>
          )}
        </>
      )}

      <TaskForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        task={editing}
        defaultSubjectId={subjectFilter === "all" ? "" : subjectFilter}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar tarea"
        message={<>¿Seguro que quieres eliminar <strong className="text-fg">{deleting?.title}</strong>?</>}
        onConfirm={() => deleteTask(deleting!.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
