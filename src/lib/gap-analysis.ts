import { DEFAULT_STYLE_PROFILE, getUndertoneFit } from '@/lib/india-style-rules';
import { colorScore } from '@/lib/stylist';
import type { ColorFamily, Garment, Slot } from '@/types/wardrobe';
import type { GapRecommendation, PurchaseCandidate, PurchaseVerdict, SkinUndertone } from '@/types/stylist';

interface CandidateArchetype {
  id: string;
  title: string;
  slot: Slot;
  category: Garment['category'];
  colorFamily: ColorFamily;
  fabric: string;
  formality: 1 | 2 | 3 | 4 | 5;
  rainSafe: boolean;
  twoWheelerSafe: boolean;
  why: string;
}

const ARCHETYPES: CandidateArchetype[] = [
  {
    id: 'gap-navy-bandhgala-shirt',
    title: 'White Crisp Tuxedo / Wing-Collar Dress Shirt',
    slot: 'top',
    category: 'shirts',
    colorFamily: 'white',
    fabric: 'cotton poplin',
    formality: 5,
    rainSafe: true,
    twoWheelerSafe: false,
    why: 'Elevates the black tailored trousers and unstructured navy blazer for formal receptions and black-tie weddings.',
  },
  {
    id: 'gap-beige-corduroy-overshirt',
    title: 'Sand Textured Overshirt (Winter Layer)',
    slot: 'outer',
    category: 'outerwear',
    colorFamily: 'beige',
    fabric: 'cotton twill',
    formality: 3,
    rainSafe: true,
    twoWheelerSafe: true,
    why: 'Adds a light mid-tone outer layer between dark outerwear (indigo trucker, navy blazer, black rain shell).',
  },
  {
    id: 'gap-grey-sweatshirt',
    title: 'Heather Grey Loopback Crewneck Sweatshirt',
    slot: 'top',
    category: 'tshirts',
    colorFamily: 'charcoal',
    fabric: 'french terry cotton',
    formality: 1,
    rainSafe: true,
    twoWheelerSafe: true,
    why: 'Fills Delhi winter and Bengaluru evening layering gaps over oxford shirts or under the olive Harrington.',
  },
  {
    id: 'gap-suede-derby',
    title: 'Tan Rubber-Sole Derby Shoes',
    slot: 'shoes',
    category: 'shoes',
    colorFamily: 'brown',
    fabric: 'treated leather',
    formality: 4,
    rainSafe: true,
    twoWheelerSafe: true,
    why: 'Handles monsoon office days and long standing receptions with more support than loafers or Kolhapuris.',
  },
  {
    id: 'gap-charcoal-linen-trouser',
    title: 'Charcoal Cropped Linen Trousers',
    slot: 'bottom',
    category: 'bottoms',
    colorFamily: 'charcoal',
    fabric: 'linen blend',
    formality: 3,
    rainSafe: true,
    twoWheelerSafe: true,
    why: 'Dark breathable alternative to ecru linen drawstring trousers for humid coastal summers.',
  },
  {
    id: 'gap-birkenstock-arizona',
    title: 'Dark Brown Waterproof/EVA Sandals',
    slot: 'shoes',
    category: 'shoes',
    colorFamily: 'brown',
    fabric: 'eva rubber',
    formality: 1,
    rainSafe: true,
    twoWheelerSafe: true,
    why: 'Protects suede Birkenstock Bostons and Kolhapuris during Mumbai and Kochi monsoon errands.',
  },
];

function countPartners(a: CandidateArchetype, active: Garment[]): { count: number; pairWithIds: string[] } {
  const compatible = active
    .filter((g) => {
      if (g.slot === a.slot || g.slot === 'outer') return false;
      if (g.category === 'ethnic') return false;
      const cScore = colorScore(a.colorFamily, g.colorFamily);
      const fDiff = Math.abs(a.formality - g.formality);
      return cScore >= 82 && fDiff <= 2;
    })
    .sort((x, y) => colorScore(a.colorFamily, y.colorFamily) - colorScore(a.colorFamily, x.colorFamily));

  const topsCount = a.slot === 'top' ? 1 : compatible.filter((g) => g.slot === 'top').length;
  const bottomsCount = a.slot === 'bottom' ? 1 : compatible.filter((g) => g.slot === 'bottom').length;
  const shoesCount = a.slot === 'shoes' ? 1 : Math.max(1, compatible.filter((g) => g.slot === 'shoes').length);
  const multiplier = Math.min(24, Math.max(compatible.length, topsCount * Math.min(bottomsCount, 5) * Math.min(shoesCount, 2)));

  return {
    count: multiplier,
    pairWithIds: compatible.slice(0, 4).map((g) => g.id),
  };
}

export function runGapAnalysis(allGarments: Garment[]): GapRecommendation[] {
  const active = allGarments.filter((g) => g.status !== 'archived');
  return ARCHETYPES.map((arch) => {
    const { count, pairWithIds } = countPartners(arch, active);
    const hasClose = active.some(
      (g) => g.slot === arch.slot && g.colorFamily === arch.colorFamily && Math.abs(g.formality - arch.formality) === 0
    );
    return {
      ...arch,
      priority: (hasClose ? 'medium' : count >= 14 ? 'high' : 'medium') as GapRecommendation['priority'],
      newOutfitsUnlocked: hasClose ? Math.max(4, Math.round(count * 0.5)) : count,
      pairWithIds,
    };
  })
    .sort((a, b) => b.newOutfitsUnlocked - a.newOutfitsUnlocked)
    .slice(0, 5);
}

function inferColorFamily(text: string): ColorFamily {
  const t = text.toLowerCase();
  if (/rust|terracotta|copper/.test(t)) return 'rust';
  if (/maroon|burgundy|wine|oxblood|plum/.test(t)) return 'burgundy';
  if (/emerald|bottle green|forest/.test(t)) return 'emerald';
  if (/sage|mint/.test(t)) return 'sage';
  if (/olive|moss|army/.test(t)) return 'olive';
  if (/espresso|chocolate|brown|tan|camel|coffee|mocha/.test(t)) return 'brown';
  if (/cream|ecru|ivory|off.?white/.test(t)) return 'cream';
  if (/beige|sand|stone|oat|taupe|khaki/.test(t)) return 'beige';
  if (/white/.test(t)) return 'white';
  if (/navy|midnight/.test(t)) return 'navy';
  if (/charcoal|grey|gray|slate/.test(t)) return 'charcoal';
  if (/blue|denim|indigo|sky/.test(t)) return 'blue';
  if (/black|jet|noir/.test(t)) return 'black';
  return 'beige';
}

function inferSlot(text: string, explicit?: Slot): Slot {
  if (explicit) return explicit;
  const t = text.toLowerCase();
  if (/shoe|sneaker|loafer|boot|derby|oxford|sandal|chappal|mojari|jutti|clog/.test(t)) return 'shoes';
  if (/trouser|pant|jean|chino|cargo|mundu|dhoti|pajama|bottom/.test(t)) return 'bottom';
  if (/jacket|overshirt|blazer|nehru|bandhgala|bundi|shell|coat|cardigan/.test(t)) return 'outer';
  return 'top';
}

export function evaluatePurchaseLocal(
  candidate: PurchaseCandidate,
  allGarments: Garment[],
  undertone: SkinUndertone = DEFAULT_STYLE_PROFILE.undertone
): PurchaseVerdict {
  const active = allGarments.filter((g) => g.status !== 'archived');
  const combined = `${candidate.title ?? ''} ${candidate.color ?? ''} ${candidate.fabric ?? ''} ${candidate.notes ?? ''}`.toLowerCase();

  const color = inferColorFamily(candidate.color || candidate.title || combined);
  const slot = inferSlot(combined, candidate.slot);
  const isRainSafe =
    !/suede|nubuck|velvet|linen|cork/.test(combined) ||
    /waterproof|water.?resistant|rubber|eva|polyurethane/.test(combined);
  const isBreathable = /linen|chanderi|pique|handloom|chambray|breathable/.test(combined);
  const isHeavy = /wool|fleece|velvet|corduroy|puffer|heavy denim/.test(combined);
  const isEthnic = /kurta|nehru|bandhgala|mojari|kolhapuri|mundu|dhoti|chikankari/.test(combined);

  const duplicates = active.filter((g) => {
    if (g.slot !== slot || g.colorFamily !== color) return false;
    if (slot === 'shoes') {
      const kindMatch = combined.match(/loafer|boot|sneaker|kolhapuri|mojari|clog|derby/);
      if (kindMatch) return g.name.toLowerCase().includes(kindMatch[0]);
    }
    if (isEthnic && g.category !== 'ethnic') return false;
    if (!isEthnic && g.category === 'ethnic') return false;
    return true;
  });

  const pairings = active
    .filter((g) => {
      if (g.slot === slot || g.slot === 'outer') return false;
      if (isEthnic && g.category !== 'ethnic' && !g.fabric.includes('linen')) return false;
      if (!isEthnic && g.category === 'ethnic') return false;
      return colorScore(color, g.colorFamily) >= 84;
    })
    .sort((a, b) => colorScore(color, b.colorFamily) - colorScore(color, a.colorFamily));

  let score = 66;
  const reasons: string[] = [];
  const cautions: string[] = [];

  if (isBreathable) {
    score += 12;
    reasons.push('Breathable fabric works across humid coastal cities and hot summers.');
  }
  if (isRainSafe && slot === 'shoes') {
    score += 10;
    reasons.push('Monsoon-safe construction holds up in Mumbai and Kochi rain.');
  } else if (!isRainSafe && slot === 'shoes') {
    score -= 10;
    cautions.push('Dry-season only — keep clear of monsoon downpours and puddles.');
  }
  if (isHeavy) {
    score -= 12;
    cautions.push('Heavy fabric — best suited to Delhi winters, AC interiors, or evening wear.');
  }
  if (getUndertoneFit(color, undertone) === 'power') {
    score += 8;
    reasons.push(`${color} complements your ${undertone} undertone.`);
  }
  if (duplicates.length > 0) {
    score -= 26;
    cautions.push(`Overlaps closely with ${duplicates.slice(0, 2).map((d) => `${d.name} (${d.code})`).join(', ')}.`);
  }
  if (pairings.length >= 6) {
    score += 8;
    reasons.push(`Pairs cleanly with ${pairings.length} items already in the rack.`);
  }

  score = Math.max(18, Math.min(96, score));
  const verdict: PurchaseVerdict['verdict'] =
    score >= 76 ? 'buy' : score >= 52 ? 'maybe' : 'skip';

  const estLooks = Math.min(20, Math.max(2, Math.round(pairings.length * 0.75)));
  const cpw =
    candidate.priceInr && candidate.priceInr > 0
      ? `~₹${Math.round(candidate.priceInr / Math.max(10, estLooks * 2))} per wear (at ${Math.max(10, estLooks * 2)} wears/yr)`
      : undefined;

  return {
    verdict,
    score,
    headline:
      verdict === 'buy'
        ? 'Strong addition — fills a clear role.'
        : verdict === 'maybe'
        ? 'Solid pick, though you have close options.'
        : 'Skip — overlaps heavily with your current rack.',
    reasons: reasons.length ? reasons : ['Versatile neutral tone across multiple looks.'],
    cautions,
    duplicateMatches: duplicates.map((d) => `${d.name} (${d.code})`),
    climateVerdict: isHeavy
      ? 'Best for Delhi winter and AC venues rather than humid coastal days.'
      : isRainSafe
      ? 'Handles Indian monsoons and daily commutes comfortably.'
      : 'Dry-weather staple; avoid heavy monsoon puddles.',
    undertoneVerdict:
      getUndertoneFit(color, undertone) === 'power'
        ? `Strong match for a ${undertone} undertone.`
        : `Balanced neutral for a ${undertone} undertone.`,
    estimatedNewLooks: estLooks,
    costPerWearNote: cpw,
    pairWithIds: pairings.slice(0, 4).map((p) => p.id),
    engine: 'local',
  };
}
