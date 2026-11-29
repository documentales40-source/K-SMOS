"use client";

import { useState } from "react";
import { FolderOpen, Plus, Search, SearchX, X } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { PageLoader } from "@/components/academics/page-loader";
import { SubjectSelect } from "@/components/academics/subject-select";
import { ResourceCard } from "@/components/resources/resource-card";
import { ResourceForm } from "@/components/resources/resource-form";
import { Button, IconButton } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/card";
import { FormError, Input } from "@/components/ui/form";
import { ConfirmDialog } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { matchesSearch } from "@/lib/resources";
import type { Resource, ResourceType } from "@/lib/types";

const TYPE_OPTIONS = [
  { value: "all", label: "Todos" },
  { value: "archivo", label: "Archivos" },
  { value: "enlace", label: "Enlaces" },
] as const;

export function ResourcesView() {
  const { loading, resources, deleteResource, resourceFileUrl } = useData();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<ResourceType | "all">("all");
  const [subjectFilter, setSubjectFilter] = useState("all");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Resource | null>(null);
  const [deleting, setDeleting] = useState<Resource | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (loading) return <PageLoader />;

  const visible = resources
    .filter((resource) => type === "all" || resource.type === type)
    .filter((resource) => subjectFilter === "all" || (resource.subject_id ?? "") === subjectFilter)
    .filter((resource) => matchesSearch(resource, query))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const fileCount = resources.filter((resource) => resource.type === "archivo").length;

  const openNew = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const open = async (resource: Resource) => {
    setError(null);
    if (resource.type === "enlace") {
      window.open(resource.file_url ?? "", "_blank", "noopener,noreferrer");
      return;
    }
    // La pestaña se abre antes de pedir la URL firmada para que el navegador no la bloquee.
    const tab = window.open("", "_blank");
    try {
      const url = await resourceFileUrl(resource);
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      } else window.location.href = url;
    } catch (err) {
      tab?.close();
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const download = async (resource: Resource) => {
    setError(null);
    try {
      const link = document.createElement("a");
      link.href = await resourceFileUrl(resource, true);
      link.download = resource.file_name ?? "";
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  return (
    <>
      <PageHeader
        title="Banco de Recursos"
        subtitle={`${fileCount} ${fileCount === 1 ? "archivo" : "archivos"} · ${resources.length - fileCount} ${resources.length - fileCount === 1 ? "enlace" : "enlaces"}`}
        actions={
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nuevo recurso
          </Button>
        }
      />

      {resources.length === 0 ? (
        <EmptyState icon={FolderOpen} title="Tu banco está vacío" description="Sube apuntes, presentaciones o guías, o guarda enlaces a videos, repositorios y lecturas.">
          <Button onClick={openNew}>
            <Plus className="size-4" /> Nuevo recurso
          </Button>
        </EmptyState>
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-2 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              <Input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por título o etiqueta"
                aria-label="Buscar recursos"
                className="pl-9 pr-9"
              />
              {query && (
                <IconButton label="Limpiar búsqueda" onClick={() => setQuery("")} className="absolute right-1 top-1/2 size-8 -translate-y-1/2">
                  <X className="size-4" />
                </IconButton>
              )}
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <Segmented label="Tipo" value={type} options={TYPE_OPTIONS} onChange={setType} className="w-full sm:w-auto" />
              <SubjectSelect
                value={subjectFilter}
                onChange={setSubjectFilter}
                allLabel="Todas las materias"
                ariaLabel="Filtrar por materia"
                className={subjectFilter !== "all" ? "border-nebula/60 text-nebula sm:w-56" : "sm:w-56"}
              />
            </div>
          </div>
          <FormError message={error} />

          {visible.length === 0 ? (
            <EmptyState icon={SearchX} title="Sin resultados" description="Prueba con otra palabra o cambia los filtros." />
          ) : (
            <div className="mt-1 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((resource) => (
                <ResourceCard
                  key={resource.id}
                  resource={resource}
                  onOpen={() => void open(resource)}
                  onDownload={() => void download(resource)}
                  onEdit={() => {
                    setEditing(resource);
                    setFormOpen(true);
                  }}
                  onDelete={() => setDeleting(resource)}
                  onTag={setQuery}
                />
              ))}
            </div>
          )}
        </>
      )}

      <ResourceForm
        open={formOpen}
        onClose={() => setFormOpen(false)}
        resource={editing}
        defaultSubjectId={subjectFilter === "all" ? "" : subjectFilter}
      />
      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar recurso"
        message={
          <>
            ¿Seguro que quieres eliminar <strong className="text-fg">{deleting?.title}</strong>?
            {deleting?.type === "archivo" && " El archivo también se borrará de la nube."}
          </>
        }
        onConfirm={() => deleteResource(deleting!)}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
