import type { Metadata } from "next";
import { SubjectsView } from "@/components/views/subjects-view";

export const metadata: Metadata = { title: "Materias y Notas" };

export default function MateriasPage() {
  return <SubjectsView />;
}
