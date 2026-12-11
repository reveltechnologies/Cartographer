# Changelog

All notable changes to **Cartographer** are documented in this file.

## [0.2.1] - 2026-12-11

### Added
- **Google Play Android Release Pipeline (`com.reveltechnologies.cartographer`)**: Added Capacitor Android build support, root-level `build-aab.bat`, and automated PKCS12 release keystore/signing generation (`cartographer-release.keystore`, `keystore.properties`, and `cartographer-release.aab` at the repository root).
- **Phone & Touch Support**: Added 2-finger pinch-to-zoom and pan, 1-finger parchment panning in Select mode, `sensorLandscape` orientation lock, sticky immersive fullscreen, and responsive phone UI/safe-area styles.
- **Custom App Icon & Store Assets**: Replaced template launcher icons across all Android `mipmap-*` densities and `game/public/favicon.png` with the custom hand-inked Cartographer icon (`google-play-assets/app-icon.png`).

## [0.2.0] - 2026-12-11

### Removed
- **AI-Free Architecture**: Removed all F13 Espresso, Google Gemini, and Gradium TTS AI integrations, including `electron/api/`, `src/apiClient.ts`, `src/sketchPad.ts`, `src/devTestPanel.ts`, `src/blueprintCatalog.ts`, `src/inkProgress.ts`, `src/activeInkPen.ts`, offline asset generation scripts, and `.env.example`.
- **In-Game NPC Voice System**: Cleared all in-game NPC voice synthesis while preserving the Main Menu intro voices (`public/assets/menu/voices/*.wav`).
- **Dead AI Overlays & CSS**: Removed the freehand sketch pad, AI region marquee, fake ink-progress bar, uncommitted preview dock, "Remembered Buildings" catalog, and 120 unused CSS rules.

### Added
- **Sims-Style City Builder Menu (`#parchment-build-tray`)**: Added a 10-tab bottom build tray (`Keeps`, `Housing`, `Food`, `Workshops`, `Defense`, `Roads`, `Props`, `Nature`, `Ships`, `Townsfolk`) with 176 curated prebuilt SVG assets, search, favorites, and founding-stage gating.
- **Fixed-Size Pulsing Ghost Preview**: Added a translucent animated placement ghost that previews the exact spawn size on the parchment map.
- **Construction Upgrades & NPC Promotions**: Added Lv. 1–5 building upgrade chains with visual evolution and Lv. 1–4 NPC rank promotions (Apprentice to Grandmaster) with movement speed and work-yield bonuses, plus instant local NPC routine assignment.

### Changed & Optimized
- **Bundle Size Reduction**: Pruned `src/prebuiltLibrary.ts` from 963 specs (473 KB) to the 176 curated city-builder assets (144 KB), cutting the production JS bundle from 869 KB to 482 KB (-44.5%) and CSS from 93 KB to 78 KB (-16.5%).
- **SVG Sanitization Memoization**: Added a 256-entry cache to `prepareSvgForParchment` in `src/svgSanitizer.ts` to skip repeated XML parsing.
- **Road Pathfinding & Layout Caching**: Cached the base road graph in `src/roadNetwork.ts` (`WeakMap`) and `getRoadsArray()` in `src/parchmentLayer.ts`, and switched hover ghost sizing to `getStageSize()`.
- **Instant Road Placement**: Road laying now completes synchronously without artificial ink-progress delays.
- **Repository Structure**: Moved all game source code, Electron process, assets, tests, and build configs into `game/`, keeping repository documentation and launcher at the root.
- **Asset Cleanup**: Moved 1,769 unused `.svg` files from `game/public/assets/` to `unused-assets/` at the repository root, leaving only the 223 active game SVGs.

## [0.1.2] - 2026-11-30

### Added
- **Main Menu Scene**: Interactive main menu with prebuilt diorama scenes, NPCs, prebuilt voice lines, in-game Exit to Main Menu, and voice mute controls.
- **Realm & Housing Management**: Town housing management, continent deletion, delete confirmation dialog, zoom tier rendering, and open-sea/wilderness placement validation.
- **Audio & Progress**: Gradium TTS integration with spatial audio caching for NPCs and a gamified ink-painting progress bar.
- **Icons**: Multiple refreshes of hand-inked UI icons.

## [0.1.1] - 2026-11-29

### Added
- **Quests & Charter**: Guided quest system for camera controls and resources, plus the medieval founding charter banner and active ink pen.
- **Roads & Camera**: Road network pathfinding, road selection/preview styles, City scale tier, and camera boundary tests.
- **Drawing & Catalog**: Freehand sketch pad with reference image support, blueprint catalog with dynamic categories and favorites, SVG rasterization cache, and silhouette cutout rendering.
- **Economy**: Housing resource, playful NPC roles, and structure interior concealment.

## [0.1.0] - 2026-11-28

### Added
- **Initial Release**: Electron + Vite project setup with `Cartographer.bat` launcher.
- **Core Systems**: `ParchmentLayer` canvas, `svgSanitizer` monochrome dip-pen ink conversion, `npcLoopEngine` behavior loops, `progressionEngine` resource/scale unlocking, and Espresso + Gemini API integration.
