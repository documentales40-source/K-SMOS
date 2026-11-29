import type { Resource } from "./types";

/** 50 MB: límite del bucket "resources" (y del plan gratuito de Supabase). */
export const MAX_FILE_BYTES = 50 * 1024 * 1024;

export const FILE_ACCEPT =
  ".pdf,.doc,.docx,.xls,.xlsx,.csv,.ppt,.pptx,.odt,.ods,.odp,.txt,.md,.zip,.rar,.7z,.tar,.gz,image/*";

export type ResourceKind =
  | "pdf" | "doc" | "sheet" | "slides" | "image" | "archive" | "file"
  | "video" | "code" | "folder" | "link";

const EXTENSION_KINDS: Record<string, ResourceKind> = {
  pdf: "pdf",
  doc: "doc", docx: "doc", odt: "doc", txt: "doc", md: "doc", rtf: "doc",
  xls: "sheet", xlsx: "sheet", ods: "sheet", csv: "sheet",
  ppt: "slides", pptx: "slides", odp: "slides", key: "slides",
  png: "image", jpg: "image", jpeg: "image", gif: "image", webp: "image", svg: "image", heic: "image",
  zip: "archive", rar: "archive", "7z": "archive", tar: "archive", gz: "archive",
};

export function resourceKind(resource: Pick<Resource, "type" | "file_name" | "mime_type" | "file_url">): ResourceKind {
  if (resource.type === "enlace") {
    const url = (resource.file_url ?? "").toLowerCase();
    if (/youtube\.com|youtu\.be|vimeo\.com|loom\.com/.test(url)) return "video";
    if (/github\.com|gitlab\.com|bitbucket\.org/.test(url)) return "code";
    if (/drive\.google\.com\/drive|\/folders\/|dropbox\.com\/(sh|scl\/fo)|onedrive|sharepoint/.test(url)) return "folder";
    return "link";
  }
  const extension = resource.file_name?.split(".").pop()?.toLowerCase() ?? "";
  if (Object.hasOwn(EXTENSION_KINDS, extension)) return EXTENSION_KINDS[extension];
  if (resource.mime_type?.startsWith("image/")) return "image";
  if (resource.mime_type === "application/pdf") return "pdf";
  return "file";
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null) return "";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`;
}

/** "apuntes, Parcial 1 ,apuntes" -> ["apuntes", "parcial 1"] */
export function parseTags(value: string): string[] {
  const tags = value
    .split(",")
    .map((tag) => tag.trim().replace(/^#/, "").toLowerCase())
    .filter(Boolean)
    .map((tag) => tag.slice(0, 30));
  return [...new Set(tags)].slice(0, 10);
}

const normalizeText = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Búsqueda por título, etiqueta o nombre de archivo, sin importar tildes ni mayúsculas. */
export function matchesSearch(resource: Pick<Resource, "title" | "tags" | "file_name">, query: string): boolean {
  const terms = normalizeText(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return true;
  const haystack = normalizeText([resource.title, resource.file_name ?? "", ...resource.tags].join(" "));
  return terms.every((term) => haystack.includes(term));
}

/** Nombre seguro para la ruta de Storage (solo letras, números, punto, guion y guion bajo). */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|-+$/g, "");
  return (cleaned || "archivo").slice(-100);
}

export function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return /^https?:\/\//i.test(value) && (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

/** Agrega https:// si se pegó un enlace sin protocolo (ej. "github.com/usuario/repo"). */
export function normalizeUrl(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return trimmed;
  const web = /^(https?):\/*(.*)$/i.exec(trimmed);
  if (web) return `${web[1].toLowerCase()}://${web[2]}`;
  // Otros esquemas (mailto:, javascript:, ftp://…) se dejan tal cual para que la validación los rechace.
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) || /^[a-z][a-z0-9+.-]*:(?!\d)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function titleFromFileName(name: string): string {
  return name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim().slice(0, 200);
}
