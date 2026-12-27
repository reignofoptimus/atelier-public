import type { Garment } from '@/types/wardrobe';

export interface ResolvedGarmentMatch {
  query: string;
  match?: Garment;
  ambiguous?: Garment[];
  confidence: number;
}

export const GARMENT_ALIASES: Record<string, string[]> = {
  'sh-01-ecru-linen-shirt': ['ecru linen', 'ecru shirt', 'off white linen', 'cream linen shirt'],
  'sh-02-sage-linen-shirt': ['sage linen', 'sage shirt', 'green linen shirt'],
  'sh-03-sky-linen-shirt': ['sky blue linen', 'sky linen', 'light blue linen', 'blue linen shirt'],
  'sh-04-navy-linen-shirt': ['navy linen', 'navy linen shirt'],
  'sh-05-white-oxford-shirt': ['white oxford', 'oxford shirt', 'white button down', 'white dress shirt'],
  'sh-06-olive-mandarin-shirt': ['olive mandarin', 'green mandarin', 'olive band collar'],
  'sh-07-burgundy-mandarin-shirt': ['burgundy mandarin', 'burgundy shirt', 'maroon shirt', 'wine shirt'],
  'sh-08-cream-cuban-shirt': ['cream cuban', 'cream camp', 'resort shirt cream', 'camp collar cream'],
  'sh-09-black-cuban-shirt': ['black camp', 'black cuban', 'black short sleeve shirt'],
  'sh-10-striped-poplin-shirt': ['striped poplin', 'striped shirt', 'blue stripe shirt'],
  'sh-11-checked-overshirt': ['checked overshirt', 'flannel overshirt', 'charcoal check'],
  'sh-12-black-formal-poplin': ['black formal', 'black poplin', 'black dress shirt'],
  'sh-13-chambray-shirt': ['chambray', 'indigo chambray', 'denim shirt'],
  'tp-01-charcoal-heavy-tee': ['charcoal tee', 'grey oversized tee', 'charcoal heavyweight'],
  'tp-02-bone-heavy-tee': ['bone tee', 'white oversized tee', 'cream tee', 'off white tee'],
  'tp-03-olive-washed-tee': ['olive tee', 'washed olive tee', 'green tee'],
  'tp-04-cream-knit-polo': ['cream knit polo', 'beige knit polo', 'cream polo', 'ribbed polo'],
  'tp-05-espresso-knit-polo': ['espresso polo', 'brown knit polo', 'brown polo'],
  'tp-06-rust-knit-polo': ['rust polo', 'terracotta polo', 'rust knit polo'],
  'tp-07-navy-pique-polo': ['navy polo', 'navy pique', 'lacoste polo'],
  'tp-08-forest-pique-polo': ['forest polo', 'emerald polo', 'green pique polo'],
  'tp-09-ecru-waffle-henley': ['waffle henley', 'henley', 'ecru henley'],
  'et-01-ivory-chikankari-kurta': ['ivory chikankari', 'white chikankari', 'chikankari kurta', 'lucknowi kurta'],
  'et-02-sage-chikankari-kurta': ['sage chikankari', 'sage kurta', 'green chikankari'],
  'et-03-rust-silk-kurta': ['rust kurta', 'rust silk kurta', 'festive rust kurta'],
  'et-04-navy-raw-silk-kurta': ['navy kurta', 'navy silk kurta', 'raw silk kurta'],
  'et-05-ecru-short-linen-kurta': ['short kurta', 'short linen kurta', 'ecru kurta'],
  'et-06-navy-nehru-jacket': ['navy nehru', 'navy bundi', 'navy modi jacket'],
  'et-07-ivory-bandhgala-jacket': ['ivory bandhgala', 'cream bandhgala', 'jodhpuri'],
  'et-08-emerald-nehru-jacket': ['bottle green nehru', 'emerald nehru', 'green nehru', 'green bundi'],
  'et-09-kasavu-mundu': ['kasavu', 'mundu', 'dhoti', 'white mundu'],
  'et-10-ivory-aligarhi-pajama': ['aligarhi', 'pajama', 'ethnic trouser', 'ivory pajama'],
  'bt-01-charcoal-pleated-trouser': ['charcoal trouser', 'charcoal pleated', 'wide charcoal', 'grey pleated'],
  'bt-02-taupe-pleated-trouser': ['taupe trouser', 'taupe pleated', 'beige pleated'],
  'bt-03-black-tailored-trouser': ['black tailored', 'black formal trouser', 'black trousers', 'black wool trouser'],
  'bt-04-stone-relaxed-chino': ['stone chino', 'beige chino', 'khaki chino'],
  'bt-05-olive-relaxed-chino': ['olive chino', 'green chino'],
  'bt-06-navy-relaxed-chino': ['navy chino', 'blue chino'],
  'bt-07-raw-indigo-denim': ['raw indigo', 'raw denim', 'indigo jeans', '501', 'dark jeans'],
  'bt-08-light-wash-baggy-denim': ['baggy denim', 'baggy jeans', 'light wash jeans', 'light blue jeans'],
  'bt-09-ecru-linen-drawstring': ['ecru linen pants', 'cream linen pants', 'beige linen trouser', 'linen drawstring'],
  'bt-10-navy-linen-drawstring': ['navy linen pants', 'navy drawstring'],
  'bt-11-olive-utility-cargo': ['cargo', 'olive cargo', 'utility cargo', 'cargo pants'],
  'ow-01-indigo-trucker-jacket': ['trucker', 'denim jacket', 'indigo jacket'],
  'ow-02-olive-harrington-jacket': ['harrington', 'olive bomber', 'olive jacket', 'bomber'],
  'ow-03-navy-unstructured-blazer': ['navy blazer', 'unstructured blazer', 'linen blazer', 'blazer'],
  'ow-04-tan-suede-overshirt': ['suede overshirt', 'tan overshirt', 'brown overshirt'],
  'ow-05-black-rain-shell': ['rain shell', 'rain jacket', 'raincoat', 'black shell'],
  'fw-01-nike-af1-white': ['af1', 'air force', 'air force 1', 'white nike'],
  'fw-02-nike-dunk-low-panda': ['dunk', 'dunk low', 'panda dunk', 'panda'],
  'fw-03-nike-killshot-2': ['killshot', 'killshot 2'],
  'fw-04-adidas-samba-og': ['samba', 'samba og', 'adidas samba'],
  'fw-05-adidas-stan-smith': ['stan smith', 'adidas stan'],
  'fw-06-nb-574-grey': ['574', 'nb 574', 'new balance', 'grey nb'],
  'fw-07-puma-palermo-green': ['palermo', 'puma palermo', 'green puma'],
  'fw-08-birkenstock-boston-taupe': ['birkenstock', 'boston', 'clog', 'taupe clog'],
  'fw-09-espresso-penny-loafer': ['loafer', 'loafers', 'penny loafer', 'espresso loafer', 'brown loafer'],
  'fw-10-black-chelsea-boot': ['chelsea', 'chelsea boot', 'chelsea boots', 'black boot'],
  'fw-11-tan-kolhapuri-chappal': ['kolhapuri', 'chappal', 'tan chappal', 'leather sandal'],
  'fw-12-ivory-leather-mojari': ['mojari', 'jutti', 'jooti', 'ivory mojari'],
};

function tokenize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

export function resolveGarmentQuery(query: string, garments: Garment[]): ResolvedGarmentMatch {
  const q = query.trim().toLowerCase();
  if (!q) return { query, confidence: 0 };

  const exact = garments.find(
    (g) => g.id.toLowerCase() === q || g.code.toLowerCase() === q || g.name.toLowerCase() === q
  );
  if (exact) return { query, match: exact, confidence: 1 };

  const qTokens = new Set(tokenize(q));
  const scored = garments.map((g) => {
    const aliases = GARMENT_ALIASES[g.id] ?? [];
    let score = 0;

    for (const a of aliases) {
      if (q === a) score = Math.max(score, 0.98);
      else if (q.includes(a)) score = Math.max(score, 0.89);
      else if (a.includes(q) && q.length >= 4) score = Math.max(score, 0.72);
    }

    const nameTokens = tokenize(`${g.name} ${g.brand} ${g.colorFamily} ${g.fabric} ${g.fit} ${g.category}`);
    let hits = 0;
    for (const t of qTokens) {
      if (nameTokens.includes(t)) hits += 1;
      else if ((t === 'maroon' || t === 'wine') && g.colorFamily === 'burgundy') hits += 1;
      else if (t === 'grey' || t === 'gray') {
        if (g.colorFamily === 'charcoal') hits += 1;
      } else if (t === 'ivory' || t === 'offwhite') {
        if (g.colorFamily === 'cream' || g.colorFamily === 'white') hits += 0.8;
      } else if (t === 'sneaker' || t === 'sneakers' || t === 'shoes') {
        if (g.slot === 'shoes') hits += 0.5;
      } else if ((t === 'pant' || t === 'pants' || t === 'trouser' || t === 'trousers') && g.slot === 'bottom') {
        hits += 0.5;
      }
    }
    if (qTokens.size > 0) {
      score = Math.max(score, (hits / qTokens.size) * 0.82);
    }
    return { g, score };
  });

  scored.sort((a, b) => b.score - a.score);
  const top = scored[0];
  if (!top || top.score < 0.42) return { query, confidence: 0 };

  const runnerUps = scored.filter((s) => s.score >= top.score - 0.1 && s.score >= 0.48).slice(0, 4);
  if (runnerUps.length > 1 && top.score < 0.86) {
    return {
      query,
      ambiguous: runnerUps.map((r) => r.g),
      confidence: Number(top.score.toFixed(2)),
    };
  }

  return { query, match: top.g, confidence: Number(top.score.toFixed(2)) };
}

export function resolveMultipleGarments(queries: string[], garments: Garment[]): ResolvedGarmentMatch[] {
  return queries.map((q) => resolveGarmentQuery(q, garments));
}
