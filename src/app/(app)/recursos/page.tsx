import type { Metadata } from "next";
import { FolderOpen } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Recursos" };

export default function RecursosPage() {
  return (
    <ComingSoon
      title="Banco de Recursos"
      phase="Fase 2"
      icon={FolderOpen}
      features={["Enlaces, apuntes y archivos por materia", "Búsqueda y etiquetas", "Acceso rápido desde el celular"]}
    />
  );
}
