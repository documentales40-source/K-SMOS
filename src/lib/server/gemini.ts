import type { GeminiContent } from "@/lib/assistant";

// Flash-Lite responde en ~1 s; los Flash completos pueden tardar más de 60 s (límite de Vercel).
const DEFAULT_MODEL = "gemini-flash-lite-latest";
const RETRY_DELAY_MS = 800;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/** Gemini no permite ejecutar código si la conversación incluye un PDF; en ese caso solo se deja leer enlaces. */
export function geminiTools(contents: GeminiContent[]) {
  const hasPdf = contents.some((c) => c.parts.some((p) => "inlineData" in p && p.inlineData.mimeType === "application/pdf"));
  return hasPdf ? [{ url_context: {} }] : [{ url_context: {} }, { code_execution: {} }];
}

function requestGemini(system: string, contents: GeminiContent[], signal?: AbortSignal): Promise<Response> {
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      tools: geminiTools(contents),
      generationConfig: { maxOutputTokens: 8192 },
    }),
    signal,
  });
}

/** Pide a Gemini una respuesta en streaming (SSE). Reintenta una vez si Gemini está saturado. La clave solo vive en el servidor. */
export async function streamGemini(system: string, contents: GeminiContent[], signal?: AbortSignal): Promise<Response> {
  const first = await requestGemini(system, contents, signal);
  if (first.status !== 500 && first.status !== 503) return first;
  await first.body?.cancel();
  await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
  return requestGemini(system, contents, signal);
}
