import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, ipcMain, Menu, session } from "electron";
import { CartographerApiService } from "./api/apiService.js";
import { loadServerConfig } from "./api/env.js";
import { startApiHttpServer, type ApiHttpServerHandle } from "./api/httpServer.js";
import {
  deleteModeSnapshotFromDisk,
  isValidSessionSaveMode,
  listSavedModesOnDisk,
  loadModeSnapshotFromDisk,
  purgeAllSessionSaves,
  saveModeSnapshotToDisk,
} from "./sessionSaveManager.js";
import type {
  CategorizeBlueprintRequest,
  CompileNpcLoopRequest,
  DraftNpcRequest,
  EconomyResourceBundle,
  EspressoDrawRequest,
  EvaluateNpcFitRequest,
  EvaluateStructureRedrawRequest,
  EvaluateStructureRequest,
  GradiumTtsRequest,
  LocateStructureAnchorsRequest,
  NormalizeNpcStepRequest,
  NpcActionType,
  NpcFitStructureInput,
  NpcLoopStep,
  ScriptNpcVoicesRequest,
} from "./api/types.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PRELOAD_PATH = path.join(__dirname, "preload.cjs");
const RENDERER_INDEX_PATH = path.resolve(__dirname, "../../dist/index.html");
const PROJECT_ROOT = path.resolve(__dirname, "../..");

const FULLSCREEN_CHANGED_CHANNEL = "window:fullscreen-changed";

let httpServerHandle: ApiHttpServerHandle | undefined;
let quitCleanupCompleted = false;
let quitCleanupInProgress = false;

function getSessionSaveDir(): string {
  return path.join(app.getPath("userData"), "session-saves");
}

async function clearElectronSessionData(): Promise<void> {
  purgeAllSessionSaves(getSessionSaveDir());
  try {
    await session.defaultSession.clearStorageData({
      storages: ["localstorage", "indexdb"],
    });
    session.defaultSession.flushStorageData();
  } catch {
    // ignore storage errors during shutdown
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function initializeApiLayer(): { service: CartographerApiService; port: number } {
  const cwd = app.isPackaged ? path.dirname(app.getPath("exe")) : PROJECT_ROOT;
  const cacheDir = app.isPackaged
    ? path.join(app.getPath("userData"), "cache", "svg")
    : path.join(PROJECT_ROOT, ".cache", "svg");

  const config = loadServerConfig({ cwd, cacheDir });
  const service = new CartographerApiService({ config });
  return { service, port: config.port };
}

function registerIpcHandlers(service: CartographerApiService): void {
  ipcMain.handle("window:is-fullscreen", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    return win?.isFullScreen() ?? false;
  });

  ipcMain.handle("window:toggle-fullscreen", (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) {
      return false;
    }
    const nextState = !win.isFullScreen();
    win.setFullScreen(nextState);
    return nextState;
  });

  ipcMain.handle("save:write-mode", (_event, mode: unknown, rawJson: unknown) => {
    if (!isValidSessionSaveMode(mode) || typeof rawJson !== "string") {
      return false;
    }
    return saveModeSnapshotToDisk(getSessionSaveDir(), mode, rawJson);
  });

  ipcMain.handle("save:read-mode", (_event, mode: unknown) => {
    if (!isValidSessionSaveMode(mode)) {
      return null;
    }
    return loadModeSnapshotFromDisk(getSessionSaveDir(), mode);
  });

  ipcMain.handle("save:list-modes", () => {
    return listSavedModesOnDisk(getSessionSaveDir());
  });

  ipcMain.handle("save:delete-mode", (_event, mode: unknown) => {
    if (!isValidSessionSaveMode(mode)) {
      return false;
    }
    return deleteModeSnapshotFromDisk(getSessionSaveDir(), mode);
  });

  ipcMain.handle("save:clear-all", async () => {
    await clearElectronSessionData();
    return true;
  });

  ipcMain.handle("api:status", () => {
    return { ok: true as const, data: service.getStatus() };
  });

  ipcMain.handle("api:generate-drawing", (_event, rawRequest: unknown) => {
    const body = isRecord(rawRequest) ? rawRequest : {};
    const request: EspressoDrawRequest = {};
    if (typeof body["prompt"] === "string") {
      request.prompt = body["prompt"];
    }
    if (typeof body["referenceImage"] === "string" && body["referenceImage"].trim()) {
      request.referenceImage = body["referenceImage"];
    }
    const kind = body["kind"];
    if (
      kind === "auto" ||
      kind === "map" ||
      kind === "npc" ||
      kind === "drawing" ||
      kind === "diagram" ||
      kind === "chart"
    ) {
      request.kind = kind;
    }
    if (typeof body["labels"] === "boolean") {
      request.labels = body["labels"];
    }
    if (typeof body["language"] === "string") {
      request.language = body["language"];
    }
    if (typeof body["photo"] === "boolean") {
      request.photo = body["photo"];
    }
    if (typeof body["bypassCache"] === "boolean") {
      request.bypassCache = body["bypassCache"];
    }
    return service.generateDrawing(request);
  });

  ipcMain.handle("api:compile-npc-loop", (_event, rawRequest: unknown) => {
    const body = isRecord(rawRequest) ? rawRequest : {};
    const request: CompileNpcLoopRequest = {
      instruction: typeof body["instruction"] === "string" ? body["instruction"] : "",
    };
    if (typeof body["npcName"] === "string") {
      request.npcName = body["npcName"];
    }
    if (typeof body["role"] === "string") {
      request.role = body["role"];
    }
    if (typeof body["mapContext"] === "string") {
      request.mapContext = body["mapContext"];
    }
    return service.compileNpcLoop(request);
  });

  ipcMain.handle("api:evaluate-structure", (_event, rawRequest: unknown) => {
    const body = isRecord(rawRequest) ? rawRequest : {};
    const rawScale = body["scale"];
    const scale: EvaluateStructureRequest["scale"] =
      rawScale === "city" ||
      rawScale === "district" ||
      rawScale === "region" ||
      rawScale === "continent"
        ? rawScale
        : "town";
    const request: EvaluateStructureRequest = {
      scale,
      tier:
        typeof body["tier"] === "number" && Number.isFinite(body["tier"])
          ? body["tier"]
          : 1,
      regionAreaRatio:
        typeof body["regionAreaRatio"] === "number" &&
        Number.isFinite(body["regionAreaRatio"])
          ? body["regionAreaRatio"]
          : 0.06,
    };
    if (typeof body["subject"] === "string") {
      request.subject = body["subject"];
    }
    if (typeof body["referenceImage"] === "string" && body["referenceImage"].trim()) {
      request.referenceImage = body["referenceImage"];
    }
    if (typeof body["widthPx"] === "number" && Number.isFinite(body["widthPx"])) {
      request.widthPx = body["widthPx"];
    }
    if (typeof body["heightPx"] === "number" && Number.isFinite(body["heightPx"])) {
      request.heightPx = body["heightPx"];
    }
    if (typeof body["existingLandmarks"] === "string") {
      request.existingLandmarks = body["existingLandmarks"];
    }
    if (Array.isArray(body["existingCategories"])) {
      const cats = body["existingCategories"]
        .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
        .map((c) => c.trim())
        .slice(0, 24);
      if (cats.length > 0) {
        request.existingCategories = cats;
      }
    }
    if (typeof body["isMainBuilding"] === "boolean") {
      request.isMainBuilding = body["isMainBuilding"];
    }
    return service.evaluateStructure(request);
  });

  ipcMain.handle("api:evaluate-structure-redraw", (_event, rawRequest: unknown) => {
    const body = isRecord(rawRequest) ? rawRequest : {};
    const parseBundle = (v: unknown): EconomyResourceBundle => {
      if (!isRecord(v)) return { ink: 0, coins: 0, supplies: 0 };
      const num = (x: unknown): number =>
        typeof x === "number" && Number.isFinite(x) && x >= 0 ? Math.round(x) : 0;
      return { ink: num(v["ink"]), coins: num(v["coins"]), supplies: num(v["supplies"]) };
    };
    const rawScale = body["scale"];
    const scale: EvaluateStructureRedrawRequest["scale"] =
      rawScale === "city" ||
      rawScale === "district" ||
      rawScale === "region" ||
      rawScale === "continent"
        ? rawScale
        : "town";
    const request: EvaluateStructureRedrawRequest = {
      previousSubject:
        typeof body["previousSubject"] === "string" ? body["previousSubject"] : "",
      previousCost: parseBundle(body["previousCost"]),
      previousHousingSlots:
        typeof body["previousHousingSlots"] === "number" &&
        Number.isFinite(body["previousHousingSlots"])
          ? Math.max(0, Math.round(body["previousHousingSlots"]))
          : 0,
      scale,
      regionAreaRatio:
        typeof body["regionAreaRatio"] === "number" &&
        Number.isFinite(body["regionAreaRatio"])
          ? body["regionAreaRatio"]
          : 0.06,
    };
    if (typeof body["previousSummary"] === "string") {
      request.previousSummary = body["previousSummary"];
    }
    if (isRecord(body["previousVisitYield"])) {
      request.previousVisitYield = parseBundle(body["previousVisitYield"]);
    }
    if (isRecord(body["previousConversion"])) {
      const c = body["previousConversion"];
      const t = c["trigger"];
      request.previousConversion = {
        input: parseBundle(c["input"]),
        output: parseBundle(c["output"]),
        trigger: t === "patron" || t === "worker" || t === "any" ? t : "worker",
        description: typeof c["description"] === "string" ? c["description"] : "",
      };
    }
    if (
      typeof body["previousReferenceImage"] === "string" &&
      body["previousReferenceImage"].trim()
    ) {
      request.previousReferenceImage = body["previousReferenceImage"];
    }
    if (typeof body["editText"] === "string") {
      request.editText = body["editText"];
    }
    if (
      typeof body["revisedReferenceImage"] === "string" &&
      body["revisedReferenceImage"].trim()
    ) {
      request.revisedReferenceImage = body["revisedReferenceImage"];
    }
    if (typeof body["widthPx"] === "number" && Number.isFinite(body["widthPx"])) {
      request.widthPx = body["widthPx"];
    }
    if (typeof body["heightPx"] === "number" && Number.isFinite(body["heightPx"])) {
      request.heightPx = body["heightPx"];
    }
    if (typeof body["existingLandmarks"] === "string") {
      request.existingLandmarks = body["existingLandmarks"];
    }
    if (Array.isArray(body["existingCategories"])) {
      const cats = body["existingCategories"]
        .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
        .map((c) => c.trim())
        .slice(0, 24);
      if (cats.length > 0) {
        request.existingCategories = cats;
      }
    }
    return service.evaluateStructureRedraw(request);
  });

  ipcMain.handle("api:evaluate-npc-fit", (_event, rawRequest: unknown) => {
    const body = isRecord(rawRequest) ? rawRequest : {};
    const validActions = new Set<NpcActionType>([
      "move_to",
      "patrol",
      "gather",
      "craft",
      "trade",
      "interact",
      "guard",
      "wait",
      "rest",
      "custom",
    ]);
    const rawSteps = Array.isArray(body["steps"]) ? body["steps"] : [];
    const steps: EvaluateNpcFitRequest["steps"] = rawSteps
      .filter(isRecord)
      .slice(0, 12)
      .map((s, idx) => {
        const act = typeof s["action"] === "string" ? (s["action"] as NpcActionType) : "custom";
        return {
          order:
            typeof s["order"] === "number" && Number.isFinite(s["order"])
              ? Math.max(1, Math.round(s["order"]))
              : idx + 1,
          action: validActions.has(act) ? act : "custom",
          target: typeof s["target"] === "string" ? s["target"] : "",
          summary: typeof s["summary"] === "string" ? s["summary"] : "",
        };
      });
    const rawStructures = Array.isArray(body["structures"]) ? body["structures"] : [];
    const structures: NpcFitStructureInput[] = rawStructures
      .filter(isRecord)
      .slice(0, 40)
      .map((s, idx) => {
        const entry: NpcFitStructureInput = {
          id: typeof s["id"] === "string" && s["id"] ? s["id"] : `struct_${idx + 1}`,
          label: typeof s["label"] === "string" ? s["label"] : "Structure",
          subject: typeof s["subject"] === "string" ? s["subject"] : "",
          housingSlots:
            typeof s["housingSlots"] === "number" && Number.isFinite(s["housingSlots"])
              ? Math.max(0, Math.round(s["housingSlots"]))
              : 0,
          concealsInside: Boolean(s["concealsInside"]),
          hasWorkYield: Boolean(s["hasWorkYield"]),
          hasPatronConversion: Boolean(s["hasPatronConversion"]),
          hasWorkerConversion: Boolean(s["hasWorkerConversion"]),
        };
        if (typeof s["summary"] === "string") {
          entry.summary = s["summary"];
        }
        if (typeof s["supportsRest"] === "boolean") {
          entry.supportsRest = s["supportsRest"];
        }
        if (Array.isArray(s["workRoles"])) {
          const roles = s["workRoles"]
            .filter((r): r is string => typeof r === "string" && r.trim().length > 0)
            .map((r) => r.trim())
            .slice(0, 8);
          if (roles.length > 0) {
            entry.workRoles = roles;
          }
        }
        return entry;
      });
    const request: EvaluateNpcFitRequest = {
      npcName: typeof body["npcName"] === "string" ? body["npcName"] : "Villager",
      role: typeof body["role"] === "string" ? body["role"] : "townsfolk",
      canWork: body["canWork"] === undefined ? true : Boolean(body["canWork"]),
      steps,
      structures,
    };
    return service.evaluateNpcFit(request);
  });

  ipcMain.handle("api:draft-npc", (_event, rawRequest: unknown) => {
    const body = isRecord(rawRequest) ? rawRequest : {};
    const request: DraftNpcRequest = {};
    if (typeof body["prompt"] === "string") {
      request.prompt = body["prompt"];
    }
    if (typeof body["referenceImage"] === "string" && body["referenceImage"].trim()) {
      request.referenceImage = body["referenceImage"];
    }
    const rawScale = body["scale"];
    if (
      rawScale === "town" ||
      rawScale === "city" ||
      rawScale === "district" ||
      rawScale === "region" ||
      rawScale === "continent"
    ) {
      request.scale = rawScale;
    }
    if (typeof body["mapContext"] === "string") {
      request.mapContext = body["mapContext"];
    }
    if (Array.isArray(body["existingCategories"])) {
      const cats = body["existingCategories"]
        .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
        .map((c) => c.trim())
        .slice(0, 24);
      if (cats.length > 0) {
        request.existingCategories = cats;
      }
    }
    if (typeof body["isRuler"] === "boolean") {
      request.isRuler = body["isRuler"];
    }
    if (typeof body["mainBuildingName"] === "string" && body["mainBuildingName"].trim()) {
      request.mainBuildingName = body["mainBuildingName"].trim();
    }
    return service.draftNpc(request);
  });

  ipcMain.handle("api:locate-anchors", (_event, rawRequest: unknown) => {
    const body = isRecord(rawRequest) ? rawRequest : {};
    const request: LocateStructureAnchorsRequest = {
      subject: typeof body["subject"] === "string" ? body["subject"] : "Structure",
      concealsInside: Boolean(body["concealsInside"]),
      imageDataUrl: typeof body["imageDataUrl"] === "string" ? body["imageDataUrl"] : "",
    };
    if (typeof body["summary"] === "string" && body["summary"].trim()) {
      request.summary = body["summary"].trim();
    }
    return service.locateStructureAnchors(request);
  });

  ipcMain.handle("api:categorize-blueprint", (_event, rawRequest: unknown) => {
    const body = isRecord(rawRequest) ? rawRequest : {};
    const request: CategorizeBlueprintRequest = {
      kind: body["kind"] === "npc" ? "npc" : "structure",
      label: typeof body["label"] === "string" ? body["label"] : "",
    };
    if (typeof body["subject"] === "string") {
      request.subject = body["subject"];
    }
    if (typeof body["npcRole"] === "string") {
      request.npcRole = body["npcRole"];
    }
    if (typeof body["summary"] === "string") {
      request.summary = body["summary"];
    }
    const rawScale = body["scale"];
    if (
      rawScale === "town" ||
      rawScale === "city" ||
      rawScale === "district" ||
      rawScale === "region" ||
      rawScale === "continent"
    ) {
      request.scale = rawScale;
    }
    if (Array.isArray(body["existingCategories"])) {
      const cats = body["existingCategories"]
        .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
        .map((c) => c.trim())
        .slice(0, 24);
      if (cats.length > 0) {
        request.existingCategories = cats;
      }
    }
    return service.categorizeBlueprint(request);
  });

  ipcMain.handle("api:normalize-npc-step", (_event, rawRequest: unknown) => {
    const body = isRecord(rawRequest) ? rawRequest : {};
    const validActions = new Set<NpcActionType>([
      "move_to",
      "patrol",
      "gather",
      "craft",
      "trade",
      "interact",
      "guard",
      "wait",
      "rest",
      "custom",
    ]);
    const request: NormalizeNpcStepRequest = {
      npcName: typeof body["npcName"] === "string" ? body["npcName"] : "Villager",
      role: typeof body["role"] === "string" ? body["role"] : "townsfolk",
      stepIndex:
        typeof body["stepIndex"] === "number" && Number.isFinite(body["stepIndex"])
          ? Math.max(0, Math.round(body["stepIndex"]))
          : 0,
    };
    if (isRecord(body["currentStep"])) {
      const s = body["currentStep"];
      const rawAct = typeof s["action"] === "string" ? (s["action"] as NpcActionType) : "custom";
      const step: NpcLoopStep = {
        id: typeof s["id"] === "string" && s["id"] ? s["id"] : "step_1",
        order: typeof s["order"] === "number" ? Math.max(1, Math.round(s["order"])) : 1,
        action: validActions.has(rawAct) ? rawAct : "custom",
        target: typeof s["target"] === "string" ? s["target"] : "town",
        summary: typeof s["summary"] === "string" ? s["summary"] : "",
        durationTicks:
          typeof s["durationTicks"] === "number" ? Math.max(1, Math.round(s["durationTicks"])) : 6,
      };
      if (typeof s["entersInterior"] === "boolean") {
        step.entersInterior = s["entersInterior"];
      }
      request.currentStep = step;
    }
    if (typeof body["editText"] === "string") {
      request.editText = body["editText"];
    }
    if (
      typeof body["presetAction"] === "string" &&
      validActions.has(body["presetAction"] as NpcActionType)
    ) {
      request.presetAction = body["presetAction"] as NpcActionType;
    }
    if (typeof body["presetTarget"] === "string") {
      request.presetTarget = body["presetTarget"];
    }
    if (typeof body["mapContext"] === "string") {
      request.mapContext = body["mapContext"];
    }
    return service.normalizeNpcStep(request);
  });

  ipcMain.handle("api:gradium-voices", () => {
    return service.getGradiumVoices();
  });

  ipcMain.handle("api:gradium-tts", (_event, rawRequest: unknown) => {
    const body = isRecord(rawRequest) ? rawRequest : {};
    const request: GradiumTtsRequest = {
      text: typeof body["text"] === "string" ? body["text"] : "",
    };
    if (typeof body["voiceId"] === "string" && body["voiceId"].trim()) {
      request.voiceId = body["voiceId"].trim();
    }
    if (typeof body["paddingBonus"] === "number" && Number.isFinite(body["paddingBonus"])) {
      request.paddingBonus = body["paddingBonus"];
    }
    if (typeof body["bypassCache"] === "boolean") {
      request.bypassCache = body["bypassCache"];
    }
    return service.synthesizeSpeech(request);
  });

  ipcMain.handle("api:script-npc-voices", (_event, rawRequest: unknown) => {
    const body = isRecord(rawRequest) ? rawRequest : {};
    const validActions = new Set<NpcActionType>([
      "move_to",
      "patrol",
      "gather",
      "craft",
      "trade",
      "interact",
      "guard",
      "wait",
      "rest",
      "custom",
    ]);
    const rawSteps = Array.isArray(body["steps"]) ? body["steps"] : [];
    const steps = rawSteps
      .filter(isRecord)
      .slice(0, 10)
      .map((s, idx) => {
        const act = typeof s["action"] === "string" ? (s["action"] as NpcActionType) : "custom";
        return {
          order:
            typeof s["order"] === "number" && Number.isFinite(s["order"])
              ? Math.max(1, Math.round(s["order"]))
              : idx + 1,
          action: validActions.has(act) ? act : "custom",
          target: typeof s["target"] === "string" ? s["target"] : "town",
          summary: typeof s["summary"] === "string" ? s["summary"] : "",
        };
      });
    const request: ScriptNpcVoicesRequest = {
      npcName: typeof body["npcName"] === "string" ? body["npcName"] : "Villager",
      role: typeof body["role"] === "string" ? body["role"] : "townsfolk",
      ...(typeof body["summary"] === "string" ? { summary: body["summary"] } : {}),
      ...(typeof body["isRuler"] === "boolean" ? { isRuler: body["isRuler"] } : {}),
      ...(steps.length > 0 ? { steps } : {}),
    };
    return service.scriptNpcVoices(request);
  });
}

function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    title: "Cartographer",
    width: 1280,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    fullscreen: true,
    autoHideMenuBar: true,
    backgroundColor: "#d6c29d",
    show: false,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.setMenuBarVisibility(false);

  win.once("ready-to-show", () => {
    win.show();
    win.focus();
  });

  const notifyFullscreen = (): void => {
    if (!win.isDestroyed()) {
      win.webContents.send(FULLSCREEN_CHANGED_CHANNEL, win.isFullScreen());
    }
  };

  win.on("enter-full-screen", notifyFullscreen);
  win.on("leave-full-screen", notifyFullscreen);

  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  const devServerUrl = process.env["VITE_DEV_SERVER_URL"];
  if (devServerUrl) {
    void win.loadURL(devServerUrl);
  } else {
    void win.loadFile(RENDERER_INDEX_PATH);
  }

  return win;
}

void app.whenReady().then(async () => {
  Menu.setApplicationMenu(null);
  // Start every Electron launch clean (also covers recovery from unexpected termination).
  await clearElectronSessionData();
  const { service, port } = initializeApiLayer();
  registerIpcHandlers(service);

  if (process.env["CARTOGRAPHER_DISABLE_HTTP"] !== "1") {
    try {
      httpServerHandle = await startApiHttpServer(service, {
        host: "127.0.0.1",
        port,
      });
    } catch (error) {
      const code =
        typeof error === "object" && error !== null && "code" in error
          ? String((error as { code?: unknown }).code)
          : "unknown";
      console.warn(
        `[Cartographer] Local HTTP API server did not bind to 127.0.0.1:${port} (${code}); Electron IPC remains active.`,
      );
    }
  }

  createMainWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on("before-quit", (event) => {
  if (quitCleanupCompleted) {
    return;
  }
  event.preventDefault();
  if (quitCleanupInProgress) {
    return;
  }
  quitCleanupInProgress = true;
  const handle = httpServerHandle;
  httpServerHandle = undefined;
  void (async () => {
    try {
      if (handle) {
        await handle.close();
      }
    } catch {
      // ignore close errors
    }
    // Delete all session-saved game modes and remembered builds when Electron closes.
    await clearElectronSessionData();
    quitCleanupCompleted = true;
    app.quit();
  })();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
