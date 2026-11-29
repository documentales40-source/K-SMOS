import type { Subject } from "@/lib/types";

/** Etiqueta pequeña con el color y nombre de la materia (o "General"). */
export function SubjectTag({ subject }: { subject: Subject | undefined }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 truncate text-xs text-muted">
      <span
        className="size-2 shrink-0 rounded-full"
        style={{ backgroundColor: subject?.color ?? "#94a3b8" }}
        aria-hidden
      />
      <span className="truncate">{subject?.name ?? "General"}</span>
    </span>
  );
}
