'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useWardrobe } from '@/components/WardrobeProvider';
import { Fit } from '@/types/wardrobe';

const FITS: Fit[] = ['slim', 'regular', 'relaxed', 'tailored', 'wide', 'baggy', 'oversized'];

export function GarmentDrawer() {
  const router = useRouter();
  const {
    garments,
    garmentMap,
    selectedGarmentId,
    openDrawer,
    closeDrawer,
    updateGarment,
    setGarmentStatus,
    requestBuildAround,
    showToast,
  } = useWardrobe();

  const [zoomOpen, setZoomOpen] = useState(false);
  const [editingNotes, setEditingNotes] = useState(false);
  const [draftNotes, setDraftNotes] = useState('');

  const garment = selectedGarmentId ? garmentMap.get(selectedGarmentId) : undefined;
  const idx = garment ? garments.findIndex((g) => g.id === garment.id) : -1;

  useEffect(() => {
    const id = window.requestAnimationFrame(() => {
      setZoomOpen(false);
      setEditingNotes(false);
      setDraftNotes(garment?.notes ?? '');
    });
    return () => window.cancelAnimationFrame(id);
  }, [selectedGarmentId, garment?.notes]);

  useEffect(() => {
    if (!garment || zoomOpen) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return;
      if (e.key === 'ArrowRight' && idx >= 0) openDrawer(garments[(idx + 1) % garments.length].id);
      else if (e.key === 'ArrowLeft' && idx >= 0) openDrawer(garments[(idx - 1 + garments.length) % garments.length].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [garment, zoomOpen, idx, garments, openDrawer]);

  const handleBuildAround = () => {
    if (!garment) return;
    if (garment.status !== 'available') setGarmentStatus(garment.id, 'available');
    requestBuildAround(garment.id);
    router.push('/');
  };

  return (
    <>
      <AnimatePresence>
        {garment && (
          <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true" aria-label={garment.name}>
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={closeDrawer}
              aria-label="Close"
              className="fixed inset-0 bg-ink/20 backdrop-blur-[2px]"
            />

            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 flex flex-col w-full max-w-[440px] h-full bg-canvas border-l border-hairline overflow-hidden"
            >
              <div className="flex items-center justify-end gap-1 px-4 h-14 border-b border-hairline shrink-0">
                <button
                  onClick={() => openDrawer(garments[(idx - 1 + garments.length) % garments.length].id)}
                  aria-label="Previous"
                  className="p-2 text-ink-muted hover:text-ink transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  onClick={() => openDrawer(garments[(idx + 1) % garments.length].id)}
                  aria-label="Next"
                  className="p-2 text-ink-muted hover:text-ink transition-colors"
                >
                  <ChevronRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
                <button
                  onClick={closeDrawer}
                  aria-label="Close"
                  className="p-2 text-ink-muted hover:text-ink transition-colors ml-1"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto px-6 py-6 flex flex-col gap-7">
                <button
                  onClick={() => setZoomOpen(true)}
                  className="block w-full aspect-[3/3.6] bg-canvas cursor-zoom-in"
                  aria-label="Zoom"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={garment.image} alt={garment.name} className="w-full h-full object-contain" />
                </button>

                <div>
                  <h2 className="text-[20px] font-medium tracking-[-0.02em] text-ink">
                    {garment.name}
                  </h2>
                  <p className="mt-1 text-[13.5px] text-ink-muted capitalize">
                    {garment.brand}, {garment.colorFamily}, {garment.fabric}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleBuildAround}
                    className="flex-1 h-10 rounded-full bg-ink text-canvas text-[13px] font-medium hover:opacity-85 transition-opacity"
                  >
                    Build outfit
                  </button>
                  {garment.status === 'available' ? (
                    <button
                      onClick={() => setGarmentStatus(garment.id, 'laundry')}
                      className="h-10 px-4 rounded-full border border-hairline text-[13px] text-ink-secondary hover:text-ink hover:border-hairline-strong transition-colors"
                    >
                      In laundry
                    </button>
                  ) : (
                    <button
                      onClick={() => setGarmentStatus(garment.id, 'available')}
                      className="h-10 px-4 rounded-full border border-ink text-[13px] text-ink font-medium"
                    >
                      Restore
                    </button>
                  )}
                </div>

                <div className="border-t border-hairline divide-y divide-hairline text-[13px]">
                  <div className="flex items-center justify-between py-3">
                    <span className="text-ink-muted">Code</span>
                    <span className="tabular-nums text-ink">{garment.code}</span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="text-ink-muted">Fit</span>
                    <select
                      value={garment.fit}
                      onChange={(e) => {
                        updateGarment(garment.id, { fit: e.target.value as Fit });
                        showToast(`Fit updated to ${e.target.value}`);
                      }}
                      className="bg-transparent capitalize text-ink text-right focus:outline-none cursor-pointer"
                    >
                      {FITS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="text-ink-muted">Formality</span>
                    <span className="tabular-nums text-ink">{garment.formality}/5</span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="text-ink-muted">Rain safe</span>
                    <span className="text-ink">{garment.weatherSafe.rain ? 'Yes' : 'Dry only'}</span>
                  </div>
                  <div className="flex items-center justify-between py-3">
                    <span className="text-ink-muted">Wears</span>
                    <span className="tabular-nums text-ink">{garment.wearCount}</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[13px] text-ink-muted">Notes</span>
                    {!editingNotes && (
                      <button
                        onClick={() => setEditingNotes(true)}
                        className="text-[12.5px] text-ink-secondary hover:text-ink underline"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                  {editingNotes ? (
                    <div className="flex flex-col gap-2">
                      <textarea
                        value={draftNotes}
                        onChange={(e) => setDraftNotes(e.target.value)}
                        rows={3}
                        className="w-full rounded-lg border border-hairline-strong p-3 text-[13px] focus:outline-none focus:border-ink"
                        autoFocus
                      />
                      <div className="flex justify-end gap-3 text-[13px]">
                        <button onClick={() => setEditingNotes(false)} className="text-ink-muted">
                          Cancel
                        </button>
                        <button
                          onClick={() => {
                            updateGarment(garment.id, { notes: draftNotes });
                            setEditingNotes(false);
                            showToast('Notes saved');
                          }}
                          className="font-medium text-ink"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-[13.5px] text-ink-secondary leading-relaxed">
                      {garment.notes || 'None'}
                    </p>
                  )}
                </div>

                {garment.status !== 'archived' && (
                  <button
                    onClick={() => setGarmentStatus(garment.id, 'archived')}
                    className="self-start text-[12.5px] text-ink-muted hover:text-oxblood transition-colors"
                  >
                    Archive item
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {zoomOpen && garment && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomOpen(false)}
            className="fixed inset-0 z-50 bg-canvas flex items-center justify-center p-6 cursor-zoom-out"
            role="dialog"
            aria-modal="true"
            aria-label={garment.name}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={garment.image} alt={garment.name} className="max-h-[90vh] max-w-[90vw] object-contain" />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
