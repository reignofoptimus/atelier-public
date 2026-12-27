import { tool } from 'ai';
import { z } from 'zod';
import { evaluateCombo } from '@/lib/combo-critique';
import { evaluatePurchaseLocal, runGapAnalysis } from '@/lib/gap-analysis';
import { resolveGarmentQuery, resolveMultipleGarments } from '@/lib/garment-resolver';
import { DEFAULT_STYLE_PROFILE, getClimateMeta, isTwoWheelerSafeShoe } from '@/lib/india-style-rules';
import { safeFetchProductMetadata } from '@/lib/safe-product-fetch';
import { generateIndiaOutfits, scoreCombo } from '@/lib/stylist';
import { getCityWeather } from '@/lib/weather';
import type { Garment } from '@/types/wardrobe';
import type {
  IndianCityId,
  SessionTime,
  StyleProfile,
  StylistContext,
  TravelMode,
  VenueMode,
  WithWhom,
} from '@/types/stylist';

interface ToolRuntimeContext {
  garments: Garment[];
  profile: StyleProfile;
  wearHistory: NonNullable<StylistContext['wearHistory']>;
  memoryNotes: string[];
  rejectedKeys: string[];
  tasteWeights?: StylistContext['tasteWeights'];
}

export function createStylistTools(rt: ToolRuntimeContext) {
  const validMap = new Map(rt.garments.map((g) => [g.id, g]));

  return {
    get_city_weather: tool({
      description: 'Fetch live Open-Meteo hourly weather (or seasonal fallback) for Kochi, Bengaluru, Mumbai, or Delhi.',
      inputSchema: z.object({
        cityId: z.enum(['kochi', 'bengaluru', 'mumbai', 'delhi']).optional(),
        dateISO: z.string().optional(),
        session: z.enum(['morning', 'afternoon', 'evening', 'night', 'full-day']).default('evening'),
      }),
      execute: async ({ cityId, dateISO, session }) =>
        getCityWeather((cityId ?? rt.profile.cityId) as IndianCityId, dateISO, session as SessionTime),
    }),

    search_wardrobe: tool({
      description: 'Search the 60-item Indian menswear catalog by slot, category, color, formality, or rain/two-wheeler safety.',
      inputSchema: z.object({
        slot: z.enum(['top', 'outer', 'bottom', 'shoes']).optional(),
        category: z.enum(['shirts', 'tshirts', 'ethnic', 'bottoms', 'outerwear', 'shoes']).optional(),
        rainSafeOnly: z.boolean().optional(),
        twoWheelerSafeOnly: z.boolean().optional(),
      }),
      execute: async ({ slot, category, rainSafeOnly, twoWheelerSafeOnly }) => {
        const items = rt.garments
          .filter((g) => {
            if (g.status !== 'available') return false;
            if (slot && g.slot !== slot) return false;
            if (category && g.category !== category) return false;
            if (rainSafeOnly && !g.weatherSafe.rain) return false;
            if (twoWheelerSafeOnly && g.slot === 'shoes' && !isTwoWheelerSafeShoe(g)) return false;
            return true;
          })
          .map((g) => {
            const meta = getClimateMeta(g);
            return {
              id: g.id,
              code: g.code,
              name: g.name,
              brand: g.brand,
              slot: g.slot,
              category: g.category,
              color: g.colorFamily,
              fabric: g.fabric,
              formality: g.formality,
              rainSafe: g.weatherSafe.rain,
              isEthnic: meta.isEthnic,
            };
          });
        return { count: items.length, items };
      },
    }),

    resolve_garments: tool({
      description: 'Resolve casual garment names (e.g. "chikankari kurta", "samba", "navy nehru jacket") to exact catalog IDs.',
      inputSchema: z.object({ queries: z.array(z.string()).min(1).max(6) }),
      execute: async ({ queries }) => ({
        results: resolveMultipleGarments(queries, rt.garments).map((r) => ({
          query: r.query,
          confidence: r.confidence,
          matched: r.match ? { id: r.match.id, code: r.match.code, name: r.match.name, slot: r.match.slot } : undefined,
          ambiguous: r.ambiguous?.map((g) => ({ id: g.id, code: g.code, name: g.name, slot: g.slot })),
        })),
      }),
    }),

    recommend_outfits: tool({
      description: 'Generate 3 validated, distinct outfits from the real 60-item catalog to render as visual outfit cards.',
      inputSchema: z.object({
        prompt: z.string(),
        occasions: z.array(z.string()).default([]),
        cityId: z.enum(['kochi', 'bengaluru', 'mumbai', 'delhi']).optional(),
        withWhom: z.enum(['solo', 'friends', 'family', 'date', 'work']).optional(),
        session: z.enum(['morning', 'afternoon', 'evening', 'night', 'full-day']).default('evening'),
        travel: z.enum(['car', 'metro', 'two-wheeler']).optional(),
        venue: z.enum(['sunlight', 'indoor-ac', 'both']).default('both'),
        dateISO: z.string().optional(),
        includeOuter: z.boolean().optional(),
        lockedTopId: z.string().optional(),
        lockedBottomId: z.string().optional(),
        lockedShoesId: z.string().optional(),
      }),
      execute: async (input) => {
        const city = (input.cityId ?? rt.profile.cityId) as IndianCityId;
        const weather = await getCityWeather(city, input.dateISO, input.session as SessionTime);
        const lockedIds: NonNullable<StylistContext['lockedIds']> = {};
        if (input.lockedTopId && validMap.has(input.lockedTopId)) lockedIds.top = input.lockedTopId;
        if (input.lockedBottomId && validMap.has(input.lockedBottomId)) lockedIds.bottom = input.lockedBottomId;
        if (input.lockedShoesId && validMap.has(input.lockedShoesId)) lockedIds.shoes = input.lockedShoesId;

        return generateIndiaOutfits(
          {
            prompt: input.prompt,
            occasions: input.occasions,
            cityId: city,
            withWhom: input.withWhom as WithWhom | undefined,
            session: input.session as SessionTime,
            travel: (input.travel ?? rt.profile.preferredTransport) as TravelMode,
            venue: input.venue as VenueMode,
            dateISO: input.dateISO,
            includeOuter: input.includeOuter,
            lockedIds,
            profile: rt.profile,
            wearHistory: rt.wearHistory,
            memoryNotes: rt.memoryNotes,
            rejectedKeys: rt.rejectedKeys,
            tasteWeights: rt.tasteWeights,
          },
          rt.garments,
          weather
        );
      },
    }),

    evaluate_combo: tool({
      description: 'Critique a specific outfit combination (ethnic pairing rules, formality, color harmony, city climate, commute safety).',
      inputSchema: z.object({
        top: z.string().optional(),
        bottom: z.string().optional(),
        shoes: z.string().optional(),
        outer: z.string().optional(),
        cityId: z.enum(['kochi', 'bengaluru', 'mumbai', 'delhi']).optional(),
        travel: z.enum(['car', 'metro', 'two-wheeler']).optional(),
        venue: z.enum(['sunlight', 'indoor-ac', 'both']).default('both'),
        withWhom: z.enum(['solo', 'friends', 'family', 'date', 'work']).optional(),
        session: z.enum(['morning', 'afternoon', 'evening', 'night', 'full-day']).default('evening'),
      }),
      execute: async (input) => {
        const pick = (q?: string) => {
          if (!q) return undefined;
          return validMap.get(q) ?? resolveGarmentQuery(q, rt.garments).match;
        };
        const weather = await getCityWeather(
          (input.cityId ?? rt.profile.cityId) as IndianCityId,
          undefined,
          input.session as SessionTime
        );
        return evaluateCombo(
          { top: pick(input.top), outer: pick(input.outer), bottom: pick(input.bottom), shoes: pick(input.shoes) },
          rt.garments,
          {
            travel: (input.travel ?? rt.profile.preferredTransport) as TravelMode,
            venue: input.venue as VenueMode,
            withWhom: input.withWhom as WithWhom | undefined,
            undertone: rt.profile.undertone ?? DEFAULT_STYLE_PROFILE.undertone,
            weather,
            wearHistory: rt.wearHistory,
            tasteWeights: rt.tasteWeights,
          }
        );
      },
    }),

    score_outfit: tool({
      description: 'Score exact garment IDs using deterministic rules.',
      inputSchema: z.object({
        topId: z.string(),
        bottomId: z.string(),
        shoesId: z.string(),
        outerId: z.string().optional(),
      }),
      execute: async ({ topId, bottomId, shoesId, outerId }) => {
        const top = validMap.get(topId);
        const bottom = validMap.get(bottomId);
        const shoes = validMap.get(shoesId);
        const outer = outerId ? validMap.get(outerId) : undefined;
        if (!top || !bottom || !shoes) return { error: 'Invalid garment ID.' };
        const score = scoreCombo(top, bottom, shoes, outer, {
          targetFormality: 3.2,
          weather: 'mild',
          avoidRecentDays: 7,
          prompt: '',
          occasions: [],
          ethnicMode: top.category === 'ethnic',
          undertone: rt.profile.undertone,
          stylePref: rt.profile.stylePreference,
        });
        return { score };
      },
    }),

    evaluate_link: tool({
      description: 'SSRF-safe fetch & shopping verdict when a user pastes an http/https product link.',
      inputSchema: z.object({
        url: z.string(),
        title: z.string().optional(),
        color: z.string().optional(),
        fabric: z.string().optional(),
        priceInr: z.number().optional(),
      }),
      execute: async ({ url, title, color, fabric, priceInr }) => {
        const meta = await safeFetchProductMetadata(url);
        if (meta.fetchBlocked && !title && !color && !fabric) {
          return {
            needsManualDetails: true,
            fetchMessage: meta.fetchMessage,
            sourceUrl: meta.sourceUrl,
          };
        }
        const verdict = evaluatePurchaseLocal(
          {
            url: meta.sourceUrl,
            title: title ?? meta.title,
            brand: meta.brand,
            color,
            fabric,
            priceInr: priceInr ?? meta.priceInr,
            notes: meta.description,
          },
          rt.garments,
          rt.profile.undertone
        );
        return {
          ...verdict,
          extracted: {
            title: meta.title,
            brand: meta.brand,
            priceInr: meta.priceInr,
            image: meta.image,
            sourceUrl: meta.sourceUrl,
            fetchBlocked: meta.fetchBlocked,
            fetchMessage: meta.fetchMessage,
          },
        };
      },
    }),

    evaluate_purchase: tool({
      description: 'Evaluate whether a candidate item fills a real wardrobe gap or duplicates existing pieces.',
      inputSchema: z.object({
        title: z.string(),
        color: z.string().optional(),
        fabric: z.string().optional(),
        slot: z.enum(['top', 'outer', 'bottom', 'shoes']).optional(),
        priceInr: z.number().optional(),
      }),
      execute: async (candidate) => evaluatePurchaseLocal(candidate, rt.garments, rt.profile.undertone),
    }),

    run_gap_analysis: tool({
      description: 'List top missing wardrobe staples ranked by outfit multiplier.',
      inputSchema: z.object({}),
      execute: async () => ({ gaps: runGapAnalysis(rt.garments) }),
    }),

    log_outfit_feedback: tool({
      description: 'Save a lasting style preference note into browser memory.',
      inputSchema: z.object({
        note: z.string().min(4).max(200),
        category: z.enum(['preference', 'fit', 'color', 'occasion', 'history']).default('preference'),
      }),
      execute: async ({ note, category }) => ({ committed: true, note, category }),
    }),
  };
}
