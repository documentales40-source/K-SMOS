"use client";

import { useData } from "@/components/providers/data-provider";
import { Select } from "@/components/ui/form";

/** Desplegable de materias: primero las del ciclo activo, luego las de otros ciclos. "" = General. */
export function SubjectSelect({
  id,
  value,
  onChange,
  allLabel,
  className,
  ariaLabel,
}: {
  id?: string;
  value: string;
  onChange(value: string): void;
  /** Si se pasa, agrega una opción "todas" con valor "all" (para filtros). */
  allLabel?: string;
  className?: string;
  ariaLabel?: string;
}) {
  const { cycles, subjects, activeCycle } = useData();
  const orderedCycles = [...cycles].sort((a, b) => Number(b.id === activeCycle?.id) - Number(a.id === activeCycle?.id));
  return (
    <Select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={className} aria-label={ariaLabel}>
      {allLabel && <option value="all">{allLabel}</option>}
      <option value="">General (sin materia)</option>
      {orderedCycles.map((cycle) => {
        const list = subjects.filter((subject) => subject.cycle_id === cycle.id);
        if (list.length === 0) return null;
        return (
          <optgroup key={cycle.id} label={cycle.id === activeCycle?.id ? `${cycle.name} (activo)` : cycle.name}>
            {list.map((subject) => (
              <option key={subject.id} value={subject.id}>
                {subject.name}
              </option>
            ))}
          </optgroup>
        );
      })}
    </Select>
  );
}
