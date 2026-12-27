'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Trash2 } from 'lucide-react';
import { useWardrobe } from '@/components/WardrobeProvider';
import { computeWearStats } from '@/lib/storage';
import { addMemoryNote, loadStylistMemory, recordColorPairFeedback, saveStylistMemory } from '@/lib/stylist-memory';

export default function JournalPage() {
  const {
    hydrated,
    garments,
    garmentMap,
    wearLog,
    savedLooks,
    openDrawer,
    removeWearEntry,
    showToast,
  } = useWardrobe();

  const stats = useMemo(() => {
    const monthPrefix = hydrated
      ? (() => {
          const now = new Date();
          return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        })()
      : undefined;
    return computeWearStats(garments, wearLog, savedLooks, monthPrefix);
  }, [hydrated, garments, wearLog, savedLooks]);

  const paletteBars = useMemo(() => {
    const counts = new Map<string, { family: string; count: number; hex: string }>();
    for (const g of garments) {
      if (g.status === 'archived') continue;
      const existing = counts.get(g.colorFamily);
      if (existing) existing.count += 1;
      else counts.set(g.colorFamily, { family: g.colorFamily, count: 1, hex: g.hex });
    }
    return Array.from(counts.values()).sort((a, b) => b.count - a.count);
  }, [garments]);

  const maxCount = Math.max(1, ...paletteBars.map((p) => p.count));

  return (
    <div className="max-w-[760px] mx-auto flex flex-col gap-14">
      <section className="grid grid-cols-3 gap-6 border-b border-hairline pb-8">
        <div>
          <div className="text-[32px] font-medium tabular-nums tracking-[-0.03em] text-ink">
            {stats.thisMonth}
          </div>
          <div className="mt-1 text-[13px] text-ink-muted">Worn this month</div>
        </div>
        <div>
          <div className="text-[32px] font-medium tabular-nums tracking-[-0.03em] text-ink">
            {stats.totalSaved}
          </div>
          <div className="mt-1 text-[13px] text-ink-muted">Saved</div>
        </div>
        <div>
          <div className="text-[32px] font-medium tabular-nums tracking-[-0.03em] text-ink">
            {stats.unused.length}
          </div>
          <div className="mt-1 text-[13px] text-ink-muted">Unworn</div>
        </div>
      </section>

      <section className="flex flex-col gap-5">
        <h2 className="text-[15px] font-medium text-ink">Colors</h2>
        <div className="flex flex-col gap-3">
          {paletteBars.map((p) => (
            <div key={p.family} className="grid grid-cols-[84px_1fr_28px] items-center gap-4">
              <span className="text-[13px] text-ink-secondary capitalize">{p.family}</span>
              <div className="h-3 rounded-full bg-canvas-deep overflow-hidden">
                <div
                  className="h-full rounded-full"
                  style={{
                    width: `${Math.max(4, (p.count / maxCount) * 100)}%`,
                    backgroundColor: p.hex,
                    boxShadow: p.family === 'white' || p.family === 'cream' ? 'inset 0 0 0 1px #d4d4d4' : undefined,
                  }}
                />
              </div>
              <span className="text-[13px] text-ink-muted tabular-nums text-right">{p.count}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-[15px] font-medium text-ink">History</h2>
        {wearLog.length === 0 ? (
          <div className="py-12 border-t border-hairline flex items-center justify-between gap-4">
            <span className="text-[14px] text-ink-muted">No outfits logged yet</span>
            <Link
              href="/"
              className="text-[13px] font-medium text-ink underline underline-offset-4 hover:opacity-70"
            >
              Open Studio
            </Link>
          </div>
        ) : (
          <div className="border-t border-hairline divide-y divide-hairline">
            {wearLog.map((entry) => {
              const items = [
                garmentMap.get(entry.slots.top),
                entry.slots.outer ? garmentMap.get(entry.slots.outer) : undefined,
                garmentMap.get(entry.slots.bottom),
                garmentMap.get(entry.slots.shoes),
              ].filter(Boolean);

              return (
                <div key={entry.id} className="py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="text-[12.5px] text-ink-muted tabular-nums shrink-0 w-[88px]">
                      {entry.date}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {items.map((g) =>
                        g ? (
                          <button
                            key={g.id}
                            onClick={() => openDrawer(g.id)}
                            className="w-8 h-10 bg-canvas overflow-hidden"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={g.image} alt={g.name} className="w-full h-full object-contain" />
                          </button>
                        ) : null
                      )}
                    </div>
                    <div className="min-w-0 flex flex-col">
                      <span className="text-[14px] text-ink truncate">{entry.title}</span>
                      {entry.weatherSummary && (
                        <span className="text-[12px] text-ink-muted truncate">
                          {entry.weatherSummary}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {(['Great', 'Warm', 'Skip'] as const).map((lbl) => (
                      <button
                        key={lbl}
                        onClick={() => {
                          const top = garmentMap.get(entry.slots.top);
                          const bottom = garmentMap.get(entry.slots.bottom);
                          let mem = loadStylistMemory();
                          if (lbl === 'Great' && top && bottom) {
                            mem = recordColorPairFeedback(mem, top.colorFamily, bottom.colorFamily, entry.slots, 'love', `Wore well (${entry.date})`);
                          } else if (lbl === 'Warm') {
                            mem = addMemoryNote(mem, `${entry.title} felt too warm (${entry.date}).`, 'occasion');
                          } else if (lbl === 'Skip' && top && bottom) {
                            mem = recordColorPairFeedback(mem, top.colorFamily, bottom.colorFamily, entry.slots, 'never', `Marked skip (${entry.date})`);
                          }
                          saveStylistMemory(mem);
                          showToast(`Saved "${lbl}" note`);
                        }}
                        className="hidden sm:inline-flex h-6 px-2 rounded-full border border-hairline text-[11px] text-ink-muted hover:text-ink hover:border-ink transition-colors"
                      >
                        {lbl}
                      </button>
                    ))}
                    <button
                      onClick={() => removeWearEntry(entry.id)}
                      aria-label="Remove entry"
                      className="p-1.5 text-ink-muted hover:text-oxblood transition-colors"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
