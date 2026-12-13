import "./style.css";
import { installFloatingTooltip } from "./floatingTooltip";
import { setupFullscreenControl } from "./fullscreen";
import {
  createGameSaveStore,
  VOICE_MUTED_STORAGE_KEY,
} from "./gameSaveStore";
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
import {
  isNativeMobileApp,
  isTouchDevice,
  lockLandscapeOrientation,
} from "./platform";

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
  if (isNativeMobileApp() || isTouchDevice()) {
    document.documentElement.dataset["mobile"] = "true";
    lockLandscapeOrientation();
  }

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
      try {
        const snapshot = parchmentLayer.exportSaveSnapshot();
        await saveStore.saveMode(modeToSave, snapshot);
      } catch {
        // Never block returning to Main Menu if local storage quota or serialization fails.
      }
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
        onSaveStateChange: (snapshot) => {
          void saveStore.saveMode(mode, snapshot);
        },
        onExitToMainMenu: () => {
          void exitToMainMenu();
        },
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
