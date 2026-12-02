import { Clock, MapPin } from "lucide-react";
import { EVENT_KINDS, formatTime } from "@/lib/calendar-events";
import type { CalendarEvent } from "@/lib/types";

export function EventItem({ event, onClick }: { event: CalendarEvent; onClick?(): void }) {
  const kind = EVENT_KINDS[event.kind] ?? EVENT_KINDS.otro;
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-nebula/5"
    >
      <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: kind.color }} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-fg">{event.title}</p>
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted">
          <span className="font-medium" style={{ color: kind.color }}>{kind.label}</span>
          {event.start_time && (
            <span className="inline-flex items-center gap-1"><Clock className="size-3" /> {formatTime(event.start_time)}</span>
          )}
          {event.location && (
            <span className="inline-flex min-w-0 items-center gap-1 truncate"><MapPin className="size-3 shrink-0" /> {event.location}</span>
          )}
        </p>
      </div>
    </button>
  );
}
