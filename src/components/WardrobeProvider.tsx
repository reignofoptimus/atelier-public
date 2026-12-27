'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { applyOverrides } from '@/lib/stylist';
import {
  DEFAULT_STATE,
  exportBackupJSON,
  loadState,
  saveState,
  todayISO,
} from '@/lib/storage';
import {
  Garment,
  GarmentStatus,
  OutfitSlots,
  SavedLook,
  WardrobeOverrides,
  WearEntry,
} from '@/types/wardrobe';

interface ToastState {
  id: number;
  message: string;
  undoLabel?: string;
  onUndo?: () => void;
}

interface PendingAnchor {
  garmentId: string;
  ts: number;
}

interface WardrobeContextValue {
  hydrated: boolean;
  garments: Garment[];
  garmentMap: Map<string, Garment>;
  savedLooks: SavedLook[];
  wearLog: WearEntry[];
  viewMode: WardrobeOverrides['viewMode'];
  setViewMode: (m: WardrobeOverrides['viewMode']) => void;
  selectedGarmentId: string | null;
  openDrawer: (id: string) => void;
  closeDrawer: () => void;
  paletteOpen: boolean;
  setPaletteOpen: (open: boolean) => void;
  updateGarment: (id: string, patch: Partial<Garment>) => void;
  setGarmentStatus: (id: string, status: GarmentStatus) => void;
  saveLook: (title: string, occasion: string, slots: OutfitSlots, harmonyNote: string) => SavedLook;
  deleteSavedLook: (id: string) => void;
  logWear: (
    title: string,
    slots: OutfitSlots,
    occasion?: string,
    meta?: Partial<Pick<WearEntry, 'session' | 'withWhom' | 'travel' | 'venue' | 'rating' | 'weatherSummary'>>
  ) => WearEntry;
  removeWearEntry: (id: string) => void;
  exportBackup: () => void;
  importBackup: (raw: string) => boolean;
  toast: ToastState | null;
  showToast: (message: string, onUndo?: () => void, undoLabel?: string) => void;
  dismissToast: () => void;
  pendingAnchor: PendingAnchor | null;
  requestBuildAround: (id: string) => void;
  clearPendingAnchor: () => void;
  pendingPrompt: string | null;
  requestOccasionPrompt: (prompt: string) => void;
  clearPendingPrompt: () => void;
  pendingRemixSlots: OutfitSlots | null;
  requestRemix: (slots: OutfitSlots) => void;
  clearPendingRemix: () => void;
  overrides: Record<string, Partial<Garment>>;
  laundryCount: number;
  availableCount: number;
  studioReadyCount: number;
}

const WardrobeContext = createContext<WardrobeContextValue | null>(null);

export function WardrobeProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [state, setState] = useState<WardrobeOverrides>(DEFAULT_STATE);
  const [selectedGarmentId, setSelectedGarmentId] = useState<string | null>(null);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [pendingAnchor, setPendingAnchor] = useState<PendingAnchor | null>(null);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const [pendingRemixSlots, setPendingRemixSlots] = useState<OutfitSlots | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setState(loadState());
      setHydrated(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (hydrated) saveState(state);
  }, [state, hydrated]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        if (paletteOpen) setPaletteOpen(false);
        else if (selectedGarmentId) setSelectedGarmentId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paletteOpen, selectedGarmentId]);

  const showToast = useCallback((message: string, onUndo?: () => void, undoLabel = 'Undo') => {
    const id = Date.now();
    setToast({ id, message, onUndo, undoLabel });
    window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 4500);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const garments = useMemo(() => applyOverrides(state.garments), [state.garments]);
  const garmentMap = useMemo(() => new Map(garments.map((g) => [g.id, g])), [garments]);

  const updateGarment = useCallback((id: string, patch: Partial<Garment>) => {
    setState((prev) => ({
      ...prev,
      garments: {
        ...prev.garments,
        [id]: { ...(prev.garments[id] ?? {}), ...patch },
      },
    }));
  }, []);

  const setGarmentStatus = useCallback(
    (id: string, nextStatus: GarmentStatus) => {
      const curr = garmentMap.get(id);
      if (!curr) return;
      const prevStatus = curr.status;
      updateGarment(id, { status: nextStatus });
      const msg =
        nextStatus === 'laundry'
          ? `${curr.name} moved to laundry`
          : nextStatus === 'archived'
          ? `${curr.name} archived`
          : `${curr.name} back in rotation`;
      showToast(msg, () => updateGarment(id, { status: prevStatus }));
    },
    [garmentMap, updateGarment, showToast]
  );

  const saveLook = useCallback(
    (title: string, occasion: string, slots: OutfitSlots, harmonyNote: string) => {
      const look: SavedLook = {
        id: `saved-${Date.now()}`,
        title: title.trim() || 'Untitled Look',
        occasion: occasion.trim() || 'Everyday',
        slots,
        savedAt: todayISO(),
        timesWorn: 0,
        harmonyNote,
      };
      setState((prev) => ({ ...prev, savedLooks: [look, ...prev.savedLooks] }));
      showToast(`Saved "${look.title}"`, () => {
        setState((prev) => ({
          ...prev,
          savedLooks: prev.savedLooks.filter((s) => s.id !== look.id),
        }));
      });
      return look;
    },
    [showToast]
  );

  const deleteSavedLook = useCallback(
    (id: string) => {
      const target = state.savedLooks.find((s) => s.id === id);
      if (!target) return;
      setState((prev) => ({
        ...prev,
        savedLooks: prev.savedLooks.filter((s) => s.id !== id),
      }));
      showToast(`Removed "${target.title}"`, () => {
        setState((prev) => ({ ...prev, savedLooks: [target, ...prev.savedLooks] }));
      });
    },
    [state.savedLooks, showToast]
  );

  const logWear = useCallback(
    (
      title: string,
      slots: OutfitSlots,
      occasion?: string,
      meta?: Partial<Pick<WearEntry, 'session' | 'withWhom' | 'travel' | 'venue' | 'rating' | 'weatherSummary'>>
    ) => {
      const date = todayISO();
      const entry: WearEntry = {
        id: `wear-${Date.now()}`,
        date,
        title,
        occasion,
        ...(meta ?? {}),
        slots,
      };
      const touchedIds = [slots.top, slots.outer, slots.bottom, slots.shoes].filter(
        Boolean
      ) as string[];
      const prevCounts = Object.fromEntries(
        touchedIds.map((id) => [
          id,
          {
            wearCount: garmentMap.get(id)?.wearCount ?? 0,
            lastWorn: garmentMap.get(id)?.lastWorn,
          },
        ])
      );

      setState((prev) => {
        const nextGarments = { ...prev.garments };
        for (const id of touchedIds) {
          const base = garmentMap.get(id);
          nextGarments[id] = {
            ...(nextGarments[id] ?? {}),
            wearCount: (base?.wearCount ?? 0) + 1,
            lastWorn: date,
          };
        }
        return {
          ...prev,
          garments: nextGarments,
          wearLog: [entry, ...prev.wearLog],
        };
      });

      showToast(`Logged "${title}"`, () => {
        setState((prev) => {
          const reverted = { ...prev.garments };
          for (const id of touchedIds) {
            reverted[id] = {
              ...(reverted[id] ?? {}),
              wearCount: prevCounts[id].wearCount,
              lastWorn: prevCounts[id].lastWorn,
            };
          }
          return {
            ...prev,
            garments: reverted,
            wearLog: prev.wearLog.filter((w) => w.id !== entry.id),
          };
        });
      });

      return entry;
    },
    [garmentMap, showToast]
  );

  const removeWearEntry = useCallback(
    (id: string) => {
      const target = state.wearLog.find((w) => w.id === id);
      if (!target) return;
      setState((prev) => ({
        ...prev,
        wearLog: prev.wearLog.filter((w) => w.id !== id),
      }));
      showToast('Removed wear log entry', () => {
        setState((prev) => ({ ...prev, wearLog: [target, ...prev.wearLog] }));
      });
    },
    [state.wearLog, showToast]
  );

  const setViewMode = useCallback((m: WardrobeOverrides['viewMode']) => {
    setState((prev) => ({ ...prev, viewMode: m }));
  }, []);

  const exportBackup = useCallback(() => {
    exportBackupJSON(state);
    showToast('Exported wardrobe backup JSON');
  }, [state, showToast]);

  const importBackup = useCallback(
    (raw: string) => {
      try {
        const parsed = JSON.parse(raw) as Partial<WardrobeOverrides>;
        if (!parsed || typeof parsed !== 'object') return false;
        setState({
          garments: parsed.garments ?? {},
          savedLooks: parsed.savedLooks ?? [],
          wearLog: parsed.wearLog ?? [],
          viewMode: parsed.viewMode ?? 'gallery',
        });
        showToast('Backup restored');
        return true;
      } catch {
        showToast('Invalid backup JSON');
        return false;
      }
    },
    [showToast]
  );

  const requestBuildAround = useCallback((garmentId: string) => {
    setPendingAnchor({ garmentId, ts: Date.now() });
    setSelectedGarmentId(null);
  }, []);

  const laundryCount = useMemo(
    () => garments.filter((g) => g.status === 'laundry').length,
    [garments]
  );
  const availableCount = useMemo(
    () => garments.filter((g) => g.status === 'available').length,
    [garments]
  );
  const studioReadyCount = useMemo(
    () => garments.filter((g) => g.imageStatus === 'studio').length,
    [garments]
  );

  return (
    <MotionConfig reducedMotion="user">
      <WardrobeContext.Provider
        value={{
          hydrated,
          garments,
          garmentMap,
          savedLooks: state.savedLooks,
          wearLog: state.wearLog,
          viewMode: state.viewMode,
          setViewMode,
          selectedGarmentId,
          openDrawer: (id) => setSelectedGarmentId(id),
          closeDrawer: () => setSelectedGarmentId(null),
          paletteOpen,
          setPaletteOpen,
          updateGarment,
          setGarmentStatus,
          saveLook,
          deleteSavedLook,
          logWear,
          removeWearEntry,
          exportBackup,
          importBackup,
          toast,
          showToast,
          dismissToast,
          pendingAnchor,
          requestBuildAround,
          clearPendingAnchor: () => setPendingAnchor(null),
          pendingPrompt,
          requestOccasionPrompt: (p) => setPendingPrompt(p),
          clearPendingPrompt: () => setPendingPrompt(null),
          pendingRemixSlots,
          requestRemix: (s) => setPendingRemixSlots(s),
          clearPendingRemix: () => setPendingRemixSlots(null),
          overrides: state.garments,
          laundryCount,
          availableCount,
          studioReadyCount,
        }}
      >
        {children}
      </WardrobeContext.Provider>
    </MotionConfig>
  );
}

export function useWardrobe() {
  const ctx = useContext(WardrobeContext);
  if (!ctx) throw new Error('useWardrobe must be used inside WardrobeProvider');
  return ctx;
}
