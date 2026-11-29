"use client";

import { useEffect, useId, useRef, useState } from "react";
import { FileUp, Link2, Upload } from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData, type ResourcePatch } from "@/components/providers/data-provider";
import { SubjectSelect } from "@/components/academics/subject-select";
import { Button } from "@/components/ui/button";
import { Field, FormError, Input } from "@/components/ui/form";
import { Modal } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import {
  FILE_ACCEPT,
  MAX_FILE_BYTES,
  formatBytes,
  isValidUrl,
  normalizeUrl,
  parseTags,
  titleFromFileName,
} from "@/lib/resources";
import type { Resource, ResourceType } from "@/lib/types";

export function ResourceForm({
  open,
  onClose,
  resource,
  defaultSubjectId = "",
}: {
  open: boolean;
  onClose(): void;
  resource?: Resource | null;
  defaultSubjectId?: string;
}) {
  const { user } = useAuth();
  const { createResource, updateResource } = useData();
  const id = useId();
  const fileInput = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<ResourceType>("archivo");
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [subjectId, setSubjectId] = useState("");
  const [tags, setTags] = useState("");
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const filesDisabled = Boolean(user?.isDemo);

  useEffect(() => {
    if (!open) return;
    setType(resource?.type ?? (filesDisabled ? "enlace" : "archivo"));
    setTitle(resource?.title ?? "");
    setUrl(resource?.file_url ?? "");
    setFile(null);
    setSubjectId(resource ? resource.subject_id ?? "" : defaultSubjectId);
    setTags(resource?.tags.join(", ") ?? "");
    setError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, resource?.id]);

  const pickFile = (picked: File | undefined) => {
    if (!picked) return;
    setError(null);
    if (picked.size > MAX_FILE_BYTES) {
      setFile(null);
      return setError(`El archivo pesa ${formatBytes(picked.size)}; el máximo es ${formatBytes(MAX_FILE_BYTES)}.`);
    }
    setFile(picked);
    if (!title.trim()) setTitle(titleFromFileName(picked.name));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const cleanUrl = normalizeUrl(url);
    if (type === "enlace" && !isValidUrl(cleanUrl)) return setError("Pega un enlace válido (https://...).");
    if (type === "archivo" && !resource && !file) return setError("Elige un archivo para subir.");
    const cleanTitle = title.trim() || (file ? titleFromFileName(file.name) : "");
    if (!cleanTitle) return setError("Escribe un título.");
    const values = {
      title: cleanTitle,
      subject_id: subjectId || null,
      tags: parseTags(tags),
      file_url: type === "enlace" ? cleanUrl : null,
    };
    setBusy(true);
    try {
      if (resource) {
        const patch: ResourcePatch = {};
        if (values.title !== resource.title) patch.title = values.title;
        if (values.subject_id !== resource.subject_id) patch.subject_id = values.subject_id;
        if (values.tags.join(",") !== resource.tags.join(",")) patch.tags = values.tags;
        if (type === "enlace" && values.file_url !== resource.file_url) patch.file_url = values.file_url;
        if (Object.keys(patch).length > 0) await updateResource(resource.id, patch);
      } else {
        await createResource({ ...values, type }, type === "archivo" ? file ?? undefined : undefined);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={busy ? () => undefined : onClose}
      title={resource ? "Editar recurso" : "Nuevo recurso"}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancelar
          </Button>
          <Button type="submit" form={id} loading={busy}>
            {busy && type === "archivo" && !resource ? "Subiendo…" : "Guardar"}
          </Button>
        </>
      }
    >
      <form id={id} onSubmit={handleSubmit} className="space-y-4" noValidate>
        {!resource && (
          <Segmented
            label="Tipo de recurso"
            value={type}
            onChange={setType}
            className="w-full"
            options={[
              { value: "archivo", label: <><FileUp className="size-4" /> Archivo</> },
              { value: "enlace", label: <><Link2 className="size-4" /> Enlace</> },
            ]}
          />
        )}

        {type === "archivo" && !resource && (
          filesDisabled ? (
            <p className="rounded-xl border border-nebula/15 bg-deep/50 px-3 py-3 text-sm text-muted">
              En modo demo solo puedes guardar enlaces. Inicia sesión con tu cuenta para subir archivos a la nube.
            </p>
          ) : (
            <div>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  pickFile(e.dataTransfer.files[0]);
                }}
                className={cn(
                  "flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed px-4 py-6 text-center transition-colors",
                  "focus-visible:outline-2 focus-visible:outline-nebula",
                  dragging ? "border-nebula bg-nebula/10" : "border-nebula/25 bg-deep/40 hover:border-nebula/50",
                )}
              >
                <Upload className="size-6 text-nebula" />
                {file ? (
                  <>
                    <span className="max-w-full truncate text-sm font-medium text-fg">{file.name}</span>
                    <span className="text-xs text-muted">{formatBytes(file.size)} · Toca para cambiarlo</span>
                  </>
                ) : (
                  <>
                    <span className="text-sm font-medium text-fg">Toca para elegir un archivo</span>
                    <span className="text-xs text-muted">o arrástralo aquí · PDF, Word, Excel, PowerPoint, imágenes, ZIP · máx. 50 MB</span>
                  </>
                )}
              </button>
              <input
                ref={fileInput}
                type="file"
                accept={FILE_ACCEPT}
                className="hidden"
                onChange={(e) => {
                  pickFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
            </div>
          )
        )}

        {type === "enlace" && (
          <Field label="Enlace" htmlFor={`${id}-url`} hint="Videos, repositorios, carpetas compartidas, lecturas…">
            <Input
              id={`${id}-url`}
              type="url"
              inputMode="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://..."
              autoFocus={!resource}
            />
          </Field>
        )}

        <Field label="Título" htmlFor={`${id}-title`}>
          <Input
            id={`${id}-title`}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={type === "archivo" ? "Se toma del nombre del archivo" : "Ej. Video: integrales por partes"}
            maxLength={200}
          />
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Materia" htmlFor={`${id}-subject`}>
            <SubjectSelect id={`${id}-subject`} value={subjectId} onChange={setSubjectId} />
          </Field>
          <Field label="Etiquetas (opcional)" htmlFor={`${id}-tags`} hint="Sepáralas con comas">
            <Input id={`${id}-tags`} value={tags} onChange={(e) => setTags(e.target.value)} placeholder="apuntes, parcial 1" />
          </Field>
        </div>
        <FormError message={error} />
      </form>
    </Modal>
  );
}
