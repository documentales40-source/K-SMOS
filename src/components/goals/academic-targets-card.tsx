"use client";

import { useState } from "react";
import { GraduationCap, Pencil, Target } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Button } from "@/components/ui/button";
import { Card, ProgressBar } from "@/components/ui/card";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { cn } from "@/lib/cn";
import type { TargetComparison } from "@/lib/goals";
import { formatGrade } from "@/lib/grades";
import { parseDecimal } from "@/lib/parse";
import { useAcademicProgress } from "./hooks";

function TargetBlock({
  icon: Icon,
  label,
  current,
  target,
  comparison,
  empty,
}: {
  icon: typeof Target;
  label: string;
  current: number | null;
  target: number | null;
  comparison: TargetComparison | null;
  empty: string;
}) {
  return (
    <div className="rounded-xl border border-nebula/10 bg-deep/60 p-4">
      <div className="mb-2 flex items-center gap-2 text-sm font-medium text-fg/90">
        <Icon className="size-4 text-nebula" /> {label}
      </div>
      <p className="text-3xl font-bold tabular-nums text-fg">
        {formatGrade(current)}
        <span className="ml-1 text-base font-medium text-muted">/ {target === null ? "—" : formatGrade(target)}</span>
      </p>
      {comparison ? (
        <>
          <ProgressBar value={comparison.percent} color="#39D4E2" className="mt-3" />
          <p className={cn("mt-2 text-sm", comparison.reached ? "font-semibold text-nebula" : "text-fg/80")}>
            {comparison.gap === null
              ? empty
              : comparison.reached
                ? comparison.gap < 0
                  ? `¡Superaste tu meta por ${Math.abs(comparison.gap).toFixed(2)} puntos!`
                  : "¡Meta alcanzada!"
                : `Te faltan ${comparison.gap.toFixed(2)} puntos para tu meta.`}
          </p>
        </>
      ) : (
        <p className="mt-3 text-sm text-muted">Todavía no defines esta meta.</p>
      )}
    </div>
  );
}

function parseTarget(value: string): number | null | "invalid" {
  if (!value.trim()) return null;
  const n = parseDecimal(value);
  return n === null || !Number.isFinite(n) || n < 0 || n > 10 ? "invalid" : Math.round(n * 100) / 100;
}

export function AcademicTargetsCard() {
  const { saveAcademicTarget } = useData();
  const progress = useAcademicProgress();
  const [open, setOpen] = useState(false);
  const [cycleValue, setCycleValue] = useState("");
  const [cumValue, setCumValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const edit = () => {
    setCycleValue(progress.target?.target_cycle_average?.toFixed(2) ?? "");
    setCumValue(progress.target?.target_cum?.toFixed(2) ?? "");
    setError(null);
    setOpen(true);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const target_cycle_average = parseTarget(cycleValue);
    const target_cum = parseTarget(cumValue);
    if (target_cycle_average === "invalid" || target_cum === "invalid") return setError("Las metas deben estar entre 0.00 y 10.00.");
    setBusy(true);
    try {
      await saveAcademicTarget({ target_cycle_average, target_cum });
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <div className="mb-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="font-semibold text-fg">Metas académicas</h2>
          <p className="text-xs text-muted">Se actualizan solas con tus notas y UV.</p>
        </div>
        <Button size="sm" variant="secondary" onClick={edit}>
          <Pencil className="size-4" /> {progress.target?.target_cycle_average != null || progress.target?.target_cum != null ? "Editar metas" : "Definir metas"}
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <TargetBlock
          icon={Target}
          label={progress.activeCycle ? `Promedio del ciclo · ${progress.activeCycle.name}` : "Promedio del ciclo"}
          current={progress.cycleAverage}
          target={progress.target?.target_cycle_average ?? null}
          comparison={progress.cycle}
          empty={progress.activeCycle ? "Aún no hay notas en este ciclo." : "No tienes un ciclo activo."}
        />
        <TargetBlock
          icon={GraduationCap}
          label="CUM de carrera"
          current={progress.cum}
          target={progress.target?.target_cum ?? null}
          comparison={progress.career}
          empty="Aún no hay materias con nota."
        />
      </div>

      <Modal
        open={open}
        title="Metas académicas"
        onClose={() => setOpen(false)}
        footer={
          <>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancelar</Button>
            <Button type="submit" form="targets-form" loading={busy}>Guardar</Button>
          </>
        }
      >
        <form id="targets-form" onSubmit={submit} className="space-y-4">
          <Field label="Meta de promedio del ciclo" htmlFor="target-cycle" hint="De 0.00 a 10.00. Déjalo vacío para no usarla.">
            <Input id="target-cycle" inputMode="decimal" placeholder="8.50" value={cycleValue} onChange={(e) => setCycleValue(e.target.value)} />
          </Field>
          <Field label="Meta de CUM de carrera" htmlFor="target-cum" hint="De 0.00 a 10.00.">
            <Input id="target-cum" inputMode="decimal" placeholder="8.00" value={cumValue} onChange={(e) => setCumValue(e.target.value)} />
          </Field>
          <FormError message={error} />
        </form>
      </Modal>
    </Card>
  );
}
