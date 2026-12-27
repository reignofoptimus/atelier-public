import { NextResponse } from 'next/server';
import { generateJSONWithFallback } from '@/lib/ai-router';
import { DEFAULT_STYLE_PROFILE, isTwoWheelerSafeShoe } from '@/lib/india-style-rules';
import { applyOverrides, generateIndiaOutfits } from '@/lib/stylist';
import { detectCityFromText, getCityWeather } from '@/lib/weather';
import type { Outfit } from '@/types/wardrobe';
import type { StylistContext } from '@/types/stylist';

interface LLMRecommendPayload {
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
}

export async function POST(req: Request) {
  let body: StylistContext;
  try {
    body = (await req.json()) as StylistContext;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const garments = applyOverrides(body.overrides);
  const cityId =
    body.cityId ??
    body.profile?.cityId ??
    detectCityFromText(body.prompt || '', DEFAULT_STYLE_PROFILE.cityId);
  const weather = await getCityWeather(cityId, body.dateISO, body.session || 'evening');
  const localResult = generateIndiaOutfits({ ...body, cityId }, garments, weather);

  const isTwoWheeler = body.travel === 'two-wheeler';
  const eligible = garments.filter((g) => {
    if (body.lockedIds && Object.values(body.lockedIds).includes(g.id)) return true;
    if (g.status !== 'available') return false;
    if (isTwoWheeler && g.slot === 'shoes') return isTwoWheelerSafeShoe(g);
    return true;
  });

  const compactCatalog = eligible.map((g) => ({
    id: g.id,
    name: g.name,
    category: g.category,
    slot: g.slot,
    color: g.colorFamily,
    fit: g.fit,
    fabric: g.fabric,
    formality: g.formality,
    ethnicRole: g.ethnicRole,
    rainSafe: g.weatherSafe.rain,
  }));

  const prompt = `You are Atelier, a sharp Indian menswear stylist.
City Weather: ${weather.summary}. Advisories: ${weather.advisories.join(' | ') || 'none'}.
Profile: ${body.profile?.heightCm ?? DEFAULT_STYLE_PROFILE.heightCm} cm, ${body.profile?.build ?? DEFAULT_STYLE_PROFILE.build}, ${body.profile?.undertone ?? DEFAULT_STYLE_PROFILE.undertone} undertone, style=${body.profile?.stylePreference ?? 'balanced'}.
Plan: "${body.prompt || 'Everyday balanced look'}"
Transport: ${body.travel || 'car'} | Venue: ${body.venue || 'both'} | Session: ${body.session || 'evening'}
Return ONLY valid JSON:
{"outfits":[{"role":"Best Match"|"Elevated Alt"|"Relaxed Twist","title":"3-4 words","top":"id","outer":"id optional","bottom":"id","shoes":"id","score":78-98,"harmonyNote":"3-5 words","rationale":"1-2 crisp sentences","stylingTip":"short tip"}]}
Rules:
- EXACTLY 3 distinct outfits using ONLY exact IDs from the catalog.
- Ethnic kurtas must pair with ethnic bottoms (aligarhi/mundu), optional Nehru/Bandhgala, and Kolhapuri/mojari.
- Honor lockedIds strictly: ${JSON.stringify(body.lockedIds ?? {})}.
Catalog: ${JSON.stringify(compactCatalog)}`;

  const aiRes = await generateJSONWithFallback<LLMRecommendPayload>(prompt, {
    temperature: 0.55,
    timeoutMs: 9000,
  });

  if (!aiRes?.data?.outfits?.length) {
    return NextResponse.json(localResult);
  }

  const eligibleMap = new Map(eligible.map((g) => [g.id, g]));
  const seen = new Set<string>();
  const roles: Outfit['role'][] = ['Best Match', 'Elevated Alt', 'Relaxed Twist'];
  const validated: Outfit[] = [];

  for (const o of aiRes.data.outfits) {
    const top = eligibleMap.get(o.top);
    const bottom = eligibleMap.get(o.bottom);
    const shoes = eligibleMap.get(o.shoes);
    const outer = o.outer ? eligibleMap.get(o.outer) : undefined;
    if (!top || top.slot !== 'top') continue;
    if (!bottom || bottom.slot !== 'bottom') continue;
    if (!shoes || shoes.slot !== 'shoes') continue;
    if (isTwoWheeler && !isTwoWheelerSafeShoe(shoes)) continue;

    const key = `${top.id}|${outer?.id ?? '-'}|${bottom.id}|${shoes.id}`;
    if (seen.has(key)) continue;
    seen.add(key);

    validated.push({
      id: `ai-${Date.now()}-${validated.length}`,
      role: o.role || roles[validated.length] || 'Relaxed Twist',
      title: String(o.title || 'Atelier Edit').slice(0, 48),
      slots: {
        top: top.id,
        ...(outer && outer.slot === 'outer' ? { outer: outer.id } : {}),
        bottom: bottom.id,
        shoes: shoes.id,
      },
      score: Math.min(99, Math.max(60, Math.round(Number(o.score) || 90))),
      harmonyNote: String(o.harmonyNote || 'Balanced tonal pairing').slice(0, 60),
      rationale: String(o.rationale || `Curated for ${weather.cityLabel} conditions.`).slice(0, 240),
      stylingTip: o.stylingTip ? String(o.stylingTip).slice(0, 140) : undefined,
      engine: 'ai',
    });
    if (validated.length === 3) break;
  }

  if (validated.length < 3) {
    return NextResponse.json(localResult);
  }

  return NextResponse.json({
    ...localResult,
    outfits: validated,
    engine: 'ai',
    modelUsed: aiRes.modelUsed,
  });
}
