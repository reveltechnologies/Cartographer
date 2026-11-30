# Cartographer

**Draw a living medieval world on weathered parchment with native AI vector ink, bring autonomous citizens to life with structured Gemini routines, and hear your towns speak in spatial Gradium voices.**

Built during the **Big Berlin Hack (November 28–29, 2026)** as a standalone desktop & web experience powered by **F13 Espresso (native SVG generation)**, **Google DeepMind Gemini**, **Gradium Voice API**, and audited with **Aikido Security**.

---

## Table of Contents

- [Gameplay & Game Modes](#gameplay--game-modes)
- [Sponsor & Track Integrations](#sponsor--track-integrations)
  - [F13 Espresso — Native Vector Ink Graphics](#f13-espresso--native-vector-ink-graphics)
  - [Google DeepMind Gemini — Live Core Game & Agent Engine](#google-deepmind-gemini--live-core-game--agent-engine)
  - [Gradium — Spatial & Zoom-Aware NPC Voices](#gradium--spatial--zoom-aware-npc-voices)
  - [Aikido — Security-First Architecture](#aikido--security-first-architecture)
- [Quick Start & Installation](#quick-start--installation)
- [API, IPC & Model Reference](#api-ipc--model-reference)
- [Frameworks & Tools Used](#frameworks--tools-used)
- [Project Architecture](#project-architecture)
- [Scripts & Automated Tests](#scripts--automated-tests)
- [License](#license)

---

## Gameplay & Game Modes

Cartographer launches into a living **Main Menu** set directly on the weathered parchment sheet — featuring a prebuilt medieval village diorama with wandering townsfolk, long-cooldown ambient voices, and front-object empty-space cutout halos — with three playable modes:

1. **Campaign** — Full cartography and realm-building progression:
   - Found your capital by drawing a unique **Main Building** (Keep, Castle, Hall) and crowning a unique **Ruler**.
   - Sketch or describe medieval structures, cobblestone roads, landmarks, and natural terrain directly onto the parchment.
   - Recruit custom **Ink NPCs** whose daily routines (crafting, trading, gathering, patrolling, resting) drive a live economy of **Ink**, **Coins**, **Food & Supplies**, and **Housing**.
   - Expand across zoom tiers: **Town → Town Tiers I–II → 5× Wilderness (Found New Towns) → Continents Charter (Trace Closed Coastlines) → Folded Parchment → Master's Oak Table**.
2. **Sandbox** — Creative mode with unlimited resources (`∞` counters on Ink, Coins, Supplies, and Housing), zero quests, all ink pen modes unlocked, and the full oak-table world map open immediately.
3. **Quick Demo** (~2-minute playthrough) — Streamlined Campaign designed for fast showcasing: starts with boosted resources (`25 Ink / 35 Coins / 15 Food`), skips camera/rename tutorials, discounts building/road/NPC costs (~40%), accelerates passive tribute and NPC yields, and condenses realm progression into **3 fast world upgrades** with **3 showcase quest chapters**.

### Session Saving & In-Game Controls

- **Exit to Main Menu & Voice Mute** — Bottom-right hand-inked controls in every mode allow muting/unmuting spatial town voices (synchronized with the Main Menu) and returning to the Main Menu at any time.
- **Per-Mode Session Persistence** — Progress for **Campaign**, **Sandbox**, and **Quick Demo** is saved independently so players can switch modes freely during a run. On **Electron desktop runs**, saves are stored in a dedicated session directory (`userData/session-saves/`) and automatically purged—along with `localStorage` and **Remembered Builds**—when Electron closes (and defensively on fresh startup).
- **Remembered Builds Catalog** — Reusable buildings, nature, landmarks, and NPCs can be favorited, searched, dynamically categorized by Gemini, and re-placed cleanly. Unique founding entities (Main Building and Ruler) are strictly excluded from both saving to and placing from Remembered Builds.

---

## Sponsor & Track Integrations

### F13 Espresso — Native Vector Ink Graphics

Cartographer is built from the ground up around **F13's Espresso native SVG model** (`model: "espresso"`), exploiting capabilities that raster image generators cannot provide:

- **Infinite Vector Zoom (`Town` → `Oak Table`)**: Because every castle, tavern, tree, well, and villager is emitted as clean vector paths, Cartographer dynamically re-rasterizes placed SVGs into bucketed HiDPI caches (`src/svgRasterizer.ts`) as the player zooms smoothly across realm tiers without pixelation.
- **Sketch-to-SVG & Iterative Redraw**: Players can either type a prompt or draw a rough reference sketch on an inline canvas (`src/sketchPad.ts`) — sent as a multimodal reference image to F13 — and later **Redraw** placed structures or NPCs in place with delta-cost pricing.
- **Calligraphic Dip-Pen Sanitizer & Silhouette Cutouts (`src/svgSanitizer.ts`)**: Raw F13 SVGs are sanitized (stripping scripts, event handlers, `foreignObject`, and external URLs), converted into hand-inked dark-sepia dip-pen strokes with open cores and subtle hatching, and augmented with an automatic pure-white **front-object cutout halo** (`data-cartographer-cutout="true"`). Combined with `mix-blend-mode: multiply` over the procedural weathered parchment canvas, foreground structures and NPCs carve crisp breathing space out of overlapping background ink while blending seamlessly into the parchment texture.
- **Zero-Retry Rate-Limited Caching**: `EspressoClient` (`electron/api/espressoClient.ts`) enforces `max_retries: 0`, a `2 requests/second` sliding-window rate limiter (`electron/api/rateLimiter.ts`), and dual-layer memory + `.cache/svg/` disk caching keyed by normalized prompt + sketch hash.
- **Prebuilt F13 Assets**: Hand-inked UI icons (`public/assets/ink-icons/`) and Main Menu village/character illustrations (`public/assets/menu/prebuilt/`) are pre-generated via `npm run generate:icons` and `npm run generate:menu` so startup requires zero live API calls.
- **Reusable Future Asset Library**: `src/prebuiltLibrary.ts` catalogs 2,953 reusable asset specifications across buildings, NPCs, nature, roads, landmarks, sea, and catalog icons. `npm run generate:library` uses F13 Espresso for missing assets only, sanitizes each result, and refreshes `public/assets/library/manifest.json`; the future selection shelf can reuse generated assets without invoking generation for every placement.

### Google DeepMind Gemini — Live Core Game & Agent Engine

**Gemini** (`DEFAULT_GEMINI_MODEL = "gemini-3.8-flash"`, overridable via `GEMINI_MODEL` in `.env`, accessed exclusively server-side via `x-goog-api-key`) runs in Cartographer's live core loop across **9 structured JSON and multimodal vision endpoints** (`electron/api/geminiClient.ts`):

| Live Gemini Capability | Input | Role in Core Gameplay |
| :--- | :--- | :--- |
| **Structure Economy Evaluation** (`evaluateStructure`) | Text prompt + optional user sketch PNG + region size + town context | Enforces medieval theme, computes Ink/Coins/Supplies cost, housing slots, visit yields, patron/worker resource conversions, work roles, interior concealment, and common-sense scale. |
| **Redraw Delta Pricing** (`evaluateStructureRedraw`) | Previous & revised prompt/sketch + prior economy | Evaluates upgrades/edits to an existing structure and computes non-negative delta costs. |
| **Autonomous NPC Drafting** (`draftNpc`) | Natural-language character idea + optional sketch PNG + town landmarks | Designs an NPC's name, role, F13 visual prompt, work eligibility, and multi-step daily routine anchored to existing town buildings. |
| **Behavior Loop Compiler** (`compileNpcLoop`) | Natural-language routine instructions + map landmark context | Compiles freeform player instructions into a validated `CompiledNpcLoop` (`steps`, `loopMode`, `reactions`, `durationTicks`, interior entry flags). |
| **Per-Step Ladder Editor** (`normalizeNpcStep`) | Single step edit text or action preset + map context | Rewrites individual steps on an NPC's live routine ladder without regenerating the entire character. |
| **Common-Sense NPC Fit Audit** (`evaluateNpcFit`) | NPC role, routine steps, and town structures | Verifies whether an NPC's assigned work/rest steps make sense for the buildings in town (e.g., bakers at bakeries, guards patrolling gates) and surfaces actionable warnings. |
| **Multimodal Anchor Vision** (`locateStructureAnchors`) | Rendered PNG of a placed F13 SVG structure | Inspects the actual generated building image to locate normalized `(x, y)` coordinates for the front **door**, **garden/courtyard**, and **rest spot** so NPCs walk right to doors and disappear inside interior buildings. |
| **Dynamic Blueprint Categorization** (`categorizeBlueprint`) | Structure/NPC metadata + existing shelf categories | Organizes saved Remembered Builds into clean 1–2 word categories (reusing existing categories when appropriate, falling back to `Other`). |
| **Contextual Voice Scripting** (`scriptNpcVoices`) | NPC persona, role, ruler flag, and routine steps | Picks the best-matching Gradium medieval voice archetype and writes short, in-character greeting, reply, work, idle, and per-step spoken lines. |

### Gradium — Spatial & Zoom-Aware NPC Voices

Cartographer integrates **Gradium's TTS API** (`https://api.gradium.ai/api/post/tts`, `x-api-key` auth, `model_name: "default"`, `output_format: "wav"`) to give every drawn citizen a distinct voice (`electron/api/gradiumClient.ts` + `src/voiceEngine.ts`):

- **8 Curated Medieval Voice Archetypes & Per-NPC Voice Toggle**: *Warren* (Deep Noble), *Lydia* (Crisp Royal), *Jasper* (Warm Villager), *Christian* (Wise Scholar), *Haley* (Storyteller), *Benjamin* (Lively Bard), *Marlowe* (Bright Sprite), and *Charles* (Steady Guard) — selectable per NPC in the inspector with live audio preview, custom text-to-speech input, or **`No Voice (Gradium Off)`** to silence any individual NPC.
- **Spatial & Zoom-Aware Web Audio Mix (`src/voiceEngine.ts`)**:
  - **Close-up / Following an NPC**: Full-clarity voice (`~18 kHz` low-pass cutoff) with real-time `StereoPannerNode` panning based on viewport position.
  - **Town Overview Zoom**: Automatically filters voices through a warm `BiquadFilterNode` low-pass curve (`~1.7 kHz`) at soft volume for living town-crowd ambience.
  - **Off-Screen, Inside Buildings, or Regional/Continent Zoom**: Strictly muted (`gain = 0`) so distant maps stay peaceful.
- **Road-Crossing Dialogues & Global Mute**: Citizens who cross paths along drawn cobblestone roads greet and reply to each other with speech bubbles and Gradium voices; a bottom-right hand-inked speaker toggle mutes/unmutes voices across the Main Menu and all game modes.
- **Persistent Audio Caching**: `AudioPromptCache` caches synthesized WAVs in memory and under `.cache/audio/` by normalized `(voiceId, text)` hash so repeated lines consume zero extra Gradium credits.

### Aikido — Security-First Architecture

Cartographer is hardened end-to-end for desktop and local API execution:

- **Zero Exposed Secrets**: API keys (`ESPRESSO_API_KEY`, `GEMINI_API_KEY`, `GRADIUM_API_KEY`) live only in `.env` (gitignored), are loaded strictly in the Electron main process / local Node server, are never serialized to the renderer, and are scrubbed from all error responses via `redactSecrets()` (`electron/api/env.ts`).
- **Hardened Electron Renderer**: `BrowserWindow` runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, a strictly typed `contextBridge` preload (`electron/preload.cts`), and `setWindowOpenHandler(() => ({ action: "deny" }))`.
- **Strict SVG & DOM Sanitization**: Every generated or loaded SVG passes through `sanitizeSvgMarkup()` (`src/svgSanitizer.ts`), stripping `<script>`, `on*` event attributes, `<foreignObject>`, `javascript:` URIs, and external `http(s):` references before rendering via image data URLs. Static icon markup is parsed via `DOMParser` (`image/svg+xml`) rather than raw `innerHTML`.
- **Localhost-Only API Server Hardening**: `electron/api/httpServer.ts` binds exclusively to `127.0.0.1`, restricts CORS to `localhost`/`127.0.0.1`, enforces an `8 MB` JSON payload ceiling, sets `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, and `Referrer-Policy: no-referrer`, and validates every request field.
- **Path-Traversal Protection & Ephemeral Electron Saves**: `electron/sessionSaveManager.ts` allow-lists only `"campaign" | "sandbox" | "quick-demo"` filenames and writes atomically; `electron/main.ts` purges all session saves and Chromium `localstorage`/`indexdb` (including Remembered Builds) on both Electron quit (`before-quit`) and fresh startup.
- **Clean Dependency Tree**: `npm audit` reports **0 vulnerabilities** (`0 critical, 0 high, 0 moderate, 0 low`) with minimal runtime dependencies.

#### Aikido Security Scan Report

![Aikido Security Report for Cartographer](./docs/aikido-security-report.png)

- **Current application status:** **0 Critical, 0 High, 0 Medium** issues — **0 SAST vulnerabilities**, **0 dependency CVEs**, and **0 active secrets** on `main`.
- **Why 1 Low-risk (Score 10) git-history item appears in the screenshot:** Early commit [`7cfe30bb`](https://github.com/yigit-guven/Cartographer/blob/7cfe30bb49f1b6457db5ce73d1088229039f2861/tests/api.test.mjs#L54) included synthetic dummy strings (`sk-esp-secret-12345` and `real-gemini-secret-abc`) inside [`tests/api.test.mjs`](./tests/api.test.mjs) strictly to unit-test our `.env` parser and `redactSecrets()` sanitizer—they were **never real API keys**.
- **Resolved in the current codebase:** All key-like test literals were replaced with neutral fixture tokens in commit `582f0ea`. As confirmed in the Aikido report itself (*"This secret was not detected in the latest version of your app"* / *"Downgraded: Secret not present in current application"*), no secret or key-like pattern remains in the repository today. We intentionally preserved our original linear git commit history rather than force-rewriting commits.

---

## Quick Start & Installation

### Prerequisites

- **Node.js** `22.18+` (or `24+` — required for running `npm test` with native TypeScript execution; tested on Node `26`)
- **npm** `10+`
- API keys for **F13 Espresso**, **Google Gemini**, and **Gradium** (optional for browsing the Main Menu diorama; required for live AI drawing, NPC scripting, and live TTS).

### 1. Clone & Install

```bash
git clone https://github.com/yigit-guven/Cartographer.git
cd Cartographer
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` (`cp .env.example .env` on macOS/Linux, or `copy .env.example .env` on Windows) and add your keys:

```env
# Server-side API keys (never committed or sent to renderer)
ESPRESSO_API_KEY=your_f13_espresso_api_key_here
GEMINI_API_KEY=your_gemini_api_key_here
GRADIUM_API_KEY=your_gradium_api_key_here

# Optional runtime settings
PORT=3000
NODE_ENV=development
# GEMINI_MODEL=gemini-3.8-flash
```

### 3. Run Cartographer

- **Desktop App (Electron + Vite + Local API Server):**
  ```bash
  npm run dev
  ```
- **Windows One-Click Launcher:** Double-click [`Cartographer.bat`](./Cartographer.bat) (auto-installs dependencies and builds on first run; pass `--rebuild` to force a fresh build).
- **Production Desktop Build & Launch:**
  ```bash
  npm run build
  npm start
  ```
- **Web Dev Mode (Browser + Standalone Local HTTP API):**
  ```bash
  # Terminal 1 — local API server on 127.0.0.1:3000
  npm run server
  # Terminal 2 — Vite frontend (opens http://localhost:5173, proxies /api/* to localhost:3000)
  npm run dev:web
  ```

> **Tip for Judges:** Launch the app and pick **Quick Demo** for a guided ~2-minute full playthrough from Main Castle to Master's Oak Table, or **Sandbox** to immediately explore unlimited drawing, multiple towns, continents, and voiced NPCs. Press **F** or click the top-right ink icon at any time to toggle fullscreen.

---

## API, IPC & Model Reference

Every backend capability is exposed identically over **Electron IPC** (`window.cartographerApi`) and localhost-only **HTTP** (`http://127.0.0.1:3000`):

| IPC Channel | HTTP Endpoint | Provider / Model | Purpose |
| :--- | :--- | :--- | :--- |
| `api:status` | `GET /api/health` | Local server | Boolean key status, active models, rate-limit config, SVG/audio cache stats (never returns keys). |
| `api:generate-drawing` | `POST /api/espresso/draw` | F13 `espresso` | Generate SVG structure, map, landmark, nature, or NPC from text + optional sketch PNG. |
| `api:evaluate-structure` | `POST /api/gemini/evaluate-structure` | Gemini `gemini-3.8-flash` | Evaluate medieval structure cost, housing, yields, conversions, roles, and scale. |
| `api:evaluate-structure-redraw` | `POST /api/gemini/evaluate-structure-redraw` | Gemini `gemini-3.8-flash` | Compute delta cost & updated stats when redrawing an existing building. |
| `api:draft-npc` | `POST /api/gemini/draft-npc` | Gemini `gemini-3.8-flash` | Draft NPC persona, F13 visual prompt, and initial landmark-aware routine. |
| `api:compile-npc-loop` | `POST /api/gemini/compile-npc-loop` | Gemini `gemini-3.8-flash` | Compile natural-language routine instructions into structured `CompiledNpcLoop` JSON. |
| `api:normalize-npc-step` | `POST /api/gemini/normalize-npc-step` | Gemini `gemini-3.8-flash` | Normalize a single edited routine ladder step against town landmarks. |
| `api:evaluate-npc-fit` | `POST /api/gemini/evaluate-npc-fit` | Gemini `gemini-3.8-flash` | Validate common-sense work/rest fit between an NPC and placed buildings. |
| `api:locate-anchors` | `POST /api/gemini/locate-anchors` | Gemini `gemini-3.8-flash` (Vision) | Detect normalized door, garden, and rest-spot anchor coordinates from a structure PNG. |
| `api:categorize-blueprint` | `POST /api/gemini/categorize-blueprint` | Gemini `gemini-3.8-flash` | Assign a concise catalog category for a Remembered Build or NPC. |
| `api:script-npc-voices` | `POST /api/gemini/script-npc-voices` | Gemini `gemini-3.8-flash` | Select a Gradium voice archetype and write contextual spoken lines for an NPC. |
| `api:gradium-voices` | `GET /api/gradium/voices` | Gradium | Return the 8 curated medieval Gradium voice archetypes and availability flag. |
| `api:gradium-tts` | `POST /api/gradium/tts` | Gradium `default` (WAV) | Synthesize cached WAV speech audio via `x-api-key`. |

Electron also exposes window and ephemeral session-save bridges:
- `window.cartographerWindow`: `isFullscreen()`, `toggleFullscreen()`, `onFullscreenChange(cb)`
- `window.cartographerSave`: `saveMode(mode, json)`, `loadMode(mode)`, `listSavedModes()`, `deleteMode(mode)`, `clearAll()`

---

## Frameworks & Tools Used

| Category | Technology | Role |
| :--- | :--- | :--- |
| **Desktop Shell** | **Electron 45** | Sandboxed desktop window, IPC bridge, fullscreen control, ephemeral session-save lifecycle. |
| **Frontend Build** | **Vite 8** + **TypeScript 7** | Fast ESM bundling, strict TypeScript checking (`strict`, `exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`), zero-framework DOM/Canvas/SVG rendering. |
| **Graphics** | **HTML5 Canvas 2D + SVG + Web CSS Multiply** | Procedural weathered parchment, zoom-clamped camera, hand-inked roads/borders, calligraphic SVG cutouts, bucketed HiDPI rasterization. |
| **Audio** | **Web Audio API** | Real-time spatial stereo panning, zoom-driven low-pass crowd warmth filter, concurrent voice limiting, global mute. |
| **Vector AI** | **F13 Espresso API** | Live native SVG generation from text & user sketches. |
| **LLM / Vision AI** | **Google DeepMind Gemini API** (`gemini-3.8-flash`) | Structured JSON economy/NPC simulation, step editing, categorization, voice scripting, and multimodal anchor vision. |
| **Voice AI** | **Gradium Realtime Voice TTS API** | Medieval character speech synthesis with memory & disk WAV caching. |
| **Security & QA** | **Aikido Security** + **Node Native Test Runner** (`node:test`) | Automated secret/SAST/dependency auditing + 66 unit & integration tests across API, SVG, camera, NPC loops, progression, realms, and Main Menu/save lifecycles. |

---

## Project Architecture

```text
Cartographer/
├── electron/
│   ├── main.ts                  # Sandboxed BrowserWindow, IPC handlers, startup/quit session purge
│   ├── preload.cts              # contextBridge exposing cartographerWindow, cartographerApi, cartographerSave
│   ├── sessionSaveManager.ts    # Path-safe per-mode JSON session saves & full purge on quit
│   └── api/
│       ├── apiService.ts        # Unified service facade for IPC and local HTTP server
│       ├── env.ts               # .env loader, placeholder detection, secret redaction
│       ├── espressoClient.ts    # F13 Espresso SVG client (max_retries: 0, rate limit, cache)
│       ├── geminiClient.ts      # 9 Gemini structured JSON & multimodal vision workflows
│       ├── gradiumClient.ts     # Gradium WAV TTS client + AudioPromptCache
│       ├── httpServer.ts        # Localhost-only HTTP API server with security headers
│       ├── rateLimiter.ts       # Sliding-window 2 req/s rate limiter with Retry-After cooldown
│       ├── svgCache.ts          # Dual-layer memory + disk SVG cache
│       └── inkIconGenerator.ts  # One-time F13 UI icon generation helper
├── src/
│   ├── main.ts                  # App boot, Main Menu <-> Game Mode routing, voice mute & save sync
│   ├── mainMenu.ts              # Living prebuilt town diorama, bold ink title, centered mode buttons
│   ├── mainMenuData.ts          # Static menu layout, road/UI clear zones, NPC cooldowns, ink icons
│   ├── parchment.ts             # Procedural weathered parchment & oak table surface renderer
│   ├── parchmentLayer.ts        # Core interactive game engine (Campaign, Sandbox, Quick Demo)
│   ├── gameSaveStore.ts         # Per-mode save serialization (Electron IPC + localStorage fallback)
│   ├── realmProgression.ts      # Town tiers -> 5x Wilderness -> Continents -> Folded -> Oak Table
│   ├── progressionEngine.ts     # Economy, housing, food upkeep, Quick Demo scaling, sandbox bypass
│   ├── npcLoopEngine.ts         # Autonomous NPC pathfinding, road routing, interior concealment
│   ├── voiceEngine.ts           # Spatial & zoom-aware Web Audio engine for Gradium voices
│   ├── svgSanitizer.ts          # Security sanitizer + dip-pen ink transform + cutout halos
│   ├── svgRasterizer.ts         # Bucketed HiDPI SVG rasterization cache
│   ├── blueprintCatalog.ts      # Remembered Builds catalog (strictly excludes Main Building & Ruler)
│   ├── roadNetwork.ts           # Hand-inked medieval road geometry & NPC road snapping
│   ├── mapCamera.ts             # Clamped pan/zoom camera & level boundary projections
│   ├── sketchPad.ts             # Inline drawing pad for sketch-to-SVG & road tracing
│   └── style.css                # Parchment UI, multiply blending, wavy calligraphic underlines
├── docs/
│   └── aikido-security-report.png # Aikido Security scan report screenshot
├── public/assets/
│   ├── ink-icons/               # Pre-generated F13 hand-inked HUD & tool icons
│   └── menu/                    # Prebuilt village SVGs & Gradium WAV voice clips for Main Menu
├── scripts/
│   ├── dev.mjs                  # Coordinated Vite + Electron dev launcher
│   ├── generate-ink-icons.mjs   # One-time F13 UI icon generator
│   └── generate-menu-assets.mjs # One-time Main Menu prebuilt SVG & WAV generator
└── tests/                       # 66 automated tests (API, SVG, camera, NPCs, economy, realms, saves)
```

---

## Scripts & Automated Tests

```bash
npm test              # Compile Electron modules & run all 66 automated Node tests
npm run typecheck     # Strict TypeScript check across renderer & Electron
npm run build         # Full production build (dist/ + build/electron/)
npm run dev           # Launch Electron desktop app with Vite hot reload
npm run server        # Start standalone localhost HTTP API server
npm run dev:web       # Start Vite web frontend dev server
npm start             # Launch built Electron desktop app
npm run generate:icons # Regenerate missing F13 HUD icons on disk
npm run generate:menu  # Regenerate missing Main Menu prebuilt SVGs & Gradium WAVs
```

---

## License

Released under the [Custom Non-Commercial Source-Available License](./LICENSE) — Copyright © 2026 Harun Yiğit Güven. Source-available for personal use, academic study, and Big Berlin Hack (November 28–29, 2026) judging and evaluation.


