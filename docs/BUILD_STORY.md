# Atelier — Engineering Build Story

A factual, end-to-end case study of designing and shipping **Atelier**, a gallery-minimal Indian men’s digital wardrobe and climate-aware styling studio built with Next.js 16, React 19, Tailwind CSS v4, TypeScript, and AI SDK v7.

---

## 1. Problem & Product Goal

Generic AI chatbots fail at everyday wardrobe styling in four predictable ways:

1. **Hallucinated inventory:** They suggest garments you do not own (e.g., recommending Chelsea boots or a linen overshirt absent from your closet).
2. **Climate blindness:** Advice ignores regional Indian conditions — coastal monsoon humidity (Kochi, Mumbai), mild layering evenings (Bengaluru), and extreme dry summers vs. crisp winters (Delhi).
3. **Polite fake praise:** Unconstrained LLMs flatter mismatched outfits (`"Great bold contrast!"`) instead of calling out formality crashes or heat traps honestly.
4. **Genre collisions:** Western styling rules routinely pair long ethnic kurtas with cargo pants or running sneakers because token similarity outweighs garment structure.

**Product goal:** Build an open, zero-login portfolio showcase that anyone can explore instantly on a 60-item Indian men’s catalog — combining honest deterministic styling rules, live multi-city weather, strict ID grounding, SSRF-safe link analysis, and optional Gemini Flash-Lite upgrades behind an ultra-minimal gallery UI.

---

## 2. Visual Design Evolution

Early digital wardrobe prototypes typically look like inventory spreadsheets: sidebars, stat counters, badge walls, card borders, and multi-column forms. Atelier deliberately stripped the UI down to gallery restraint:

- **Pure `#FFFFFF` gallery canvas & hairline structure:** No drop-shadow cards, no tinted panels, and no decorative chrome; garments float directly on white inside `3:4` frames (`aspect-[3/4] object-contain`).
- **Single typeface (`Geist`):** Weights `400`, `500`, and `600` via `next/font/google`, paired with `tabular-nums` for scores, codes, and wear logs.
- **Chat-first landing page:** Opening `/` presents one centered heading (`"Where are you going?"`) and a single rounded composer box — progressive disclosure keeps city, undertone, height, build, style focus, transport, and taste calibration tucked cleanly inside the slide-over Profile & Memory drawer.
- **Non-outfit restraint:** Casual messages (`"How do I care for suede shoes?"`, `"Hey"`, fabric comparisons) return clean plain text without forcing outfit grids.
- **Strict garment-only Search modal:** Clicking the top-right search icon (or pressing `Cmd/Ctrl+K`) opens a compact command palette exclusively for finding exact garments by code, name, brand, color, fit, or fabric.
- **Responsive chrome without footer clutter:** Desktop uses a single 56px sticky header (`Atelier`, `Studio`, `Wardrobe`, `Saved`, `Journal`, Search); mobile (`390×844`) swaps navigation to a clean bottom 4-column bar with zero horizontal overflow.

---

## 3. Asset Pipeline & Curated Catalog

Atelier ships with **60 curated Indian men’s pieces** (`src/data/wardrobe.json`), totaling **5.23 MB** across `public/garments/`:

| Category | Count | Highlights |
| --- | ---: | --- |
| Shirts (`SH-01`–`SH-13`) | 13 | Linen (ecru, sage, sky blue, navy), white Oxford, mandarin collar, camp collar, striped poplin, checked overshirt, black formal poplin, chambray |
| Tees & Polos (`TP-01`–`TP-09`) | 9 | Heavyweight oversized tees, ribbed/mercerized knit polos (cream, espresso, rust), pique polos, waffle henley |
| Ethnic & Festive (`ET-01`–`ET-10`) | 10 | Chikankari kurtas, cotton-silk & raw silk kurtas, short linen kurta, Nehru & Bandhgala jackets, white kasavu mundu, ivory aligarhi pajama |
| Bottoms (`BT-01`–`BT-11`) | 11 | Pleated wide trousers, tailored wool-blend trousers, relaxed chinos, raw indigo & washed black baggy denim, linen drawstring pants, utility cargos |
| Outerwear (`OW-01`–`OW-05`) | 5 | Denim trucker, Harrington, unstructured linen-cotton blazer, tan suede overshirt, matte black rain shell |
| Footwear (`FW-01`–`FW-12`) | 12 | Air Force 1, Dunk Low, Killshot 2, Samba OG, Stan Smith, NB 574, Puma Palermo, Birkenstock Boston, espresso penny loafers, Chelsea boots, Kolhapuri, festive mojari |

**Normalization pipeline (`scripts/sync_assets.py`):**
- Source URLs and brand attributions live in `scripts/sources.json` (Zara 16, Uniqlo 15, Nykaa Man 10, Tasva 5, Manyavar 3, Nike 2, Adidas 2, Clarks 1, Puma 1, Birkenstock 1, New Balance 1, Vastramay 1, Cove & Lane 1, StockX 1).
- Each downloaded image is EXIF-transposed, alpha-composited onto pure `#FFFFFF`, edge-lifted when near-white studio grey (`RGB >= 244`), resized with Lanczos resampling inside a padded `900×1200` canvas, and exported as an optimized JPEG (`quality=88`).
- Visual QA via Python-generated contact sheets caught **7 color/item mismatches** (e.g., wrong color-code suffixes on multi-colorway listings and a jacket thumbnail on a shirt SKU) plus 3 color-label discrepancies (`ET-06` taupe Nehru, `BT-08` washed black baggy denim, `OW-01` charcoal trucker) — all fixed before shipping.

---

## 4. Hybrid AI Architecture

Fine-tuning a model on a static wardrobe fails as soon as items enter laundry, get archived, or change across seasons. Atelier instead separates **grounding & hard constraints (deterministic TypeScript)** from **conversational fluency (optional Gemini Flash-Lite)**:

1. **Deterministic rules layer (`india-style-rules.ts`, `stylist.ts`, `combo-critique.ts`, `gap-analysis.ts`):**
   - 13-color harmony matrix (`COLOR_PAIR`), skin undertone affinity (`warm`, `warm-olive`, `neutral`, `cool`), formality spread checks, silhouette balance, pattern restraint, and ethnic genre cohesion (`evaluateEthnicCohesion`).
   - Multi-city climate engine (`weather.ts`) pulling hourly forecasts from Open-Meteo across Kochi, Bengaluru, Mumbai, and Delhi with a 30-minute in-memory cache and accurate 12-month seasonal fallbacks.
   - Two-wheeler commute protection holding back suede and delicate festive footwear automatically.
2. **Structured Zod tool layer (`src/lib/stylist-tools.ts`):**
   When `GEMINI_API_KEY` is configured, `streamText` calls 10 typed tools against the live catalog and browser state:
   - `get_city_weather`
   - `search_wardrobe`
   - `resolve_garments`
   - `recommend_outfits`
   - `evaluate_combo`
   - `score_outfit`
   - `evaluate_link`
   - `evaluate_purchase`
   - `run_gap_analysis`
   - `log_outfit_feedback`
3. **Zero-key local SSE fallback (`src/lib/local-chat-engine.ts`):**
   When `GEMINI_API_KEY` is unset (or upstream rate-limits / fails), `/api/stylist/chat` runs a local intent router returning valid **AI SDK v7 `UIMessageStream`** events via `createUIMessageStream` + `createUIMessageStreamResponse`. The React client (`useChat`) renders the exact same plain-text replies and structured tool cards (`tool-evaluate_combo`, `tool-evaluate_link`, `tool-evaluate_purchase`, `tool-recommend_outfits`) with zero branching on the frontend.
4. **Local memory & taste calibration:**
   Visitors adjust profile preferences, save durable notes, and run the 10-combo calibration quiz (`src/lib/calibration.ts`) spanning ethnic festive, South Indian kasavu, tailored office, tonal neutral, streetwear, monsoon commute, and sneakerhead looks. Color-pair and garment weight adjustments persist in `localStorage`.

---

## 5. Engineering & Safety Lessons

- **Caught ethnic leakage with live smoke tests:** The first live run of `smoke-test.mjs` failed with `"Ethnic kurta leaked into casual sneaker brunch"` because `et-05-ecru-short-linen-kurta` carried `brunch`/`casual` tags and skipped the long-kurta score penalty. Filtering `category === 'ethnic'` out of default pools when `!ethnicMode` (unless explicitly locked by the user) eliminated genre leakage cleanly.
- **ID-integrity enforcement:** Hand-written aliases, calibration presets, and knowledge examples easily drift out of sync with `wardrobe.json`. A regex scanner in `scripts/smoke-test.mjs` validates every `sh-/tp-/et-/bt-/ow-/fw-` ID across `src/`, guaranteeing `0` stale references.
- **Preserving deterministic safety cautions under LLM prose:** In `/api/stylist/purchase-check`, AI-generated critiques are merged using `new Set([...baseVerdict.cautions, ...(aiRes.data.cautions ?? [])])`, preventing an optimistic LLM rewrite from dropping deterministic monsoon, duplicate, or heat cautions.
- **SSRF hardening on pasted product links (`src/lib/safe-product-fetch.ts`):**
  - Allows only `http:` / `https:`; blocks embedded credentials and `localhost`/`.local`/`.internal`.
  - Resolves DNS before fetching and rejects IPv4/IPv6 private, loopback, CGNAT, multicast, link-local/cloud metadata (`169.254.169.254`), and IPv4-mapped IPv6 (`::ffff:127.0.0.1`) addresses.
  - Uses `redirect: 'error'` (no SSRF via 302 bounces), a 5s timeout, `text/html` content-type validation, and a stream-bounded 1 MB response cap.
- **Next.js 16 + AI SDK v7 compatibility:**
  - Verified exact `UIMessageChunk` schema (`tool-input-available` / `tool-output-available` / `text-start` / `text-delta` / `text-end`) directly against `ai@7.1.21` definitions so offline SSE streams match live Gemini streams.
  - Replaced synchronous `setState` inside effects with `requestAnimationFrame` callbacks to satisfy `eslint-config-next` React Compiler/Hooks rules cleanly (`0` warnings).

---

## 6. Verification & Measured Metrics

Measured directly inside this repository (`atelier-public`):

- **Source footprint:** `37` files under `src/`, `6,288` lines of `.ts` / `.tsx` / `.css`
- **Catalog assets:** `60` normalized `900×1200` JPEGs (`5.23 MB` total, `0` missing)
- **TypeScript (`npx tsc --noEmit`):** exit `0`
- **ESLint (`npm run lint`):** exit `0` (`0` errors, `0` warnings)
- **UI scan (`impeccable detect --json src`):** `[]` (exit `0`)
- **Production build (`npm run build`, Next.js 16.5.3 Turbopack):** exit `0`, compiled in ~1.1s–4.0s, `11/11` pages/routes finalized (`/` , `/wardrobe`, `/saved`, `/journal`, `/icon.svg`, plus 4 API routes)
- **Automated smoke suite (`scripts/smoke-test.mjs --live`):** **12/12 passed**
  - Catalog uniqueness & `0` missing studio images
  - `0` stale garment IDs across `src/`
  - `0` forbidden paths, personal references, or API keys
  - All 4 pages return HTTP `200` with no auth redirects
  - Ethnic wedding prompt returns kurtas + ethnic bottoms + ethnic footwear/loafers
  - Mumbai monsoon prompt returns rain-safe footwear only
  - Bengaluru casual sneaker prompt excludes ethnic wear
  - Two-wheeler commute prompt enforces wipe-clean footwear only
  - SSRF guard blocks `5/5` loopback/metadata/IPv6/file/localhost URLs
  - Zero-key chat returns plain text for suede care (no forced cards), flags kurta + cargo + NB 574 clash with `evaluate_combo`, and streams 3 outfit cards for occasion prompts
- **Browser QA (desktop `1440×900` & mobile `390×844`):** `0` console errors, `0` broken images (`60/60` loaded), `0` horizontal overflow across `/`, `/wardrobe` (`All` + `Ethnic`), Search modal, live critique card, plain-text reply, and Profile & Memory drawer.

*(Note: Live Gemini Flash-Lite API streaming was not executed inside this clean public repo because no `GEMINI_API_KEY` is stored here; all live checks above ran on the deterministic zero-key engine.)*

---

## 7. Next Roadmap

- Optional cloud persistence (Supabase / Postgres) for cross-device wear history and saved looks.
- User-submitted garment uploads with client-side background cleanup onto pure `#FFFFFF`.
- Expand city presets (Hyderabad, Chennai, Pune, Kolkata, Jaipur) and seasonal packing-list mode.
- Optional evaluation harness comparing zero-key local verdicts vs. Gemini Flash-Lite when an API key is supplied.
