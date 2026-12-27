import type { ColorFamily, Garment } from '@/types/wardrobe';
import type {
  GarmentClimateMeta,
  IndianCityId,
  SkinUndertone,
  StyleProfile,
} from '@/types/stylist';

export interface CityClimateProfile {
  id: IndianCityId;
  label: string;
  region: string;
  lat: number;
  lon: number;
  notes: string;
  monthly: Array<{
    minC: number;
    maxC: number;
    humidityPct: number;
    rainProbPct: number;
    seasonLabel: string;
  }>;
}

export const INDIAN_CITIES: Record<IndianCityId, CityClimateProfile> = {
  kochi: {
    id: 'kochi',
    label: 'Kochi',
    region: 'Coastal Kerala',
    lat: 9.9312,
    lon: 76.2673,
    notes: 'Year-round tropical humidity with long SW & NE monsoons.',
    monthly: [
      { minC: 23, maxC: 32, humidityPct: 68, rainProbPct: 10, seasonLabel: 'Dry & breezy' },
      { minC: 24, maxC: 32, humidityPct: 70, rainProbPct: 12, seasonLabel: 'Warm dry season' },
      { minC: 26, maxC: 33, humidityPct: 74, rainProbPct: 22, seasonLabel: 'Humid pre-monsoon' },
      { minC: 26, maxC: 33, humidityPct: 78, rainProbPct: 45, seasonLabel: 'Summer + evening showers' },
      { minC: 26, maxC: 32, humidityPct: 82, rainProbPct: 65, seasonLabel: 'Pre-monsoon rain' },
      { minC: 24, maxC: 30, humidityPct: 88, rainProbPct: 85, seasonLabel: 'SW Monsoon' },
      { minC: 24, maxC: 29, humidityPct: 90, rainProbPct: 90, seasonLabel: 'Peak SW Monsoon' },
      { minC: 24, maxC: 29, humidityPct: 88, rainProbPct: 82, seasonLabel: 'SW Monsoon' },
      { minC: 24, maxC: 30, humidityPct: 85, rainProbPct: 68, seasonLabel: 'Late SW Monsoon' },
      { minC: 24, maxC: 30, humidityPct: 84, rainProbPct: 66, seasonLabel: 'NE Monsoon' },
      { minC: 24, maxC: 31, humidityPct: 80, rainProbPct: 45, seasonLabel: 'Retreating monsoon' },
      { minC: 23, maxC: 31, humidityPct: 72, rainProbPct: 18, seasonLabel: 'Dry & pleasant' },
    ],
  },
  bengaluru: {
    id: 'bengaluru',
    label: 'Bengaluru',
    region: 'Deccan Plateau',
    lat: 12.9716,
    lon: 77.5946,
    notes: 'Moderate temps, breezy evenings suited for light overshirts.',
    monthly: [
      { minC: 15, maxC: 28, humidityPct: 54, rainProbPct: 5, seasonLabel: 'Cool crisp mornings' },
      { minC: 17, maxC: 30, humidityPct: 48, rainProbPct: 6, seasonLabel: 'Mild & dry' },
      { minC: 20, maxC: 33, humidityPct: 45, rainProbPct: 12, seasonLabel: 'Warm dry afternoons' },
      { minC: 21, maxC: 34, humidityPct: 52, rainProbPct: 30, seasonLabel: 'Warm + late showers' },
      { minC: 21, maxC: 32, humidityPct: 62, rainProbPct: 50, seasonLabel: 'Pre-monsoon evenings' },
      { minC: 20, maxC: 29, humidityPct: 70, rainProbPct: 55, seasonLabel: 'Breezy monsoon' },
      { minC: 19, maxC: 28, humidityPct: 74, rainProbPct: 60, seasonLabel: 'Cool & drizzly' },
      { minC: 19, maxC: 28, humidityPct: 75, rainProbPct: 65, seasonLabel: 'Steady showers' },
      { minC: 19, maxC: 28, humidityPct: 74, rainProbPct: 68, seasonLabel: 'Evening thunderstorms' },
      { minC: 19, maxC: 28, humidityPct: 72, rainProbPct: 60, seasonLabel: 'NE Monsoon' },
      { minC: 17, maxC: 27, humidityPct: 65, rainProbPct: 32, seasonLabel: 'Pleasant & cool' },
      { minC: 15, maxC: 26, humidityPct: 60, rainProbPct: 14, seasonLabel: 'Chilly evenings' },
    ],
  },
  mumbai: {
    id: 'mumbai',
    label: 'Mumbai',
    region: 'West Coast',
    lat: 19.076,
    lon: 72.8777,
    notes: 'High coastal humidity and intense June–September monsoon downpours.',
    monthly: [
      { minC: 18, maxC: 30, humidityPct: 60, rainProbPct: 4, seasonLabel: 'Dry coastal breeze' },
      { minC: 19, maxC: 31, humidityPct: 60, rainProbPct: 4, seasonLabel: 'Mild & clear' },
      { minC: 22, maxC: 32, humidityPct: 66, rainProbPct: 6, seasonLabel: 'Warm & humid' },
      { minC: 25, maxC: 33, humidityPct: 72, rainProbPct: 8, seasonLabel: 'Hot coastal air' },
      { minC: 27, maxC: 34, humidityPct: 76, rainProbPct: 18, seasonLabel: 'Peak humid heat' },
      { minC: 26, maxC: 32, humidityPct: 84, rainProbPct: 82, seasonLabel: 'Monsoon onset' },
      { minC: 25, maxC: 30, humidityPct: 88, rainProbPct: 92, seasonLabel: 'Heavy monsoon' },
      { minC: 25, maxC: 30, humidityPct: 87, rainProbPct: 88, seasonLabel: 'Heavy monsoon' },
      { minC: 25, maxC: 31, humidityPct: 83, rainProbPct: 68, seasonLabel: 'Late monsoon' },
      { minC: 24, maxC: 33, humidityPct: 74, rainProbPct: 26, seasonLabel: 'October heat' },
      { minC: 21, maxC: 33, humidityPct: 64, rainProbPct: 10, seasonLabel: 'Dry & warm' },
      { minC: 19, maxC: 31, humidityPct: 60, rainProbPct: 5, seasonLabel: 'Pleasant winter' },
    ],
  },
  delhi: {
    id: 'delhi',
    label: 'Delhi',
    region: 'North India',
    lat: 28.6139,
    lon: 77.209,
    notes: 'Extreme dry summers, brief monsoon, and crisp layering winters.',
    monthly: [
      { minC: 7, maxC: 20, humidityPct: 66, rainProbPct: 14, seasonLabel: 'Crisp winter' },
      { minC: 10, maxC: 24, humidityPct: 58, rainProbPct: 12, seasonLabel: 'Cool & sunny' },
      { minC: 16, maxC: 30, humidityPct: 45, rainProbPct: 10, seasonLabel: 'Warm spring' },
      { minC: 22, maxC: 37, humidityPct: 32, rainProbPct: 8, seasonLabel: 'Dry heat' },
      { minC: 27, maxC: 41, humidityPct: 34, rainProbPct: 14, seasonLabel: 'Peak dry summer' },
      { minC: 29, maxC: 40, humidityPct: 50, rainProbPct: 32, seasonLabel: 'Hot & muggy' },
      { minC: 27, maxC: 35, humidityPct: 72, rainProbPct: 68, seasonLabel: 'Monsoon showers' },
      { minC: 26, maxC: 34, humidityPct: 76, rainProbPct: 70, seasonLabel: 'Humid monsoon' },
      { minC: 25, maxC: 34, humidityPct: 64, rainProbPct: 38, seasonLabel: 'Retreating rain' },
      { minC: 19, maxC: 33, humidityPct: 48, rainProbPct: 8, seasonLabel: 'Clear festive season' },
      { minC: 13, maxC: 28, humidityPct: 52, rainProbPct: 6, seasonLabel: 'Cool evenings' },
      { minC: 8, maxC: 22, humidityPct: 62, rainProbPct: 10, seasonLabel: 'Winter layering' },
    ],
  },
};

export const CITY_LIST: CityClimateProfile[] = Object.values(INDIAN_CITIES);

export const DEFAULT_STYLE_PROFILE: StyleProfile = {
  cityId: 'bengaluru',
  city: 'Bengaluru',
  heightCm: 175,
  build: 'regular',
  undertone: 'neutral',
  stylePreference: 'balanced',
  preferredTransport: 'car',
  overallRepeatDays: 7,
  sameGroupRepeatDays: 30,
};

export const UNDERTONE_POWER_COLORS: Record<SkinUndertone, ColorFamily[]> = {
  warm: ['cream', 'beige', 'rust', 'olive', 'brown', 'burgundy', 'emerald'],
  'warm-olive': ['burgundy', 'olive', 'emerald', 'brown', 'cream', 'beige', 'rust', 'navy'],
  neutral: ['navy', 'white', 'cream', 'sage', 'charcoal', 'olive', 'burgundy'],
  cool: ['navy', 'blue', 'white', 'charcoal', 'black', 'emerald', 'burgundy'],
};

export const UNDERTONE_CAUTION_COLORS: Record<SkinUndertone, string[]> = {
  warm: ['icy pastel grey', 'stark optical white', 'neon'],
  'warm-olive': ['icy pastels', 'fluorescent brights', 'ashy cool grey'],
  neutral: ['overly neon shades'],
  cool: ['muddy orange', 'mustard yellow'],
};

export function getUndertoneFit(
  color: ColorFamily,
  undertone: SkinUndertone
): 'power' | 'good' | 'neutral' {
  const power = UNDERTONE_POWER_COLORS[undertone];
  if (power.includes(color)) return 'power';
  if (['black', 'navy', 'white', 'cream', 'beige', 'charcoal'].includes(color)) return 'good';
  return 'neutral';
}

export function isEthnicKurta(g: Garment): boolean {
  return g.category === 'ethnic' && g.slot === 'top';
}

export function isShortKurta(g: Garment): boolean {
  return g.ethnicRole === 'short-kurta';
}

export function isEthnicOuter(g: Garment): boolean {
  return g.ethnicRole === 'nehru' || g.ethnicRole === 'bandhgala';
}

export function isEthnicBottom(g: Garment): boolean {
  return g.ethnicRole === 'mundu' || g.ethnicRole === 'pajama';
}

export function isEthnicFootwear(g: Garment): boolean {
  return g.ethnicRole === 'footwear';
}

export function getClimateMeta(g: Garment): GarmentClimateMeta {
  const fab = g.fabric.toLowerCase();
  const breathable =
    fab.includes('linen') ||
    fab.includes('pique') ||
    fab.includes('chambray') ||
    fab.includes('handloom') ||
    fab.includes('chanderi') ||
    fab.includes('ripstop');
  const heavy =
    fab.includes('wool') ||
    fab.includes('suede') ||
    fab.includes('flannel') ||
    fab.includes('denim') ||
    fab.includes('raw silk') ||
    fab.includes('jacquard') ||
    fab.includes('polyurethane');

  const sunlightComfort: GarmentClimateMeta['sunlightComfort'] = !g.weatherSafe.hot
    ? 'low'
    : breathable
    ? 'high'
    : 'medium';

  const sweatRisk: GarmentClimateMeta['sweatRisk'] =
    (g.colorFamily === 'blue' || g.colorFamily === 'sage' || g.colorFamily === 'white') &&
    fab.includes('oxford')
      ? 'high'
      : heavy && g.slot !== 'shoes'
      ? 'high'
      : g.colorFamily === 'cream' && fab.includes('twill')
      ? 'medium'
      : 'low';

  const rainHemRisk =
    g.slot === 'bottom' &&
    (g.fit === 'wide' || g.fit === 'baggy' || g.ethnicRole === 'mundu' || fab.includes('linen'));

  return {
    sunlightComfort,
    sweatRisk,
    rainHemRisk,
    twoWheelerSafe: g.twoWheelerSafe ?? (g.slot === 'shoes' ? g.weatherSafe.rain && !g.ethnicRole : true),
    isEthnic: g.category === 'ethnic' || Boolean(g.ethnicRole),
  };
}

export function isTwoWheelerSafeShoe(g: Garment): boolean {
  if (g.slot !== 'shoes') return true;
  return Boolean(g.twoWheelerSafe);
}

/**
 * Checks whether ethnic pieces are paired cohesively (kurtas should pair with ethnic bottoms/layers
 * and Kolhapuri/mojari/loafers rather than cargo pants or chunky gym sneakers).
 */
export function evaluateEthnicCohesion(
  top: Garment,
  bottom: Garment,
  shoes: Garment,
  outer?: Garment
): { delta: number; warning?: string } {
  const topLongKurta = isEthnicKurta(top) && !isShortKurta(top);
  const topShortKurta = isShortKurta(top);
  const botEthnic = isEthnicBottom(bottom);
  const shoeEthnic = isEthnicFootwear(shoes);
  const outerEthnic = outer ? isEthnicOuter(outer) : false;

  if (topLongKurta) {
    if (!botEthnic && bottom.fit === 'baggy') {
      return { delta: -28, warning: 'Long kurta over baggy jeans/cargos clashes — pair with aligarhi pajama, mundu, or tailored linen trousers.' };
    }
    if (!botEthnic && !bottom.fabric.includes('linen') && bottom.formality < 4) {
      return { delta: -18, warning: 'Swap bottom to Ivory Aligarhi Pajama or White Kasavu Mundu for a proper festive silhouette.' };
    }
    if (!shoeEthnic && shoes.formality <= 2) {
      return { delta: -24, warning: 'Sneakers clash under a long kurta — swap to Tan Kolhapuri or Ivory Mojari.' };
    }
    if (outer && !outerEthnic) {
      return { delta: -20, warning: 'Pair kurtas with a Nehru or Bandhgala jacket rather than western outerwear.' };
    }
    if (botEthnic && shoeEthnic) return { delta: 12 };
    if (botEthnic && shoes.id === 'fw-09-espresso-penny-loafer') return { delta: 6 };
    return { delta: 2 };
  }

  if (topShortKurta) {
    if (!shoeEthnic && shoes.formality < 2) {
      return { delta: -10, warning: 'Pair short linen kurta with Kolhapuri, Birkenstock Bostons, or clean loafers.' };
    }
    if (botEthnic || bottom.fabric.includes('linen') || bottom.fabric.includes('cotton twill') || bottom.id === 'bt-07-raw-indigo-denim') {
      return { delta: 6 };
    }
  }

  if (outerEthnic && !isEthnicKurta(top) && top.id !== 'sh-05-white-oxford-shirt' && top.id !== 'sh-07-burgundy-mandarin-shirt') {
    return { delta: -18, warning: 'Nehru/Bandhgala jackets belong over a kurta or crisp band-collar/dress shirt.' };
  }

  if (botEthnic && !isEthnicKurta(top) && !top.fabric.includes('linen') && top.formality < 3) {
    return { delta: -20, warning: 'Mundu/Aligarhi pajama pairs best with a kurta or crisp linen/dress shirt, not a casual tee.' };
  }

  if (shoeEthnic && !isEthnicKurta(top) && !isEthnicBottom(bottom) && !top.id.includes('mandarin') && !top.fabric.includes('linen')) {
    return { delta: -14, warning: 'Festive mojaris/Kolhapuris look misplaced with western streetwear — try Sambas, Killshots, or loafers.' };
  }

  return { delta: 0 };
}
