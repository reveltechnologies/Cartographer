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

Click the subtle **API Test** button in the bottom-right corner of the parchment stage to open the collapsible verification drawer. Generated F13 Espresso maps and NPC drawings are sanitized and blended directly onto the weathered parchment canvas using `mix-blend-mode: multiply` (use **Quick: Map** / **Quick: NPC** or **Generate SVG** to place them immediately). Click any placed drawing on the parchment to drag, corner-resize, scale (`-`/`+` or scroll wheel), switch between **Map** (bottom) and **NPC** (top) layers, reorder, or remove (`Delete`)—all while preserving the `F` fullscreen hotkey and top-right fullscreen toggle.

## Scripts

- `npm run dev` — Compile Electron scripts, start Vite, and launch the standalone desktop window (with IPC + local HTTP API)
- `npm run build` — Type-check and build both the Vite renderer (`dist/`) and Electron main/preload (`build/electron/`)
- `npm start` — Launch the built standalone Electron desktop window
- `npm run server` — Run the standalone local HTTP API server without Electron
- `npm run dev:web` — Start the Vite web dev server (proxies `/api/*` to the local HTTP API server)
- `npm run typecheck` — Run TypeScript checks across renderer and Electron code
- `npm test` — Build Electron/API modules and run the automated API unit tests
- `npm run preview` — Preview the production Vite web build locally

