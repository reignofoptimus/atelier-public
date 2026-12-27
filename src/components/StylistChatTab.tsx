'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useChat } from '@ai-sdk/react';
import { DefaultChatTransport, type UIMessage } from 'ai';
import { ArrowUp, Bookmark, Check, Loader2, Plus, SlidersHorizontal } from 'lucide-react';
import { useWardrobe } from '@/components/WardrobeProvider';
import { CALIBRATION_COMBOS } from '@/lib/calibration';
import { buildCompactMemoryLines, comboKey } from '@/lib/stylist-memory';
import type { Outfit, OutfitSlots } from '@/types/wardrobe';
import type {
  ChatThread,
  MemoryNote,
  PurchaseVerdict,
  StylistMemoryState,
  StylistResponse,
} from '@/types/stylist';
import type { ComboCritique } from '@/lib/combo-critique';

interface StylistChatTabProps {
  memory: StylistMemoryState;
  initialPrompt?: string | null;
  onConsumeInitialPrompt: () => void;
  onAddNote: (text: string, category: MemoryNote['category']) => void;
  onRecordWearBoost: (slots: OutfitSlots, rating: number) => void;
  onPairFeedback: (
    topColor: string,
    bottomColor: string,
    slots: OutfitSlots,
    sentiment: 'love' | 'ok' | 'never',
    reason?: string
  ) => void;
  onSaveThread: (thread: ChatThread) => void;
  quizOpen: boolean;
  onToggleQuiz: (open: boolean) => void;
  restoredThread?: ChatThread;
  onOpenMemory?: () => void;
  onNewChat?: () => void;
  layout?: 'page' | 'drawer';
}

function renderBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((chunk, i) => {
    if (chunk.startsWith('**') && chunk.endsWith('**')) {
      return (
        <strong key={i} className="font-medium text-ink">
          {chunk.slice(2, -2)}
        </strong>
      );
    }
    if (chunk.startsWith('`') && chunk.endsWith('`')) {
      return (
        <code key={i} className="px-1 py-0.5 rounded bg-canvas-deep text-[12.5px]">
          {chunk.slice(1, -1)}
        </code>
      );
    }
    return chunk;
  });
}

function extractInitialMessages(thread?: ChatThread): UIMessage[] {
  if (!thread?.messages?.length) return [];
  return thread.messages.map((m) => ({
    id: m.id,
    role: m.role,
    parts: [{ type: 'text' as const, text: m.text }],
  }));
}

export function StylistChatTab({
  memory,
  initialPrompt,
  onConsumeInitialPrompt,
  onAddNote,
  onRecordWearBoost,
  onPairFeedback,
  onSaveThread,
  quizOpen,
  onToggleQuiz,
  restoredThread,
  onOpenMemory,
  onNewChat,
  layout = 'page',
}: StylistChatTabProps) {
  const { garmentMap, overrides, wearLog, saveLook, logWear, openDrawer, showToast } = useWardrobe();
  const [input, setInput] = useState('');
  const [wornIds, setWornIds] = useState<Set<string>>(new Set());
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const [feedbackDone, setFeedbackDone] = useState<Record<string, 'love' | 'never'>>({});
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizReason, setQuizReason] = useState('');

  const committedNotesRef = useRef<Set<string>>(new Set());
  const consumedSeedRef = useRef(false);
  const threadIdRef = useRef<string>(restoredThread?.id ?? '');
  const scrollEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!threadIdRef.current) threadIdRef.current = `chat-${Date.now()}`;
  }, []);

  const chatContext = useMemo(
    () => ({
      overrides,
      profile: memory.profile,
      wearHistory: wearLog.slice(0, 20),
      memoryNotes: buildCompactMemoryLines(memory),
      rejectedKeys: memory.rejectedCombos.map((r) => comboKey(r.slots)),
      tasteWeights: memory.tasteWeights,
    }),
    [overrides, wearLog, memory]
  );

  const transport = useMemo(() => new DefaultChatTransport({ api: '/api/stylist/chat' }), []);
  const initialMessages = useMemo(() => extractInitialMessages(restoredThread), [restoredThread]);

  const { messages, sendMessage, status, error } = useChat<UIMessage>({
    transport,
    messages: initialMessages,
  });

  const isBusy = status === 'submitted' || status === 'streaming';
  const isLanding = messages.length === 0 && !quizOpen;

  useEffect(() => {
    if (!initialPrompt || consumedSeedRef.current || isBusy) return;
    consumedSeedRef.current = true;
    sendMessage({ text: initialPrompt }, { body: chatContext });
    onConsumeInitialPrompt();
  }, [initialPrompt, isBusy, sendMessage, onConsumeInitialPrompt, chatContext]);

  useEffect(() => {
    if (!isLanding) {
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isBusy, quizOpen, quizIdx, isLanding]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  useEffect(() => {
    if (messages.length === 0 || isBusy) return;
    const saved = messages
      .map((m) => ({
        id: m.id,
        role: m.role === 'user' ? ('user' as const) : ('assistant' as const),
        text: m.parts
          .filter((p): p is { type: 'text'; text: string } => p.type === 'text' && Boolean(p.text?.trim()))
          .map((p) => p.text)
          .join('\n\n'),
        createdAt: new Date().toISOString(),
      }))
      .filter((m) => m.text.trim().length > 0);
    if (saved.length === 0) return;
    if (!threadIdRef.current) threadIdRef.current = `chat-${Date.now()}`;
    onSaveThread({
      id: threadIdRef.current,
      title: saved[0].text.slice(0, 42),
      updatedAt: new Date().toISOString(),
      messages: saved,
    });
  }, [messages, isBusy, onSaveThread]);

  useEffect(() => {
    for (const msg of messages) {
      if (msg.role !== 'assistant') continue;
      for (const part of msg.parts) {
        const p = part as {
          type?: string;
          state?: string;
          toolCallId?: string;
          output?: { committed?: boolean; note?: string; category?: MemoryNote['category'] };
        };
        if (
          p.type === 'tool-log_outfit_feedback' &&
          p.state === 'output-available' &&
          p.output?.committed &&
          p.output.note &&
          p.toolCallId &&
          !committedNotesRef.current.has(p.toolCallId)
        ) {
          committedNotesRef.current.add(p.toolCallId);
          onAddNote(p.output.note, p.output.category ?? 'preference');
          showToast('Saved to memory');
        }
      }
    }
  }, [messages, onAddNote, showToast]);

  const submitText = () => {
    const trimmed = input.trim();
    if (!trimmed || isBusy) return;
    if (/^(calibrate|train)\b/i.test(trimmed)) {
      setQuizIdx(0);
      onToggleQuiz(true);
      setInput('');
      return;
    }
    sendMessage({ text: trimmed }, { body: chatContext });
    setInput('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitText();
  };

  const handleQuizRate = (sentiment: 'love' | 'ok' | 'never') => {
    const combo = CALIBRATION_COMBOS[quizIdx];
    const top = garmentMap.get(combo.slots.top);
    const bottom = garmentMap.get(combo.slots.bottom);
    if (top && bottom) {
      onPairFeedback(top.colorFamily, bottom.colorFamily, combo.slots, sentiment, quizReason.trim() || undefined);
    }
    setQuizReason('');
    if (quizIdx + 1 >= CALIBRATION_COMBOS.length) {
      onToggleQuiz(false);
      setQuizIdx(0);
      showToast('Taste profile updated');
    } else {
      setQuizIdx((i) => i + 1);
    }
  };

  const activeCombo = CALIBRATION_COMBOS[quizIdx];

  const composer = (
    <form
      onSubmit={handleSubmit}
      className="w-full max-w-[660px] mx-auto rounded-2xl border border-hairline focus-within:border-ink bg-canvas transition-colors px-4 py-3 flex items-end gap-2.5"
    >
      <textarea
        ref={textareaRef}
        rows={1}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            submitText();
          }
        }}
        placeholder={isLanding ? 'Occasion, combo check, link, or any question' : 'Reply'}
        aria-label="Message"
        className="flex-1 bg-transparent text-[15px] leading-relaxed text-ink placeholder:text-ink-muted focus:outline-none resize-none max-h-[160px] min-w-0 py-0.5"
      />
      <div className="flex items-center gap-1 shrink-0">
        {onOpenMemory && (
          <button
            type="button"
            onClick={onOpenMemory}
            aria-label="Profile & Memory"
            title="Profile & Memory"
            className="w-9 h-9 rounded-full text-ink-muted hover:text-ink hover:bg-canvas-deep flex items-center justify-center transition-colors"
          >
            <SlidersHorizontal className="w-4 h-4" strokeWidth={1.5} />
          </button>
        )}
        {!isLanding && onNewChat && (
          <button
            type="button"
            onClick={onNewChat}
            aria-label="New chat"
            title="New chat"
            className="w-9 h-9 rounded-full text-ink-muted hover:text-ink hover:bg-canvas-deep flex items-center justify-center transition-colors"
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} />
          </button>
        )}
        <button
          type="submit"
          disabled={isBusy || !input.trim()}
          aria-label="Send"
          className="w-9 h-9 rounded-full bg-ink text-canvas flex items-center justify-center shrink-0 hover:opacity-85 disabled:bg-canvas-deep disabled:text-ink-muted disabled:hover:opacity-100 transition-colors"
        >
          {isBusy ? (
            <Loader2 className="w-4 h-4 animate-spin" strokeWidth={1.75} />
          ) : (
            <ArrowUp className="w-4 h-4" strokeWidth={1.75} />
          )}
        </button>
      </div>
    </form>
  );

  if (isLanding && layout === 'page') {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[66vh] px-1">
        <h1 className="text-[28px] sm:text-[34px] font-medium tracking-[-0.03em] text-ink text-center mb-6">
          Where are you going?
        </h1>
        {composer}
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${layout === 'page' ? 'flex-1 min-h-[calc(100vh-140px)] max-w-[700px] w-full mx-auto' : 'h-full min-h-0'}`}>
      <div className={`flex-1 overflow-y-auto flex flex-col gap-5 ${layout === 'page' ? 'py-4 pb-8' : 'px-5 py-5'}`}>
        {quizOpen && activeCombo && (
          <div className="border border-hairline rounded-2xl p-4 flex flex-col gap-3 bg-canvas">
            <div className="flex items-center justify-between text-[12px] text-ink-muted">
              <span>Taste calibration · {quizIdx + 1}/{CALIBRATION_COMBOS.length} · {activeCombo.tag}</span>
              <button onClick={() => onToggleQuiz(false)} className="hover:text-ink underline underline-offset-4">
                Close
              </button>
            </div>
            {(() => {
              const ids = [
                activeCombo.slots.top,
                activeCombo.slots.outer,
                activeCombo.slots.bottom,
                activeCombo.slots.shoes,
              ].filter(Boolean) as string[];
              return (
                <div className={`grid gap-2 ${ids.length === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
                  {ids.map((id) => {
                    const g = garmentMap.get(id);
                    if (!g) return null;
                    return (
                      <button
                        key={id}
                        onClick={() => openDrawer(id)}
                        className="aspect-[3/4] rounded-lg border border-hairline/60 overflow-hidden bg-canvas"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={g.image} alt={g.name} className="w-full h-full object-contain" />
                      </button>
                    );
                  })}
                </div>
              );
            })()}
            <div className="text-[13.5px] font-medium text-ink">{activeCombo.label}</div>
            <input
              value={quizReason}
              onChange={(e) => setQuizReason(e.target.value)}
              placeholder="Optional note"
              className="h-8 rounded-full border border-hairline focus:border-ink px-3 text-[12px] focus:outline-none"
            />
            <div className="grid grid-cols-3 gap-2">
              <button onClick={() => handleQuizRate('love')} className="h-8 rounded-full bg-ink text-canvas text-[12px] font-medium hover:opacity-85">
                Love
              </button>
              <button onClick={() => handleQuizRate('ok')} className="h-8 rounded-full bg-canvas-deep text-ink text-[12px] hover:opacity-85">
                Okay
              </button>
              <button onClick={() => handleQuizRate('never')} className="h-8 rounded-full bg-oxblood-soft text-oxblood text-[12px] font-medium hover:opacity-85">
                Skip
              </button>
            </div>
          </div>
        )}

        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex flex-col gap-3 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            {msg.parts.map((part, idx) => {
              if (part.type === 'text' && part.text.trim()) {
                return (
                  <div
                    key={idx}
                    className={`max-w-[90%] rounded-2xl text-[14px] leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user' ? 'bg-ink text-canvas px-4 py-2.5' : 'text-ink py-1'
                    }`}
                  >
                    {msg.role === 'user' ? part.text : renderBold(part.text)}
                  </div>
                );
              }

              const tp = part as { type?: string; state?: string; toolCallId?: string; output?: unknown };

              if (tp.type === 'tool-evaluate_combo' && tp.state === 'output-available') {
                const critique = tp.output as ComboCritique | undefined;
                if (!critique?.slots?.top || !critique.slots.bottom || !critique.slots.shoes) return null;
                const pieces = [
                  garmentMap.get(critique.slots.top),
                  critique.slots.outer ? garmentMap.get(critique.slots.outer) : undefined,
                  garmentMap.get(critique.slots.bottom),
                  garmentMap.get(critique.slots.shoes),
                ].filter(Boolean);
                const topG = garmentMap.get(critique.slots.top);
                const bottomG = garmentMap.get(critique.slots.bottom);
                const swapToG = critique.betterSwap ? garmentMap.get(critique.betterSwap.toId) : undefined;
                const keyId = tp.toolCallId ?? `${msg.id}-${idx}`;
                const fb = feedbackDone[keyId];
                const resolvedSlots: OutfitSlots = {
                  top: critique.slots.top,
                  bottom: critique.slots.bottom,
                  shoes: critique.slots.shoes,
                  ...(critique.slots.outer ? { outer: critique.slots.outer } : {}),
                };

                return (
                  <div key={idx} className="w-full border border-hairline rounded-2xl p-4 flex flex-col gap-3 bg-canvas">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide ${
                          critique.verdict === 'great'
                            ? 'bg-ink text-canvas'
                            : critique.verdict === 'tweak'
                            ? 'bg-ochre-soft text-ochre'
                            : 'bg-oxblood-soft text-oxblood'
                        }`}
                      >
                        {critique.verdict === 'great' ? 'Great' : critique.verdict === 'tweak' ? '1 tweak' : 'Skip'}
                      </span>
                      <span className="text-[13px] font-medium tabular-nums text-ink">{critique.score10}/10</span>
                    </div>

                    <div className={`grid gap-3 ${pieces.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                      {pieces.map((g, i) =>
                        g ? (
                          <button
                            key={`${g.id}-${i}`}
                            onClick={() => openDrawer(g.id)}
                            className="aspect-[3/4] rounded-lg overflow-hidden bg-canvas"
                            title={g.name}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={g.image} alt={g.name} className="w-full h-full object-contain" />
                          </button>
                        ) : null
                      )}
                    </div>

                    {critique.warnings.length > 0 && (
                      <ul className="text-[12.5px] text-oxblood list-disc pl-4 space-y-0.5">
                        {critique.warnings.map((w) => (
                          <li key={w}>{w}</li>
                        ))}
                      </ul>
                    )}

                    {swapToG && critique.betterSwap && (
                      <div className="flex items-center gap-3 border-t border-hairline pt-3">
                        <button onClick={() => openDrawer(swapToG.id)} className="w-10 h-12 rounded overflow-hidden shrink-0">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={swapToG.image} alt={swapToG.name} className="w-full h-full object-contain" />
                        </button>
                        <div className="text-[12.5px] min-w-0">
                          <span className="font-medium text-ink">Swap → {swapToG.name}</span>
                          <div className="text-ink-muted">{critique.betterSwap.reason}</div>
                        </div>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <div className="flex items-center gap-2 text-[11.5px]">
                        <button
                          onClick={() => {
                            if (!topG || !bottomG || fb) return;
                            onPairFeedback(topG.colorFamily, bottomG.colorFamily, resolvedSlots, 'love');
                            setFeedbackDone((p) => ({ ...p, [keyId]: 'love' }));
                          }}
                          className={`px-2.5 py-1 rounded-full border ${
                            fb === 'love' ? 'bg-ink text-canvas border-ink' : 'border-hairline text-ink-secondary hover:text-ink'
                          }`}
                        >
                          Good call
                        </button>
                        <button
                          onClick={() => {
                            if (!topG || !bottomG || fb) return;
                            onPairFeedback(topG.colorFamily, bottomG.colorFamily, resolvedSlots, 'never');
                            setFeedbackDone((p) => ({ ...p, [keyId]: 'never' }));
                          }}
                          className={`px-2.5 py-1 rounded-full border ${
                            fb === 'never' ? 'bg-oxblood-soft text-oxblood border-oxblood/30' : 'border-hairline text-ink-muted hover:text-oxblood'
                          }`}
                        >
                          Disagree
                        </button>
                      </div>

                      <button
                        onClick={() => {
                          if (wornIds.has(keyId)) return;
                          logWear(critique.headline, resolvedSlots, 'Stylist');
                          onRecordWearBoost(resolvedSlots, 4);
                          setWornIds((p) => new Set(p).add(keyId));
                        }}
                        className="h-7 px-3 rounded-full bg-ink text-canvas text-[11.5px] font-medium inline-flex items-center gap-1"
                      >
                        {wornIds.has(keyId) && <Check className="w-3 h-3" strokeWidth={2} />}
                        <span>{wornIds.has(keyId) ? 'Logged' : 'Wear'}</span>
                      </button>
                    </div>
                  </div>
                );
              }

              if (
                (tp.type === 'tool-evaluate_link' || tp.type === 'tool-evaluate_purchase') &&
                tp.state === 'output-available'
              ) {
                const data = tp.output as (Partial<PurchaseVerdict> & { needsManualDetails?: boolean }) | undefined;
                if (!data || data.needsManualDetails || !data.verdict) return null;
                return (
                  <div key={idx} className="w-full border border-hairline rounded-2xl p-4 flex flex-col gap-2.5 bg-canvas">
                    <div className="flex items-center justify-between">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wide ${
                          data.verdict === 'buy'
                            ? 'bg-ink text-canvas'
                            : data.verdict === 'maybe'
                            ? 'bg-ochre-soft text-ochre'
                            : 'bg-oxblood-soft text-oxblood'
                        }`}
                      >
                        {data.verdict}
                      </span>
                      <span className="text-[12.5px] tabular-nums text-ink-muted">{data.score}/100</span>
                    </div>
                    <div className="text-[13.5px] font-medium text-ink">{data.headline}</div>
                    {data.pairWithIds && data.pairWithIds.length > 0 && (
                      <div className="grid grid-cols-4 gap-2">
                        {data.pairWithIds.map((id) => {
                          const g = garmentMap.get(id);
                          if (!g) return null;
                          return (
                            <button
                              key={id}
                              onClick={() => openDrawer(id)}
                              className="aspect-[3/4] rounded overflow-hidden bg-canvas"
                              title={g.name}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={g.image} alt={g.name} className="w-full h-full object-contain" />
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              if (tp.type === 'tool-recommend_outfits' && tp.state === 'output-available') {
                const res = tp.output as StylistResponse | undefined;
                if (!res?.outfits?.length) return null;
                return (
                  <div key={idx} className="w-full flex flex-col gap-4">
                    {res.holds?.length > 0 && (
                      <p className="text-[12px] text-ochre">{res.holds.join(' · ')}</p>
                    )}
                    {res.outfits.map((outfit: Outfit) => {
                      const pieces = [
                        garmentMap.get(outfit.slots.top),
                        outfit.slots.outer ? garmentMap.get(outfit.slots.outer) : undefined,
                        garmentMap.get(outfit.slots.bottom),
                        garmentMap.get(outfit.slots.shoes),
                      ].filter(Boolean);
                      const isWorn = wornIds.has(outfit.id);
                      const isSaved = savedIds.has(outfit.id);

                      return (
                        <div key={outfit.id} className="border-t border-hairline pt-4 flex flex-col gap-3">
                          <div className={`grid gap-3 sm:gap-4 ${pieces.length === 4 ? 'grid-cols-2 sm:grid-cols-4' : 'grid-cols-3'}`}>
                            {pieces.map((g) =>
                              g ? (
                                <button
                                  key={g.id}
                                  onClick={() => openDrawer(g.id)}
                                  className="aspect-[3/4] bg-canvas overflow-hidden"
                                  title={g.name}
                                >
                                  {/* eslint-disable-next-line @next/next/no-img-element */}
                                  <img src={g.image} alt={g.name} className="w-full h-full object-contain" />
                                </button>
                              ) : null
                            )}
                          </div>
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="text-[14px] font-medium text-ink">{outfit.title}</div>
                              <div className="text-[13px] text-ink-muted leading-snug">{outfit.rationale}</div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                onClick={() => {
                                  if (isSaved) return;
                                  saveLook(outfit.title, 'Stylist', outfit.slots, outfit.harmonyNote);
                                  setSavedIds((prev) => new Set(prev).add(outfit.id));
                                }}
                                className="p-1.5 rounded-md text-ink-secondary hover:text-ink hover:bg-canvas-deep"
                                aria-label="Save look"
                              >
                                <Bookmark className="w-3.5 h-3.5" strokeWidth={1.5} fill={isSaved ? 'currentColor' : 'none'} />
                              </button>
                              <button
                                onClick={() => {
                                  if (isWorn) return;
                                  logWear(outfit.title, outfit.slots, 'Stylist', {
                                    weatherSummary: res.weather?.summary,
                                  });
                                  onRecordWearBoost(outfit.slots, 4);
                                  setWornIds((prev) => new Set(prev).add(outfit.id));
                                }}
                                className="h-7 px-3 rounded-full bg-ink text-canvas text-[12px] font-medium inline-flex items-center gap-1"
                              >
                                {isWorn && <Check className="w-3 h-3" strokeWidth={2} />}
                                <span>{isWorn ? 'Logged' : 'Wear'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              }

              if (tp.type?.startsWith('tool-') && tp.state !== 'output-available') {
                return (
                  <div key={idx} className="text-[12px] text-ink-muted inline-flex items-center gap-1.5">
                    <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.75} />
                    <span>{tp.type.replace('tool-', '').replace(/_/g, ' ')}…</span>
                  </div>
                );
              }

              return null;
            })}
          </div>
        ))}

        {isBusy && (
          <div className="text-[12.5px] text-ink-muted inline-flex items-center gap-2">
            <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
            <span>Thinking…</span>
          </div>
        )}

        {error && (
          <p className="text-[13px] text-oxblood">{error.message || 'Temporary error — try again.'}</p>
        )}
        <div ref={scrollEndRef} />
      </div>

      <div className={`shrink-0 ${layout === 'page' ? 'pt-3 pb-2' : 'border-t border-hairline px-4 py-3'}`}>
        {composer}
      </div>
    </div>
  );
}
