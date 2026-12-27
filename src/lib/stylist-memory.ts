import { DEFAULT_STYLE_PROFILE, INDIAN_CITIES } from '@/lib/india-style-rules';
import type { OutfitSlots } from '@/types/wardrobe';
import type {
  ChatThread,
  MemoryNote,
  RejectedCombo,
  StyleProfile,
  StylistMemoryState,
  WithWhom,
} from '@/types/stylist';

const MEMORY_KEY = 'atelier_memory_v1';
const MAX_THREADS = 12;
const MAX_MESSAGES_PER_THREAD = 24;
const MAX_NOTES = 40;
const MAX_REJECTS = 40;

export const DEFAULT_MEMORY_STATE: StylistMemoryState = {
  profile: DEFAULT_STYLE_PROFILE,
  notes: [
    {
      id: 'seed-ethnic',
      text: 'Pair long kurtas with aligarhi pajama or kasavu mundu and Kolhapuri/mojari — skip sneakers.',
      category: 'occasion',
      createdAt: '2026-12-27',
    },
    {
      id: 'seed-monsoon',
      text: 'Avoid suede footwear and unhemmed linen trousers during heavy coastal monsoon showers.',
      category: 'preference',
      createdAt: '2026-12-27',
    },
  ],
  rejectedCombos: [],
  tasteWeights: { garmentBoosts: {}, colorPairBoosts: {} },
  threads: [],
};

export function comboKey(slots: OutfitSlots): string {
  return [slots.top, slots.outer ?? '-', slots.bottom, slots.shoes].join('|');
}

export function loadStylistMemory(): StylistMemoryState {
  if (typeof window === 'undefined') return DEFAULT_MEMORY_STATE;
  try {
    const raw = window.localStorage.getItem(MEMORY_KEY);
    if (!raw) return DEFAULT_MEMORY_STATE;
    const parsed = JSON.parse(raw) as Partial<StylistMemoryState>;
    const mergedProfile: StyleProfile = {
      ...DEFAULT_STYLE_PROFILE,
      ...(parsed.profile ?? {}),
    };
    if (INDIAN_CITIES[mergedProfile.cityId]) {
      mergedProfile.city = INDIAN_CITIES[mergedProfile.cityId].label;
    }
    return {
      profile: mergedProfile,
      notes: parsed.notes ?? DEFAULT_MEMORY_STATE.notes,
      rejectedCombos: parsed.rejectedCombos ?? [],
      tasteWeights: {
        garmentBoosts: parsed.tasteWeights?.garmentBoosts ?? {},
        colorPairBoosts: parsed.tasteWeights?.colorPairBoosts ?? {},
      },
      threads: parsed.threads ?? [],
    };
  } catch {
    return DEFAULT_MEMORY_STATE;
  }
}

export function saveStylistMemory(state: StylistMemoryState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MEMORY_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function updateProfile(
  state: StylistMemoryState,
  patch: Partial<StyleProfile>
): StylistMemoryState {
  const nextProfile: StyleProfile = { ...state.profile, ...patch };
  if (patch.cityId && INDIAN_CITIES[patch.cityId]) {
    nextProfile.city = INDIAN_CITIES[patch.cityId].label;
  }
  return { ...state, profile: nextProfile };
}

export function addMemoryNote(
  state: StylistMemoryState,
  text: string,
  category: MemoryNote['category'] = 'preference'
): StylistMemoryState {
  const cleaned = text.trim().slice(0, 220);
  if (!cleaned) return state;
  if (state.notes.some((n) => n.text.toLowerCase() === cleaned.toLowerCase())) return state;
  const note: MemoryNote = {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    text: cleaned,
    category,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  return { ...state, notes: [note, ...state.notes].slice(0, MAX_NOTES) };
}

export function deleteMemoryNote(state: StylistMemoryState, id: string): StylistMemoryState {
  return { ...state, notes: state.notes.filter((n) => n.id !== id) };
}

export function recordRejection(
  state: StylistMemoryState,
  slots: OutfitSlots,
  reason: string,
  withWhom?: WithWhom
): StylistMemoryState {
  const reject: RejectedCombo = {
    id: `rej-${Date.now()}`,
    slots,
    reason: reason.trim() || 'Not feeling this pairing',
    withWhom,
    createdAt: new Date().toISOString().slice(0, 10),
  };
  const nextBoosts = { ...state.tasteWeights.garmentBoosts };
  if (/tight|loose|hate|never|too hot|heavy/i.test(reject.reason)) {
    nextBoosts[slots.top] = Math.max(-8, (nextBoosts[slots.top] ?? 0) - 2);
  }
  const withNote = reason.trim()
    ? addMemoryNote(state, `Avoided pairing (${reason.trim()})`, 'preference')
    : state;
  return {
    ...withNote,
    rejectedCombos: [reject, ...withNote.rejectedCombos].slice(0, MAX_REJECTS),
    tasteWeights: { ...withNote.tasteWeights, garmentBoosts: nextBoosts },
  };
}

export function boostLikedGarments(
  state: StylistMemoryState,
  slots: OutfitSlots,
  rating: number
): StylistMemoryState {
  const delta = rating >= 4 ? 2 : rating <= 2 ? -2 : 0;
  if (delta === 0) return state;
  const next = { ...state.tasteWeights.garmentBoosts };
  for (const id of [slots.top, slots.outer, slots.bottom, slots.shoes].filter(Boolean) as string[]) {
    next[id] = Math.max(-8, Math.min(8, (next[id] ?? 0) + delta));
  }
  return { ...state, tasteWeights: { ...state.tasteWeights, garmentBoosts: next } };
}

export function recordColorPairFeedback(
  state: StylistMemoryState,
  topColor: string,
  bottomColor: string,
  slots: OutfitSlots,
  sentiment: 'love' | 'ok' | 'never',
  reason?: string
): StylistMemoryState {
  const delta = sentiment === 'love' ? 3 : sentiment === 'never' ? -4 : 0;
  const key = [topColor, bottomColor].sort().join('+');
  const nextPairs = { ...state.tasteWeights.colorPairBoosts };
  const nextGarments = { ...state.tasteWeights.garmentBoosts };

  if (delta !== 0) {
    nextPairs[key] = Math.max(-10, Math.min(10, (nextPairs[key] ?? 0) + delta));
    for (const id of [slots.top, slots.bottom, slots.shoes].filter(Boolean) as string[]) {
      nextGarments[id] = Math.max(-8, Math.min(8, (nextGarments[id] ?? 0) + (delta > 0 ? 1 : -1)));
    }
  }

  let nextState: StylistMemoryState = {
    ...state,
    tasteWeights: { garmentBoosts: nextGarments, colorPairBoosts: nextPairs },
  };
  if (sentiment === 'never') {
    nextState = recordRejection(nextState, slots, reason || `Disliked ${topColor} + ${bottomColor}`);
  } else if (sentiment === 'love' && reason?.trim()) {
    nextState = addMemoryNote(nextState, `Loved ${topColor} + ${bottomColor}: ${reason.trim()}`, 'color');
  }
  return nextState;
}

export function upsertThread(state: StylistMemoryState, thread: ChatThread): StylistMemoryState {
  const trimmed: ChatThread = {
    ...thread,
    messages: thread.messages.slice(-MAX_MESSAGES_PER_THREAD),
    updatedAt: new Date().toISOString(),
  };
  const rest = state.threads.filter((t) => t.id !== thread.id);
  return { ...state, threads: [trimmed, ...rest].slice(0, MAX_THREADS) };
}

export function buildCompactMemoryLines(state: StylistMemoryState): string[] {
  return state.notes.slice(0, 10).map((n) => n.text);
}
