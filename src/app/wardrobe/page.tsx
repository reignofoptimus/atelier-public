'use client';

import React, { Suspense, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { SlidersHorizontal, X } from 'lucide-react';
import { useWardrobe } from '@/components/WardrobeProvider';
import { GarmentImage } from '@/components/GarmentImage';
import { Category, ColorFamily, GarmentStatus } from '@/types/wardrobe';

const CATEGORIES: Array<{ id: 'all' | Category; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'shirts', label: 'Shirts' },
  { id: 'tshirts', label: 'Tees & Polos' },
  { id: 'ethnic', label: 'Ethnic' },
  { id: 'bottoms', label: 'Bottoms' },
  { id: 'outerwear', label: 'Outerwear' },
  { id: 'shoes', label: 'Footwear' },
];

const COLOR_SWATCHES: Array<{ id: ColorFamily; hex: string; label: string }> = [
  { id: 'black', hex: '#18181A', label: 'Black' },
  { id: 'charcoal', hex: '#3B3E44', label: 'Charcoal' },
  { id: 'navy', hex: '#1F2A44', label: 'Navy' },
  { id: 'blue', hex: '#6E92B5', label: 'Blue' },
  { id: 'emerald', hex: '#1B4332', label: 'Emerald' },
  { id: 'olive', hex: '#4E573E', label: 'Olive' },
  { id: 'sage', hex: '#86957D', label: 'Sage' },
  { id: 'burgundy', hex: '#5E2333', label: 'Burgundy' },
  { id: 'rust', hex: '#A54D2E', label: 'Rust' },
  { id: 'brown', hex: '#5A3A28', label: 'Brown' },
  { id: 'beige', hex: '#C6B9A3', label: 'Beige' },
  { id: 'cream', hex: '#EEE7D6', label: 'Cream' },
  { id: 'white', hex: '#F7F7F5', label: 'White' },
];

function WardrobeContent() {
  const params = useSearchParams();
  const initialStatus = (params.get('status') as 'all' | GarmentStatus) || 'all';

  const { garments, openDrawer } = useWardrobe();
  const [category, setCategory] = useState<'all' | Category>('all');
  const [color, setColor] = useState<'all' | ColorFamily>('all');
  const [status, setStatus] = useState<'all' | GarmentStatus>(initialStatus);
  const [search, setSearch] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(initialStatus !== 'all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return garments.filter((g) => {
      if (category !== 'all' && g.category !== category) return false;
      if (color !== 'all' && g.colorFamily !== color) return false;
      if (status !== 'all' && g.status !== status) return false;
      if (
        q &&
        !(
          g.name.toLowerCase().includes(q) ||
          g.brand.toLowerCase().includes(q) ||
          g.colorFamily.includes(q) ||
          g.fabric.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [garments, category, color, status, search]);

  const activeFilters = (color !== 'all' ? 1 : 0) + (status !== 'all' ? 1 : 0) + (search.trim() ? 1 : 0);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between gap-4 border-b border-hairline pb-3">
        <div className="flex items-center gap-5 sm:gap-6 overflow-x-auto no-scrollbar">
          {CATEGORIES.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setCategory(tab.id)}
                className={`shrink-0 text-[14px] transition-colors ${
                  active ? 'text-ink font-medium' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <button
          onClick={() => setFiltersOpen((o) => !o)}
          className={`shrink-0 inline-flex items-center gap-1.5 text-[13px] transition-colors ${
            filtersOpen || activeFilters > 0 ? 'text-ink font-medium' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
          <span className="hidden sm:inline">Filter{activeFilters > 0 ? ` (${activeFilters})` : ''}</span>
        </button>
      </div>

      <AnimatePresence>
        {filtersOpen && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-hairline"
          >
            <div className="flex flex-wrap items-center gap-4">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search rack"
                className="w-[180px] h-8 border-b border-hairline-strong bg-transparent text-[13px] text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink"
              />
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_SWATCHES.map((sw) => (
                  <button
                    key={sw.id}
                    onClick={() => setColor(color === sw.id ? 'all' : sw.id)}
                    title={sw.label}
                    aria-label={sw.label}
                    className={`w-4 h-4 rounded-full border border-black/15 transition-transform ${
                      color === sw.id ? 'ring-2 ring-ink ring-offset-2' : 'hover:opacity-75'
                    }`}
                    style={{ backgroundColor: sw.hex }}
                  />
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4 text-[13px]">
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'all' | GarmentStatus)}
                aria-label="Status"
                className="bg-transparent text-ink-secondary focus:outline-none cursor-pointer"
              >
                <option value="all">All status</option>
                <option value="available">Available</option>
                <option value="laundry">In laundry</option>
                <option value="archived">Archived</option>
              </select>

              {activeFilters > 0 && (
                <button
                  onClick={() => {
                    setColor('all');
                    setStatus('all');
                    setSearch('');
                  }}
                  className="inline-flex items-center gap-1 text-ink-muted hover:text-ink"
                >
                  <X className="w-3.5 h-3.5" strokeWidth={1.5} />
                  Clear
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {filtered.length === 0 ? (
        <div className="py-24 text-center flex flex-col items-center gap-3">
          <p className="text-[15px] text-ink">No matching garments</p>
          <button
            onClick={() => {
              setCategory('all');
              setColor('all');
              setStatus('all');
              setSearch('');
            }}
            className="text-[13px] text-ink-muted hover:text-ink underline underline-offset-4"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-6 sm:gap-x-8 gap-y-12">
          {filtered.map((g) => (
            <button
              key={g.id}
              onClick={() => openDrawer(g.id)}
              className="group flex flex-col gap-3 text-left min-w-0"
            >
              <GarmentImage
                garment={g}
                className="transition-transform duration-300 ease-[var(--ease-ui)] group-hover:scale-[1.02]"
              />
              <span className="block w-full truncate text-[13px] text-ink-secondary group-hover:text-ink transition-colors text-center">
                {g.name}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function WardrobePage() {
  return (
    <Suspense fallback={<div className="h-96" />}>
      <WardrobeContent />
    </Suspense>
  );
}
