import { describe, expect, it } from "vitest";
import { formatBytes, isValidUrl, matchesSearch, normalizeUrl, parseTags, resourceKind, safeFileName } from "./resources";

describe("recursos", () => {
  it("detecta el tipo por extensión o enlace", () => {
    const file = (file_name: string, mime_type: string | null = null) =>
      resourceKind({ type: "archivo", file_name, mime_type, file_url: null });
    const link = (file_url: string) => resourceKind({ type: "enlace", file_name: null, mime_type: null, file_url });
    expect(file("Guía.PDF")).toBe("pdf");
    expect(file("clase.pptx")).toBe("slides");
    expect(file("notas.xlsx")).toBe("sheet");
    expect(file("foto", "image/png")).toBe("image");
    expect(file("todo.zip")).toBe("archive");
    expect(file("raro.constructor")).toBe("file");
    expect(file("raro.__proto__")).toBe("file");
    expect(link("https://youtu.be/abc")).toBe("video");
    expect(link("https://github.com/u/repo")).toBe("code");
    expect(link("https://drive.google.com/drive/folders/x")).toBe("folder");
    expect(link("https://es.wikipedia.org")).toBe("link");
  });

  it("formatea tamaños", () => {
    expect(formatBytes(512)).toBe("512 B");
    expect(formatBytes(1536)).toBe("1.5 KB");
    expect(formatBytes(25 * 1024 * 1024)).toBe("25 MB");
    expect(formatBytes(null)).toBe("");
  });

  it("limpia etiquetas y nombres de archivo", () => {
    expect(parseTags(" Apuntes, #parcial 1,apuntes,, ")).toEqual(["apuntes", "parcial 1"]);
    expect(safeFileName("Guía de Cálculo (v2).pdf")).toBe("Guia-de-Calculo-v2-.pdf");
    expect(safeFileName("###")).toBe("archivo");
    expect(normalizeUrl("github.com/u/r")).toBe("https://github.com/u/r");
    expect(normalizeUrl("http://x.com")).toBe("http://x.com");
    expect(normalizeUrl("example.org:8443/x")).toBe("https://example.org:8443/x");
    expect(normalizeUrl("https:example.org")).toBe("https://example.org");
    expect(normalizeUrl("HTTPS:/example.org")).toBe("https://example.org");
    expect(isValidUrl(normalizeUrl("example.org:8443"))).toBe(true);
    expect(isValidUrl(normalizeUrl("javascript:alert(1)"))).toBe(false);
    expect(isValidUrl(normalizeUrl("mailto:a@b.com"))).toBe(false);
    expect(isValidUrl("https:example.org")).toBe(false);
  });

  it("busca por título, etiqueta o archivo sin tildes", () => {
    const resource = { title: "Guía de Cálculo", tags: ["parcial"], file_name: "guia.pdf" };
    expect(matchesSearch(resource, "calculo")).toBe(true);
    expect(matchesSearch(resource, "PARCIAL guia")).toBe(true);
    expect(matchesSearch(resource, "física")).toBe(false);
    expect(matchesSearch(resource, "  ")).toBe(true);
  });
});
