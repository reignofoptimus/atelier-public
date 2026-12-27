import { Garment, SavedLook, WardrobeOverrides, WearEntry } from '@/types/wardrobe';

const STORAGE_KEY = 'atelier_wardrobe_v1';

export const DEFAULT_STATE: WardrobeOverrides = {
  garments: {},
  savedLooks: [],
  wearLog: [],
  viewMode: 'gallery',
};

export function loadState(): WardrobeOverrides {
  if (typeof window === 'undefined') return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw) as Partial<WardrobeOverrides>;
    return {
      garments: parsed.garments ?? {},
      savedLooks: parsed.savedLooks ?? [],
      wearLog: parsed.wearLog ?? [],
      viewMode: parsed.viewMode ?? 'gallery',
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function saveState(state: WardrobeOverrides): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function exportBackupJSON(state: WardrobeOverrides): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `atelier-backup-${todayISO()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

export function computeWearStats(
  garments: Garment[],
  wearLog: WearEntry[],
  savedLooks: SavedLook[],
  monthPrefix?: string
) {
  const thisMonth = monthPrefix
    ? wearLog.filter((w) => w.date.startsWith(monthPrefix)).length
    : wearLog.length;

  const sortedByWear = [...garments]
    .filter((g) => g.status !== 'archived')
    .sort((a, b) => b.wearCount - a.wearCount);

  const mostWorn = sortedByWear[0]?.wearCount > 0 ? sortedByWear[0] : undefined;
  const unused = garments.filter((g) => g.status === 'available' && g.wearCount === 0);

  return { thisMonth, mostWorn, unused, totalSaved: savedLooks.length };
}
