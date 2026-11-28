import type { Metadata } from "next";
import { CalendarView } from "@/components/views/calendar-view";

export const metadata: Metadata = { title: "Calendario" };

export default function CalendarioPage() {
  return <CalendarView />;
}
