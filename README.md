# Cartographer
Draw a living map on weathered parchment, design custom NPCs, and script their loops as you rule a growing world.

## Getting Started

**One-click local launch (Windows):** Double-click [Cartographer.bat](./Cartographer.bat). It automatically installs dependencies and builds the app on first run, or launches immediately if already built. Pass `--rebuild` from a terminal to force a fresh build.

Or run from the command line:

```bash
npm install
npm run dev
```

Cartographer opens in its own standalone Electron desktop window in fullscreen mode by default. Press **F** or use the top-right corner button to toggle fullscreen cleanly.

## Environment Setup

Copy `.env.example` to `.env` and populate your server-side API keys:

```env
ESPRESSO_API_KEY=your_f13_espresso_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
PORT=3000
```

Keys are loaded exclusively in the Electron main process / local Node API server and are never exposed to the renderer process.

## API Layer (IPC & Local HTTP)

Cartographer exposes the same API service over both **Electron IPC** (`window.cartographerApi`) and a localhost-only **HTTP server** (`http://127.0.0.1:${PORT}`, default `3000`):

- **Health / Status:** `api:status` / `GET /api/health` — reports boolean key configuration, active models, rate-limit config, and SVG cache counts (never raw keys)
- **F13 Espresso Drawing:** `api:generate-drawing` / `POST /api/espresso/draw` — generates map/NPC SVGs via F13 Espresso (`model: "espresso"`, `max_retries: 0`, 2 requests/second sliding-window rate limiter, in-memory + `.cache/svg/` disk cache by prompt key, clean handling for `422`, `429`, `502`, `504`)
- **Gemini NPC Behavior Loop:** `api:compile-npc-loop` / `POST /api/gemini/compile-npc-loop` — compiles natural-language NPC routines into a validated structured JSON behavior loop via Gemini

## Parchment Drawing, NPCs & Town Progression

- **Town Resource Ledger & Activity Rewards:** A compact top-left parchment ledger tracks **Ink**, **Coins**, **Supplies**, and territory capacity. Drawing new structures/maps, recruiting ink NPCs, redrawing, and upgrading (`T1`–`T5`) spend resources (automatically refunded if an API request fails). As NPCs complete Gemini loop steps—especially at upgraded structures—and as new buildings are charted/upgraded, the town earns resources and renown with floating sepia reward feedback.
- **Map-Scale Expansion (`Town` → `District` → `Region` → `Continent`):** Start at **Town** scale (up to `T2` upgrades, `6` structures, `4` NPCs). Meeting settlement milestones and funding each charter expands outward to **District** (`T3`, `12` structures), **Region** (`T4`, `20` structures), and **Continent** (`T5`, `32` structures), unlocking larger-scale monochrome ink cartography while preserving `mix-blend-mode: multiply`.
- **Drag-to-Draw Regions & Fit Validation:** Drag a rectangular region directly on the weathered parchment sheet to open a floating prompt input. Cartographer validates minimum dimensions, aspect ratios (preventing squished buildings while accommodating elongated lanes/roads/walls), overlap, capacity, and available resources before calling F13 Espresso.
- **Monochrome Ink NPCs & Live Gemini Behavior Loops:** Click **+ Ink NPC** in the top-left HUD (with presets for `tavern keeper`, `baker`, `town guard`, and `traveler`) or spawn directly from the dev drawer to place a town-scale dark-sepia monochrome ink NPC layered cleanly above map structures with `mix-blend-mode: multiply`. Compiled `CompiledNpcLoop` routines automatically resolve drawn parchment landmarks (and fall back to deterministic waypoints), smoothly stepping and moving NPCs across the sheet with global and per-NPC **Play / Pause / Step** and reaction trigger controls.
- **Clickable Object & NPC Actions:** Click any placed structure or map for **Redraw**, **Upgrade** (`T1`–`T5`), **Remove**, drag, resize, scale, and reorder; click any NPC to open its compact inspector showing its current step/status, **Play/Pause/Step**, clickable reactions, inline **Compile Loop** editor, **Redraw**, and **Remove**. Press **Esc** or click empty parchment to dismiss; the **F** fullscreen hotkey and top-right toggle remain active throughout.
- **Dev Verification Drawer & Sandbox Override:** Click the subtle **API Test** button in the bottom-right corner to inspect key/cache status, toggle **Sandbox (free build & all scales)** or grant **+100 Resources**, test direct F13 placement (**Quick: Tavern**, **Quick: Map**, **Quick: NPC**), and compile Gemini NPC behavior loops.

## Scripts

- `npm run dev` — Compile Electron scripts, start Vite, and launch the standalone desktop window (with IPC + local HTTP API)
- `npm run build` — Type-check and build both the Vite renderer (`dist/`) and Electron main/preload (`build/electron/`)
- `npm start` — Launch the built standalone Electron desktop window
- `npm run server` — Run the standalone local HTTP API server without Electron
- `npm run dev:web` — Start the Vite web dev server (proxies `/api/*` to the local HTTP API server)
- `npm run typecheck` — Run TypeScript checks across renderer and Electron code
- `npm test` — Build Electron/API modules and run the automated API unit tests
- `npm run preview` — Preview the production Vite web build locally

