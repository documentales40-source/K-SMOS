import type { Metadata } from "next";
import { Wallet } from "lucide-react";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Finanzas" };

export default function FinanzasPage() {
  return (
    <ComingSoon
      title="Finanzas"
      phase="Fase 3"
      icon={Wallet}
      features={["Registro de ingresos y gastos", "Presupuesto mensual", "Gráficas de tus finanzas"]}
    />
  );
}
