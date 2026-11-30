import { ACHIEVEMENT_MAX_BYTES } from "@/lib/goals";
import { formatBytes } from "@/lib/resources";

/** Mensaje de error si el archivo no es del tipo permitido o pesa más de 25 MB. */
export function fileProblem(file: File, isAllowed: (file: File) => boolean, allowed: string): string | null {
  if (!isAllowed(file)) return `Formato no permitido. Usa ${allowed}.`;
  if (file.size > ACHIEVEMENT_MAX_BYTES) {
    return `El archivo pesa ${formatBytes(file.size)}; el máximo es ${formatBytes(ACHIEVEMENT_MAX_BYTES)}.`;
  }
  return null;
}
