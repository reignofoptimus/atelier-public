import { createGoogleGenerativeAI } from '@ai-sdk/google';

export function getGeminiApiKey(): string | undefined {
  const raw = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_GENERATIVE_AI_API_KEY;
  const key = raw?.trim();
  return key ? key : undefined;
}

export function getModelChain(): string[] {
  const primary = process.env.STYLIST_PRIMARY_MODEL?.trim() || 'gemini-flash-lite-latest';
  const fallback = process.env.STYLIST_FALLBACK_MODEL?.trim() || 'gemini-3.1-flash-lite';
  return primary === fallback ? [primary] : [primary, fallback];
}

export function getGoogleProvider() {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;
  return createGoogleGenerativeAI({ apiKey });
}

export function getOllamaConfig(): { url: string; model: string } | null {
  const url = process.env.LOCAL_OLLAMA_URL?.trim().replace(/\/+$/, '');
  const model = process.env.LOCAL_OLLAMA_MODEL?.trim();
  if (!url || !model) return null;
  return { url, model };
}

/**
 * Calls optional local fine-tuned Ollama GGUF model first (if configured),
 * then Gemini REST JSON mode across the verified fast Flash-Lite fallback chain.
 * Never logs API keys or raw URLs containing credentials.
 */
export async function generateJSONWithFallback<T>(
  prompt: string,
  opts?: { temperature?: number; timeoutMs?: number }
): Promise<{ data: T; modelUsed: string } | null> {
  const timeoutMs = opts?.timeoutMs ?? 9000;
  const temperature = opts?.temperature ?? 0.55;

  // Optional Phase B local fine-tuned model (Ollama GGUF)
  const ollama = getOllamaConfig();
  if (ollama) {
    try {
      const res = await fetch(`${ollama.url}/api/generate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(Math.min(timeoutMs, 8000)),
        body: JSON.stringify({
          model: ollama.model,
          prompt,
          format: 'json',
          stream: false,
          options: { temperature },
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as { response?: string };
        if (json.response) {
          return { data: JSON.parse(json.response) as T, modelUsed: `ollama:${ollama.model}` };
        }
      }
    } catch {
      // Fall through cleanly to Gemini cloud fallback
    }
  }

  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const models = getModelChain();

  for (const model of models) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          signal: AbortSignal.timeout(timeoutMs),
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature,
            },
          }),
        }
      );

      if (!res.ok) continue;
      const json = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const rawText = json.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;
      const parsed = JSON.parse(rawText) as T;
      return { data: parsed, modelUsed: model };
    } catch {
      // Fall through cleanly to next model or deterministic local engine
      continue;
    }
  }

  return null;
}
