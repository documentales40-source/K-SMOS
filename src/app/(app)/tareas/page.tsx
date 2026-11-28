import type { Metadata } from "next";
import { CheckSquare } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Tareas" };

export default function TareasPage() {
  return (
    <ComingSoon
      title="Tracker de Tareas"
      phase="Fase 2"
      icon={CheckSquare}
      features={["Tareas por materia con prioridad y fecha límite", "Vista tipo tablero y lista", "Recordatorios de entregas"]}
    />
  );
}
