import {
  DEFAULT_STYLE_PROFILE,
  evaluateEthnicCohesion,
  getClimateMeta,
  getUndertoneFit,
  isEthnicKurta,
  isTwoWheelerSafeShoe,
} from '@/lib/india-style-rules';
import { colorScore, scoreCombo } from '@/lib/stylist';
import type { Garment, Slot } from '@/types/wardrobe';
import type {
  CityWeather,
  SkinUndertone,
  StylistContext,
  TasteWeights,
  TravelMode,
  VenueMode,
  WithWhom,
} from '@/types/stylist';

export interface ComboCritique {
  verdict: 'great' | 'tweak' | 'skip';
  score10: number;
  headline: string;
  dimensions: Array<{ label: string; score: number; note: string }>;
  why: string[];
  warnings: string[];
  slots: { top?: string; outer?: string; bottom?: string; shoes?: string };
  betterSwap?: {
    slot: Slot;
    fromId: string;
    toId: string;
    reason: string;
  };
  missingSuggestions?: Array<{ slot: Slot; id: string; reason: string }>;
  commuteViolation: boolean;
}

export function evaluateCombo(
  picked: { top?: Garment; outer?: Garment; bottom?: Garment; shoes?: Garment },
  allGarments: Garment[],
  opts: {
    travel: TravelMode;
    venue: VenueMode;
    withWhom?: WithWhom;
    undertone?: SkinUndertone;
    targetFormality?: number;
    weather?: CityWeather;
    wearHistory?: StylistContext['wearHistory'];
    tasteWeights?: TasteWeights;
  }
): ComboCritique {
  const weather = opts.weather;
  const cityLabel = weather?.cityLabel ?? 'India';
  const undertone = opts.undertone ?? DEFAULT_STYLE_PROFILE.undertone;
  const wxMode =
    weather && weather.rainProbPct >= 40
      ? 'rain'
      : opts.venue === 'sunlight' || (weather && weather.feelsLikeC >= 32)
      ? 'hot'
      : weather && weather.tempC <= 22
      ? 'cool'
      : 'mild';

  const active = allGarments.filter((g) => g.status === 'available');
  const missingSuggestions: ComboCritique['missingSuggestions'] = [];

  const effectiveTop =
    picked.top ??
    active
      .filter((g) => g.slot === 'top' && !isEthnicKurta(g))
      .sort((a, b) => {
        const sA = picked.bottom ? colorScore(a.colorFamily, picked.bottom.colorFamily) : 80;
        const sB = picked.bottom ? colorScore(b.colorFamily, picked.bottom.colorFamily) : 80;
        return sB - sA;
      })[0];
  if (!picked.top && effectiveTop) {
    missingSuggestions.push({ slot: 'top', id: effectiveTop.id, reason: 'Best-matching top in the catalog' });
  }

  const effectiveBottom =
    picked.bottom ??
    active
      .filter((g) => g.slot === 'bottom' && (isEthnicKurta(effectiveTop) ? g.category === 'ethnic' : g.category !== 'ethnic'))
      .sort((a, b) => colorScore(a.colorFamily, effectiveTop.colorFamily) - colorScore(b.colorFamily, effectiveTop.colorFamily))
      .reverse()[0];
  if (!picked.bottom && effectiveBottom) {
    missingSuggestions.push({ slot: 'bottom', id: effectiveBottom.id, reason: 'Balances color and silhouette' });
  }

  const shoePool = active.filter((g) => {
    if (g.slot !== 'shoes') return false;
    if (opts.travel === 'two-wheeler' && !isTwoWheelerSafeShoe(g)) return false;
    if (effectiveTop && isEthnicKurta(effectiveTop)) return Boolean(g.ethnicRole);
    return !g.ethnicRole;
  });

  const effectiveShoes =
    picked.shoes ??
    [...shoePool].sort((a, b) => {
      const target = ((effectiveTop?.formality ?? 3) + (effectiveBottom?.formality ?? 3)) / 2;
      return Math.abs(a.formality - target) - Math.abs(b.formality - target);
    })[0] ??
    active.find((g) => g.slot === 'shoes')!;
  if (!picked.shoes && effectiveShoes) {
    missingSuggestions.push({ slot: 'shoes', id: effectiveShoes.id, reason: 'Closest formality & genre match' });
  }

  const top = effectiveTop!;
  const bottom = effectiveBottom!;
  const shoes = effectiveShoes!;
  const outer = picked.outer;
  const ethnicMode = isEthnicKurta(top) || Boolean(bottom.ethnicRole) || Boolean(shoes.ethnicRole);

  const targetFormality =
    opts.targetFormality ??
    (ethnicMode ? 4.3 : opts.withWhom === 'work' ? 3.8 : opts.withWhom === 'date' ? 3.6 : 2.8);

  const rawScore = scoreCombo(top, bottom, shoes, outer, {
    targetFormality,
    weather: wxMode,
    avoidRecentDays: 7,
    prompt: '',
    occasions: [],
    ethnicMode,
    travel: opts.travel,
    venue: opts.venue,
    withWhom: opts.withWhom,
    humidityPct: weather?.humidityPct ?? 65,
    undertone,
    wearHistory: opts.wearHistory,
    tasteWeights: opts.tasteWeights,
  });

  const tb = colorScore(top.colorFamily, bottom.colorFamily);
  const fSpread =
    Math.max(top.formality, bottom.formality, shoes.formality) -
    Math.min(top.formality, bottom.formality, shoes.formality);
  const topMeta = getClimateMeta(top);
  const bottomMeta = getClimateMeta(bottom);
  const ethnicCheck = evaluateEthnicCohesion(top, bottom, shoes, outer);
  const commuteViolation = Boolean(picked.shoes && opts.travel === 'two-wheeler' && !isTwoWheelerSafeShoe(picked.shoes));
  const rainShoeClash = Boolean(wxMode === 'rain' && !shoes.weatherSafe.rain);
  const heatTrap =
    (opts.venue === 'sunlight' || wxMode === 'hot') &&
    ((outer && !outer.weatherSafe.hot) || (topMeta.sunlightComfort === 'low' && bottomMeta.sunlightComfort === 'low'));

  const why: string[] = [];
  const warnings: string[] = [];

  if (tb >= 92) why.push(`Strong color pairing (${top.colorFamily} + ${bottom.colorFamily}).`);
  else if (tb <= 74) warnings.push(`Low contrast between ${top.colorFamily} and ${bottom.colorFamily}.`);
  if (getUndertoneFit(top.colorFamily, undertone) === 'power') {
    why.push(`${top.name} flatters your ${undertone} undertone.`);
  }
  if (ethnicCheck.warning) warnings.push(ethnicCheck.warning);
  if (fSpread >= 3) {
    warnings.push(`Formality gap (${fSpread} steps): ${top.formality}/5 top vs ${shoes.formality}/5 shoes.`);
  }
  if (commuteViolation) {
    warnings.push(`${shoes.name} isn't ideal for two-wheelers — swap to wipe-clean sneakers (Stan Smith, Dunk Low, or NB 574).`);
  }
  if (rainShoeClash) {
    warnings.push(`Rain risk: ${shoes.name} is unsafe in ${cityLabel} showers.`);
  }
  if (heatTrap) {
    warnings.push(`${cityLabel} heat trap: heavy/dark layers overheat outdoors.`);
  }
  if (wxMode === 'rain' && bottomMeta.rainHemRisk) {
    warnings.push(`${bottom.name} has a wide/linen hem — cuff slightly against puddles.`);
  }

  let score10 = rawScore / 10;
  if (commuteViolation) score10 = Math.min(score10, 4.0);
  if (ethnicCheck.delta <= -18) score10 = Math.min(score10, 4.2);
  if (fSpread >= 4) score10 = Math.min(score10, 3.8);
  else if (fSpread === 3) score10 = Math.min(score10, 5.2);
  if (heatTrap) score10 = Math.min(score10, 4.2);
  if (rainShoeClash) score10 = Math.min(score10, 4.5);
  score10 = Number(Math.max(1.5, Math.min(9.8, score10)).toFixed(1));

  const verdict: ComboCritique['verdict'] =
    score10 >= 8.0 && warnings.length === 0 ? 'great' : score10 >= 5.5 ? 'tweak' : 'skip';

  let betterSwap: ComboCritique['betterSwap'];
  if (ethnicCheck.delta <= -14 && isEthnicKurta(top)) {
    const ethnicShoe = allGarments.find((g) => g.id === (top.formality >= 5 ? 'fw-12-ivory-leather-mojari' : 'fw-11-tan-kolhapuri-chappal'));
    if (ethnicShoe && ethnicShoe.id !== shoes.id && !shoes.ethnicRole) {
      betterSwap = { slot: 'shoes', fromId: shoes.id, toId: ethnicShoe.id, reason: 'Matches festive kurta heritage and formality.' };
    } else if (!bottom.ethnicRole) {
      const aligarhi = allGarments.find((g) => g.id === 'et-10-ivory-aligarhi-pajama');
      if (aligarhi) betterSwap = { slot: 'bottom', fromId: bottom.id, toId: aligarhi.id, reason: 'Classic tapered silhouette under long kurtas.' };
    }
  } else if (commuteViolation || rainShoeClash) {
    const safeShoe = allGarments.find((g) => g.id === 'fw-05-adidas-stan-smith');
    if (safeShoe && safeShoe.id !== shoes.id) {
      betterSwap = { slot: 'shoes', fromId: shoes.id, toId: safeShoe.id, reason: 'Wipe-clean leather handles rain and daily commutes.' };
    }
  } else if (fSpread >= 3) {
    const candidate = shoePool.find((s) => s.id !== shoes.id && Math.abs(s.formality - top.formality) <= 1);
    if (candidate) betterSwap = { slot: 'shoes', fromId: shoes.id, toId: candidate.id, reason: 'Closes the formality gap.' };
  } else if (heatTrap) {
    const coolTop = active.find((g) => g.slot === 'top' && g.id !== top.id && getClimateMeta(g).sunlightComfort === 'high');
    if (coolTop) betterSwap = { slot: 'top', fromId: top.id, toId: coolTop.id, reason: `Lighter fabric for ${cityLabel} outdoor heat.` };
  }

  const headline =
    verdict === 'great'
      ? `Strong combo (${score10}/10) — wear it.`
      : verdict === 'tweak'
      ? `Works (${score10}/10) with one tweak.`
      : `Skip this combo (${score10}/10).`;

  const dimensions: ComboCritique['dimensions'] = [
    { label: 'Color & tone', score: Math.round(tb / 10), note: `${top.colorFamily} + ${bottom.colorFamily}` },
    { label: 'Formality', score: Math.max(2, 10 - fSpread * 2), note: `${top.formality}/${bottom.formality}/${shoes.formality} spread` },
    { label: 'Genre cohesion', score: ethnicCheck.delta < 0 ? 3 : 9, note: ethnicMode ? 'Ethnic pairing' : 'Western pairing' },
    { label: `${cityLabel} weather`, score: commuteViolation || heatTrap || rainShoeClash ? 3 : 9, note: `${opts.travel} · ${opts.venue}` },
  ];

  return {
    verdict,
    score10,
    headline,
    dimensions,
    why,
    warnings,
    slots: { top: top.id, ...(outer ? { outer: outer.id } : {}), bottom: bottom.id, shoes: shoes.id },
    betterSwap,
    missingSuggestions: missingSuggestions.length ? missingSuggestions : undefined,
    commuteViolation,
  };
}
