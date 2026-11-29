import type { Metadata } from "next";
import { TasksView } from "@/components/views/tasks-view";

export const metadata: Metadata = { title: "Tareas" };

export default function TareasPage() {
  return <TasksView />;
}
