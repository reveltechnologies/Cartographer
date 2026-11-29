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
import { buildInkPrompt } from "./inkStyle";
import { createMainMenu, type MainMenuMode } from "./mainMenu";
import { renderParchment } from "./parchment";
import {
  createParchmentLayer,
  type ParchmentLayerController,
} from "./parchmentLayer";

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

  let parchmentLayer: ParchmentLayerController | undefined;

  const startGame = (mode: MainMenuMode): void => {
    if (parchmentLayer) {
      return;
    }
    parchmentLayer = createParchmentLayer({
      stage,
      initialScale: "town",
      gameMode: mode,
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

  const scheduleRedraw = (): void => {
    if (resizeFrame !== undefined) {
      return;
    }
    resizeFrame = window.requestAnimationFrame(redraw);
  };

  redraw();

  window.addEventListener("resize", scheduleRedraw);
  const observer = new ResizeObserver(scheduleRedraw);
  observer.observe(stage);

  setupFullscreenControl({
    button: fullscreenButton,
    notice: fullscreenNotice,
    target: document.documentElement,
  });

  installFloatingTooltip(document);

  createMainMenu({
    stage,
    onSelectMode: startGame,
  });
}

boot();
