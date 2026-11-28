"use client";

import { useState } from "react";
import { GraduationCap, Plus, Sparkles } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";
import { FormError } from "@/components/ui/form";
import { CycleManager } from "./cycle-manager";

export function NoActiveCycle() {
  const { cycles, loadSampleData } = useData();
  const [managerOpen, setManagerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSample = async () => {
    setBusy(true);
    setError(null);
    try {
      await loadSampleData();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <EmptyState
        icon={GraduationCap}
        title={cycles.length ? "No hay un ciclo activo" : "Empecemos por tu ciclo académico"}
        description={
          cycles.length
            ? "Elige el ciclo que estás cursando para ver tus materias y notas."
            : "Crea tu ciclo actual (por ejemplo, “Ciclo 02-2026”) y luego agrega tus materias."
        }
      >
        <Button onClick={() => setManagerOpen(true)}>
          <Plus className="size-4" /> {cycles.length ? "Elegir ciclo" : "Crear ciclo"}
        </Button>
        {cycles.length === 0 && (
          <Button variant="secondary" onClick={handleSample} loading={busy}>
            <Sparkles className="size-4" /> Ver con datos de ejemplo
          </Button>
        )}
      </EmptyState>
      <div className="mt-3">
        <FormError message={error} />
      </div>
      <CycleManager open={managerOpen} onClose={() => setManagerOpen(false)} />
    </>
  );
}
