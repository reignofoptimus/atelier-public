import { createUIMessageStream, createUIMessageStreamResponse } from 'ai';
import { evaluateCombo } from '@/lib/combo-critique';
import { evaluatePurchaseLocal, runGapAnalysis } from '@/lib/gap-analysis';
import { GARMENT_ALIASES, resolveGarmentQuery } from '@/lib/garment-resolver';
import {
  DEFAULT_STYLE_PROFILE,
  INDIAN_CITIES,
  UNDERTONE_CAUTION_COLORS,
  UNDERTONE_POWER_COLORS,
} from '@/lib/india-style-rules';
import { safeFetchProductMetadata } from '@/lib/safe-product-fetch';
import { detectTravel, detectVenue, generateIndiaOutfits, isEthnicOccasion } from '@/lib/stylist';
import { detectCityFromText, getCityWeather } from '@/lib/weather';
import type { Garment } from '@/types/wardrobe';
import type { SessionTime, StyleProfile, StylistContext } from '@/types/stylist';

function extractMentions(text: string, garments: Garment[]): Garment[] {
  const lower = text.toLowerCase();
  const found = new Map<string, Garment>();

  // 1. Exact garment code mentions (e.g. SH-01, ET-06, FW-04)
  for (const g of garments) {
    const codeRe = new RegExp(`\\b${g.code.toLowerCase()}\\b`, 'i');
    if (codeRe.test(lower) || lower.includes(g.id.toLowerCase()) || lower.includes(g.name.toLowerCase())) {
      found.set(g.id, g);
    }
  }

  // 2. Alias phrases (longest first to avoid partial shadowing)
  const pairs: Array<{ id: string; alias: string }> = [];
  for (const [id, aliases] of Object.entries(GARMENT_ALIASES)) {
    for (const alias of aliases) pairs.push({ id, alias });
  }
  pairs.sort((a, b) => b.alias.length - a.alias.length);
  const byId = new Map(garments.map((g) => [g.id, g]));
  for (const { id, alias } of pairs) {
    if (found.has(id)) continue;
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
      const g = byId.get(id);
      if (g) found.set(id, g);
    }
  }

  // 3. Explicit "+" separated segments fallback
  if (lower.includes('+') || lower.includes(' with ')) {
    const segments = text.split(/\+|\bwith\b|\band\b/i).map((s) => s.trim()).filter((s) => s.length >= 3);
    for (const seg of segments) {
      const res = resolveGarmentQuery(seg.replace(/^(will|can i wear|does|rate|my|the|a|an|is)\s+/gi, ''), garments);
      if (res.match) found.set(res.match.id, res.match);
    }
  }

  return Array.from(found.values());
}

function detectSession(text: string): SessionTime {
  const t = text.toLowerCase();
  if (/\bmorning|breakfast|temple|puja|haldi\b/.test(t)) return 'morning';
  if (/\bafternoon|lunch|noon|brunch\b/.test(t)) return 'afternoon';
  if (/\bnight|reception|cocktail|club|late\b/.test(t)) return 'night';
  if (/\bfull.?day|travel|airport|all day\b/.test(t)) return 'full-day';
  return 'evening';
}

function detectWithWhom(text: string): StylistContext['withWhom'] {
  const t = text.toLowerCase();
  if (/\bdate|crush|girlfriend|partner\b/.test(t)) return 'date';
  if (/\boffice|work|client|meeting|interview|presentation\b/.test(t)) return 'work';
  if (/\bfamily|wedding|shaadi|parents|relative|puja|onam\b/.test(t)) return 'family';
  if (/\bfriends|boys|gang|hangout|party|club|movie\b/.test(t)) return 'friends';
  return undefined;
}

function answerGeneralQuestion(text: string, profile: StyleProfile): string {
  const t = text.toLowerCase();
  if (/^(hi|hey|hello|yo|sup|good\s+(morning|afternoon|evening))\b/.test(t)) {
    return `Hey — I'm Atelier, running in fast local mode with live ${profile.city} weather and 60 curated pieces. Tell me where you're going, ask me to critique a combo ("ecru linen + olive chinos + Samba"), or paste a product link to check.`;
  }
  if (/thank|thanks|cheers|awesome|nice|cool|got it/.test(t)) {
    return `Anytime. Let me know the next occasion, combo, or piece you're considering.`;
  }
  if (/\b(color|colour|undertone|palette|suit me|what shades)\b/.test(t)) {
    const power = UNDERTONE_POWER_COLORS[profile.undertone].join(', ');
    const caution = UNDERTONE_CAUTION_COLORS[profile.undertone].join(', ');
    return `With a **${profile.undertone}** undertone, start with **${power}** near your face. Be selective with ${caution}. You can change your undertone, city, and transport anytime in the profile drawer (sliders icon).`;
  }
  if (/\bsuede\b/.test(t)) {
    return `Keep suede (Killshot trim, Samba toe, Palermo, Birkenstock Boston, tan suede overshirt) dry — skip it in Kochi/Mumbai monsoon showers. Brush off dust gently with a crepe brush and use a hydrophobic protector spray before humid seasons.`;
  }
  if (/\b(linen|cotton|chanderi|silk)\b/.test(t)) {
    return `**Linen** breathes best in coastal humidity (Kochi/Mumbai) and dry heat (Delhi summer), though light linen hems soak easily in rain. **Cotton twill / pique** handles daily commutes and monsoon washes better. **Chanderi & raw silk** shine for festive indoor/evening weddings rather than harsh midday sun.`;
  }
  if (/\b(mun|mundu|kasavu|kurta|ethnic|onam)\b/.test(t)) {
    return `For festive looks, match genre cleanly: long kurtas pair with the **Ivory Aligarhi Pajama** or **Kasavu Mundu**, optional Nehru/Bandhgala jacket, and **Tan Kolhapuri** or **Ivory Mojari**. Short linen kurtas are flexible enough for chinos or linen drawstring trousers.`;
  }
  if (/\b(city|weather|kochi|mumbai|delhi|bengaluru|bangalore)\b/.test(t)) {
    return `Supported cities: **Kochi, Bengaluru, Mumbai, and Delhi** — live forecasts come from Open-Meteo with monthly seasonal fallbacks if offline. Switch your default city inside the profile drawer or just mention the city in your message.`;
  }
  if (/\b(gemini|api key|ai|model|how does this work|local mode|offline)\b/.test(t)) {
    return `Right now I'm running the deterministic local styling engine (color harmony, undertone rules, ethnic pairing guardrails, live Open-Meteo weather, and SSRF-safe link checks) — 100% functional with zero API keys. Adding \`GEMINI_API_KEY\` upgrades chat and critiques to Gemini Flash-Lite automatically.`;
  }
  return `Ask me about an occasion ("Delhi winter wedding", "Mumbai monsoon office commute", "Bengaluru sneaker brunch"), test a pairing ("chikankari kurta + cargos + NB 574?"), paste a shopping link, or ask "what am I missing in my wardrobe?".`;
}

export interface LocalChatRequest {
  userText: string;
  garments: Garment[];
  profile: StyleProfile;
  wearHistory: NonNullable<StylistContext['wearHistory']>;
  rejectedKeys: string[];
  tasteWeights?: StylistContext['tasteWeights'];
}

export function createLocalStylistStreamResponse(req: LocalChatRequest): Response {
  const { userText, garments, profile, wearHistory, rejectedKeys, tasteWeights } = req;
  const textId = `txt-${Date.now()}`;
  const trimmed = userText.trim();
  const lower = trimmed.toLowerCase();

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      writer.write({ type: 'start' });

      const emitText = (delta: string) => {
        writer.write({ type: 'text-start', id: textId });
        writer.write({ type: 'text-delta', id: textId, delta });
        writer.write({ type: 'text-end', id: textId });
      };

      // 1. Pasted URL / SSRF-safe link check
      const urlMatch = trimmed.match(/\b((?:https?|file|ftp):\/\/[^\s<>'"]+)/i);
      if (urlMatch) {
        const url = urlMatch[1].replace(/[.,;!?)]+$/, '');
        const toolCallId = `call-link-${Date.now()}`;
        writer.write({ type: 'tool-input-available', toolCallId, toolName: 'evaluate_link', input: { url } });
        const meta = await safeFetchProductMetadata(url);
        if (meta.fetchBlocked) {
          const output = { needsManualDetails: true, fetchMessage: meta.fetchMessage, sourceUrl: meta.sourceUrl };
          writer.write({ type: 'tool-output-available', toolCallId, output });
          emitText(
            `Blocked/unavailable link: ${meta.fetchMessage || 'Could not fetch this URL.'}\n\nShare the item title, color, fabric, and optional price in plain text and I'll score it against the 60-piece rack.`
          );
        } else {
          const verdict = evaluatePurchaseLocal(
            {
              url: meta.sourceUrl,
              title: meta.title,
              brand: meta.brand,
              priceInr: meta.priceInr,
              notes: meta.description,
            },
            garments,
            profile.undertone
          );
          const output = {
            ...verdict,
            extracted: {
              title: meta.title,
              brand: meta.brand,
              priceInr: meta.priceInr,
              image: meta.image,
              sourceUrl: meta.sourceUrl,
              fetchBlocked: false,
            },
          };
          writer.write({ type: 'tool-output-available', toolCallId, output });
          emitText(`${verdict.verdict.toUpperCase()} (${verdict.score}/100) — ${verdict.headline} ${verdict.climateVerdict}`);
        }
        writer.write({ type: 'finish' });
        return;
      }

      // 2. Wardrobe gap analysis
      if (/\b(missing|gap|gaps|what should i buy|what else|next piece|upgrade my wardrobe)\b/i.test(lower)) {
        const gaps = runGapAnalysis(garments).slice(0, 3);
        const lines = gaps.map(
          (g, i) => `${i + 1}. **${g.title}** (+${g.newOutfitsUnlocked} looks) — ${g.why}`
        );
        emitText(`Top additions for this 60-piece rotation:\n\n${lines.join('\n')}`);
        writer.write({ type: 'finish' });
        return;
      }

      // 3. Purchase check (text-only)
      if (/\b(should i buy|worth buying|buy this|pick up a|get a new)\b/i.test(lower)) {
        const cleanedTitle = trimmed.replace(/^(should i buy|is it worth buying|worth buying|should i get)\s+/i, '').replace(/\?+$/, '');
        const toolCallId = `call-buy-${Date.now()}`;
        const input = { title: cleanedTitle };
        writer.write({ type: 'tool-input-available', toolCallId, toolName: 'evaluate_purchase', input });
        const verdict = evaluatePurchaseLocal(input, garments, profile.undertone);
        writer.write({ type: 'tool-output-available', toolCallId, output: verdict });
        const extra = verdict.cautions[0] ? ` Watch out: ${verdict.cautions[0]}` : '';
        emitText(`${verdict.verdict.toUpperCase()} (${verdict.score}/100) — ${verdict.headline}${extra}`);
        writer.write({ type: 'finish' });
        return;
      }

      const mentions = extractMentions(trimmed, garments);
      const isBuildAround = /\bbuild an outfit around|style my|wear my\b/i.test(lower);
      const isCritique =
        !isBuildAround &&
        (mentions.length >= 2 ||
          (/\b(look good|work together|go with|rate |critique|match|okay for|ok for|pair .* with)\b/i.test(lower) &&
            mentions.length >= 1) ||
          lower.includes('+'));

      // 4. Combo critique
      if (isCritique && mentions.length >= 1) {
        const top = mentions.find((g) => g.slot === 'top');
        const outer = mentions.find((g) => g.slot === 'outer');
        const bottom = mentions.find((g) => g.slot === 'bottom');
        const shoes = mentions.find((g) => g.slot === 'shoes');
        const cityId = detectCityFromText(trimmed, profile.cityId ?? DEFAULT_STYLE_PROFILE.cityId);
        const session = detectSession(trimmed);
        const travel = detectTravel(trimmed, undefined) ?? profile.preferredTransport;
        const venue = detectVenue(trimmed, undefined);
        const weather = await getCityWeather(cityId, undefined, session);
        const toolCallId = `call-eval-${Date.now()}`;
        writer.write({
          type: 'tool-input-available',
          toolCallId,
          toolName: 'evaluate_combo',
          input: { top: top?.id, outer: outer?.id, bottom: bottom?.id, shoes: shoes?.id, cityId, travel, venue, session },
        });
        const critique = evaluateCombo(
          { top, outer, bottom, shoes },
          garments,
          {
            travel: /bike|scooter|two.?wheeler|ride/i.test(lower) ? 'two-wheeler' : travel,
            venue,
            withWhom: detectWithWhom(trimmed),
            undertone: profile.undertone,
            weather,
            wearHistory,
            tasteWeights,
          }
        );
        writer.write({ type: 'tool-output-available', toolCallId, output: critique });
        const summary = [
          critique.headline,
          critique.warnings[0] ?? critique.why[0] ?? '',
        ]
          .filter(Boolean)
          .join(' ');
        emitText(summary);
        writer.write({ type: 'finish' });
        return;
      }

      // 5. Explicit outfit recommendation (strictly avoids forcing cards on general chat!)
      const wantsOutfits =
        isBuildAround ||
        isEthnicOccasion(lower) ||
        /\b(what should i wear|outfit|outfits|recommend|suggest|dress for|look for|wear to|wear for|wedding|monsoon|rainy|commute|office|interview|date|brunch|dinner|cafe|party|club|airport|flight|travel|weekend|college|hangout|streetwear|sneaker|smart casual|evening|meeting)\b/i.test(
          lower
        );

      if (wantsOutfits) {
        const cityId = detectCityFromText(trimmed, profile.cityId ?? DEFAULT_STYLE_PROFILE.cityId);
        const session = detectSession(trimmed);
        const travel = /bike|scooter|two.?wheeler|ride/i.test(lower)
          ? 'two-wheeler'
          : /metro|bus|walk|train/i.test(lower)
          ? 'metro'
          : profile.preferredTransport;
        const venue = detectVenue(trimmed, undefined);
        const weather = await getCityWeather(cityId, undefined, session);
        const lockedIds: NonNullable<StylistContext['lockedIds']> = {};
        if (isBuildAround && mentions.length > 0) {
          const anchor = mentions[0];
          lockedIds[anchor.slot] = anchor.id;
        }
        const toolCallId = `call-rec-${Date.now()}`;
        const input = {
          prompt: trimmed,
          occasions: isEthnicOccasion(lower) ? ['ethnic', 'festive'] : [],
          cityId,
          withWhom: detectWithWhom(trimmed),
          session,
          travel,
          venue,
          lockedTopId: lockedIds.top,
          lockedBottomId: lockedIds.bottom,
          lockedShoesId: lockedIds.shoes,
        };
        writer.write({ type: 'tool-input-available', toolCallId, toolName: 'recommend_outfits', input });
        const result = generateIndiaOutfits(
          {
            prompt: trimmed,
            occasions: input.occasions,
            cityId,
            withWhom: input.withWhom,
            session,
            travel,
            venue,
            lockedIds,
            profile,
            wearHistory,
            rejectedKeys,
            tasteWeights,
          },
          garments,
          weather
        );
        writer.write({ type: 'tool-output-available', toolCallId, output: result });
        const cityLabel = INDIAN_CITIES[cityId]?.label ?? profile.city;
        emitText(
          `3 picks for **${cityLabel}** (${weather.tempC}°C, ${weather.humidityPct}% humidity${weather.rainProbPct >= 40 ? `, ${weather.rainProbPct}% rain` : ''}) — using local deterministic stylist.`
        );
        writer.write({ type: 'finish' });
        return;
      }

      // 6. Plain-text response for general / non-outfit questions (NO forced cards!)
      emitText(answerGeneralQuestion(trimmed, profile));
      writer.write({ type: 'finish' });
    },
  });

  return createUIMessageStreamResponse({ stream });
}
