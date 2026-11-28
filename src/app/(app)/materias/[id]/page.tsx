import type { Metadata } from "next";
import { SubjectDetailView } from "@/components/views/subject-detail-view";

export const metadata: Metadata = { title: "Materia" };

export default async function SubjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <SubjectDetailView subjectId={id} />;
}
