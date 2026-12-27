import type { OutfitSlots } from '@/types/wardrobe';

export interface CalibrationCombo {
  id: string;
  label: string;
  tag: string;
  slots: OutfitSlots;
}

/** 10 diverse Indian menswear calibration combos spanning ethnic festive, smart-casual, streetwear, and monsoon wear. */
export const CALIBRATION_COMBOS: CalibrationCombo[] = [
  {
    id: 'cal-1',
    label: 'Ivory Chikankari Kurta + Taupe Nehru Jacket + Aligarhi + Mojari',
    tag: 'Ethnic festive',
    slots: {
      top: 'et-01-ivory-chikankari-kurta',
      outer: 'et-06-navy-nehru-jacket',
      bottom: 'et-10-ivory-aligarhi-pajama',
      shoes: 'fw-12-ivory-leather-mojari',
    },
  },
  {
    id: 'cal-2',
    label: 'Ecru Linen Shirt + Olive Chinos + Adidas Samba OG',
    tag: 'Smart casual',
    slots: {
      top: 'sh-01-ecru-linen-shirt',
      bottom: 'bt-05-olive-relaxed-chino',
      shoes: 'fw-04-adidas-samba-og',
    },
  },
  {
    id: 'cal-3',
    label: 'Charcoal Heavy Tee + Washed Black Baggy Denim + Nike Dunk Low',
    tag: 'Streetwear',
    slots: {
      top: 'tp-01-charcoal-heavy-tee',
      bottom: 'bt-08-light-wash-baggy-denim',
      shoes: 'fw-02-nike-dunk-low-panda',
    },
  },
  {
    id: 'cal-4',
    label: 'Sage Chikankari Kurta + Kasavu Mundu + Tan Kolhapuri',
    tag: 'South Indian festive',
    slots: {
      top: 'et-02-sage-chikankari-kurta',
      bottom: 'et-09-kasavu-mundu',
      shoes: 'fw-11-tan-kolhapuri-chappal',
    },
  },
  {
    id: 'cal-5',
    label: 'White Oxford + Navy Blazer + Charcoal Pleated + Espresso Loafers',
    tag: 'Tailored office',
    slots: {
      top: 'sh-05-white-oxford-shirt',
      outer: 'ow-03-navy-unstructured-blazer',
      bottom: 'bt-01-charcoal-pleated-trouser',
      shoes: 'fw-09-espresso-penny-loafer',
    },
  },
  {
    id: 'cal-6',
    label: 'Cream Knit Polo + Taupe Pleated + Nike Killshot 2',
    tag: 'Tonal neutral',
    slots: {
      top: 'tp-04-cream-knit-polo',
      bottom: 'bt-02-taupe-pleated-trouser',
      shoes: 'fw-03-nike-killshot-2',
    },
  },
  {
    id: 'cal-7',
    label: 'Washed Olive Tee + Utility Cargo + New Balance 574',
    tag: 'Airport sneakerhead',
    slots: {
      top: 'tp-03-olive-washed-tee',
      bottom: 'bt-11-olive-utility-cargo',
      shoes: 'fw-06-nb-574-grey',
    },
  },
  {
    id: 'cal-8',
    label: 'Burgundy Mandarin + Black Tailored Trousers + Chelsea Boots',
    tag: 'Evening sharp',
    slots: {
      top: 'sh-07-burgundy-mandarin-shirt',
      bottom: 'bt-03-black-tailored-trouser',
      shoes: 'fw-10-black-chelsea-boot',
    },
  },
  {
    id: 'cal-9',
    label: 'Navy Linen Shirt + Navy Rain Shell + Navy Chinos + Stan Smith',
    tag: 'Monsoon commute',
    slots: {
      top: 'sh-04-navy-linen-shirt',
      outer: 'ow-05-black-rain-shell',
      bottom: 'bt-06-navy-relaxed-chino',
      shoes: 'fw-05-adidas-stan-smith',
    },
  },
  {
    id: 'cal-10',
    label: 'Rust Knit Polo + Raw Indigo Denim + Birkenstock Boston',
    tag: 'Weekend relaxed',
    slots: {
      top: 'tp-06-rust-knit-polo',
      bottom: 'bt-07-raw-indigo-denim',
      shoes: 'fw-08-birkenstock-boston-taupe',
    },
  },
];
