<div align="center">

# Atelier

### Minimalist Indian Men’s Digital Wardrobe & Climate-Aware Styling Studio

[![Live Demo](https://img.shields.io/badge/Live%20Demo-atelier--public.vercel.app-111111?style=for-the-badge&logo=vercel&logoColor=white)](https://atelier-public.vercel.app/)

[![Next.js](https://img.shields.io/badge/Next.js_16-111111?style=flat&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React_19-20232A?style=flat&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript_5-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=flat&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![AI SDK](https://img.shields.io/badge/AI_SDK_v7-111111?style=flat)](https://sdk.vercel.ai/)
[![Open-Meteo](https://img.shields.io/badge/Weather-Open--Meteo-FF8A00?style=flat)](https://open-meteo.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-22c55e?style=flat)](LICENSE)
[![GitHub Stars](https://img.shields.io/github/stars/reignofoptimus/atelier-public?style=flat&color=eab308)](https://github.com/reignofoptimus/atelier-public/stargazers)
[![GitHub Forks](https://img.shields.io/github/forks/reignofoptimus/atelier-public?style=flat&color=38bdf8)](https://github.com/reignofoptimus/atelier-public/network/members)
[![Last Commit](https://img.shields.io/github/last-commit/reignofoptimus/atelier-public?style=flat&color=a855f7)](https://github.com/reignofoptimus/atelier-public/commits/main)

<br>

<a href="https://atelier-public.vercel.app/">
  <img src="docs/demo.gif" alt="Atelier Live Demo Walkthrough" width="100%" />
</a>

<p align="center">
  <em>Gallery-white digital wardrobe on 60 curated Indian men’s pieces — honest pairing critiques, multi-city monsoon &amp; heat awareness, ethnic dress guardrails, and zero-key offline intelligence.</em>
</p>

<p align="center">
  <a href="https://atelier-public.vercel.app/"><strong>Launch Live App</strong></a>
  &nbsp;&nbsp;•&nbsp;&nbsp;
  <a href="#-quick-start"><strong>Quick Start</strong></a>
  &nbsp;&nbsp;•&nbsp;&nbsp;
  <a href="docs/BUILD_STORY.md"><strong>Build Story</strong></a>
</p>

</div>

---

## Table of Contents

- [Overview](#-overview)
- [Key Capabilities](#-key-capabilities)
- [System Architecture](#-system-architecture)
- [Application Walkthrough](#-application-walkthrough)
- [Curated Catalog](#-curated-catalog)
- [Quick Start](#-quick-start)
- [API Endpoints](#-api-endpoints)
- [Verification & Metrics](#-verification--metrics)
- [Repository Structure](#-repository-structure)
- [Demo Imagery & License](#-demo-imagery--license)

---

## Overview

**Atelier** is a public portfolio digital wardrobe built to fix the four ways generic AI chatbots fail at personal styling: hallucinating clothes you do not own, ignoring Indian climate and monsoon humidity, flattering bad combinations, and mixing incompatible ethnic and western pieces.

Open the app with **no login and no API key required**. Every route runs immediately on a deterministic local styling engine backed by a 60-piece Indian men’s catalog (`900×1200` normalized `#FFFFFF` studio JPEGs), live **Open-Meteo** hourly forecasts across **Kochi, Bengaluru, Mumbai, and Delhi**, and browser-local state (`localStorage`). Setting `GEMINI_API_KEY` seamlessly upgrades chat, critiques, and recommendations to **Gemini Flash-Lite** with automatic fallback to local mode.

> [!NOTE]
> **Hybrid-First Architecture:** Deterministic rules handle inventory grounding, ethnic-vs-western cohesion, formality spread, weather/monsoon safety, and SSRF validation. LLMs only layer conversational fluency on top — never inventing missing items or dropping deterministic safety cautions.

---

## Key Capabilities

| Capability | Core Functionality | Underlying Engine | Safeguard / Benefit |
|---|---|---|---|
| **Chat-First Studio (`/`)** | Centered `"Where are you going?"` landing page with progressive disclosure | AI SDK v7 `UIMessageStream` + local intent router | Non-outfit questions reply cleanly in plain text without forcing outfit cards |
| **Multi-Axis Critique (`evaluate_combo`)** | Critiques user pairings across 8 weighted factors with a 4-dimension breakdown card | `combo-critique.ts` + `india-style-rules.ts` | Calls out `SKIP · 4.2/10` clashes honestly with 1 concrete garment swap |
| **Ethnic & Festive Guardrails** | Dedicated rules for kurtas, Nehru/Bandhgala jackets, kasavu mundu, aligarhi pajama | `evaluateEthnicCohesion()` | Prevents kurtas from leaking into casual sneaker prompts or pairing with cargos |
| **Fuzzy Garment Resolver** | Maps natural names (`"chikankari kurta"`, `"samba"`, `"SH-01"`) to exact IDs | `garment-resolver.ts` alias + token scorer | Surfaces ambiguous matches instead of silently guessing |
| **Multi-City Indian Weather** | Live hourly temperature, humidity & rain forecasts for Kochi, Bengaluru, Mumbai, Delhi | Open-Meteo API (30-min cache) + 12-month fallbacks | Protects suede/linen hems in monsoon rain and layers Delhi winters cleanly |
| **SSRF-Safe Link Checker (`evaluate_link`)** | Inspects pasted retail URLs for duplicates, climate fit, and estimated cost per wear | `safe-product-fetch.ts` (DNS/IPv4/IPv6/redirect guards) | Blocks loopback, RFC1918, cloud metadata (`169.254.169.254`), non-HTML, & >1 MB reads |
| **Gap Analysis & Taste Quiz** | Ranks missing staples by outfit multiplier + 10-combo calibration quiz | `gap-analysis.ts` + `calibration.ts` | Adjusts local color-pair and garment weights persisted in `localStorage` |
| **Zero-Key Offline Fallback** | Full chat, outfit generation, critique, and shopping checks without any API key | `local-chat-engine.ts` SSE emitter | Optional `GEMINI_API_KEY` upgrades to Gemini Flash-Lite with graceful fallback |
| **Gallery & Tracking** | `/wardrobe` (category + 13-color filters), `Cmd/Ctrl+K` Search, `/saved`, `/journal` | `WardrobeProvider` + `localStorage` | Status toggles (`Available` / `In laundry` / `Archived`), wear log, & JSON backup |

---

## System Architecture

```mermaid
flowchart LR
  UI["Next.js 16 UI (Studio · Wardrobe · Saved · Journal)"]
  LS["localStorage (Profile · Notes · Overrides · Looks)"]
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

For the full A-to-Z engineering narrative — design evolution, asset pipeline, hybrid rules-plus-LLM tradeoffs, safety hardening, and measured checks — see **[docs/BUILD_STORY.md](docs/BUILD_STORY.md)**.

---

## Application Walkthrough

| Minimal Studio Landing (`1440×900`) | 60-Item Wardrobe Gallery (`1440×900`) |
| :---: | :---: |
| ![Studio Landing](docs/screenshots/desktop-studio.png) | ![Wardrobe Gallery](docs/screenshots/desktop-wardrobe.png) |

| Live Combo Critique (`evaluate_combo`) | Mobile Studio (`390×844`) | Mobile Wardrobe (`390×844`) |
| :---: | :---: | :---: |
| ![Combo Critique](docs/screenshots/desktop-critique.png) | ![Mobile Studio](docs/screenshots/mobile-studio.png) | ![Mobile Wardrobe](docs/screenshots/mobile-wardrobe.png) |

---

## Curated Catalog

`60` pieces (`5.23 MB` total, normalized onto pure `#FFFFFF` `900×1200` JPEGs via `scripts/sync_assets.py`):

| Category | Count | Highlights |
|---|---:|---|
| **Shirts** (`SH-01`–`SH-13`) | 13 | Linen (ecru, sage, sky blue, navy), white Oxford, mandarin & camp collars, striped poplin, checked overshirt, formal poplin, chambray |
| **Tees & Polos** (`TP-01`–`TP-09`) | 9 | Heavyweight oversized tees, ribbed/mercerized knit polos (cream, espresso, rust), pique polos, waffle henley |
| **Ethnic & Festive** (`ET-01`–`ET-10`) | 10 | Chikankari kurtas, cotton-silk & raw silk kurtas, short linen kurta, Nehru & Bandhgala jackets, white kasavu mundu, ivory aligarhi pajama |
| **Bottoms** (`BT-01`–`BT-11`) | 11 | Pleated wide trousers, tailored wool-blend trousers, relaxed chinos, raw indigo & washed black baggy denim, linen drawstring pants, ripstop cargos |
| **Outerwear** (`OW-01`–`OW-05`) | 5 | Charcoal denim trucker, olive Harrington, navy unstructured blazer, tan suede overshirt, black matte rain shell |
| **Footwear** (`FW-01`–`FW-12`) | 12 | Air Force 1, Dunk Low, Killshot 2, Samba OG, Stan Smith, NB 574, Puma Palermo, Birkenstock Boston, espresso penny loafers, Chelsea boots, Kolhapuri, festive mojari |

---

## Quick Start

```bash
git clone https://github.com/reignofoptimus/atelier-public.git
cd atelier-public
npm install
npm run dev
```

Open `http://localhost:3000`. No `.env.local` file is required.

### Optional: Enable Gemini Flash-Lite Mode

```bash
cp .env.example .env.local
```

Set `GEMINI_API_KEY=your_key_here` in `.env.local`. Leave it unset to run strictly on the deterministic local engine.

### Useful Commands

```bash
npx tsc --noEmit                                          # TypeScript strict check
npm run lint                                              # ESLint (core-web-vitals + TS)
npm run build                                             # Production Turbopack build
npx impeccable detect --json src                          # UI anti-pattern scan
node scripts/smoke-test.mjs                               # Static: 60 assets, ID integrity, privacy scan
node scripts/smoke-test.mjs --live https://atelier-public.vercel.app  # Live API, SSRF & rule checks
python scripts/sync_assets.py --force                     # Re-fetch & normalize public/garments/
```

---

## API Endpoints

| Route | Method | Purpose |
|---|---|---|
| `/api/stylist/chat` | `POST` | AI SDK v7 `UIMessageStream` endpoint (Gemini Flash-Lite with typed Zod tools → deterministic local SSE fallback) |
| `/api/stylist/recommend` | `POST` | Returns 3 distinct, climate- and rule-filtered outfits using exact catalog IDs |
| `/api/stylist/purchase-check` | `POST` | SSRF-safe retail link inspection (`mode: "check"`) and wardrobe gap ranking (`mode: "gaps"`) |
| `/api/outfits` | `POST` | Lightweight outfit generation endpoint with local deterministic fallback |

---

## Verification & Metrics

- **TypeScript (`npx tsc --noEmit`):** exit `0`
- **ESLint (`npm run lint`):** exit `0` (`0` errors, `0` warnings)
- **UI scan (`impeccable detect --json src`):** `[]` (exit `0`)
- **Production build (`npm run build`, Next.js 16.5.3 Turbopack):** exit `0` (`11/11` routes)
- **Automated smoke suite (`scripts/smoke-test.mjs --live https://atelier-public.vercel.app`):** **12/12 passed** — 60 studio assets, `0` stale garment IDs, `0` forbidden paths/secrets, public page access, ethnic wedding/Mumbai monsoon/casual sneaker/two-wheeler rules, `5/5` SSRF URL blocks, and zero-key chat checks.
- **Browser QA (`1440×900` & `390×844`):** `0` console errors, `0` broken images (`60/60`), `0` horizontal overflow.

---

## Repository Structure

```text
atelier-public/
├── docs/
│   ├── BUILD_STORY.md            # A-to-Z engineering case study
│   ├── demo.gif                  # Launch walkthrough GIF (rendered with HyperFrames)
│   └── screenshots/              # Desktop (1440×900) & mobile (390×844) captures
├── public/garments/              # 60 normalized #FFFFFF 900×1200 product JPEGs
├── scripts/
│   ├── sources.json              # Product image URLs & source attribution
│   ├── sync_assets.py            # Image download + #FFFFFF 900×1200 normalizer
│   └── smoke-test.mjs            # Static integrity, privacy, SSRF & live API suite
└── src/
    ├── app/                      # Studio (/), Wardrobe, Saved, Journal + API routes
    ├── components/               # AppShell, GarmentDrawer, CommandPalette, Chat & Profile UI
    ├── data/wardrobe.json        # 60 curated Indian men's pieces
    ├── lib/                      # Style rules, weather, resolver, critique, gaps, SSRF fetch, local SSE
    └── types/                    # Garment & stylist TypeScript contracts
```

---

## Demo Imagery & License

This repository is a **non-commercial portfolio demonstration** using browser-local demo state.

- **Code:** Licensed under the [MIT License](LICENSE).
- **Product images:** Excluded from MIT. Normalized `900×1200` JPEGs in `public/garments/` were retrieved from publicly accessible retail CDNs strictly for non-commercial portfolio display and attributed per item in [scripts/sources.json](scripts/sources.json) (Zara, Uniqlo, Nykaa Man, Tasva, Manyavar, Nike, Adidas, Clarks, Puma, Birkenstock, New Balance, Vastramay, Cove & Lane, and StockX). All trademarks and product photography remain the property of their respective owners. Swap URLs in `scripts/sources.json` (or drop local files into `public/garments/<category>/<id>.jpg`) and re-run `python scripts/sync_assets.py` to use your own imagery.
