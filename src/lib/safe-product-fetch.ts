import dns from 'node:dns/promises';
import net from 'node:net';

export interface ExtractedProduct {
  sourceUrl: string;
  title?: string;
  brand?: string;
  description?: string;
  priceInr?: number;
  image?: string;
  fetchBlocked: boolean;
  fetchMessage?: string;
}

const MAX_BYTES = 1024 * 1024; // 1 MB hard cap
const TIMEOUT_MS = 5000;

export function isBlockedIP(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }
  if (net.isIPv6(ip)) {
    const n = ip.toLowerCase();
    // Handle IPv4-mapped IPv6 like ::ffff:127.0.0.1
    if (n.startsWith('::ffff:')) {
      const v4 = n.slice(7);
      if (net.isIPv4(v4)) return isBlockedIP(v4);
    }
    if (
      n === '::' ||
      n === '::1' ||
      n.startsWith('fc') ||
      n.startsWith('fd') ||
      n.startsWith('fe8') ||
      n.startsWith('fe9') ||
      n.startsWith('fea') ||
      n.startsWith('feb')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

export function validateExternalUrl(rawUrl: string): { ok: true; url: URL } | { ok: false; error: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { ok: false, error: 'Please paste a valid http:// or https:// product link.' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only http:// and https:// links are allowed.' };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Links with embedded credentials are blocked.' };
  }
  const host = parsed.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return { ok: false, error: 'Internal or localhost links are blocked.' };
  }
  if (net.isIP(host) && isBlockedIP(host)) {
    return { ok: false, error: 'Private or internal IP addresses are blocked.' };
  }
  return { ok: true, url: parsed };
}

function decodeHtml(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMeta(html: string, key: string): string | undefined {
  const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]+content=["']([^"']+)["']`, 'i');
  const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${key}["']`, 'i');
  const match = html.match(re1) ?? html.match(re2);
  return match?.[1] ? decodeHtml(match[1]) : undefined;
}

function parsePrice(val: unknown): number | undefined {
  if (typeof val === 'number' && val > 0 && val < 500000) return Math.round(val);
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.]/g, '');
    const num = Number(cleaned);
    if (Number.isFinite(num) && num > 0 && num < 500000) return Math.round(num);
  }
  return undefined;
}

function readJsonLdProduct(html: string): { title?: string; brand?: string; description?: string; priceInr?: number; image?: string } {
  const blocks = html.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi);
  for (const m of blocks) {
    try {
      const parsed = JSON.parse(m[1].trim());
      const items = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.['@graph'])
        ? parsed['@graph']
        : [parsed];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const type = Array.isArray(item['@type']) ? item['@type'].join(' ') : String(item['@type'] ?? '');
        if (!/Product/i.test(type)) continue;
        const offers = Array.isArray(item.offers) ? item.offers[0] : item.offers;
        const img = Array.isArray(item.image) ? item.image[0] : item.image;
        const brandVal = typeof item.brand === 'string' ? item.brand : item.brand?.name;
        return {
          title: typeof item.name === 'string' ? decodeHtml(item.name) : undefined,
          brand: typeof brandVal === 'string' ? decodeHtml(brandVal) : undefined,
          description: typeof item.description === 'string' ? decodeHtml(item.description).slice(0, 320) : undefined,
          priceInr: parsePrice(offers?.price ?? offers?.lowPrice),
          image: typeof img === 'string' ? img : undefined,
        };
      }
    } catch {
      continue;
    }
  }
  return {};
}

export async function safeFetchProductMetadata(rawUrl: string): Promise<ExtractedProduct> {
  const check = validateExternalUrl(rawUrl);
  if (!check.ok) {
    return {
      sourceUrl: rawUrl,
      fetchBlocked: true,
      fetchMessage: check.error,
    };
  }

  const parsed = check.url;
  // DNS resolve check before outbound request (blocks DNS names pointing to private/metadata IPs)
  try {
    const records = await dns.lookup(parsed.hostname, { all: true });
    if (!records.length || records.some((r) => isBlockedIP(r.address))) {
      return {
        sourceUrl: parsed.toString(),
        fetchBlocked: true,
        fetchMessage: 'Blocked non-public destination address.',
      };
    }
  } catch {
    return {
      sourceUrl: parsed.toString(),
      fetchBlocked: true,
      fetchMessage: 'Could not resolve that store link. Enter item details manually below.',
    };
  }

  try {
    const res = await fetch(parsed.toString(), {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: 'error',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; Atelier/1.0)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });

    if (!res.ok) {
      return {
        sourceUrl: parsed.toString(),
        fetchBlocked: true,
        fetchMessage: `Store returned HTTP ${res.status} (bot protection or redirect). Paste the title/color/fabric below instead.`,
      };
    }

    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('text/html') && !ct.includes('application/xhtml+xml')) {
      return {
        sourceUrl: parsed.toString(),
        fetchBlocked: true,
        fetchMessage: 'Link did not return a product webpage. Enter details manually below.',
      };
    }

    // Stream-bounded read (1 MB max)
    const reader = res.body?.getReader();
    let html = '';
    if (reader) {
      const decoder = new TextDecoder();
      let bytes = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > MAX_BYTES) {
          await reader.cancel();
          break;
        }
        html += decoder.decode(value, { stream: true });
      }
    } else {
      html = (await res.text()).slice(0, MAX_BYTES);
    }

    const ld = readJsonLdProduct(html);
    const ogTitle = extractMeta(html, 'og:title');
    const htmlTitle = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
    const title = ld.title ?? ogTitle ?? (htmlTitle ? decodeHtml(htmlTitle) : undefined);
    const description = ld.description ?? extractMeta(html, 'og:description') ?? extractMeta(html, 'description');
    const rawImg = ld.image ?? extractMeta(html, 'og:image');
    let image: string | undefined;
    if (rawImg) {
      try {
        image = new URL(rawImg, parsed.toString()).toString();
      } catch {
        image = undefined;
      }
    }
    const priceInr =
      ld.priceInr ??
      parsePrice(extractMeta(html, 'product:price:amount')) ??
      parsePrice(html.match(/₹\s?([\d,]{3,6})/)?.[1]);

    if (!title || /access denied|captcha|robot|attention required/i.test(title)) {
      return {
        sourceUrl: parsed.toString(),
        fetchBlocked: true,
        fetchMessage: 'This store blocked automated previewing. Just type the item title, color, and fabric below.',
      };
    }

    return {
      sourceUrl: parsed.toString(),
      title: title.slice(0, 140),
      brand: ld.brand,
      description,
      priceInr,
      image,
      fetchBlocked: false,
    };
  } catch {
    return {
      sourceUrl: parsed.toString(),
      fetchBlocked: true,
      fetchMessage: 'Store redirected or timed out. Paste the title, color, and fabric manually below.',
    };
  }
}
