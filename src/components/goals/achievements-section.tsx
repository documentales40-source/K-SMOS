"use client";

import { useEffect, useRef, useState } from "react";
import { Award, Download, Eye, FileText, ImageIcon, Pencil, Plus, Star, Trash2 } from "lucide-react";
import { useData } from "@/components/providers/data-provider";
import { Button, IconButton } from "@/components/ui/button";
import { Card, EmptyState } from "@/components/ui/card";
import { Field, FormError, Input, Select, Textarea } from "@/components/ui/form";
import { ConfirmDialog, Modal } from "@/components/ui/modal";
import { Segmented } from "@/components/ui/segmented";
import { cn } from "@/lib/cn";
import { formatShortDate } from "@/lib/dates";
import { ACHIEVEMENT_CATEGORIES, CERTIFICATE_ACCEPT, IMAGE_ACCEPT, MAX_FEATURED, isCertificateFile, isImageFile } from "@/lib/goals";
import { formatBytes } from "@/lib/resources";
import type { Achievement, AchievementCategory } from "@/lib/types";
import { fileProblem } from "./file-checks";
import { useSignedUrl } from "./hooks";

function DefaultTrophy() {
  return (
    <svg viewBox="0 0 64 64" className="size-24 drop-shadow-[0_0_18px_rgba(57,212,226,0.55)]" aria-hidden>
      <defs>
        <linearGradient id="trophy-gradient" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#39D4E2" />
          <stop offset="1" stopColor="#FF3D8E" />
        </linearGradient>
      </defs>
      <path
        fill="url(#trophy-gradient)"
        d="M18 6h28v6h8v6c0 7-5 12-11.5 12.8A14 14 0 0 1 35 39v7h7v6H22v-6h7v-7a14 14 0 0 1-7.5-8.2C15 30 10 25 10 18v-6h8V6Zm-4 10v2c0 4.4 2.8 7.8 6.4 8.7A20 20 0 0 1 18 18v-2h-4Zm32 0v2c0 3.2-.8 6.2-2.4 8.7 3.6-.9 6.4-4.3 6.4-8.7v-2h-4ZM20 54h24v4H20v-4Z"
      />
    </svg>
  );
}

function Pedestal({ achievement, onPickTrophy, onUnfeature }: { achievement: Achievement; onPickTrophy(): void; onUnfeature(): void }) {
  const trophyUrl = useSignedUrl(achievement.trophy_storage_path);
  return (
    <div className="group flex flex-col items-center text-center">
      <div className="relative flex h-40 w-full items-end justify-center transition duration-300 group-hover:-translate-y-1">
        <div className="absolute bottom-0 h-8 w-3/4 rounded-[50%] bg-nebula/25 blur-xl transition group-hover:bg-pulse/30" />
        {achievement.trophy_storage_path && trophyUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={trophyUrl} alt={`Trofeo de ${achievement.title}`} className="relative z-10 mb-3 h-32 w-full object-contain transition duration-300 group-hover:scale-105" />
        ) : (
          <div className="relative z-10 mb-3 transition duration-300 group-hover:scale-105"><DefaultTrophy /></div>
        )}
      </div>
      <div className="h-3 w-4/5 rounded-t-lg bg-gradient-to-r from-pulse/60 via-nebula/70 to-pulse/60 shadow-[0_0_24px_-4px_rgba(57,212,226,0.7)]" />
      <div className="w-full rounded-b-xl border border-t-0 border-nebula/20 bg-deep/70 px-3 py-3">
        <p className="break-words font-semibold text-fg">{achievement.title}</p>
        {achievement.issuer && <p className="text-xs text-fg/75">{achievement.issuer}</p>}
        <div className="mt-2 flex flex-wrap justify-center gap-1">
          <Button size="sm" variant="secondary" onClick={onPickTrophy}>
            <ImageIcon className="size-4" /> {achievement.trophy_storage_path ? "Cambiar trofeo" : "Personalizar trofeo"}
          </Button>
          <IconButton label="Quitar de la vitrina" onClick={onUnfeature}><Star className="size-4 fill-pulse text-pulse" /></IconButton>
        </div>
      </div>
    </div>
  );
}

function AchievementForm({ open, achievement, onClose }: { open: boolean; achievement: Achievement | null; onClose(): void }) {
  const { createAchievement, updateAchievement, uploadAchievementFile, removeAchievementFile } = useData();
  const [title, setTitle] = useState("");
  const [issuer, setIssuer] = useState("");
  const [date, setDate] = useState("");
  const [category, setCategory] = useState<AchievementCategory>("certificado");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTitle(achievement?.title ?? "");
    setIssuer(achievement?.issuer ?? "");
    setDate(achievement?.issue_date ?? "");
    setCategory(achievement?.category ?? "certificado");
    setNotes(achievement?.notes ?? "");
    setFile(null);
    setFileError(null);
    setError(null);
  }, [open, achievement]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return setError("Escribe el nombre del logro.");
    if (fileError) return setError(fileError);
    setBusy(true);
    setError(null);
    let uploaded: string | null = null;
    try {
      if (file) uploaded = await uploadAchievementFile(file);
      const values = {
        title: title.trim(),
        issuer: issuer.trim() || null,
        issue_date: date || null,
        category,
        notes: notes.trim() || null,
        ...(file && { storage_path: uploaded, file_url: null, file_name: file.name, file_size: file.size, mime_type: file.type || null }),
      };
      if (achievement) {
        await updateAchievement(achievement.id, values);
        if (file) await removeAchievementFile(achievement.storage_path);
      } else await createAchievement(values);
      onClose();
    } catch (err) {
      if (uploaded) await removeAchievementFile(uploaded);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      title={achievement ? "Editar logro" : "Nuevo logro"}
      onClose={() => !busy && onClose()}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={busy}>Cancelar</Button>
          <Button type="submit" form="achievement-form" loading={busy}>Guardar</Button>
        </>
      }
    >
      <form id="achievement-form" onSubmit={submit} className="space-y-4">
        <Field label="Nombre" htmlFor="ach-title">
          <Input id="ach-title" maxLength={200} placeholder="Diploma de Excelencia Académica" value={title} onChange={(e) => setTitle(e.target.value)} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Emisor (opcional)" htmlFor="ach-issuer">
            <Input id="ach-issuer" maxLength={200} placeholder="UCA, Coursera…" value={issuer} onChange={(e) => setIssuer(e.target.value)} />
          </Field>
          <Field label="Fecha (opcional)" htmlFor="ach-date">
            <Input id="ach-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
        </div>
        <Field label="Categoría" htmlFor="ach-category">
          <Select id="ach-category" value={category} onChange={(e) => setCategory(e.target.value as AchievementCategory)}>
            {Object.entries(ACHIEVEMENT_CATEGORIES).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </Field>
        <Field label="Notas (opcional)" htmlFor="ach-notes">
          <Textarea id="ach-notes" rows={2} maxLength={2000} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <Field
          label={achievement?.storage_path ? "Reemplazar archivo (opcional)" : "Archivo (opcional)"}
          htmlFor="ach-file"
          hint={achievement?.file_name ? `Actual: ${achievement.file_name}. PDF, JPG, PNG o WEBP de hasta 25 MB.` : "PDF, JPG, PNG o WEBP de hasta 25 MB."}
        >
          <Input
            id="ach-file"
            type="file"
            accept={CERTIFICATE_ACCEPT}
            onChange={(e) => {
              const picked = e.target.files?.[0] ?? null;
              const problem = picked && fileProblem(picked, isCertificateFile, "PDF, JPG, PNG o WEBP");
              if (problem) {
                e.target.value = "";
                setFile(null);
                setFileError(problem);
                return setError(problem);
              }
              setFileError(null);
              setError(null);
              setFile(picked);
              if (picked && !title.trim()) setTitle(picked.name.replace(/\.[^.]+$/, "").slice(0, 200));
            }}
          />
        </Field>
        <FormError message={error} />
      </form>
    </Modal>
  );
}

type Filter = "todos" | AchievementCategory;
const FILTERS = [
  { value: "todos", label: "Todos" },
  ...Object.entries(ACHIEVEMENT_CATEGORIES).map(([value, label]) => ({ value: value as AchievementCategory, label })),
] as const;

export function AchievementsSection() {
  const { achievements, updateAchievement, deleteAchievement, achievementFileUrl, uploadAchievementFile, removeAchievementFile } = useData();
  const [filter, setFilter] = useState<Filter>("todos");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Achievement | null>(null);
  const [deleting, setDeleting] = useState<Achievement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const trophyInput = useRef<HTMLInputElement>(null);
  const trophyFor = useRef<Achievement | null>(null);

  const featured = achievements.filter((a) => a.is_featured).slice(0, MAX_FEATURED);
  const visible = achievements
    .filter((a) => filter === "todos" || a.category === filter)
    .sort((a, b) => (b.issue_date ?? b.created_at).localeCompare(a.issue_date ?? a.created_at));

  const attempt = async (action: () => Promise<void>) => {
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const toggleFeatured = (a: Achievement) =>
    attempt(async () => {
      if (!a.is_featured && featured.length >= MAX_FEATURED) throw new Error("Solo puedes destacar 3 logros. Quita la estrella de otro primero.");
      await updateAchievement(a.id, { is_featured: !a.is_featured });
    });

  const view = (a: Achievement) => {
    if (!a.storage_path) return;
    const tab = window.open("", "_blank");
    attempt(async () => {
      try {
        const url = await achievementFileUrl(a.storage_path!);
        if (tab) {
          tab.opener = null;
          tab.location.href = url;
        } else window.location.href = url;
      } catch (err) {
        tab?.close();
        throw err;
      }
    });
  };

  const download = (a: Achievement) =>
    attempt(async () => {
      const link = document.createElement("a");
      link.href = await achievementFileUrl(a.storage_path!, a.file_name ?? undefined);
      link.download = a.file_name ?? "";
      document.body.appendChild(link);
      link.click();
      link.remove();
    });

  const onTrophyPicked = (file: File | undefined) => {
    const target = trophyFor.current;
    if (trophyInput.current) trophyInput.current.value = "";
    if (!file || !target) return;
    const problem = fileProblem(file, isImageFile, "PNG, WEBP o JPG");
    if (problem) return setError(problem);
    attempt(async () => {
      const path = await uploadAchievementFile(file);
      try {
        await updateAchievement(target.id, { trophy_storage_path: path, trophy_image_url: null });
      } catch (err) {
        await removeAchievementFile(path);
        throw err;
      }
      await removeAchievementFile(target.trophy_storage_path);
    });
  };

  return (
    <>
      <section aria-labelledby="showcase-title" className="space-y-3">
        <h2 id="showcase-title" className="font-display text-xl font-semibold text-fg">Vitrina de trofeos</h2>
        <Card className="bg-gradient-to-b from-abyss/80 to-deep/80">
          {featured.length === 0 ? (
            <EmptyState icon={Star} title="Tu vitrina está vacía" description="Marca hasta 3 logros con la estrella para mostrarlos aquí." />
          ) : (
            <div className="grid gap-6 sm:grid-cols-3">
              {featured.map((a) => (
                <Pedestal
                  key={a.id}
                  achievement={a}
                  onPickTrophy={() => { trophyFor.current = a; trophyInput.current?.click(); }}
                  onUnfeature={() => toggleFeatured(a)}
                />
              ))}
            </div>
          )}
          <input ref={trophyInput} type="file" accept={IMAGE_ACCEPT} className="hidden" onChange={(e) => onTrophyPicked(e.target.files?.[0])} />
        </Card>
      </section>

      <section aria-labelledby="vault-title" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="vault-title" className="font-display text-xl font-semibold text-fg">Bóveda de certificados</h2>
          <Button size="sm" onClick={() => { setEditing(null); setFormOpen(true); }}>
            <Plus className="size-4" /> Nuevo logro
          </Button>
        </div>
        <div className="-mx-1 overflow-x-auto px-1">
          <Segmented label="Filtrar por categoría" value={filter} options={FILTERS} onChange={setFilter} size="sm" />
        </div>
        <FormError message={error} />
        {visible.length === 0 ? (
          <Card>
            <EmptyState icon={Award} title={achievements.length ? "No hay logros en esta categoría" : "Aún no guardas logros"} description="Sube tus certificados, diplomas y reconocimientos." />
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((a) => {
              const isPdf = a.mime_type === "application/pdf" || a.file_name?.toLowerCase().endsWith(".pdf");
              const Icon = !a.storage_path ? Award : isPdf ? FileText : ImageIcon;
              return (
                <Card key={a.id} className="flex flex-col gap-2">
                  <div className="flex items-start gap-3">
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-nebula/15 text-nebula"><Icon className="size-5" /></span>
                    <div className="min-w-0 flex-1">
                      <h3 className="break-words font-semibold leading-snug text-fg">{a.title}</h3>
                      <p className="text-sm text-fg/75">
                        {[a.issuer, a.issue_date && formatShortDate(a.issue_date)].filter(Boolean).join(" · ") || ACHIEVEMENT_CATEGORIES[a.category]}
                      </p>
                    </div>
                    <IconButton label={a.is_featured ? "Quitar de la vitrina" : "Destacar en la vitrina"} onClick={() => toggleFeatured(a)}>
                      <Star className={cn("size-5", a.is_featured ? "fill-pulse text-pulse" : "text-muted")} />
                    </IconButton>
                  </div>
                  <span className="w-fit rounded-full bg-pulse/15 px-2 py-0.5 text-xs font-medium text-pulse">{ACHIEVEMENT_CATEGORIES[a.category]}</span>
                  {a.notes && <p className="whitespace-pre-line text-sm text-fg/85">{a.notes}</p>}
                  <div className="mt-auto flex flex-wrap items-center gap-1 pt-1">
                    {a.storage_path && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => view(a)}><Eye className="size-4" /> Ver</Button>
                        <Button size="sm" variant="secondary" onClick={() => download(a)}><Download className="size-4" /> Descargar</Button>
                        <span className="text-xs text-muted">{formatBytes(a.file_size)}</span>
                      </>
                    )}
                    <span className="ml-auto flex">
                      <IconButton label="Editar logro" onClick={() => { setEditing(a); setFormOpen(true); }}><Pencil className="size-4" /></IconButton>
                      <IconButton label="Eliminar logro" onClick={() => setDeleting(a)}><Trash2 className="size-4" /></IconButton>
                    </span>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      <AchievementForm open={formOpen} achievement={editing} onClose={() => setFormOpen(false)} />
      <ConfirmDialog
        open={deleting !== null}
        title="Eliminar logro"
        message={<>Se eliminará <strong>{deleting?.title}</strong> y su archivo.</>}
        onConfirm={async () => { if (deleting) await deleteAchievement(deleting); }}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}
