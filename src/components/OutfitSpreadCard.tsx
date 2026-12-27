'use client';

import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bookmark, Check, ChevronLeft, ChevronRight, Lock, Shuffle, Unlock } from 'lucide-react';
import { useWardrobe } from '@/components/WardrobeProvider';
import { Garment, Outfit, Slot } from '@/types/wardrobe';

interface OutfitSpreadCardProps {
  outfit: Outfit;
  index: number;
  occasionLabel: string;
  lockedSlots: Partial<Record<Slot, boolean>>;
  onToggleLock: (slot: Slot) => void;
  onSwapSlot: (slot: Slot, dir: 1 | -1) => void;
  onShuffleUnlocked: () => void;
  onFocus: () => void;
}

export function OutfitSpreadCard({
  outfit,
  index,
  occasionLabel,
  lockedSlots,
  onToggleLock,
  onSwapSlot,
  onShuffleUnlocked,
  onFocus,
}: OutfitSpreadCardProps) {
  const { garmentMap, openDrawer, saveLook, logWear } = useWardrobe();
  const [saved, setSaved] = useState(false);
  const [wornToday, setWornToday] = useState(false);
  const [swapDir, setSwapDir] = useState<Partial<Record<Slot, number>>>({});

  const slotEntries: Array<{ slot: Slot; label: string; garment?: Garment }> = [
    { slot: 'top', label: 'Top', garment: garmentMap.get(outfit.slots.top) },
    ...(outfit.slots.outer
      ? [{ slot: 'outer' as Slot, label: 'Layer', garment: garmentMap.get(outfit.slots.outer) }]
      : []),
    { slot: 'bottom', label: 'Bottom', garment: garmentMap.get(outfit.slots.bottom) },
    { slot: 'shoes', label: 'Shoes', garment: garmentMap.get(outfit.slots.shoes) },
  ];

  const handleSwap = (slot: Slot, dir: 1 | -1) => {
    setSwapDir((prev) => ({ ...prev, [slot]: dir }));
    onSwapSlot(slot, dir);
  };

  const lockedCount = Object.values(lockedSlots).filter(Boolean).length;

  return (
    <motion.article
      onClick={onFocus}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.34, delay: index * 0.06, ease: [0.22, 1, 0.36, 1] }}
      className="py-10 sm:py-12 border-t border-hairline first:border-t-0 first:pt-2 flex flex-col gap-7"
    >
      {/* Clean floating flat-lay row — zero card borders */}
      <div
        className={`grid gap-4 sm:gap-8 items-end ${
          slotEntries.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'
        }`}
      >
        {slotEntries.map(({ slot, label, garment }) => {
          if (!garment) return null;
          const locked = Boolean(lockedSlots[slot]);
          const dir = swapDir[slot] ?? 1;

          return (
            <div key={slot} className="group relative flex flex-col items-center gap-3 min-w-0">
              <div className="relative w-full aspect-[3/4] max-w-[260px] bg-canvas overflow-hidden">
                <AnimatePresence mode="popLayout" initial={false}>
                  <motion.button
                    key={garment.id}
                    initial={{ opacity: 0, x: dir * 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: dir * -10 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    onClick={(e) => {
                      e.stopPropagation();
                      openDrawer(garment.id);
                    }}
                    className="block w-full h-full"
                    aria-label={garment.name}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={garment.image}
                      alt={garment.name}
                      className="w-full h-full object-contain transition-transform duration-300 ease-[var(--ease-ui)] group-hover:scale-[1.02]"
                    />
                  </motion.button>
                </AnimatePresence>

                {/* Hover-only quiet swap & lock controls */}
                <div
                  className={`absolute inset-x-0 bottom-2 flex items-center justify-center gap-1 transition-opacity ${
                    locked ? 'opacity-100' : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100'
                  }`}
                >
                  {!locked && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSwap(slot, -1);
                      }}
                      aria-label={`Previous ${label}`}
                      className="p-1.5 rounded-full bg-canvas/95 border border-hairline text-ink-secondary hover:text-ink"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleLock(slot);
                    }}
                    aria-label={locked ? `Unlock ${label}` : `Lock ${label}`}
                    className={`p-1.5 rounded-full border transition-colors ${
                      locked
                        ? 'bg-ink text-canvas border-ink'
                        : 'bg-canvas/95 border-hairline text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {locked ? (
                      <Lock className="w-3 h-3" strokeWidth={1.5} />
                    ) : (
                      <Unlock className="w-3 h-3" strokeWidth={1.5} />
                    )}
                  </button>
                  {!locked && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleSwap(slot, 1);
                      }}
                      aria-label={`Next ${label}`}
                      className="p-1.5 rounded-full bg-canvas/95 border border-hairline text-ink-secondary hover:text-ink"
                    >
                      <ChevronRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                  )}
                </div>
              </div>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  openDrawer(garment.id);
                }}
                className="text-[12.5px] sm:text-[13px] text-ink-secondary hover:text-ink transition-colors truncate max-w-full"
              >
                {garment.name}
              </button>
            </div>
          );
        })}
      </div>

      {/* Minimal caption & action line */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0 max-w-[54ch]">
          <h2 className="text-[17px] font-medium tracking-[-0.015em] text-ink">
            {outfit.title}
          </h2>
          <p className="mt-1 text-[13.5px] text-ink-muted leading-relaxed">
            {outfit.rationale}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onShuffleUnlocked();
            }}
            disabled={lockedCount === slotEntries.length}
            aria-label="Shuffle"
            title="Shuffle (R)"
            className="inline-flex items-center justify-center h-9 px-3 rounded-lg text-[13px] text-ink-secondary hover:text-ink hover:bg-canvas-deep disabled:opacity-40 transition-colors gap-1.5"
          >
            <Shuffle className="w-3.5 h-3.5" strokeWidth={1.5} />
            <span className="hidden sm:inline">Shuffle</span>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              if (saved) return;
              saveLook(outfit.title, occasionLabel || 'Everyday', outfit.slots, outfit.harmonyNote);
              setSaved(true);
            }}
            className={`inline-flex items-center justify-center h-9 px-3 rounded-lg text-[13px] transition-colors gap-1.5 ${
              saved
                ? 'bg-canvas-deep text-ink font-medium'
                : 'text-ink-secondary hover:text-ink hover:bg-canvas-deep'
            }`}
          >
            <Bookmark
              className="w-3.5 h-3.5"
              strokeWidth={1.5}
              fill={saved ? 'currentColor' : 'none'}
            />
            <span>{saved ? 'Saved' : 'Save'}</span>
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              if (wornToday) return;
              logWear(outfit.title, outfit.slots, occasionLabel || undefined);
              setWornToday(true);
            }}
            className={`inline-flex items-center justify-center h-9 px-4 rounded-lg text-[13px] font-medium transition-colors gap-1.5 ${
              wornToday
                ? 'bg-canvas-deep text-ink'
                : 'bg-ink text-canvas hover:opacity-85'
            }`}
          >
            {wornToday && <Check className="w-3.5 h-3.5" strokeWidth={1.75} />}
            <span>{wornToday ? 'Logged' : 'Wear'}</span>
          </button>
        </div>
      </div>
    </motion.article>
  );
}
