'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useWardrobe } from '@/components/WardrobeProvider';
import { StylistChatTab } from '@/components/StylistChatTab';
import { StylistMemoryView } from '@/components/StylistMemoryView';
import {
  DEFAULT_MEMORY_STATE,
  addMemoryNote,
  boostLikedGarments,
  deleteMemoryNote,
  loadStylistMemory,
  recordColorPairFeedback,
  saveStylistMemory,
  updateProfile,
  upsertThread,
} from '@/lib/stylist-memory';
import type { OutfitSlots } from '@/types/wardrobe';
import type { ChatThread, MemoryNote, StyleProfile, StylistMemoryState } from '@/types/stylist';

export default function HomePage() {
  const {
    garmentMap,
    pendingAnchor,
    clearPendingAnchor,
    pendingPrompt,
    clearPendingPrompt,
    showToast,
  } = useWardrobe();

  const [memory, setMemory] = useState<StylistMemoryState>(DEFAULT_MEMORY_STATE);
  const [memoryLoaded, setMemoryLoaded] = useState(false);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [quizOpen, setQuizOpen] = useState(false);
  const [chatResetKey, setChatResetKey] = useState(0);
  const [queuedPrompt, setQueuedPrompt] = useState<string | null>(null);

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setMemory(loadStylistMemory());
      setMemoryLoaded(true);
    });
    return () => window.cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (memoryLoaded) saveStylistMemory(memory);
  }, [memory, memoryLoaded]);

  useEffect(() => {
    if (!memoryOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMemoryOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [memoryOpen]);

  useEffect(() => {
    if (!pendingAnchor) return;
    const g = garmentMap.get(pendingAnchor.garmentId);
    const id = window.requestAnimationFrame(() => {
      if (g) {
        setQueuedPrompt(`Build an outfit around my ${g.name} (${g.code}).`);
        setChatResetKey((k) => k + 1);
      }
      clearPendingAnchor();
    });
    return () => window.cancelAnimationFrame(id);
  }, [pendingAnchor, garmentMap, clearPendingAnchor]);

  useEffect(() => {
    if (!pendingPrompt) return;
    const id = window.requestAnimationFrame(() => {
      setQueuedPrompt(pendingPrompt);
      setChatResetKey((k) => k + 1);
      clearPendingPrompt();
    });
    return () => window.cancelAnimationFrame(id);
  }, [pendingPrompt, clearPendingPrompt]);

  const handleUpdateProfile = useCallback((patch: Partial<StyleProfile>) => {
    setMemory((prev) => updateProfile(prev, patch));
  }, []);

  const handleAddNote = useCallback((text: string, category: MemoryNote['category']) => {
    setMemory((prev) => addMemoryNote(prev, text, category));
  }, []);

  const handleDeleteNote = useCallback(
    (id: string) => {
      setMemory((prev) => deleteMemoryNote(prev, id));
      showToast('Removed note');
    },
    [showToast]
  );

  const handleRecordWearBoost = useCallback((slots: OutfitSlots, rating: number) => {
    setMemory((prev) => boostLikedGarments(prev, slots, rating));
  }, []);

  const handlePairFeedback = useCallback(
    (topColor: string, bottomColor: string, slots: OutfitSlots, sentiment: 'love' | 'ok' | 'never', reason?: string) => {
      setMemory((prev) => recordColorPairFeedback(prev, topColor, bottomColor, slots, sentiment, reason));
    },
    []
  );

  const handleSaveThread = useCallback((thread: ChatThread) => {
    setMemory((prev) => upsertThread(prev, thread));
  }, []);

  const handleNewChat = () => {
    setQueuedPrompt(null);
    setQuizOpen(false);
    setChatResetKey((k) => k + 1);
  };

  return (
    <>
      <StylistChatTab
        key={chatResetKey}
        layout="page"
        memory={memory}
        initialPrompt={queuedPrompt}
        onConsumeInitialPrompt={() => setQueuedPrompt(null)}
        onAddNote={handleAddNote}
        onRecordWearBoost={handleRecordWearBoost}
        onPairFeedback={handlePairFeedback}
        onSaveThread={handleSaveThread}
        quizOpen={quizOpen}
        onToggleQuiz={setQuizOpen}
        onOpenMemory={() => setMemoryOpen(true)}
        onNewChat={handleNewChat}
      />

      <AnimatePresence>
        {memoryOpen && (
          <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label="Profile & Memory">
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setMemoryOpen(false)}
              aria-label="Close"
              className="fixed inset-0 bg-ink/20 backdrop-blur-[2px]"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex flex-col w-full max-w-[440px] h-full bg-canvas border-l border-hairline overflow-hidden"
            >
              <header className="shrink-0 h-14 px-5 border-b border-hairline flex items-center justify-between">
                <span className="text-[14px] font-medium text-ink">Profile & Memory</span>
                <button
                  onClick={() => setMemoryOpen(false)}
                  aria-label="Close"
                  className="p-2 text-ink-muted hover:text-ink transition-colors"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </header>
              <div className="flex-1 min-h-0">
                <StylistMemoryView
                  memory={memory}
                  onUpdateProfile={handleUpdateProfile}
                  onAddNote={handleAddNote}
                  onDeleteNote={handleDeleteNote}
                  onStartQuiz={() => {
                    setQuizOpen(true);
                    setMemoryOpen(false);
                  }}
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
