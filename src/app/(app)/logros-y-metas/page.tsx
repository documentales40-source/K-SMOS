import type { Metadata } from "next";
import { GoalsView } from "@/components/views/goals-view";

export const metadata: Metadata = { title: "Logros y Metas" };

export default function LogrosYMetasPage() {
  return <GoalsView />;
}
