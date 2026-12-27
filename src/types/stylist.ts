import type { ColorFamily, Garment, Outfit, OutfitSlots, Slot } from '@/types/wardrobe';

export type IndianCityId = 'kochi' | 'bengaluru' | 'mumbai' | 'delhi';
export type SessionTime = 'morning' | 'afternoon' | 'evening' | 'night' | 'full-day';
export type TravelMode = 'car' | 'metro' | 'two-wheeler';
export type VenueMode = 'sunlight' | 'indoor-ac' | 'both';
export type WithWhom = 'solo' | 'friends' | 'family' | 'date' | 'work';
export type SkinUndertone = 'warm' | 'warm-olive' | 'neutral' | 'cool';
export type BuildType = 'lean' | 'athletic' | 'regular' | 'broad';
export type StylePreference = 'balanced' | 'smart-casual' | 'streetwear' | 'minimal' | 'ethnic-ready';

export interface CityWeather {
  cityId: IndianCityId;
  cityLabel: string;
  dateISO: string;
  session: SessionTime;
  tempC: number;
  feelsLikeC: number;
  humidityPct: number;
  rainProbPct: number;
  precipitationMm: number;
  source: 'open-meteo' | 'seasonal-fallback';
  summary: string;
  advisories: string[];
}

export interface GarmentClimateMeta {
  sunlightComfort: 'low' | 'medium' | 'high';
  sweatRisk: 'low' | 'medium' | 'high';
  rainHemRisk: boolean;
  twoWheelerSafe?: boolean;
  isEthnic: boolean;
}

export interface StyleProfile {
  cityId: IndianCityId;
  city: string;
  heightCm: number;
  build: BuildType;
  undertone: SkinUndertone;
  stylePreference: StylePreference;
  preferredTransport: TravelMode;
  overallRepeatDays: number;
  sameGroupRepeatDays: number;
}

export interface MemoryNote {
  id: string;
  text: string;
  category: 'preference' | 'fit' | 'color' | 'occasion' | 'history';
  createdAt: string;
}

export interface RejectedCombo {
  id: string;
  slots: OutfitSlots;
  reason: string;
  withWhom?: WithWhom;
  createdAt: string;
}

export interface SavedChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  outfits?: Outfit[];
  createdAt: string;
}

export interface ChatThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: SavedChatMessage[];
}

export interface TasteWeights {
  garmentBoosts: Record<string, number>;
  colorPairBoosts: Record<string, number>;
}

export interface StylistMemoryState {
  profile: StyleProfile;
  notes: MemoryNote[];
  rejectedCombos: RejectedCombo[];
  tasteWeights: TasteWeights;
  threads: ChatThread[];
}

export interface StylistContext {
  prompt: string;
  occasions: string[];
  withWhom?: WithWhom;
  session: SessionTime;
  travel: TravelMode;
  venue: VenueMode;
  cityId?: IndianCityId;
  dateISO?: string;
  includeOuter?: boolean;
  lockedIds?: Partial<OutfitSlots>;
  overrides?: Record<string, Partial<Garment>>;
  profile?: Partial<StyleProfile>;
  wearHistory?: Array<{
    date: string;
    title: string;
    occasion?: string;
    withWhom?: WithWhom;
    session?: SessionTime;
    rating?: number;
    slots: OutfitSlots;
  }>;
  memoryNotes?: string[];
  rejectedKeys?: string[];
  tasteWeights?: TasteWeights;
}

export interface StylistResponse {
  outfits: Outfit[];
  engine: 'ai' | 'local';
  modelUsed?: string;
  weather: CityWeather;
  holds: string[];
  warnings: string[];
  slotLockedByRule?: Partial<Record<Slot, string>>;
}

export interface GapRecommendation {
  id: string;
  title: string;
  slot: Slot;
  category: Garment['category'];
  colorFamily: ColorFamily;
  fabric: string;
  formality: 1 | 2 | 3 | 4 | 5;
  priority: 'critical' | 'high' | 'medium';
  newOutfitsUnlocked: number;
  rainSafe: boolean;
  twoWheelerSafe: boolean;
  why: string;
  pairWithIds: string[];
}

export interface PurchaseCandidate {
  url?: string;
  title?: string;
  brand?: string;
  color?: string;
  category?: Garment['category'];
  slot?: Slot;
  fabric?: string;
  fit?: Garment['fit'];
  priceInr?: number;
  notes?: string;
}

export interface PurchaseVerdict {
  verdict: 'buy' | 'maybe' | 'skip';
  score: number;
  headline: string;
  reasons: string[];
  cautions: string[];
  duplicateMatches: string[];
  climateVerdict: string;
  undertoneVerdict: string;
  estimatedNewLooks: number;
  costPerWearNote?: string;
  pairWithIds: string[];
  extracted?: {
    title?: string;
    brand?: string;
    priceInr?: number;
    image?: string;
    sourceUrl?: string;
    fetchBlocked?: boolean;
    fetchMessage?: string;
  };
  engine: 'ai' | 'local';
}
