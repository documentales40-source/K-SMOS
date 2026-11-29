"use client";

import {
  Archive,
  Code2,
  Download,
  ExternalLink,
  File,
  FileSpreadsheet,
  FileText,
  Folder,
  Image as ImageIcon,
  Link2,
  Pencil,
  Presentation,
  Trash2,
  Video,
  type LucideIcon,
} from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { SubjectTag } from "@/components/academics/subject-tag";
import { Button, IconButton } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { formatBytes, resourceKind, type ResourceKind } from "@/lib/resources";
import type { Resource } from "@/lib/types";

const KIND_ICONS: Record<ResourceKind, LucideIcon> = {
  pdf: FileText,
  doc: FileText,
  sheet: FileSpreadsheet,
  slides: Presentation,
  image: ImageIcon,
  archive: Archive,
  file: File,
  video: Video,
  code: Code2,
  folder: Folder,
  link: Link2,
};

function hostname(url: string | null) {
  try {
    return url ? new URL(url).hostname.replace(/^www\./, "") : "";
  } catch {
    return "";
  }
}

export function ResourceCard({
  resource,
  onOpen,
  onDownload,
  onEdit,
  onDelete,
  onTag,
}: {
  resource: Resource;
  onOpen(): void;
  onDownload(): void;
  onEdit(): void;
  onDelete(): void;
  onTag(tag: string): void;
}) {
  const { subjectById } = useData();
  const kind = resourceKind(resource);
  const Icon = KIND_ICONS[kind];
  const isFile = resource.type === "archivo";
  const extension = isFile ? resource.file_name?.split(".").pop()?.toUpperCase() : null;
  const date = new Date(resource.created_at).toLocaleDateString("es", { day: "numeric", month: "short", year: "numeric" });
  const meta = isFile
    ? [extension, formatBytes(resource.file_size), date]
    : [hostname(resource.file_url), date];

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex items-start gap-3">
        <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-nebula/15 text-nebula">
          <Icon className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 font-semibold text-fg">{resource.title}</h3>
          <SubjectTag subject={resource.subject_id ? subjectById.get(resource.subject_id) : undefined} />
          <p className="truncate text-xs text-muted/80">{meta.filter(Boolean).join(" · ")}</p>
        </div>
        <div className="-mr-2 -mt-1 flex shrink-0">
          <IconButton label="Editar recurso" onClick={onEdit}>
            <Pencil className="size-4" />
          </IconButton>
          <IconButton label="Eliminar recurso" onClick={onDelete} className="hover:text-red-300">
            <Trash2 className="size-4" />
          </IconButton>
        </div>
      </div>
      {resource.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {resource.tags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onTag(tag)}
              className="rounded-md bg-white/5 px-1.5 py-0.5 text-[11px] text-muted transition-colors hover:bg-nebula/10 hover:text-nebula"
            >
              #{tag}
            </button>
          ))}
        </div>
      )}
      <div className="mt-auto flex gap-2">
        <Button variant="secondary" size="sm" className="flex-1" onClick={onOpen}>
          <ExternalLink className="size-4" /> Abrir
        </Button>
        {isFile && (
          <Button variant="secondary" size="sm" className="flex-1" onClick={onDownload}>
            <Download className="size-4" /> Descargar
          </Button>
        )}
      </div>
    </Card>
  );
}
