# Atelier

A gallery-minimal digital wardrobe and climate-aware menswear styling studio built with **Next.js 16**, **React 19**, **Tailwind CSS v4**, and **AI SDK v7** — preloaded with a **60-piece Indian men’s wardrobe** (linen shirts, heavyweight tees, knitted polos, Lucknowi chikankari kurtas, Nehru/Bandhgala jackets, kasavu mundu, wide trousers, outerwear, sneakers, loafers, Chelsea boots, Kolhapuris, and mojaris).

Explore everything immediately with **zero login and zero API key required**: a deterministic local styling engine powers chat, outfit recommendations, pairing critiques, and shopping checks out of the box, and upgrades seamlessly to **Gemini Flash-Lite** when `GEMINI_API_KEY` is configured.

![Atelier Studio — Desktop](docs/screenshots/desktop-studio.png)

## Core Capabilities

- **Chat-First Minimal Studio (`/`):** Pure `#FFFFFF` canvas, single `Geist` font, and a centered `"Where are you going?"` prompt. Non-outfit messages (greetings, fabric care, color theory) return crisp plain-text answers without forcing outfit cards.
- **Multi-Axis Combo Critique (`evaluate_combo`):** Evaluates user-specified pairings across 8 weighted factors — color harmony, skin undertone fit, formality spread, silhouette proportion, pattern restraint, ethnic-vs-western cohesion, city climate/venue, and commute safety — rendering a structured 4-dimension card (`Color & tone`, `Formality`, `Genre cohesion`, `Weather`) with a concrete swap suggestion.
- **Fuzzy Garment Resolver:** Maps casual phrases (`"chikankari kurta"`, `"samba"`, `"aligarhi"`, `"navy blazer"`, `"SH-01"`) to exact catalog IDs and surfaces ambiguity rather than guessing.
- **Live Multi-City Indian Weather (Open-Meteo):** Supports **Kochi, Bengaluru, Mumbai, and Delhi** via free Open-Meteo hourly forecasts (30-minute in-memory cache), falling back to monthly city climate averages if offline.
- **SSRF-Safe Product Link Checker (`evaluate_link`):** Validates pasted retail URLs against private/loopback/link-local/metadata IP ranges (IPv4, IPv6, IPv4-mapped IPv6), blocks redirects and non-HTML payloads, caps reads at 1 MB, and flags duplicates or monsoon/heat risks.
- **Wardrobe Gap Analysis & 10-Combo Taste Quiz:** Ranks high-multiplier additions against the active catalog and lets visitors calibrate color-pair weights stored locally in `localStorage`.
- **Customizable Demo Profile & Local State:** Edit city, skin undertone, height, build, style focus, and transport mode in the Profile & Memory drawer (`localStorage`). Browse `/wardrobe` with category and 13-color swatch filters, search exact garments (`Cmd/Ctrl+K` or top-right Search icon), manage `Available` / `In laundry` / `Archived` status, and track looks in `/saved` and `/journal`.

## Screenshots

| Wardrobe (Desktop `1440×900`) | Combo Critique (Desktop `1440×900`) |
| --- | --- |
| ![Wardrobe Grid](docs/screenshots/desktop-wardrobe.png) | ![Combo Critique](docs/screenshots/desktop-critique.png) |

| Studio (Mobile `390×844`) | Wardrobe (Mobile `390×844`) |
| --- | --- |
| ![Mobile Studio](docs/screenshots/mobile-studio.png) | ![Mobile Wardrobe](docs/screenshots/mobile-wardrobe.png) |

## Architecture

```mermaid
flowchart LR
  UI["Next.js 16 UI (Studio · Wardrobe · Saved · Journal)"]
  LS["localStorage (Profile · Memory · Overrides · Looks)"]
  CHAT["POST /api/stylist/chat"]
  REC["POST /api/stylist/recommend"]
  BUY["POST /api/stylist/purchase-check"]
  AI["Optional Gemini Flash-Lite (+ Ollama)"]
  LOC["Deterministic Local Engine"]
  WX["Open-Meteo API (+ Monthly Fallback)"]
  SSRF["SSRF-Safe HTML/JSON-LD Fetcher"]
  CAT["60-Item Catalog + 900×1200 JPEGs"]

  UI <--> LS
  UI --> CHAT
  UI --> REC
  UI --> BUY
  CHAT -->|"GEMINI_API_KEY set"| AI
  CHAT -->|"No key / fallback"| LOC
  REC --> AI
  REC --> LOC
  BUY --> SSRF
  BUY --> AI
  BUY --> LOC
  AI --> LOC
  LOC --> WX
  LOC --> CAT
```

For the full A-to-Z engineering narrative — design decisions, asset pipeline, hybrid rules-plus-LLM rationale, safety hardening, and verified metrics — see [docs/BUILD_STORY.md](docs/BUILD_STORY.md).

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. No `.env.local` file is required.

### Optional: Enable Gemini Flash-Lite Mode

Copy `.env.example` to `.env.local` and set your server-side key:

```bash
GEMINI_API_KEY=your_key_here
```

Unset it (or leave `.env.local` absent) to run purely on the deterministic local engine.

### Scripts & Verification

```bash
npx tsc --noEmit                        # TypeScript strict check
npm run lint                            # ESLint (Next.js core-web-vitals + TS)
npm run build                           # Production Turbopack build
npx impeccable detect --json src        # UI anti-pattern scan
node scripts/smoke-test.mjs             # Static: 60 assets, ID integrity, privacy scan
node scripts/smoke-test.mjs --live http://localhost:3000  # Live API, SSRF, ethnic/monsoon/chat checks
python scripts/sync_assets.py --force   # Re-fetch & normalize public/garments/ to #FFFFFF 900×1200 JPG
```

## Demo Catalog & Image Attribution

This repository is a **non-commercial portfolio demonstration** using fictionalized browser-local state. The MIT License in [LICENSE](LICENSE) covers the **source code only**.

Normalized `900×1200` product images in `public/garments/` were retrieved from publicly accessible retail CDN listings strictly for non-commercial demo display and are attributed per item in [scripts/sources.json](scripts/sources.json) (Zara, Uniqlo, Nykaa Man, Tasva, Manyavar, Nike, Adidas, Clarks, Puma, Birkenstock, New Balance, Vastramay, Cove & Lane, and StockX). All trademarks and product photography remain the property of their respective owners. To substitute your own imagery, update `scripts/sources.json` (or drop images into `public/garments/<category>/<id>.jpg`) and re-run `python scripts/sync_assets.py`.
