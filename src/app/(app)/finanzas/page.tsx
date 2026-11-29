import type { Metadata } from "next";
import { FinanceView } from "@/components/views/finance-view";

export const metadata: Metadata = { title: "Finanzas" };

export default function FinanzasPage() {
  return <FinanceView />;
}
