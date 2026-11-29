import "./style.css";
import {
  categorizeBlueprint,
  compileNpcLoop,
  draftNpc,
  evaluateNpcFit,
  evaluateStructure,
  evaluateStructureRedraw,
  generateDrawing,
  getGradiumVoices,
  locateStructureAnchors,
  normalizeNpcStep,
  scriptNpcVoices,
  synthesizeSpeech,
} from "./apiClient";
import { installFloatingTooltip } from "./floatingTooltip";
import { setupFullscreenControl } from "./fullscreen";
import {
  createGameSaveStore,
  VOICE_MUTED_STORAGE_KEY,
} from "./gameSaveStore";
import { buildInkPrompt } from "./inkStyle";
import {
  createMainMenu,
  type MainMenuController,
  type MainMenuMode,
} from "./mainMenu";
import { renderParchment } from "./parchment";
import {
  createParchmentLayer,
  type ParchmentLayerController,
} from "./parchmentLayer";

function readStoredVoiceMuted(): boolean {
  try {
    return window.localStorage?.getItem(VOICE_MUTED_STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

function writeStoredVoiceMuted(muted: boolean): void {
  try {
    window.localStorage?.setItem(VOICE_MUTED_STORAGE_KEY, muted ? "true" : "false");
  } catch {
    // ignore storage errors
  }
}

function boot(): void {
  const stage = document.getElementById("stage");
  const canvas = document.getElementById("parchment-canvas");
  const fullscreenButton = document.getElementById("fullscreen-toggle");
  const fullscreenNotice = document.getElementById("fullscreen-notice");

  if (
    !(stage instanceof HTMLElement) ||
    !(canvas instanceof HTMLCanvasElement) ||
    !(fullscreenButton instanceof HTMLButtonElement) ||
    !(fullscreenNotice instanceof HTMLElement)
  ) {
    throw new Error("Cartographer stage elements failed to initialize.");
  }

  const saveStore = createGameSaveStore();
  let voiceMuted = readStoredVoiceMuted();
  let parchmentLayer: ParchmentLayerController | undefined;
  let activeGameMode: MainMenuMode | undefined;
  let mainMenu: MainMenuController | undefined;
  let transitioning = false;

  const setVoiceMuted = (muted: boolean): void => {
    voiceMuted = muted;
    writeStoredVoiceMuted(muted);
  };

  let resizeFrame: number | undefined;
  const redraw = (): void => {
    resizeFrame = undefined;
    const rect = stage.getBoundingClientRect();
    const width = rect.width || window.innerWidth;
    const height = rect.height || window.innerHeight;
    if (parchmentLayer) {
      parchmentLayer.layout();
    } else {
      renderParchment(canvas, width, height, {
        worldStage: "town_0",
        surfaceMode: "normal",
        sheetBoundsPx: {
          left: 0,
          top: 0,
          right: width,
          bottom: height,
        },
        camera: { tx: 0, ty: 0, zoom: 1.25 },
      });
    }
  };

  const openMainMenu = async (): Promise<void> => {
    if (mainMenu) {
      return;
    }
    const savedList = await saveStore.listSavedModes();
    if (parchmentLayer) {
      return;
    }
    redraw();
    mainMenu = createMainMenu({
      stage,
      initialMuted: voiceMuted,
      onMutedChange: setVoiceMuted,
      savedModes: new Set(savedList),
      onSelectMode: (mode) => {
        mainMenu = undefined;
        void startGame(mode);
      },
    });
  };

  const exitToMainMenu = async (): Promise<void> => {
    if (!parchmentLayer || !activeGameMode || transitioning) {
      return;
    }
    transitioning = true;
    try {
      const modeToSave = activeGameMode;
      const snapshot = parchmentLayer.exportSaveSnapshot();
      await saveStore.saveMode(modeToSave, snapshot);
      parchmentLayer.destroy();
      parchmentLayer = undefined;
      activeGameMode = undefined;
      await openMainMenu();
    } finally {
      transitioning = false;
    }
  };

  const startGame = async (mode: MainMenuMode): Promise<void> => {
    if (parchmentLayer || transitioning) {
      return;
    }
    transitioning = true;
    try {
      const savedSnapshot = await saveStore.loadMode(mode);
      activeGameMode = mode;
      parchmentLayer = createParchmentLayer({
        stage,
        initialScale: "town",
        gameMode: mode,
        ...(savedSnapshot ? { initialSave: savedSnapshot } : {}),
        initialVoiceMuted: voiceMuted,
        onVoiceMutedChange: setVoiceMuted,
        onSaveStateChange: (snapshot) => {
          void saveStore.saveMode(mode, snapshot);
        },
        onExitToMainMenu: () => {
          void exitToMainMenu();
        },
        generateItem: ({ subject, category, scale, tier, role, bypassCache, referenceImage, placementZone }) => {
          const built = buildInkPrompt({
            subject,
            ...(category !== undefined ? { category } : {}),
            scale,
            tier,
            kind: role === "map" ? "map" : role === "npc" ? "npc" : "drawing",
            hasReferenceImage: Boolean(referenceImage),
            ...(placementZone !== undefined ? { placementZone } : {}),
          });
          return generateDrawing({
            prompt: built.prompt,
            kind: built.kind,
            ...(referenceImage !== undefined ? { referenceImage } : {}),
            ...(bypassCache !== undefined ? { bypassCache } : {}),
          });
        },
        compileLoop: (request) => compileNpcLoop(request),
        evaluateStructure: (request) => evaluateStructure(request),
        evaluateStructureRedraw: (request) => evaluateStructureRedraw(request),
        evaluateNpcFit: (request) => evaluateNpcFit(request),
        draftNpc: (request) => draftNpc(request),
        normalizeStep: (request) => normalizeNpcStep(request),
        categorizeBlueprint: (request) => categorizeBlueprint(request),
        locateAnchors: (request) => locateStructureAnchors(request),
        synthesizeSpeech: (request) => synthesizeSpeech(request),
        scriptNpcVoices: (request) => scriptNpcVoices(request),
        getGradiumVoices: () => getGradiumVoices(),
      });
      parchmentLayer.layout();
      // Persist initial mode session state immediately so returning to Main Menu tracks active modes cleanly.
      saveStore.saveModeSync(mode, parchmentLayer.exportSaveSnapshot());
    } finally {
      transitioning = false;
    }
  };

  const scheduleRedraw = (): void => {
    if (resizeFrame !== undefined) {
      return;
    }
    resizeFrame = window.requestAnimationFrame(redraw);
  };

  redraw();

  window.addEventListener("resize", scheduleRedraw);
  window.addEventListener("beforeunload", () => {
    if (parchmentLayer && activeGameMode) {
      saveStore.saveModeSync(activeGameMode, parchmentLayer.exportSaveSnapshot());
    }
  });
  const observer = new ResizeObserver(scheduleRedraw);
  observer.observe(stage);

  setupFullscreenControl({
    button: fullscreenButton,
    notice: fullscreenNotice,
    target: document.documentElement,
  });

  installFloatingTooltip(document);

  void openMainMenu();
}

boot();
