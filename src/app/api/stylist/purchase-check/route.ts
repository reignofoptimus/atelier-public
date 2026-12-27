import { NextResponse } from 'next/server';
import { generateJSONWithFallback } from '@/lib/ai-router';
import { evaluatePurchaseLocal, runGapAnalysis } from '@/lib/gap-analysis';
import { DEFAULT_STYLE_PROFILE } from '@/lib/india-style-rules';
import { safeFetchProductMetadata } from '@/lib/safe-product-fetch';
import { applyOverrides } from '@/lib/stylist';
import type { Garment } from '@/types/wardrobe';
import type { PurchaseCandidate, PurchaseVerdict, SkinUndertone } from '@/types/stylist';

interface PurchaseBody {
  mode?: 'check' | 'gaps';
  candidate?: PurchaseCandidate;
  undertone?: SkinUndertone;
  overrides?: Record<string, Partial<Garment>>;
}

export async function POST(req: Request) {
  let body: PurchaseBody;
  try {
    body = (await req.json()) as PurchaseBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const garments = applyOverrides(body.overrides);
  if (body.mode === 'gaps') {
    return NextResponse.json({ gaps: runGapAnalysis(garments) });
  }

  const rawCand = body.candidate ?? {};
  let extracted: PurchaseVerdict['extracted'] | undefined;
  const merged: PurchaseCandidate = { ...rawCand };

  if (rawCand.url?.trim()) {
    const meta = await safeFetchProductMetadata(rawCand.url.trim());
    extracted = {
      title: meta.title,
      brand: meta.brand,
      priceInr: meta.priceInr,
      image: meta.image,
      sourceUrl: meta.sourceUrl,
      fetchBlocked: meta.fetchBlocked,
      fetchMessage: meta.fetchMessage,
    };

    if (!merged.title && meta.title) merged.title = meta.title;
    if (!merged.brand && meta.brand) merged.brand = meta.brand;
    if (!merged.priceInr && meta.priceInr) merged.priceInr = meta.priceInr;
    if (!merged.notes && meta.description) merged.notes = meta.description.slice(0, 220);

    if (meta.fetchBlocked && !merged.title && !merged.color && !merged.fabric) {
      return NextResponse.json({
        needsManualDetails: true,
        extracted,
        gaps: runGapAnalysis(garments),
      });
    }
  }

  const undertone = body.undertone ?? DEFAULT_STYLE_PROFILE.undertone;
  const baseVerdict = evaluatePurchaseLocal(merged, garments, undertone);
  const closetCompact = garments
    .filter((g) => g.status !== 'archived')
    .map((g) => ({ id: g.id, name: g.name, category: g.category, slot: g.slot, color: g.colorFamily, fabric: g.fabric }));

  const aiPrompt = `You are Atelier, an honest Indian menswear stylist.
Undertone: ${undertone}
Candidate: ${JSON.stringify(merged)}
Baseline: ${JSON.stringify({ verdict: baseVerdict.verdict, score: baseVerdict.score, duplicateMatches: baseVerdict.duplicateMatches })}
Active closet (${closetCompact.length} items): ${JSON.stringify(closetCompact)}
Return ONLY valid JSON:
{"headline":"6-10 word crisp verdict","reasons":["up to 3 sharp reasons"],"cautions":["up to 3 cautions"],"climateVerdict":"1 crisp sentence","undertoneVerdict":"1 crisp sentence"}`;

  const aiRes = await generateJSONWithFallback<{
    headline?: string;
    reasons?: string[];
    cautions?: string[];
    climateVerdict?: string;
    undertoneVerdict?: string;
  }>(aiPrompt, { temperature: 0.4, timeoutMs: 8000 });

  const verdict: PurchaseVerdict = aiRes?.data
    ? {
        ...baseVerdict,
        headline: aiRes.data.headline || baseVerdict.headline,
        reasons: aiRes.data.reasons?.length ? aiRes.data.reasons.slice(0, 3) : baseVerdict.reasons,
        cautions: Array.from(new Set([...baseVerdict.cautions, ...(aiRes.data.cautions ?? [])])).slice(0, 4),
        climateVerdict: aiRes.data.climateVerdict || baseVerdict.climateVerdict,
        undertoneVerdict: aiRes.data.undertoneVerdict || baseVerdict.undertoneVerdict,
        extracted,
        engine: 'ai',
      }
    : { ...baseVerdict, extracted };

  return NextResponse.json({ verdict, gaps: runGapAnalysis(garments) });
}
