"use client";

import { useEffect, useId, useState } from "react";
import { useData } from "@/components/providers/data-provider";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { formatMoney, parseAmount, sumMoney } from "@/lib/finance";
import type { NewSavingsGoal, SavingsGoal } from "@/lib/types";
import { MoneyInput, amountText } from "./money-input";
import { changedFields, useSubmit } from "./use-form-state";

export function GoalForm({ open, onClose, goal }: { open: boolean; onClose(): void; goal?: SavingsGoal | null }) {
  const { createGoal, updateGoal } = useData();
  const id = useId();
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [current, setCurrent] = useState("");
  const [deadline, setDeadline] = useState("");
  const { busy, error, setError, submit } = useSubmit(onClose);

  useEffect(() => {
    if (!open) return;
    setTitle(goal?.title ?? "");
    setTarget(amountText(goal?.target_amount));
    setCurrent(goal ? amountText(goal.current_amount) : "");
    setDeadline(goal?.deadline ?? "");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, goal?.id]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return setError("Escribe el nombre de la meta.");
    const targetAmount = parseAmount(target);
    if (typeof targetAmount === "string") return setError(`Meta: ${targetAmount}`);
    const currentAmount = current.trim() ? parseAmount(current, { allowZero: true }) : 0;
    if (typeof currentAmount === "string") return setError(`Ahorrado: ${currentAmount}`);
    const values: NewSavingsGoal = {
      title: title.trim(),
      target_amount: targetAmount,
      current_amount: currentAmount,
      deadline: deadline || null,
    };
    void submit(async () => {
      if (!goal) return createGoal(values);
      const patch = changedFields<NewSavingsGoal>(goal, values);
      if (Object.keys(patch).length > 0) await updateGoal(goal.id, patch);
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={goal ? "Editar meta" : "Nueva meta de ahorro"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form={id} loading={busy}>
            Guardar
          </Button>
        </>
      }
    >
      <form id={id} onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Field label="Nombre" htmlFor={`${id}-title`}>
          <Input
            id={`${id}-title`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ej. Laptop, Fondo de emergencia"
            maxLength={120}
            autoFocus
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Monto meta (USD)" htmlFor={`${id}-target`}>
            <MoneyInput id={`${id}-target`} value={target} onChange={(e) => setTarget(e.target.value)} />
          </Field>
          <Field label="Ya ahorrado (USD)" htmlFor={`${id}-current`}>
            <MoneyInput id={`${id}-current`} value={current} onChange={(e) => setCurrent(e.target.value)} />
          </Field>
        </div>
        <Field label="Fecha límite (opcional)" htmlFor={`${id}-deadline`}>
          <Input id={`${id}-deadline`} type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}

const MODES = [
  { value: "abonar", label: "Abonar" },
  { value: "retirar", label: "Retirar" },
] as const;

export function GoalContributionForm({ goal, onClose }: { goal: SavingsGoal | null; onClose(): void }) {
  const { addToGoal } = useData();
  const id = useId();
  const [mode, setMode] = useState<"abonar" | "retirar">("abonar");
  const [amount, setAmount] = useState("");
  const { busy, error, setError, submit } = useSubmit(onClose);

  useEffect(() => {
    if (!goal) return;
    setMode("abonar");
    setAmount("");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goal?.id]);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!goal) return;
    const parsed = parseAmount(amount);
    if (typeof parsed === "string") return setError(parsed);
    if (mode === "retirar" && parsed > goal.current_amount) {
      return setError(`Solo tienes ${formatMoney(goal.current_amount)} ahorrados en esta meta.`);
    }
    void submit(() => addToGoal(goal.id, mode === "abonar" ? parsed : -parsed));
  };

  const parsed = parseAmount(amount);
  const preview =
    goal && typeof parsed === "number"
      ? sumMoney([goal.current_amount, mode === "abonar" ? parsed : -parsed])
      : null;

  return (
    <Modal
      open={goal !== null}
      onClose={onClose}
      title={goal ? `Abonar a "${goal.title}"` : "Abonar"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form={id} loading={busy}>
            {mode === "abonar" ? "Abonar" : "Retirar"}
          </Button>
        </>
      }
    >
      <form id={id} onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Segmented label="Operación" value={mode} options={MODES} onChange={setMode} className="w-full" />
        <Field
          label="Monto (USD)"
          htmlFor={`${id}-amount`}
          hint={
            goal &&
            (preview !== null && preview >= 0
              ? `Quedarás con ${formatMoney(preview)} de ${formatMoney(goal.target_amount)}.`
              : `Llevas ${formatMoney(goal.current_amount)} de ${formatMoney(goal.target_amount)}.`)
          }
        >
          <MoneyInput id={`${id}-amount`} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}
