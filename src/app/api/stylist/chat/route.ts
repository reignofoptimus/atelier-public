import { convertToModelMessages, stepCountIs, streamText, type UIMessage } from 'ai';
import { getGoogleProvider, getModelChain } from '@/lib/ai-router';
import { DEFAULT_STYLE_PROFILE, INDIAN_CITIES } from '@/lib/india-style-rules';
import { createLocalStylistStreamResponse } from '@/lib/local-chat-engine';
import { applyOverrides } from '@/lib/stylist';
import { STYLIST_KNOWLEDGE_PROMPT } from '@/lib/stylist-knowledge';
import { createStylistTools } from '@/lib/stylist-tools';
import type { Garment } from '@/types/wardrobe';
import type { StyleProfile, StylistContext } from '@/types/stylist';

export const maxDuration = 30;

interface ChatBody {
  messages: UIMessage[];
  overrides?: Record<string, Partial<Garment>>;
  profile?: Partial<StyleProfile>;
  wearHistory?: NonNullable<StylistContext['wearHistory']>;
  memoryNotes?: string[];
  rejectedKeys?: string[];
  tasteWeights?: StylistContext['tasteWeights'];
}

function getLastUserText(messages: UIMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role !== 'user') continue;
    const text = (messages[i].parts ?? [])
      .filter((p): p is { type: 'text'; text: string } => p.type === 'text' && typeof p.text === 'string')
      .map((p) => p.text)
      .join(' ')
      .trim();
    if (text) return text;
  }
  return '';
}

export async function POST(req: Request) {
  let body: ChatBody;
  try {
    body = (await req.json()) as ChatBody;
  } catch {
    return new Response(JSON.stringify({ error: 'Invalid chat request body.' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const garments = applyOverrides(body.overrides);
  const profile: StyleProfile = {
    ...DEFAULT_STYLE_PROFILE,
    ...(body.profile ?? {}),
  };
  if (INDIAN_CITIES[profile.cityId]) {
    profile.city = INDIAN_CITIES[profile.cityId].label;
  }

  const messages = body.messages ?? [];
  const localFallback = () =>
    createLocalStylistStreamResponse({
      userText: getLastUserText(messages),
      garments,
      profile,
      wearHistory: body.wearHistory ?? [],
      rejectedKeys: body.rejectedKeys ?? [],
      tasteWeights: body.tasteWeights,
    });

  // Clean zero-key fallback: works 100% deterministically without GEMINI_API_KEY
  const google = getGoogleProvider();
  if (!google) {
    return localFallback();
  }

  const tools = createStylistTools({
    garments,
    profile,
    wearHistory: body.wearHistory ?? [],
    memoryNotes: body.memoryNotes ?? [],
    rejectedKeys: body.rejectedKeys ?? [],
    tasteWeights: body.tasteWeights,
  });

  const systemPrompt = `You are Atelier, a sharp Indian menswear stylist operating on a curated 60-item wardrobe.
Visitor demo profile:
- Default city: ${profile.city} (supports Kochi, Bengaluru, Mumbai, Delhi)
- Frame: ${profile.heightCm} cm, ${profile.build}
- Skin undertone: ${profile.undertone}
- Preferred style: ${profile.stylePreference}
- Preferred transport: ${profile.preferredTransport}
- Saved notes: ${(body.memoryNotes ?? []).slice(0, 8).join(' | ') || 'none'}

Rules:
- Never invent garments outside the 60-item catalog.
- For casual chat, greetings, fabric care, or general style questions, reply concisely in plain text WITHOUT calling recommend_outfits.
- When asked to critique a specific combo, call resolve_garments (if casual names) and evaluate_combo.
- When explicitly asked for outfits or occasion styling, call get_city_weather and recommend_outfits.
- When a product URL is pasted, call evaluate_link (SSRF-safe). For text-only buy checks, call evaluate_purchase or run_gap_analysis.
- When user states a lasting preference, call log_outfit_feedback.

${STYLIST_KNOWLEDGE_PROMPT}`;

  const modelMessages = await convertToModelMessages(messages);
  const models = getModelChain();

  for (const modelId of models) {
    try {
      const result = streamText({
        model: google(modelId),
        system: systemPrompt,
        messages: modelMessages,
        tools,
        stopWhen: stepCountIs(5),
        temperature: 0.45,
      });
      return result.toUIMessageStreamResponse({
        onError: () => 'Stylist hit a temporary rate limit — please resend in a moment.',
      });
    } catch {
      continue;
    }
  }

  return localFallback();
}
