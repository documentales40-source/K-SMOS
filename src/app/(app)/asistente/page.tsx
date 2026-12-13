import type { Metadata } from "next";
import { AssistantView } from "@/components/views/assistant-view";

export const metadata: Metadata = { title: "Asistente IA" };

export default function AsistentePage() {
  return <AssistantView />;
}
