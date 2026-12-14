import { Clock, MapPin } from "lucide-react";
import { formatTime } from "@/lib/calendar-events";
import { cn } from "@/lib/cn";
import type { ClassSession, Subject } from "@/lib/types";

export function ClassItem({
  session,
  subject,
  onClick,
  trailing,
  dimmed,
}: {
  session: ClassSession;
  subject?: Subject;
  onClick?(): void;
  trailing?: React.ReactNode;
  /** Clase que ya terminó hoy. */
  dimmed?: boolean;
}) {
  const color = subject?.color ?? "#94a3b8";
  const content = (
    <>
      <span className="h-10 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-fg">{subject?.name ?? "Materia"}</p>
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-fg/70">
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Clock className="size-3" /> {formatTime(session.start_time)} – {formatTime(session.end_time)}
          </span>
          {session.room && (
            <span className="inline-flex min-w-0 items-center gap-1 truncate">
              <MapPin className="size-3 shrink-0" /> {session.room}
            </span>
          )}
        </p>
      </div>
      {trailing}
    </>
  );
  const className = cn(
    "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors",
    onClick && "hover:bg-nebula/5",
    dimmed && "opacity-55",
  );
  return onClick ? (
    <button type="button" onClick={onClick} className={className}>
      {content}
    </button>
  ) : (
    <div className={className}>{content}</div>
  );
}
