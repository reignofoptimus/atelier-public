import baseCatalog from '@/data/wardrobe.json';
import {
  DEFAULT_STYLE_PROFILE,
  INDIAN_CITIES,
  evaluateEthnicCohesion,
  getClimateMeta,
  getUndertoneFit,
  isEthnicBottom,
  isEthnicFootwear,
  isEthnicKurta,
  isEthnicOuter,
  isTwoWheelerSafeShoe,
} from '@/lib/india-style-rules';
import { comboKey } from '@/lib/stylist-memory';
import { detectCityFromText, getSeasonalFallbackWeather } from '@/lib/weather';
import type {
  ColorFamily,
  Garment,
  Outfit,
  OutfitRequest,
  OutfitResponse,
  OutfitSlots,
  Slot,
  WeatherMode,
} from '@/types/wardrobe';
import type {
  CityWeather,
  SkinUndertone,
  StylePreference,
  StylistContext,
  StylistResponse,
  TasteWeights,
  TravelMode,
  VenueMode,
  WithWhom,
} from '@/types/stylist';

export const BASE_WARDROBE = baseCatalog as Garment[];

export function applyOverrides(
  overrides?: Record<string, Partial<Garment>>
): Garment[] {
  if (!overrides) return BASE_WARDROBE;
  return BASE_WARDROBE.map((g) =>
    overrides[g.id] ? { ...g, ...overrides[g.id] } : g
  );
}

// Color pairing matrix (0–100 harmony score) for expanded 13-color Indian menswear palette
const COLOR_PAIR: Record<ColorFamily, Partial<Record<ColorFamily, number>>> = {
  black: { white: 98, cream: 95, beige: 94, olive: 90, sage: 88, burgundy: 94, rust: 88, emerald: 90, charcoal: 84, black: 86, brown: 78, navy: 72, blue: 88 },
  charcoal: { white: 96, cream: 94, beige: 92, black: 84, burgundy: 92, rust: 86, olive: 88, sage: 90, emerald: 86, navy: 80, blue: 90, brown: 80, charcoal: 78 },
  navy: { white: 98, cream: 97, beige: 96, olive: 88, sage: 88, burgundy: 92, rust: 90, emerald: 82, blue: 85, brown: 88, charcoal: 80, navy: 84, black: 70 },
  blue: { navy: 86, white: 92, cream: 90, beige: 88, charcoal: 90, black: 86, brown: 84, olive: 78, sage: 80, burgundy: 78, rust: 80, blue: 74 },
  white: { navy: 98, black: 98, charcoal: 96, olive: 95, sage: 93, emerald: 94, brown: 92, burgundy: 93, rust: 92, beige: 86, cream: 84, blue: 92, white: 76 },
  cream: { navy: 97, black: 94, charcoal: 94, olive: 96, sage: 94, emerald: 95, brown: 96, burgundy: 94, rust: 96, beige: 86, blue: 90, white: 82, cream: 82 },
  beige: { olive: 96, sage: 92, emerald: 90, brown: 95, navy: 96, black: 94, burgundy: 90, rust: 92, charcoal: 90, white: 86, cream: 86, blue: 88, beige: 80 },
  brown: { cream: 96, beige: 95, white: 92, olive: 92, sage: 88, emerald: 86, navy: 88, black: 78, charcoal: 80, burgundy: 76, rust: 82, blue: 84, brown: 76 },
  olive: { cream: 96, beige: 96, white: 95, black: 90, brown: 92, navy: 88, charcoal: 88, rust: 88, sage: 82, burgundy: 76, blue: 78, olive: 78 },
  sage: { cream: 94, white: 93, beige: 92, charcoal: 90, navy: 88, black: 88, brown: 88, olive: 80, blue: 80, rust: 80, burgundy: 74, sage: 74 },
  emerald: { cream: 95, white: 94, beige: 90, black: 90, charcoal: 86, brown: 86, navy: 80, burgundy: 74, rust: 76, emerald: 74 },
  burgundy: { black: 95, charcoal: 92, cream: 94, white: 93, navy: 92, beige: 90, brown: 76, olive: 76, sage: 74, blue: 78, burgundy: 66 },
  rust: { cream: 96, white: 92, beige: 92, navy: 90, olive: 88, black: 88, charcoal: 86, brown: 82, blue: 80, sage: 80, rust: 68 },
};

export function colorScore(a: ColorFamily, b: ColorFamily): number {
  return COLOR_PAIR[a]?.[b] ?? COLOR_PAIR[b]?.[a] ?? 72;
}

export function isEthnicOccasion(text: string): boolean {
  return /\b(wedding|shaadi|sangeet|mehendi|haldi|diwali|onam|pongal|puja|pooja|temple|festive|ethnic|kurta|mundu|nehru|bandhgala|reception|baraat|eid|traditional)\b/i.test(
    text
  );
}

export function inferTargetFormality(prompt: string, occasions: string[], withWhom?: WithWhom): number {
  const text = `${prompt} ${occasions.join(' ')}`.toLowerCase();
  if (/wedding|shaadi|black tie|gala|reception|sangeet|interview|ceremony|formal|diwali/.test(text)) return 4.6;
  if (/festive|mehendi|haldi|puja|pooja|onam|temple|office|presentation|client|meeting|business|work/.test(text)) return 3.9;
  if (/date|rooftop|dinner|cocktail|evening|party|birthday/.test(text)) return 3.6;
  if (/smart|brunch|cafe|gallery|museum/.test(text)) return 3.0;
  if (/gym|errand|grocery|beach|lazy|home|sleep|walk|coffee run/.test(text)) return 1.5;
  if (/streetwear|sneaker|travel|airport|flight|road trip|weekend|college|movie|hangout/.test(text)) return 2.0;
  if (withWhom === 'work') return 3.8;
  if (withWhom === 'date') return 3.5;
  if (withWhom === 'family') return 3.2;
  if (withWhom === 'friends') return 2.2;
  return 2.8;
}

export function detectWeather(prompt: string, explicit: WeatherMode): WeatherMode {
  if (explicit !== 'mild') return explicit;
  const p = prompt.toLowerCase();
  if (/rain|monsoon|wet|drizzle|umbrella|shower|downpour/.test(p)) return 'rain';
  if (/humid|hot|summer|noon|afternoon sun|beach|sweat|sunny/.test(p)) return 'hot';
  if (/cold|cool|chilly|winter|breeze|hill|late night|december|january/.test(p)) return 'cool';
  return 'mild';
}

export function detectTravel(prompt: string, explicit?: TravelMode): TravelMode {
  if (explicit) return explicit;
  const p = prompt.toLowerCase();
  if (/bike|scooter|activa|enfield|two.?wheeler|ride|scooty/.test(p)) return 'two-wheeler';
  if (/walk|metro|bus|foot|train|local/.test(p)) return 'metro';
  return 'car';
}

export function detectVenue(prompt: string, explicit?: VenueMode): VenueMode {
  if (explicit) return explicit;
  const p = prompt.toLowerCase();
  if (/sunlight|sunny|outdoor|beach|open air|terrace|roof|park|lawn|garden/.test(p)) return 'sunlight';
  if (/mall|office|ac |indoor|cinema|theatre|theater|banquet|hall/.test(p)) return 'indoor-ac';
  return 'both';
}

function isWeatherSafe(g: Garment, weather: WeatherMode): boolean {
  if (weather === 'hot') return g.weatherSafe.hot;
  if (weather === 'cool') return g.weatherSafe.cool;
  if (weather === 'rain') return g.weatherSafe.rain;
  return true;
}

function daysSince(iso?: string): number {
  if (!iso) return 999;
  const diff = Date.now() - new Date(iso).getTime();
  return Math.max(0, Math.floor(diff / (1000 * 60 * 60 * 24)));
}

export function pairHarmonyLabel(top: Garment, bottom: Garment, shoes: Garment): string {
  if (isEthnicKurta(top)) return 'Festive heritage pairing';
  const c = [top.colorFamily, bottom.colorFamily, shoes.colorFamily];
  if (c.every((x) => x === 'black' || x === 'charcoal')) return 'Monochrome dark stack';
  if (c.every((x) => ['cream', 'beige', 'brown', 'olive', 'sage', 'rust', 'white'].includes(x))) {
    return 'Warm tonal earth palette';
  }
  if (top.colorFamily === 'burgundy' || top.colorFamily === 'rust') return 'Rich focal contrast';
  if (top.colorFamily === 'white' || top.colorFamily === 'cream') return 'Light-top dark-anchor balance';
  if (top.colorFamily === 'olive' || top.colorFamily === 'sage' || bottom.colorFamily === 'olive') {
    return 'Botanical neutral balance';
  }
  return `${top.colorFamily[0].toUpperCase() + top.colorFamily.slice(1)} + ${bottom.colorFamily} balanced pair`;
}

interface ScoreOptions {
  targetFormality: number;
  weather: WeatherMode;
  avoidRecentDays: number;
  prompt: string;
  occasions: string[];
  ethnicMode: boolean;
  travel?: TravelMode;
  venue?: VenueMode;
  withWhom?: WithWhom;
  humidityPct?: number;
  undertone?: SkinUndertone;
  stylePref?: StylePreference;
  wearHistory?: StylistContext['wearHistory'];
  rejectedKeys?: Set<string>;
  tasteWeights?: TasteWeights;
}

export function scoreCombo(
  top: Garment,
  bottom: Garment,
  shoes: Garment,
  outer: Garment | undefined,
  opts: ScoreOptions
): number {
  let score = 0;

  // Color harmony (28 pts)
  const tb = colorScore(top.colorFamily, bottom.colorFamily);
  const bs = colorScore(bottom.colorFamily, shoes.colorFamily);
  const ts = colorScore(top.colorFamily, shoes.colorFamily);
  score += ((tb * 0.55 + bs * 0.25 + ts * 0.2) / 100) * 28;

  // Skin undertone match near face (6 pts)
  const undertone = opts.undertone ?? DEFAULT_STYLE_PROFILE.undertone;
  const uFit = getUndertoneFit(top.colorFamily, undertone);
  if (uFit === 'power') score += 6;
  else if (uFit === 'good') score += 4;
  else score += 2;

  // Formality cohesion (26 pts)
  const vals = [top.formality, bottom.formality, shoes.formality];
  const spread = Math.max(...vals) - Math.min(...vals);
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  const targetDiff = Math.abs(avg - opts.targetFormality);
  score += Math.max(0, 15 - spread * 4.5);
  score += Math.max(0, 11 - targetDiff * 4.0);

  // Proportion balance (13 pts)
  const slimTop = top.fit === 'slim' || top.fit === 'regular' || top.fit === 'tailored';
  const roomyBottom = bottom.fit === 'baggy' || bottom.fit === 'relaxed' || bottom.fit === 'wide';
  const boxyTop = top.fit === 'oversized';
  if (slimTop && roomyBottom) score += 13;
  else if (boxyTop && roomyBottom) score += 12;
  else if (top.fit === 'relaxed' && (bottom.fit === 'regular' || bottom.fit === 'tailored' || bottom.fit === 'relaxed')) score += 12;
  else score += 9;

  // Pattern restraint (6 pts)
  if (top.pattern !== 'solid' && bottom.pattern === 'solid') score += 6;
  else if (top.pattern === 'solid' && bottom.pattern === 'solid') score += 5;
  else if (top.pattern !== 'solid' && bottom.pattern !== 'solid') score += 1;
  else score += 4;

  // Occasion keyword bonus (8 pts)
  const text = `${opts.prompt} ${opts.occasions.join(' ')}`.toLowerCase();
  const occHits = [top, bottom, shoes].reduce((acc, item) => {
    const matched = item.occasions.some((o) => text.includes(o.replace('-', ' ')) || text.includes(o));
    return acc + (matched ? 1 : 0);
  }, 0);
  score += Math.min(8, occHits * 2.8);

  // Ethnic pairing cohesion (critical Indian menswear rule)
  const ethnicCheck = evaluateEthnicCohesion(top, bottom, shoes, outer);
  score += ethnicCheck.delta;
  if (opts.ethnicMode && isEthnicKurta(top)) score += 14;
  if (opts.ethnicMode && outer && isEthnicOuter(outer)) score += 6;
  if (opts.ethnicMode && isEthnicBottom(bottom)) score += 10;
  if (opts.ethnicMode && isEthnicFootwear(shoes)) score += 10;
  if (!opts.ethnicMode && (isEthnicKurta(top) || isEthnicBottom(bottom) || isEthnicFootwear(shoes))) {
    // Keep casual/office/western prompts western unless user asks for ethnic
    if (top.ethnicRole !== 'short-kurta') score -= 18;
  }

  // Style preference nudge
  if (opts.stylePref === 'streetwear' && ['oversized', 'baggy', 'wide'].includes(top.fit) || (opts.stylePref === 'streetwear' && ['baggy', 'wide'].includes(bottom.fit))) {
    score += 4;
  } else if (opts.stylePref === 'smart-casual' && top.formality >= 3 && shoes.formality >= 2 && shoes.formality <= 4) {
    score += 4;
  } else if (opts.stylePref === 'minimal' && top.pattern === 'solid' && ['black', 'white', 'cream', 'charcoal', 'navy', 'beige'].includes(top.colorFamily)) {
    score += 4;
  } else if (opts.stylePref === 'ethnic-ready' && (isEthnicKurta(top) || top.id.includes('mandarin'))) {
    score += 4;
  }

  // Climate & venue rules
  const topMeta = getClimateMeta(top);
  const bottomMeta = getClimateMeta(bottom);
  const humidOutdoor = (opts.venue === 'sunlight' || opts.venue === 'both') && (opts.humidityPct ?? 65) >= 74;
  if (opts.venue === 'sunlight') {
    if (topMeta.sunlightComfort === 'high') score += 5;
    else if (topMeta.sunlightComfort === 'low') score -= 7;
    if (bottomMeta.sunlightComfort === 'high') score += 4;
    else if (bottomMeta.sunlightComfort === 'low') score -= 6;
    if (topMeta.sweatRisk === 'high') score -= 5;
  } else if (humidOutdoor) {
    if (topMeta.sunlightComfort === 'high') score += 3;
    if (topMeta.sweatRisk === 'high') score -= 3;
  } else if (opts.venue === 'indoor-ac' && outer) {
    score += 3;
  }

  if (opts.weather === 'rain') {
    if (!shoes.weatherSafe.rain) score -= 20;
    if (bottomMeta.rainHemRisk) score -= 5;
    if (outer?.id === 'ow-05-black-rain-shell') score += 10;
  }
  if (opts.weather === 'hot' && (top.fabric.includes('linen') || top.fabric.includes('pique') || top.fabric.includes('chanderi'))) {
    score += 4;
  }
  if (opts.weather === 'cool' && outer) {
    score += 6;
  }

  // Two-wheeler protection
  if (opts.travel === 'two-wheeler' && !isTwoWheelerSafeShoe(shoes)) {
    score -= 22;
  }

  // Repeat avoidance
  if (opts.avoidRecentDays > 0) {
    const recentCount = [top, bottom, shoes].filter((g) => daysSince(g.lastWorn) < opts.avoidRecentDays).length;
    score -= recentCount * 5;
  }
  if (opts.wearHistory?.length) {
    const key = comboKey({ top: top.id, outer: outer?.id, bottom: bottom.id, shoes: shoes.id });
    for (const entry of opts.wearHistory) {
      const age = daysSince(entry.date);
      const sameGroup = opts.withWhom && entry.withWhom && entry.withWhom === opts.withWhom;
      if (comboKey(entry.slots) === key) {
        if (sameGroup && age < DEFAULT_STYLE_PROFILE.sameGroupRepeatDays) score -= 24;
        else if (age < DEFAULT_STYLE_PROFILE.overallRepeatDays) score -= 18;
      } else if (sameGroup && age < DEFAULT_STYLE_PROFILE.sameGroupRepeatDays && entry.slots.top === top.id) {
        score -= 12;
      }
    }
  }

  const cKey = comboKey({ top: top.id, outer: outer?.id, bottom: bottom.id, shoes: shoes.id });
  if (opts.rejectedKeys?.has(cKey)) score -= 35;

  if (opts.tasteWeights?.garmentBoosts) {
    const boosts = opts.tasteWeights.garmentBoosts;
    score += (boosts[top.id] ?? 0) + (boosts[bottom.id] ?? 0) + (boosts[shoes.id] ?? 0);
  }
  if (opts.tasteWeights?.colorPairBoosts) {
    const pairKey = [top.colorFamily, bottom.colorFamily].sort().join('+');
    score += opts.tasteWeights.colorPairBoosts[pairKey] ?? 0;
  }

  return Math.round(Math.min(99, Math.max(40, score)));
}

export function buildRationale(
  top: Garment,
  bottom: Garment,
  shoes: Garment,
  weather: WeatherMode,
  cityLabel: string,
  outer?: Garment,
  opts?: { travel?: TravelMode; venue?: VenueMode }
): string {
  const parts: string[] = [];
  if (isEthnicKurta(top)) {
    parts.push(`${top.name} pairs traditionally with ${bottom.name.toLowerCase()}`);
    if (outer) parts.push(`layered under ${outer.name.toLowerCase()}`);
    parts.push(`and ${shoes.name.toLowerCase()}.`);
  } else {
    parts.push(`${top.name} balances ${bottom.name.toLowerCase()} in proportion and color.`);
    if (outer) parts.push(`Topped with ${outer.name.toLowerCase()}.`);
    parts.push(`Grounded by ${shoes.name}.`);
  }
  if (weather === 'rain') parts.push(`Monsoon-safe pick for ${cityLabel} rain.`);
  else if (opts?.venue === 'sunlight' || weather === 'hot') parts.push(`Breathable choice for ${cityLabel} heat.`);
  else if (weather === 'cool') parts.push(`Layered for cool ${cityLabel} air.`);
  if (opts?.travel === 'two-wheeler') parts.push(`Commute-safe on two-wheelers.`);
  return parts.join(' ');
}

export function buildTitle(top: Garment, bottom: Garment, role: Outfit['role'], outer?: Garment): string {
  if (isEthnicKurta(top)) {
    if (bottom.ethnicRole === 'mundu') return 'Kasavu Festive Classic';
    if (outer?.ethnicRole === 'bandhgala') return 'Bandhgala Reception Edit';
    if (outer?.ethnicRole === 'nehru') return 'Nehru Jacket Festive';
    return role === 'Best Match' ? 'Festive Kurta Classic' : 'Minimal Ethnic Edit';
  }
  if (outer?.id === 'ow-05-black-rain-shell') return 'Monsoon Shell Commute';
  if (top.colorFamily === 'burgundy' || top.colorFamily === 'rust') return 'Warm Accent Evening';
  if (top.colorFamily === 'cream' || top.colorFamily === 'beige') return 'Light Neutral Edit';
  if (top.colorFamily === 'olive' || top.colorFamily === 'sage' || top.colorFamily === 'emerald') {
    return 'Botanical Smart Casual';
  }
  if (top.fit === 'oversized' && (bottom.fit === 'baggy' || bottom.fit === 'wide')) return 'Relaxed Streetwear Stack';
  return role === 'Best Match' ? 'Balanced Daily Edit' : role === 'Elevated Alt' ? 'Sharp Alternative' : 'Relaxed Rotation';
}

function buildStylingTip(top: Garment, bottom: Garment, travel?: TravelMode, weather?: WeatherMode): string | undefined {
  if (isEthnicKurta(top)) {
    return bottom.ethnicRole === 'mundu'
      ? 'Keep the kasavu border crisp and neatly aligned at ankle height.'
      : 'Push sleeves slightly and keep accessories minimal (metal watch only).';
  }
  if (weather === 'rain' && getClimateMeta(bottom).rainHemRisk) {
    return 'Give wide hems one neat cuff to avoid puddle splash.';
  }
  if (travel === 'two-wheeler' && getClimateMeta(bottom).rainHemRisk) {
    return 'Keep wide hems tucked clear of the footrest and chain.';
  }
  if (top.fit === 'slim' && (bottom.fit === 'wide' || bottom.fit === 'baggy')) {
    return 'Tuck or half-tuck at the front to define waist proportion.';
  }
  return undefined;
}

export function generateIndiaOutfits(
  ctx: StylistContext,
  allGarments: Garment[],
  weatherInput?: CityWeather
): StylistResponse {
  const promptText = ctx.prompt || '';
  const cityId = ctx.cityId ?? ctx.profile?.cityId ?? detectCityFromText(promptText, DEFAULT_STYLE_PROFILE.cityId);
  const cityLabel = INDIAN_CITIES[cityId]?.label ?? 'Bengaluru';
  const dateISO = ctx.dateISO || new Date().toISOString().slice(0, 10);
  const weather = weatherInput ?? getSeasonalFallbackWeather(cityId, dateISO, ctx.session);
  const travel = detectTravel(promptText, ctx.travel);
  const venue = detectVenue(promptText, ctx.venue);
  const ethnicMode =
    isEthnicOccasion(`${promptText} ${(ctx.occasions ?? []).join(' ')}`) ||
    Boolean(ctx.lockedIds?.top && allGarments.find((g) => g.id === ctx.lockedIds?.top)?.category === 'ethnic') ||
    Boolean(ctx.lockedIds?.bottom && allGarments.find((g) => g.id === ctx.lockedIds?.bottom)?.category === 'ethnic');

  const wxMode: WeatherMode =
    weather.rainProbPct >= 40 || /rain|monsoon|drizzle|wet|downpour/i.test(promptText)
      ? 'rain'
      : weather.feelsLikeC >= 32 || weather.humidityPct >= 80 || venue === 'sunlight'
      ? 'hot'
      : weather.tempC <= 22 || /winter|cold|chilly|breeze/i.test(promptText)
      ? 'cool'
      : 'mild';

  const targetFormality = inferTargetFormality(promptText, ctx.occasions, ctx.withWhom);
  const lockedIds = ctx.lockedIds ?? {};
  const holds: string[] = [];
  const warnings: string[] = [];
  const slotLockedByRule: Partial<Record<Slot, string>> = {};

  const isLocked = (g: Garment) =>
    g.id === lockedIds.top ||
    g.id === lockedIds.bottom ||
    g.id === lockedIds.shoes ||
    g.id === lockedIds.outer;

  if (travel === 'two-wheeler') {
    slotLockedByRule.shoes = 'Two-wheeler rule: wipe-clean commute sneakers only (no suede/mojari)';
    holds.push('Two-wheeler commute: suede & delicate leather footwear held back');
  }

  const available = allGarments.filter((g) => {
    if (isLocked(g)) return true;
    if (g.status !== 'available') return false;
    if (!ethnicMode && g.category === 'ethnic') return false;
    if (travel === 'two-wheeler' && g.slot === 'shoes') return isTwoWheelerSafeShoe(g);
    return true;
  });

  const weatherFilter = (g: Garment) => {
    if (isLocked(g)) return true;
    const safe = isWeatherSafe(g, wxMode);
    if (!safe && wxMode === 'rain' && g.slot === 'shoes' && g.fabric.toLowerCase().includes('suede')) {
      const label = 'Suede footwear held back (Rain)';
      if (!holds.includes(label)) holds.push(label);
    }
    if (!safe && wxMode === 'rain' && g.id === 'ow-04-tan-suede-overshirt') {
      const label = 'Tan Suede Overshirt held back (Rain)';
      if (!holds.includes(label)) holds.push(label);
    }
    if (!safe && wxMode === 'hot' && g.slot === 'outer' && g.id !== 'et-06-navy-nehru-jacket' && g.id !== 'et-08-emerald-nehru-jacket') {
      const label = 'Heavy outerwear held back (Heat)';
      if (!holds.includes(label)) holds.push(label);
    }
    if (ethnicMode && g.category === 'ethnic' && wxMode === 'hot' && g.weatherSafe.cool) {
      // Allow festive ethnic wear indoors/evenings even during hot seasons unless strictly daylight outdoor
      if (venue !== 'sunlight') return true;
    }
    if (!safe && venue === 'indoor-ac' && g.slot === 'outer' && wxMode !== 'rain') return true;
    return safe;
  };

  let tops = available.filter((g) => g.slot === 'top' && weatherFilter(g));
  let bottoms = available.filter((g) => g.slot === 'bottom' && weatherFilter(g));
  let shoesList = available.filter((g) => g.slot === 'shoes' && weatherFilter(g));
  let outers = available.filter((g) => g.slot === 'outer' && weatherFilter(g));

  // Filter pools cleanly for ethnic prompts so festive wear looks truly authentic
  if (ethnicMode) {
    const ethnicTops = available.filter((g) => g.slot === 'top' && isEthnicKurta(g));
    const ethnicBottoms = available.filter((g) => g.slot === 'bottom' && isEthnicBottom(g));
    const ethnicShoes = available.filter((g) => g.slot === 'shoes' && (isEthnicFootwear(g) || g.id === 'fw-09-espresso-penny-loafer'));
    const ethnicOuters = available.filter((g) => g.slot === 'outer' && isEthnicOuter(g));
    if (ethnicTops.length) tops = ethnicTops;
    if (ethnicBottoms.length) bottoms = ethnicBottoms;
    if (ethnicShoes.length && travel !== 'two-wheeler') shoesList = ethnicShoes;
    if (ethnicOuters.length) outers = ethnicOuters;
  }

  if (travel === 'two-wheeler') {
    const safeShoes = shoesList.filter((g) => isTwoWheelerSafeShoe(g));
    if (safeShoes.length) shoesList = safeShoes;
  }

  if (tops.length === 0) tops = available.filter((g) => g.slot === 'top');
  if (bottoms.length === 0) bottoms = available.filter((g) => g.slot === 'bottom');
  if (shoesList.length === 0) shoesList = available.filter((g) => g.slot === 'shoes');

  if (lockedIds.top && allGarments.some((g) => g.id === lockedIds.top)) {
    tops = allGarments.filter((g) => g.id === lockedIds.top);
  }
  if (lockedIds.bottom && allGarments.some((g) => g.id === lockedIds.bottom)) {
    bottoms = allGarments.filter((g) => g.id === lockedIds.bottom);
  }
  if (lockedIds.shoes && allGarments.some((g) => g.id === lockedIds.shoes)) {
    const lockedShoe = allGarments.find((g) => g.id === lockedIds.shoes)!;
    if (travel !== 'two-wheeler' || isTwoWheelerSafeShoe(lockedShoe)) {
      shoesList = [lockedShoe];
    }
  }

  const lockedOuter = lockedIds.outer ? allGarments.find((g) => g.id === lockedIds.outer) : undefined;
  const rejectedKeys = new Set(ctx.rejectedKeys ?? []);
  const rainShell = outers.find((g) => g.id === 'ow-05-black-rain-shell');

  const candidates: Array<{
    top: Garment;
    bottom: Garment;
    shoes: Garment;
    outer?: Garment;
    score: number;
  }> = [];

  for (const top of tops) {
    for (const bottom of bottoms) {
      for (const shoes of shoesList) {
        let autoOuter: Garment | undefined = lockedOuter;
        if (!autoOuter) {
          if (wxMode === 'rain' && rainShell && !ethnicMode) {
            autoOuter = rainShell;
          } else if (ethnicMode && outers.length && top.ethnicRole === 'kurta' && wxMode !== 'hot') {
            autoOuter = outers.find((o) => colorScore(top.colorFamily, o.colorFamily) >= 82);
          } else if ((ctx.includeOuter || wxMode === 'cool') && outers.length && !isEthnicKurta(top)) {
            autoOuter = outers.find((o) => {
              if (isEthnicOuter(o)) return false;
              return colorScore(top.colorFamily, o.colorFamily) >= 84 && Math.abs(o.formality - top.formality) <= 2;
            });
          }
        }

        candidates.push({
          top,
          bottom,
          shoes,
          outer: autoOuter,
          score: scoreCombo(top, bottom, shoes, autoOuter, {
            targetFormality,
            weather: wxMode,
            avoidRecentDays: DEFAULT_STYLE_PROFILE.overallRepeatDays,
            prompt: promptText,
            occasions: ctx.occasions,
            ethnicMode,
            travel,
            venue,
            withWhom: ctx.withWhom,
            humidityPct: weather.humidityPct,
            undertone: ctx.profile?.undertone ?? DEFAULT_STYLE_PROFILE.undertone,
            stylePref: ctx.profile?.stylePreference ?? DEFAULT_STYLE_PROFILE.stylePreference,
            wearHistory: ctx.wearHistory,
            rejectedKeys,
            tasteWeights: ctx.tasteWeights,
          }),
        });
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  const picked: typeof candidates = [];
  for (const c of candidates) {
    if (picked.length === 0) {
      picked.push(c);
      continue;
    }
    const diffEnough = picked.every((p) => {
      let diff = 0;
      if (p.top.id !== c.top.id) diff++;
      if (p.bottom.id !== c.bottom.id) diff++;
      if (p.shoes.id !== c.shoes.id) diff++;
      const unlockedCount =
        (!lockedIds.top ? 1 : 0) +
        (!lockedIds.bottom ? 1 : 0) +
        (!lockedIds.shoes && travel !== 'two-wheeler' ? 1 : 0);
      return diff >= Math.min(2, Math.max(1, unlockedCount));
    });
    if (diffEnough) picked.push(c);
    if (picked.length === 3) break;
  }

  while (picked.length < Math.min(3, candidates.length)) {
    const next = candidates.find(
      (c) =>
        !picked.some(
          (p) => p.top.id === c.top.id && p.bottom.id === c.bottom.id && p.shoes.id === c.shoes.id
        )
    );
    if (!next) break;
    picked.push(next);
  }

  if (picked.some((p) => getClimateMeta(p.bottom).rainHemRisk) && wxMode === 'rain') {
    warnings.push('Wide or linen hems selected — cuff slightly when walking through puddles.');
  }

  const roles: Outfit['role'][] = ['Best Match', 'Elevated Alt', 'Relaxed Twist'];
  const outfits: Outfit[] = picked.map((c, idx) => ({
    id: `look-${Date.now()}-${idx}`,
    role: roles[idx],
    title: buildTitle(c.top, c.bottom, roles[idx], c.outer),
    slots: {
      top: c.top.id,
      ...(c.outer ? { outer: c.outer.id } : {}),
      bottom: c.bottom.id,
      shoes: c.shoes.id,
    },
    score: c.score,
    harmonyNote: pairHarmonyLabel(c.top, c.bottom, c.shoes),
    rationale: buildRationale(c.top, c.bottom, c.shoes, wxMode, cityLabel, c.outer, { travel, venue }),
    stylingTip: buildStylingTip(c.top, c.bottom, travel, wxMode),
    engine: 'local',
  }));

  return {
    outfits,
    engine: 'local',
    weather,
    holds,
    warnings,
    slotLockedByRule: Object.keys(slotLockedByRule).length ? slotLockedByRule : undefined,
  };
}

export function generateLocalOutfits(
  req: OutfitRequest,
  allGarments: Garment[]
): OutfitResponse {
  const weatherMode = detectWeather(req.prompt, req.weather);
  const cityId = req.profile?.city ?? detectCityFromText(req.prompt, DEFAULT_STYLE_PROFILE.cityId);
  const res = generateIndiaOutfits(
    {
      prompt: req.prompt,
      occasions: req.occasions,
      cityId,
      session: 'evening',
      travel: req.profile?.transport ?? detectTravel(req.prompt),
      venue: weatherMode === 'hot' ? 'sunlight' : detectVenue(req.prompt),
      includeOuter: req.includeOuter,
      lockedIds: req.lockedIds,
      profile: {
        cityId,
        undertone: req.profile?.undertone,
        build: req.profile?.build,
        stylePreference: req.profile?.stylePref,
        preferredTransport: req.profile?.transport,
      },
    },
    allGarments
  );
  return { outfits: res.outfits, engine: 'local', holds: res.holds };
}

export function getSwapCandidates(
  slot: Slot,
  currentSlots: OutfitSlots,
  allGarments: Garment[],
  weather: WeatherMode,
  travel?: TravelMode
): Garment[] {
  const otherTop = allGarments.find((g) => g.id === currentSlots.top);
  const otherBottom = allGarments.find((g) => g.id === currentSlots.bottom);
  const otherShoes = allGarments.find((g) => g.id === currentSlots.shoes);

  return allGarments
    .filter((g) => {
      if (g.slot !== slot) return false;
      if (g.status !== 'available') return false;
      if (slot === 'shoes' && travel === 'two-wheeler') return isTwoWheelerSafeShoe(g);
      return true;
    })
    .sort((a, b) => {
      const scoreItem = (item: Garment) => {
        const w = isWeatherSafe(item, weather) ? 8 : -10;
        const c1 = slot !== 'top' && otherTop ? colorScore(item.colorFamily, otherTop.colorFamily) : 80;
        const c2 = slot !== 'bottom' && otherBottom ? colorScore(item.colorFamily, otherBottom.colorFamily) : 80;
        const c3 = slot !== 'shoes' && otherShoes ? colorScore(item.colorFamily, otherShoes.colorFamily) : 80;
        return (c1 + c2 + c3) / 3 + w;
      };
      return scoreItem(b) - scoreItem(a);
    });
}
