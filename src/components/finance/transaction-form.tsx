"use client";

import { useEffect, useId, useState } from "react";
import { useData } from "@/components/providers/data-provider";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input, Select } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { todayISO } from "@/lib/dates";
import { categoriesFor, parseAmount } from "@/lib/finance";
import type { NewTransaction, Transaction, TransactionType } from "@/lib/types";
import { MoneyInput, amountText } from "./money-input";
import { changedFields, useSubmit } from "./use-form-state";

const TYPES = [
  { value: "gasto", label: "Gasto" },
  { value: "ingreso", label: "Ingreso" },
] as const;

export function TransactionForm({
  open,
  onClose,
  transaction,
  defaultType = "gasto",
  defaultDate,
}: {
  open: boolean;
  onClose(): void;
  transaction?: Transaction | null;
  defaultType?: TransactionType;
  defaultDate?: string;
}) {
  const { createTransaction, updateTransaction } = useData();
  const id = useId();
  const [type, setType] = useState<TransactionType>("gasto");
  const [amount, setAmount] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const { busy, error, setError, submit } = useSubmit(onClose);

  useEffect(() => {
    if (!open) return;
    const initialType = transaction?.type ?? defaultType;
    setType(initialType);
    setAmount(amountText(transaction?.amount));
    setCategory(transaction?.category ?? categoriesFor(initialType)[0]);
    setDescription(transaction?.description ?? "");
    setDate(transaction?.date ?? defaultDate ?? todayISO());
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, transaction?.id]);

  const options = categoriesFor(type);
  const categoryOptions = options.includes(category) || !category ? options : [...options, category];

  const changeType = (next: TransactionType) => {
    setType(next);
    if (!categoriesFor(next).includes(category)) setCategory(categoriesFor(next)[0]);
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const parsed = parseAmount(amount);
    if (typeof parsed === "string") return setError(parsed);
    if (!date) return setError("Elige la fecha del movimiento.");
    const values: NewTransaction = {
      type,
      amount: parsed,
      category,
      description: description.trim() || null,
      date,
    };
    void submit(async () => {
      if (!transaction) return createTransaction(values);
      const patch = changedFields<NewTransaction>(transaction, values);
      if (Object.keys(patch).length > 0) await updateTransaction(transaction.id, patch);
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={transaction ? "Editar movimiento" : "Nuevo movimiento"}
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
        <Segmented label="Tipo de movimiento" value={type} options={TYPES} onChange={changeType} className="w-full" />
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Monto (USD)" htmlFor={`${id}-amount`}>
            <MoneyInput id={`${id}-amount`} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />
          </Field>
          <Field label="Fecha" htmlFor={`${id}-date`}>
            <Input id={`${id}-date`} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Categoría" htmlFor={`${id}-category`}>
          <Select id={`${id}-category`} value={category} onChange={(e) => setCategory(e.target.value)}>
            {categoryOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Descripción (opcional)" htmlFor={`${id}-description`}>
          <Input
            id={`${id}-description`}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={type === "gasto" ? "Ej. Almuerzo en la cafetería" : "Ej. Pago de medio tiempo"}
            maxLength={300}
          />
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}
