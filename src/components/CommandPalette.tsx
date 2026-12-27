'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Search } from 'lucide-react';
import { useWardrobe } from '@/components/WardrobeProvider';

export function CommandPalette() {
  const inputRef = useRef<HTMLInputElement>(null);
  const { garments, paletteOpen, setPaletteOpen, openDrawer } = useWardrobe();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!paletteOpen) return;
    const t = window.setTimeout(() => {
      setQuery('');
      inputRef.current?.focus();
    }, 10);
    return () => window.clearTimeout(t);
  }, [paletteOpen]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return garments.slice(0, 8);
    return garments.filter((g) => {
      const hay = `${g.code} ${g.name} ${g.brand} ${g.colorFamily} ${g.category} ${g.fabric} ${g.fit}`.toLowerCase();
      return q.split(/\s+/).every((tok) => hay.includes(tok));
    });
  }, [garments, query]);

  const openItem = (id: string) => {
    setPaletteOpen(false);
    openDrawer(id);
  };

  return (
    <AnimatePresence>
      {paletteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center pt-[14vh] px-4"
          role="dialog"
          aria-modal="true"
          aria-label="Find a garment"
        >
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={() => setPaletteOpen(false)}
            aria-label="Close"
            className="fixed inset-0 bg-ink/20 backdrop-blur-[2px]"
          />

          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-[460px] rounded-xl bg-canvas border border-hairline shadow-[0_16px_48px_rgba(0,0,0,0.08)] overflow-hidden"
          >
            <div className="flex items-center gap-3 px-4 h-12 border-b border-hairline">
              <Search className="w-4 h-4 text-ink-muted shrink-0" strokeWidth={1.5} />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && matches[0]) {
                    e.preventDefault();
                    openItem(matches[0].id);
                  }
                }}
                placeholder="Find a piece"
                className="flex-1 bg-transparent text-[14px] text-ink placeholder:text-ink-muted focus:outline-none"
              />
            </div>

            <div className="max-h-[58vh] overflow-y-auto p-2 flex flex-col">
              {matches.length === 0 ? (
                <div className="px-3 py-8 text-center text-[13px] text-ink-muted">
                  No matching piece
                </div>
              ) : (
                matches.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => openItem(g.id)}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-canvas-deep text-left transition-colors"
                  >
                    <div className="w-9 h-11 bg-canvas overflow-hidden shrink-0">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={g.image} alt={g.name} className="w-full h-full object-contain" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] text-ink truncate">{g.name}</div>
                      <div className="text-[12px] text-ink-muted capitalize truncate">
                        {g.brand} · {g.colorFamily}
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
