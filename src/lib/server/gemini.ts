import type { GeminiContent } from "@/lib/assistant";

const DEFAULT_MODEL = "gemini-flash-latest";

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

/** Pide a Gemini una respuesta en streaming (SSE). La clave solo vive en el servidor. */
export function streamGemini(system: string, contents: GeminiContent[], signal?: AbortSignal): Promise<Response> {
  const model = process.env.GEMINI_MODEL || DEFAULT_MODEL;
  return fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": process.env.GEMINI_API_KEY ?? "" },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents,
      generationConfig: { maxOutputTokens: 8192 },
    }),
    signal,
  });
}
