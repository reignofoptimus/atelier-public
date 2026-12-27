'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { Search, X } from 'lucide-react';
import { useWardrobe } from '@/components/WardrobeProvider';
import { GarmentDrawer } from '@/components/GarmentDrawer';
import { CommandPalette } from '@/components/CommandPalette';

const NAV = [
  { href: '/', label: 'Studio' },
  { href: '/wardrobe', label: 'Wardrobe' },
  { href: '/saved', label: 'Saved' },
  { href: '/journal', label: 'Journal' },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { setPaletteOpen, toast, dismissToast } = useWardrobe();

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      <header className="sticky top-0 z-30 h-14 bg-canvas/95 backdrop-blur-sm border-b border-hairline">
        <div className="max-w-[1200px] mx-auto h-full px-5 sm:px-8 flex items-center justify-between gap-6">
          <Link href="/" className="text-[15px] font-semibold tracking-[-0.02em] text-ink whitespace-nowrap">
            Atelier
          </Link>

          <nav className="hidden sm:flex items-center gap-7" aria-label="Primary navigation">
            {NAV.map((item) => {
              const active =
                item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`relative text-[14px] py-4 transition-colors ${
                    active ? 'text-ink font-medium' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                  {active && (
                    <motion.span
                      layoutId="nav-underline"
                      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                      className="absolute inset-x-0 bottom-0 h-[1.5px] bg-ink"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          <button
            onClick={() => setPaletteOpen(true)}
            aria-label="Search garments"
            className="p-2 -mr-2 text-ink-muted hover:text-ink transition-colors"
          >
            <Search className="w-[18px] h-[18px]" strokeWidth={1.5} />
          </button>
        </div>
      </header>

      <main className="flex-1 flex flex-col w-full max-w-[1200px] mx-auto px-5 sm:px-8 pt-6 pb-20 sm:pt-10 sm:pb-10">
        {children}
      </main>

      <nav
        aria-label="Mobile navigation"
        className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-canvas/95 backdrop-blur-sm border-t border-hairline pb-[env(safe-area-inset-bottom)]"
      >
        <div className="grid grid-cols-4 h-12">
          {NAV.map((item) => {
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center justify-center text-[13px] transition-colors ${
                  active ? 'text-ink font-medium' : 'text-ink-muted'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <GarmentDrawer />
      <CommandPalette />

      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            role="status"
            className="fixed bottom-16 sm:bottom-6 right-5 sm:right-8 z-50 flex items-center gap-3 rounded-lg bg-ink text-canvas px-4 py-2.5 text-[13px]"
          >
            <span>{toast.message}</span>
            {toast.onUndo && (
              <button
                onClick={() => {
                  toast.onUndo?.();
                  dismissToast();
                }}
                className="underline underline-offset-2 text-canvas/90 hover:text-canvas"
              >
                {toast.undoLabel ?? 'Undo'}
              </button>
            )}
            <button
              onClick={dismissToast}
              aria-label="Dismiss"
              className="text-canvas/60 hover:text-canvas"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.5} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
