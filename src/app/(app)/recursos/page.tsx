import type { Metadata } from "next";
import { ResourcesView } from "@/components/views/resources-view";

export const metadata: Metadata = { title: "Recursos" };

export default function RecursosPage() {
  return <ResourcesView />;
}
