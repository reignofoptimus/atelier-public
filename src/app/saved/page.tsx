'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Check, Trash2 } from 'lucide-react';
import { useWardrobe } from '@/components/WardrobeProvider';

export default function SavedLooksPage() {
  const router = useRouter();
  const { savedLooks, garmentMap, openDrawer, deleteSavedLook, logWear, requestRemix } =
    useWardrobe();

  return (
    <div className="flex flex-col gap-10">
      <div className="flex items-baseline justify-between border-b border-hairline pb-3">
        <h1 className="text-[18px] font-medium tracking-[-0.015em] text-ink">Saved looks</h1>
        <span className="text-[13px] text-ink-muted tabular-nums">{savedLooks.length}</span>
      </div>

      {savedLooks.length === 0 ? (
        <div className="py-24 text-center flex flex-col items-center gap-3">
          <p className="text-[15px] text-ink">Nothing saved yet</p>
          <p className="text-[13.5px] text-ink-muted">Save outfits from Studio to keep them here</p>
          <Link
            href="/"
            className="mt-2 h-9 px-4 inline-flex items-center rounded-full bg-ink text-canvas text-[13px] font-medium hover:opacity-85 transition-opacity"
          >
            Open Studio
          </Link>
        </div>
      ) : (
        <div className="flex flex-col">
          {savedLooks.map((look) => {
            const pieces = [
              garmentMap.get(look.slots.top),
              look.slots.outer ? garmentMap.get(look.slots.outer) : undefined,
              garmentMap.get(look.slots.bottom),
              garmentMap.get(look.slots.shoes),
            ].filter(Boolean);

            return (
              <article
                key={look.id}
                className="py-10 first:pt-2 border-t border-hairline first:border-t-0 flex flex-col gap-6"
              >
                <div className={`grid gap-4 sm:gap-8 ${pieces.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                  {pieces.map((g) =>
                    g ? (
                      <button
                        key={g.id}
                        onClick={() => openDrawer(g.id)}
                        className="aspect-[3/4] max-w-[220px] w-full mx-auto bg-canvas overflow-hidden"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={g.image}
                          alt={g.name}
                          className="w-full h-full object-contain hover:scale-[1.02] transition-transform duration-300"
                        />
                      </button>
                    ) : null
                  )}
                </div>

                <div className="flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h2 className="text-[16px] font-medium text-ink truncate">{look.title}</h2>
                    <p className="text-[13px] text-ink-muted capitalize">
                      {look.occasion}, {look.savedAt}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => {
                        requestRemix(look.slots);
                        router.push('/');
                      }}
                      className="h-9 px-3 rounded-lg text-[13px] text-ink-secondary hover:text-ink hover:bg-canvas-deep transition-colors"
                    >
                      Remix
                    </button>
                    <button
                      onClick={() => logWear(look.title, look.slots, look.occasion)}
                      className="inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-ink text-canvas text-[13px] font-medium hover:opacity-85 transition-opacity"
                    >
                      <Check className="w-3.5 h-3.5" strokeWidth={1.75} />
                      Wear
                    </button>
                    <button
                      onClick={() => deleteSavedLook(look.id)}
                      aria-label={`Delete ${look.title}`}
                      className="p-2 text-ink-muted hover:text-oxblood transition-colors"
                    >
                      <Trash2 className="w-4 h-4" strokeWidth={1.5} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
