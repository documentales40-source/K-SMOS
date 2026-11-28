import type { Metadata } from "next";
import { DashboardView } from "@/components/views/dashboard-view";

export const metadata: Metadata = { title: "Hoy" };

export default function HomePage() {
  return <DashboardView />;
}
