/** Convierte texto a número aceptando coma o punto decimal. Devuelve null si está vacío. */
export function parseDecimal(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  if (trimmed === "") return null;
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return NaN;
  return Number(trimmed);
}

export function decimalPlaces(value: string): number {
  const [, decimals = ""] = value.trim().replace(",", ".").split(".");
  return decimals.length;
}
