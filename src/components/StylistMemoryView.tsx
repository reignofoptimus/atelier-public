'use client';

import React, { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { CITY_LIST } from '@/lib/india-style-rules';
import type {
  BuildType,
  IndianCityId,
  MemoryNote,
  SkinUndertone,
  StylePreference,
  StyleProfile,
  StylistMemoryState,
  TravelMode,
} from '@/types/stylist';

interface StylistMemoryViewProps {
  memory: StylistMemoryState;
  onUpdateProfile: (patch: Partial<StyleProfile>) => void;
  onAddNote: (text: string, category: MemoryNote['category']) => void;
  onDeleteNote: (id: string) => void;
  onStartQuiz?: () => void;
}

export function StylistMemoryView({
  memory,
  onUpdateProfile,
  onAddNote,
  onDeleteNote,
  onStartQuiz,
}: StylistMemoryViewProps) {
  const [draft, setDraft] = useState('');
  const p = memory.profile;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    onAddNote(draft.trim(), 'preference');
    setDraft('');
  };

  return (
    <div className="h-full overflow-y-auto px-5 py-5 flex flex-col gap-7">
      <section className="flex flex-col gap-3 border-b border-hairline pb-5">
        <div>
          <h3 className="text-[14px] font-medium text-ink">Demo Profile</h3>
          <p className="mt-0.5 text-[12px] text-ink-muted">Saved locally in your browser.</p>
        </div>

        <div className="grid grid-cols-1 gap-3 text-[13px]">
          <label className="flex items-center justify-between gap-4">
            <span className="text-ink-muted">City weather</span>
            <select
              value={p.cityId}
              onChange={(e) => onUpdateProfile({ cityId: e.target.value as IndianCityId })}
              className="bg-transparent border-b border-hairline-strong py-1 text-right text-ink focus:outline-none focus:border-ink cursor-pointer"
            >
              {CITY_LIST.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center justify-between gap-4">
            <span className="text-ink-muted">Skin undertone</span>
            <select
              value={p.undertone}
              onChange={(e) => onUpdateProfile({ undertone: e.target.value as SkinUndertone })}
              className="bg-transparent border-b border-hairline-strong py-1 text-right text-ink focus:outline-none focus:border-ink cursor-pointer"
            >
              <option value="neutral">Neutral</option>
              <option value="warm">Warm</option>
              <option value="warm-olive">Warm Olive</option>
              <option value="cool">Cool</option>
            </select>
          </label>

          <label className="flex items-center justify-between gap-4">
            <span className="text-ink-muted">Height (cm)</span>
            <input
              type="number"
              min={155}
              max={205}
              value={p.heightCm}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v) && v >= 155 && v <= 205) onUpdateProfile({ heightCm: v });
              }}
              className="w-20 bg-transparent border-b border-hairline-strong py-1 text-right tabular-nums text-ink focus:outline-none focus:border-ink"
            />
          </label>

          <label className="flex items-center justify-between gap-4">
            <span className="text-ink-muted">Build</span>
            <select
              value={p.build}
              onChange={(e) => onUpdateProfile({ build: e.target.value as BuildType })}
              className="bg-transparent border-b border-hairline-strong py-1 text-right text-ink focus:outline-none focus:border-ink cursor-pointer"
            >
              <option value="lean">Lean</option>
              <option value="athletic">Athletic</option>
              <option value="regular">Regular</option>
              <option value="broad">Broad</option>
            </select>
          </label>

          <label className="flex items-center justify-between gap-4">
            <span className="text-ink-muted">Style focus</span>
            <select
              value={p.stylePreference}
              onChange={(e) => onUpdateProfile({ stylePreference: e.target.value as StylePreference })}
              className="bg-transparent border-b border-hairline-strong py-1 text-right text-ink focus:outline-none focus:border-ink cursor-pointer"
            >
              <option value="balanced">Balanced</option>
              <option value="smart-casual">Smart casual</option>
              <option value="streetwear">Streetwear</option>
              <option value="minimal">Minimalist</option>
              <option value="ethnic-ready">Ethnic-ready</option>
            </select>
          </label>

          <label className="flex items-center justify-between gap-4">
            <span className="text-ink-muted">Transport</span>
            <select
              value={p.preferredTransport}
              onChange={(e) => onUpdateProfile({ preferredTransport: e.target.value as TravelMode })}
              className="bg-transparent border-b border-hairline-strong py-1 text-right text-ink focus:outline-none focus:border-ink cursor-pointer"
            >
              <option value="car">Car / Cab</option>
              <option value="metro">Metro / Walk</option>
              <option value="two-wheeler">Two-wheeler</option>
            </select>
          </label>
        </div>

        {onStartQuiz && (
          <div className="mt-2">
            <button
              onClick={onStartQuiz}
              className="h-8 px-4 rounded-full bg-ink text-canvas text-[12px] font-medium hover:opacity-85 transition-opacity"
            >
              Run 10-combo taste quiz
            </button>
          </div>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-[14px] font-medium text-ink">Style notes</h3>
        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add a rule (e.g. skip white in rain)"
            className="flex-1 h-9 rounded-full border border-hairline focus:border-ink px-3.5 text-[13px] focus:outline-none min-w-0"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            className="h-9 px-4 rounded-full bg-ink text-canvas text-[12.5px] font-medium disabled:opacity-40"
          >
            Save
          </button>
        </form>

        <div className="divide-y divide-hairline border-t border-hairline">
          {memory.notes.map((n) => (
            <div key={n.id} className="py-3 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[13px] text-ink leading-relaxed">{n.text}</p>
                <span className="text-[11px] text-ink-muted capitalize">
                  {n.category} · {n.createdAt}
                </span>
              </div>
              <button
                onClick={() => onDeleteNote(n.id)}
                aria-label="Delete note"
                className="p-1 text-ink-muted hover:text-oxblood shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
