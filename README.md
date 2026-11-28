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

## Scripts

- `npm run dev` — Compile Electron scripts, start Vite, and launch the standalone desktop window
- `npm run build` — Type-check and build both the Vite renderer (`dist/`) and Electron main/preload (`build/electron/`)
- `npm start` — Launch the built standalone Electron desktop window
- `npm run dev:web` — Start the Vite web dev server only
- `npm run typecheck` — Run TypeScript checks across renderer and Electron code
- `npm run preview` — Preview the production Vite web build locally

