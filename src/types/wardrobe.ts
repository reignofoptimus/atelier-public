export type Category = 'shirts' | 'tshirts' | 'ethnic' | 'bottoms' | 'outerwear' | 'shoes';
export type Slot = 'top' | 'outer' | 'bottom' | 'shoes';
export type ColorFamily =
  | 'black'
  | 'charcoal'
  | 'navy'
  | 'blue'
  | 'white'
  | 'cream'
  | 'beige'
  | 'brown'
  | 'olive'
  | 'sage'
  | 'emerald'
  | 'burgundy'
  | 'rust';
export type Undertone = 'warm' | 'cool' | 'neutral';
export type Pattern = 'solid' | 'striped' | 'checked' | 'textured' | 'embroidered';
export type Fit =
  | 'slim'
  | 'regular'
  | 'relaxed'
  | 'baggy'
  | 'oversized'
  | 'tailored'
  | 'wide';
export type Season = 'summer' | 'monsoon' | 'winter' | 'all';
export type GarmentStatus = 'available' | 'laundry' | 'archived';
export type WeatherMode = 'mild' | 'hot' | 'cool' | 'rain';
export type ImageStatus = 'studio' | 'preview' | 'missing';
export type EthnicRole =
  | 'kurta'
  | 'short-kurta'
  | 'nehru'
  | 'bandhgala'
  | 'mundu'
  | 'pajama'
  | 'footwear';

export interface Garment {
  id: string;
  code: string;
  name: string;
  brand: string;
  category: Category;
  slot: Slot;
  ethnicRole?: EthnicRole;
  image: string;
  imageStatus: ImageStatus;
  colorFamily: ColorFamily;
  hex: string;
  undertone: Undertone;
  pattern: Pattern;
  fit: Fit;
  fabric: string;
  formality: 1 | 2 | 3 | 4 | 5;
  seasons: Season[];
  occasions: string[];
  weatherSafe: {
    hot: boolean;
    cool: boolean;
    rain: boolean;
  };
  twoWheelerSafe?: boolean;
  status: GarmentStatus;
  wearCount: number;
  lastWorn?: string;
  notes?: string;
}

export interface OutfitSlots {
  top: string;
  outer?: string;
  bottom: string;
  shoes: string;
}

export interface Outfit {
  id: string;
  role: 'Best Match' | 'Elevated Alt' | 'Relaxed Twist';
  title: string;
  slots: OutfitSlots;
  score: number;
  harmonyNote: string;
  rationale: string;
  stylingTip?: string;
  engine: 'ai' | 'local';
}

export interface SavedLook {
  id: string;
  title: string;
  occasion: string;
  slots: OutfitSlots;
  savedAt: string;
  timesWorn: number;
  harmonyNote: string;
}

export interface WearEntry {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  occasion?: string;
  session?: 'morning' | 'afternoon' | 'evening' | 'night' | 'full-day';
  withWhom?: 'solo' | 'friends' | 'family' | 'date' | 'work';
  travel?: 'car' | 'metro' | 'two-wheeler';
  venue?: 'sunlight' | 'indoor-ac' | 'both';
  rating?: number;
  weatherSummary?: string;
  slots: OutfitSlots;
}

export interface OutfitRequest {
  prompt: string;
  occasions: string[];
  weather: WeatherMode;
  avoidRecentDays: number;
  lockedIds: Partial<OutfitSlots>;
  includeOuter?: boolean;
  overrides?: Record<string, Partial<Garment>>;
  profile?: {
    city?: 'kochi' | 'bengaluru' | 'mumbai' | 'delhi';
    undertone?: 'warm' | 'warm-olive' | 'neutral' | 'cool';
    build?: 'lean' | 'athletic' | 'regular' | 'broad';
    stylePref?: 'balanced' | 'smart-casual' | 'streetwear' | 'minimal' | 'ethnic-ready';
    transport?: 'car' | 'metro' | 'two-wheeler';
  };
}

export interface OutfitResponse {
  outfits: Outfit[];
  engine: 'ai' | 'local';
  holds: string[];
}

export interface WardrobeOverrides {
  garments: Record<string, Partial<Garment>>;
  savedLooks: SavedLook[];
  wearLog: WearEntry[];
  viewMode: 'gallery' | 'compact' | 'index';
}
