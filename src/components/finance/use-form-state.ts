"use client";

import { useState } from "react";

/** Estado común de los formularios de finanzas: enviar, error y cierre al guardar. */
export function useSubmit(onDone: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, submit };
}

/** Solo los campos que cambiaron, para no pisar ediciones hechas en otro dispositivo. */
export function changedFields<T extends object>(original: T, values: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(values).filter(([key, value]) => original[key as keyof T] !== value),
  ) as Partial<T>;
}
