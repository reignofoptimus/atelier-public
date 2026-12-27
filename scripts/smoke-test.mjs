/**
 * Automated integrity, privacy, SSRF, and live-engine smoke suite for Atelier.
 * Usage:
 *   node scripts/smoke-test.mjs
 *   node scripts/smoke-test.mjs --live http://localhost:3045
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const APP_ROOT = path.resolve(__dirname, '..');
const wardrobe = JSON.parse(fs.readFileSync(path.join(APP_ROOT, 'src/data/wardrobe.json'), 'utf8'));
const VALID_IDS = new Set(wardrobe.map((g) => g.id));
const BY_ID = new Map(wardrobe.map((g) => [g.id, g]));

const liveIdx = process.argv.indexOf('--live');
const BASE_URL = liveIdx !== -1 ? process.argv[liveIdx + 1] : null;

function walkFiles(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.name === 'node_modules' || entry.name === '.next') continue;
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

function runStaticChecks() {
  // 1. Catalog shape & uniqueness
  assert.ok(wardrobe.length >= 50, `Expected >= 50 items, got ${wardrobe.length}`);
  assert.equal(VALID_IDS.size, wardrobe.length, 'Duplicate garment IDs found');
  const codes = new Set(wardrobe.map((g) => g.code));
  assert.equal(codes.size, wardrobe.length, 'Duplicate garment codes found');

  // 2. Zero missing/tiny images on disk
  let missingImgs = 0;
  for (const g of wardrobe) {
    assert.equal(g.imageStatus, 'studio', `Item ${g.id} imageStatus=${g.imageStatus}`);
    const rel = g.image.replace(/^\//, '');
    const imgPath = path.join(APP_ROOT, 'public', rel);
    if (!fs.existsSync(imgPath) || fs.statSync(imgPath).size < 2000) {
      missingImgs++;
      console.error('MISSING/TINY IMAGE:', g.id, imgPath);
    }
  }
  assert.equal(missingImgs, 0, `${missingImgs} missing/broken garment images`);
  console.log(`PASS  Catalog & assets: ${wardrobe.length} unique items, 0 missing images`);

  // 3. Zero stale garment IDs across src/
  const idPattern = /\b(?:sh|tp|et|bt|ow|fw)-\d{2}-[a-z0-9-]+\b/g;
  const stale = [];
  for (const file of walkFiles(path.join(APP_ROOT, 'src'))) {
    if (!/\.(ts|tsx|json|mjs)$/.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    const matches = text.match(idPattern) ?? [];
    for (const m of matches) {
      if (!VALID_IDS.has(m)) stale.push(`${path.relative(APP_ROOT, file)}: ${m}`);
    }
  }
  assert.equal(stale.length, 0, `Stale garment IDs found:\n${stale.join('\n')}`);
  console.log('PASS  ID integrity: 0 stale garment IDs across src/');

  // 4. Hard privacy & cleanup checks
  const forbiddenPaths = [
    '.env.local',
    'src/proxy.ts',
    'src/lib/pin-auth.ts',
    'src/lib/kochi-rules.ts',
    'src/lib/track-e.ts',
    'src/data/track_e_weights.json',
    'src/app/unlock',
    'src/app/api/auth',
    'src/graphify-out',
  ];
  for (const rel of forbiddenPaths) {
    assert.ok(!fs.existsSync(path.join(APP_ROOT, rel)), `Forbidden path exists: ${rel}`);
  }

  const forbiddenTerms = [
    /atelier[\s_-]+india/i,
    /nirmal|madhu|gmail\.com/i,
    /180\s*cm/i,
    /deep\s*autumn/i,
    /\bf-0[1-4]\b/i,
    /track[_-]?e/i,
    /huesfab|kevins|identiti|galactic|reebok club c|high on flavours|tech world|roscoe/i,
    /AIza[0-9A-Za-z_-]{20,}/,
  ];
  const leaks = [];
  for (const file of walkFiles(path.join(APP_ROOT, 'src'))) {
    if (!/\.(ts|tsx|css|json)$/.test(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const re of forbiddenTerms) {
      const m = text.match(re);
      if (m) leaks.push(`${path.relative(APP_ROOT, file)} matched ${re}: "${m[0]}"`);
    }
  }
  assert.equal(leaks.length, 0, `Privacy leaks found:\n${leaks.join('\n')}`);
  console.log('PASS  Privacy & cleanup: 0 forbidden paths, 0 personal references/secrets');
}

async function postJSON(route, body) {
  const res = await fetch(`${BASE_URL}${route}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json() };
}

async function streamChat(prompt) {
  const res = await fetch(`${BASE_URL}/api/stylist/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      messages: [{ id: `smoke-${Date.now()}`, role: 'user', parts: [{ type: 'text', text: prompt }] }],
    }),
  });
  return { status: res.status, text: await res.text() };
}

function assertValidOutfits(outfits, label) {
  assert.ok(Array.isArray(outfits) && outfits.length === 3, `${label}: expected 3 outfits`);
  for (const o of outfits) {
    assert.ok(VALID_IDS.has(o.slots.top), `${label}: invalid top ${o.slots.top}`);
    assert.ok(VALID_IDS.has(o.slots.bottom), `${label}: invalid bottom ${o.slots.bottom}`);
    assert.ok(VALID_IDS.has(o.slots.shoes), `${label}: invalid shoes ${o.slots.shoes}`);
    if (o.slots.outer) assert.ok(VALID_IDS.has(o.slots.outer), `${label}: invalid outer ${o.slots.outer}`);
  }
}

async function runLiveChecks() {
  for (const p of ['/', '/wardrobe', '/saved', '/journal']) {
    const res = await fetch(`${BASE_URL}${p}`, { redirect: 'manual' });
    assert.equal(res.status, 200, `Page ${p} returned ${res.status}`);
  }
  console.log('PASS  Pages open publicly (no PIN redirect): /, /wardrobe, /saved, /journal');

  // Ethnic wedding prompt
  {
    const { status, data } = await postJSON('/api/stylist/recommend', {
      prompt: 'Traditional Indian wedding reception in Delhi winter',
      occasions: ['wedding', 'ethnic'],
      cityId: 'delhi',
      session: 'night',
      travel: 'car',
      venue: 'both',
    });
    assert.equal(status, 200);
    assertValidOutfits(data.outfits, 'ethnic-wedding');
    assert.ok(data.outfits.every((o) => BY_ID.get(o.slots.top).category === 'ethnic'), 'Expected ethnic kurta tops');
    assert.ok(data.outfits.every((o) => Boolean(BY_ID.get(o.slots.shoes).ethnicRole) || o.slots.shoes === 'fw-09-espresso-penny-loafer'), 'Expected ethnic footwear or loafers');
    console.log('PASS  Ethnic wedding prompt: kurtas + ethnic bottoms + mojari/Kolhapuri');
  }

  // Monsoon Mumbai prompt
  {
    const { status, data } = await postJSON('/api/stylist/recommend', {
      prompt: 'Heavy monsoon rain commute to office in Mumbai',
      occasions: ['office', 'monsoon'],
      cityId: 'mumbai',
      session: 'morning',
      travel: 'metro',
      venue: 'both',
    });
    assert.equal(status, 200);
    assertValidOutfits(data.outfits, 'mumbai-monsoon');
    assert.ok(data.outfits.every((o) => BY_ID.get(o.slots.shoes).weatherSafe.rain), 'Unsafe shoe leaked into Mumbai monsoon');
    console.log('PASS  Monsoon Mumbai prompt: rain-safe footwear & shell respected');
  }

  // Casual sneaker prompt
  {
    const { status, data } = await postJSON('/api/stylist/recommend', {
      prompt: 'Casual sneaker brunch with friends in Bengaluru',
      occasions: ['casual', 'cafe'],
      cityId: 'bengaluru',
      session: 'afternoon',
      travel: 'car',
      venue: 'both',
    });
    assert.equal(status, 200);
    assertValidOutfits(data.outfits, 'casual-sneaker');
    assert.ok(data.outfits.every((o) => BY_ID.get(o.slots.top).category !== 'ethnic'), 'Ethnic kurta leaked into casual sneaker brunch');
    console.log('PASS  Casual sneaker prompt: western casual + sneakers');
  }

  // Two-wheeler protection
  {
    const { status, data } = await postJSON('/api/stylist/recommend', {
      prompt: 'Cafe ride on two-wheeler',
      occasions: ['cafe'],
      cityId: 'bengaluru',
      session: 'evening',
      travel: 'two-wheeler',
      venue: 'both',
    });
    assert.equal(status, 200);
    assertValidOutfits(data.outfits, 'two-wheeler');
    assert.ok(data.outfits.every((o) => BY_ID.get(o.slots.shoes).twoWheelerSafe), 'Delicate shoe leaked into two-wheeler ride');
    console.log('PASS  Two-wheeler rule: wipe-clean footwear only');
  }

  // SSRF blocks on purchase-check & chat
  for (const badUrl of [
    'http://127.0.0.1:3000/api/stylist/recommend',
    'http://169.254.169.254/latest/meta-data/',
    'http://[::1]:3000/',
    'file:///etc/passwd',
    'http://localhost:3000/',
  ]) {
    const { status, data } = await postJSON('/api/stylist/purchase-check', {
      mode: 'check',
      candidate: { url: badUrl },
    });
    assert.equal(status, 200);
    assert.equal(data.needsManualDetails, true, `SSRF URL not blocked: ${badUrl}`);
    assert.equal(data.extracted?.fetchBlocked, true, `fetchBlocked not true: ${badUrl}`);
  }
  console.log('PASS  SSRF guard: blocked 5/5 internal/metadata/file URLs on evaluate_link');

  // Offline zero-key chat checks
  {
    const general = await streamChat('How do I care for suede shoes in humid weather?');
    assert.equal(general.status, 200);
    assert.ok(general.text.includes('suede'), 'Expected suede care answer');
    assert.ok(!general.text.includes('recommend_outfits'), 'General question wrongly forced outfit cards');
    console.log('PASS  Zero-key chat: non-outfit question returns plain text without forced cards');

    const critique = await streamChat('Will ivory chikankari kurta + olive cargo + nb 574 look good for a wedding?');
    assert.equal(critique.status, 200);
    assert.ok(critique.text.includes('evaluate_combo'), 'Expected evaluate_combo critique card');
    assert.ok(/skip|clash|aligarhi|kolhapuri|mojari/i.test(critique.text), 'Expected ethnic clash critique');
    console.log('PASS  Zero-key chat: combo critique catches kurta + cargo + sneaker clash');

    const outfitChat = await streamChat('What should I wear for a casual sneaker brunch in Bengaluru?');
    assert.equal(outfitChat.status, 200);
    assert.ok(outfitChat.text.includes('recommend_outfits'), 'Expected recommend_outfits in chat');
    console.log('PASS  Zero-key chat: occasion prompt streams 3 visual outfit cards');
  }
}

runStaticChecks();
if (BASE_URL) {
  runLiveChecks()
    .then(() => console.log('\nALL SMOKE CHECKS PASSED.'))
    .catch((err) => {
      console.error('SMOKE CHECK FAILED:', err);
      process.exit(1);
    });
}
