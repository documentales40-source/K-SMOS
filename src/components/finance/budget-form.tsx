"use client";

import { useEffect, useId, useState } from "react";
import { useData } from "@/components/providers/data-provider";
import { Button } from "@/components/ui/button";
import { Field, FormError, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { EXPENSE_CATEGORIES, formatMonth, parseAmount } from "@/lib/finance";
import type { Budget } from "@/lib/types";
import { MoneyInput, amountText } from "./money-input";
import { useSubmit } from "./use-form-state";

export function BudgetForm({
  open,
  onClose,
  month,
  budget,
}: {
  open: boolean;
  onClose(): void;
  month: string;
  budget?: Budget | null;
}) {
  const { budgets, createBudget, updateBudget } = useData();
  const id = useId();
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState("");
  const { busy, error, setError, submit } = useSubmit(onClose);

  const used = new Set(budgets.filter((b) => b.month === month && b.id !== budget?.id).map((b) => b.category));
  const available = EXPENSE_CATEGORIES.filter((c) => !used.has(c));

  useEffect(() => {
    if (!open) return;
    setCategory(budget?.category ?? available[0] ?? "");
    setLimit(amountText(budget?.monthly_limit));
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, budget?.id]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!category) return setError("Ya tienes presupuesto en todas las categorías de este mes.");
    const parsed = parseAmount(limit);
    if (typeof parsed === "string") return setError(parsed);
    void submit(async () => {
      if (!budget) return createBudget({ category, monthly_limit: parsed, month });
      const patch = {
        ...(category !== budget.category && { category }),
        ...(parsed !== budget.monthly_limit && { monthly_limit: parsed }),
      };
      if (Object.keys(patch).length > 0) await updateBudget(budget.id, patch);
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={budget ? "Editar presupuesto" : "Nuevo presupuesto"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form={id} loading={busy} disabled={!category}>
            Guardar
          </Button>
        </>
      }
    >
      <form id={id} onSubmit={handleSubmit} className="space-y-4" noValidate>
        <p className="text-sm text-muted">
          Límite de gasto para <span className="font-medium capitalize text-fg">{formatMonth(month)}</span>. Te avisamos en rosa
          al llegar al 80%.
        </p>
        <Field label="Categoría" htmlFor={`${id}-category`}>
          <Select id={`${id}-category`} value={category} onChange={(e) => setCategory(e.target.value)} disabled={available.length === 0}>
            {available.length === 0 && <option value="">Sin categorías disponibles</option>}
            {available.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Límite mensual (USD)" htmlFor={`${id}-limit`}>
          <MoneyInput id={`${id}-limit`} value={limit} onChange={(e) => setLimit(e.target.value)} autoFocus />
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}
