import { NextResponse } from 'next/server';
import { generateJSONWithFallback } from '@/lib/ai-router';
import { applyOverrides, generateLocalOutfits } from '@/lib/stylist';
import type { Outfit, OutfitRequest } from '@/types/wardrobe';

export async function POST(req: Request) {
  let body: OutfitRequest;
  try {
    body = (await req.json()) as OutfitRequest;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const garments = applyOverrides(body.overrides);
  const localFallback = () => NextResponse.json(generateLocalOutfits(body, garments));

  const compactCatalog = garments
    .filter((g) => g.status === 'available' || Object.values(body.lockedIds ?? {}).includes(g.id))
    .map((g) => ({
      id: g.id,
      name: g.name,
      category: g.category,
      slot: g.slot,
      color: g.colorFamily,
      fit: g.fit,
      fabric: g.fabric,
      formality: g.formality,
      weatherSafe: g.weatherSafe,
    }));

  const prompt = `You are Atelier, a concise Indian menswear stylist.
Return ONLY valid JSON:
{"outfits":[{"role":"Best Match"|"Elevated Alt"|"Relaxed Twist","title":"3-4 words","top":"id","outer":"id optional","bottom":"id","shoes":"id","score":78-98,"harmonyNote":"3-5 words","rationale":"1-2 crisp sentences","stylingTip":"short tip"}]}
Rules:
- Use ONLY exact IDs from the provided 60-item catalog.
- Strictly honor lockedIds: ${JSON.stringify(body.lockedIds ?? {})}.
- Pair ethnic kurtas with ethnic bottoms (aligarhi/mundu) and Kolhapuri/mojari, never gym sneakers.
- Weather mode: ${body.weather}.
- Return exactly 3 distinct outfits.
Occasion: ${body.prompt}
Tags: ${(body.occasions ?? []).join(', ')}
Catalog: ${JSON.stringify(compactCatalog)}`;

  const aiRes = await generateJSONWithFallback<{
    outfits: Array<{
      role: Outfit['role'];
      title: string;
      top: string;
      outer?: string;
      bottom: string;
      shoes: string;
      score: number;
      harmonyNote: string;
      rationale: string;
      stylingTip?: string;
    }>;
  }>(prompt, { temperature: 0.6, timeoutMs: 8500 });

  if (!aiRes?.data?.outfits?.length) return localFallback();

  const validIds = new Set(garments.map((g) => g.id));
  const validated: Outfit[] = aiRes.data.outfits
    .filter((o) => validIds.has(o.top) && validIds.has(o.bottom) && validIds.has(o.shoes))
    .slice(0, 3)
    .map((o, idx) => ({
      id: `ai-${Date.now()}-${idx}`,
      role: o.role || (['Best Match', 'Elevated Alt', 'Relaxed Twist'] as const)[idx],
      title: o.title,
      slots: {
        top: o.top,
        ...(o.outer && validIds.has(o.outer) ? { outer: o.outer } : {}),
        bottom: o.bottom,
        shoes: o.shoes,
      },
      score: Math.min(99, Math.max(60, Math.round(o.score || 90))),
      harmonyNote: o.harmonyNote || 'Balanced tonal pairing',
      rationale: o.rationale,
      stylingTip: o.stylingTip,
      engine: 'ai',
    }));

  if (validated.length < 3) return localFallback();

  return NextResponse.json({
    outfits: validated,
    engine: 'ai',
    holds: generateLocalOutfits(body, garments).holds,
  });
}
