'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { Garment, Slot } from '@/types/wardrobe';

interface AnchorPickerModalProps {
  open: boolean;
  garments: Garment[];
  anchorIds: Partial<Record<Slot, string>>;
  onPick: (garment: Garment) => void;
  onClose: () => void;
}

export function AnchorPickerModal({
  open,
  garments,
  anchorIds,
  onPick,
  onClose,
}: AnchorPickerModalProps) {
  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pin a piece"
        >
          <motion.button
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            onClick={onClose}
            className="fixed inset-0 bg-ink/20 backdrop-blur-[2px]"
            aria-label="Close"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.98, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98, y: 6 }}
            transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            className="relative z-10 w-full max-w-[700px] max-h-[80vh] rounded-xl bg-canvas border border-hairline shadow-[0_16px_48px_rgba(0,0,0,0.08)] flex flex-col overflow-hidden"
          >
            <div className="flex items-center justify-between px-6 h-14 border-b border-hairline shrink-0">
              <h3 className="text-[15px] font-medium text-ink">Pin a piece</h3>
              <button
                onClick={onClose}
                aria-label="Close"
                className="p-1.5 text-ink-muted hover:text-ink transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-3 sm:grid-cols-4 gap-5">
              {garments
                .filter((g) => g.status === 'available')
                .map((g) => {
                  const pinned = anchorIds[g.slot] === g.id;
                  return (
                    <button
                      key={g.id}
                      onClick={() => onPick(g)}
                      className={`text-left flex flex-col gap-2 rounded-lg p-1.5 transition-colors ${
                        pinned ? 'bg-canvas-deep' : 'hover:bg-canvas-deep/60'
                      }`}
                    >
                      <div className="aspect-[3/4] bg-canvas overflow-hidden">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={g.image} alt={g.name} className="w-full h-full object-contain" />
                      </div>
                      <div className="text-[12px] text-ink truncate px-0.5">{g.name}</div>
                    </button>
                  );
                })}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
