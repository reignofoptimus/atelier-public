'use client';

import React from 'react';
import { Garment } from '@/types/wardrobe';

interface GarmentImageProps {
  garment: Garment;
  className?: string;
  priority?: boolean;
}

export function GarmentImage({
  garment,
  className = '',
  priority = false,
}: GarmentImageProps) {
  const isLaundry = garment.status === 'laundry';
  const isArchived = garment.status === 'archived';

  return (
    <div className={`relative aspect-[3/4] w-full bg-canvas overflow-hidden ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={garment.image}
        alt={garment.name}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className={`h-full w-full object-contain object-center transition-opacity duration-200 ${
          isLaundry || isArchived ? 'opacity-40' : 'opacity-100'
        }`}
      />
      {(isLaundry || isArchived) && (
        <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-canvas/95 border border-hairline px-2.5 py-0.5 text-[11px] text-ink-secondary">
          {isLaundry ? 'In laundry' : 'Archived'}
        </span>
      )}
    </div>
  );
}
