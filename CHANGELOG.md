# Changelog

All notable changes to **Cartographer** are documented in this file.

## [0.2.8] - 2026-12-13

### Fixed
- **Shape the Wilderness Quest Completion**: Placing Nature, Sea, or Landmark objects in open wilderness now properly marks `questWildNatureDone` and advances the Wilderness Charter quest.
- **Draggable Town Founding Preview on Invalid Spots**: Clicking an invalid spot with the Found Town pen now still places the visible town clearance outline and confirm card (with Confirm disabled and a clear warning) so players can drag the outline directly to a valid clear spot before confirming.
- **Mobile Town Position Adjusting**: Touch-dragging an adjusted town (or continent) now initiates `startTownMoveDrag` immediately on `pointerdown` without getting intercepted by 1-finger camera panning.
- **Town-Only Structures Restricted to Towns**: Structures and villagers from town-specific Build Menu categories (`keeps`, `housing`, `food`, `industry`, `civic`, `npcs`) can no longer be placed outside a town (such as in wilderness or water) even when zoomed out to continent/overview view; the placement ghost turns invalid outside town borders.

### Added
- **Town & Realm Upgrade Confirmation Dialog**: Clicking Upgrade on a Town, Capital, or Continent now opens the hand-inked confirmation modal showing the upgrade label, resource cost, `✓ Confirm`, and `× Cancel` (and reports exact missing resources if unaffordable) to prevent accidental instant upgrades.

## [0.2.7] - 2026-12-13

### Fixed
- **Road Confirmation UI Scaling**: Removed the stale `[data-map-lod="overview" | "world"] .parchment-road-controls` inverse-zoom `transform: scale(...)` rule so the road confirmation dialog stays at normal 1:1 scale like other confirmation modals.
- **Outer-Town / Wilderness Road Visibility**: Scaled outer-town roads (`2.25×` width) and made their live `- - -` drawing preview bolder (`4.6px` stroke, `15 10` dash array, zoom-compensated endpoints and snap rings) so wilderness and regional routes are clearly visible while drawing and after placement.
- **Premature Tracing Banner on Ink Pen Switch**: Hid the `"Drag finger on map to trace..."` / `Done` banner while the Ink Pen category selector is open or awaiting a category pick so it only appears after choosing a drawing category.

### Removed
- **Unnecessary NPC Custom Routine Box**: Removed the `"Write custom routine"` textarea and `"Compile & Run"` button from the NPC inspection sheet, keeping the cleaner step-by-step routine ladder and Auto Routine button.
- **Unsaved Progress Exit Warning**: Replaced the "no game saving" warning in the Main Menu exit dialog with a simple confirmation prompt (`"Are you sure you want to leave the game and return to the Main Menu?"`) since Campaign, Sandbox, and Quick Demo auto-save.

## [0.2.6] - 2026-12-13

### Added
- **Drag-to-Map Building Placement & Cancel Drop Zone**: Holding and dragging any affordable card out of the Build Menu spawns a live pulsing ghost preview on the map and reveals a top-right `× Cancel` drop zone; releasing on the map builds the item there, while releasing over `× Cancel` cancels cleanly.
- **Upgrade Confirmation Dialog & Deficit Feedback**: Clicking Upgrade/Promote now reports the exact missing resources when unaffordable, or opens a hand-inked parchment confirmation dialog (`#parchment-upgrade-confirm`) displaying the upgrade summary, resource cost, `✓ Confirm`, and `× Cancel`.

### Changed
- **Pen Category Menu First & Filtered Build Categories**: Clicking the Ink Pen now opens the pen category selector (`#parchment-pen-submenu`) first instead of jumping straight into the Build Menu, and each pen mode filters the Build Menu to only its own categories (Structure shows buildings/townsfolk, Nature shows nature/sea, Landmark shows props/bridges, Road enters road tracing).
- **Redesigned Mobile NPC Inspect & Loop Settings UI**: Reflowed `.parchment-npc-sheet` into a full-height, non-overlapping right parchment drawer on mobile with stacked loop step cards and 34–40 px tap targets for editing NPC routines.

### Fixed
- **Persistent Road Confirmation UI & Always-Visible `- - -` Preview**: Moved `#parchment-road-controls` to screen space (`position: fixed; z-index: 88;`) anchored near the drawn road while avoiding the expanded Quest panel and tracking camera pan/zoom without disappearing; ensured the dashed `- - -` road preview stroke renders immediately on pointerdown and stays visible at all zoom levels.
- **Sticky Tap-to-Toggle Resource Tooltips**: Pinned tapped resource tooltips in `floatingTooltip.ts` (`pinnedTapEl`) so tapping Ink, Coins, Supplies, or Housing no longer flashes for a single frame and stays readable until tapping elsewhere or tapping the resource again.

## [0.2.5] - 2026-12-13

### Fixed
- **Stack Overflow (`Maximum call stack size exceeded`), Invisible Objects & Broken Road Drawing**: Fixed infinite recursion in `getRoadsArray()` (`cachedRoadsArray = Array.from(roads.values())`) that crashed layout and road tracing whenever building or drawing.
- **Mobile Keyboard Viewport Shrink**: Added `android:windowSoftInputMode="adjustNothing"` in `AndroidManifest.xml` and `interactive-widget=overlays-content` in `game/index.html` so opening the on-screen keyboard never shrinks the game screen.
- **Expanded Royal Quests & Resource Tap Tooltips**: Kept the Royal Quests panel expanded by default, positioned lower beneath the resource bar (`+58px`), and enabled tap-to-show hand-inked tooltips on all top-left resource counters.
- **Forced Google Play In-App Update**: Updated `MainActivity.java` to enforce `AppUpdateType.IMMEDIATE` whenever an update is available on Google Play and re-prompt if dismissed until the update is installed.

## [0.2.4] - 2026-12-13

### Fixed
- **Invisible Placed Objects on Mobile**: Placed and upgraded buildings, villagers, nature, and ships now render directly from their local prebuilt SVG asset paths (`directAssetUrl`) instead of re-baking huge SVG data URLs through canvas rasterization, and `svgRasterizer.ts` now rejects blank/transparent rasterization results so Android WebView never overwrites visible artwork with empty PNGs.
- **Overlapping HUD & Quest Text**: Turned the mobile resource HUD into a clean, single-row non-wrapping parchment strip, placed the collapsible Royal Quests scroll cleanly beneath it (starting collapsed on mobile so it never obscures the map), and anchored the placement/road mode bar cleanly above the bottom tool dock.
- **Mobile Road Drawing**: Prevented the soft keyboard from popping up over the map when finishing a road trace on touch devices, pre-filled the selected road style for 1-tap confirmation, and added a clear road-tracing status bar with a `Done` button.
- **Mobile Menu Button & Unsaved Progress Warning**: Raised `.parchment-corner-actions` above overlays, stopped touch propagation on the corner bar, guarded `exitToMainMenu` against storage errors, and added a hand-inked confirmation dialog warning that the current version does not save progression when leaving or returning to the Main Menu.

### Changed
- **Hand-Inked Parchment Build Menu**: Redesigned `#parchment-build-tray` from rounded web styling into Cartographer's double-ruled aged parchment and iron-gall ink aesthetic (`mix-blend-mode: multiply` artwork on vellum, calligraphic underlined tabs), and simplified the mobile view by hiding search/favorites/meta clutter.
- **Mobile Editing & Selection QoL**: Added direct 1-finger drag to reposition any already-selected item on touch, added 1-tap `−` / `+` resize buttons and an explicit `×` close-selection button to the selection ring, and enlarged touch corner resize handles to 28×28 px.

## [0.2.3] - 2026-12-11

### Added
- **Google Play In-App Updates API**: Integrated `com.google.android.play:app-update:2.1.0` in `MainActivity.java` so Cartographer automatically checks Google Play for updates every time the app opens and prompts the user via the native Google Play update flow (`FLEXIBLE` with `IMMEDIATE` fallback).

## [0.2.2] - 2026-12-11

### Added
- **Full Mobile Touch Playability & QoL**:
  - **1-Finger Pan & Tap + 2-Finger Pinch**: 1-finger drag pans the parchment smoothly across all modes (including initial Draw mode) while 1-finger tap places structures/NPCs or selects items, and 2-finger pinch zooms/pans cleanly while cancelling pending taps or traces.
  - **On-Screen Zoom Controls & Placement Banner**: Added hand-inked `+` / `−` zoom buttons on mobile, auto-collapsing Build Menu on item selection, and a compact top-center placement banner (`Tap map to place`, `Build Menu`, `Done`).
  - **Touch-Aware Quests & Collapsible Quest Panel**: Updated quest hints for touch controls and made the Royal Quests list collapsible on mobile screens.
  - **Mobile Landscape Layout & Safe Areas**: Added `touch-action: none` on map surfaces, safe-area insets for notches/cutouts, 40 px+ touch targets, and responsive Main Menu scaling for landscape phones.

### Fixed
- **Strict Landscape Orientation Lock**: Enforced `sensorLandscape` in `MainActivity.java` (`setRequestedOrientation`) and `AndroidManifest.xml` (`android:resizeableActivity="false"`), plus `screen.orientation.lock("landscape")` on boot and immersive bar re-hiding on focus change.
- **Hidden Fullscreen Toggle on Mobile**: Removed `#fullscreen-toggle` / `.hud-corner` on native Android and touch mobile devices while preserving desktop/Electron fullscreen.
- **Non-Sticky Touch Tooltips**: Disabled hover tooltips for `pointerType === "touch"` in `src/floatingTooltip.ts` so tooltips never remain stuck after tapping buttons.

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
