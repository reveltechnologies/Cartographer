import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type {
  ApiResult,
  ApiStatusResult,
  CategorizeBlueprintRequest,
  CategorizeBlueprintResult,
  CompileNpcLoopRequest,
  CompileNpcLoopResult,
  DraftNpcRequest,
  DraftNpcResult,
  EspressoDrawRequest,
  EspressoDrawResult,
  EvaluateNpcFitRequest,
  EvaluateNpcFitResult,
  EvaluateStructureRedrawRequest,
  EvaluateStructureRedrawResult,
  EvaluateStructureRequest,
  EvaluateStructureResult,
  GradiumTtsRequest,
  GradiumTtsResult,
  GradiumVoicesResult,
  LocateStructureAnchorsRequest,
  LocateStructureAnchorsResult,
  NormalizeNpcStepRequest,
  NormalizeNpcStepResult,
  ScriptNpcVoicesRequest,
  ScriptNpcVoicesResult,
} from "./api/types.js";

const FULLSCREEN_CHANGED_CHANNEL = "window:fullscreen-changed";

contextBridge.exposeInMainWorld("cartographerWindow", {
  isFullscreen(): Promise<boolean> {
    return ipcRenderer.invoke("window:is-fullscreen");
  },

  toggleFullscreen(): Promise<boolean> {
    return ipcRenderer.invoke("window:toggle-fullscreen");
  },

  onFullscreenChange(listener: (isFullscreen: boolean) => void): () => void {
    const wrapped = (_event: IpcRendererEvent, isFullscreen: boolean): void => {
      listener(isFullscreen);
    };
    ipcRenderer.on(FULLSCREEN_CHANGED_CHANNEL, wrapped);
    return () => {
      ipcRenderer.removeListener(FULLSCREEN_CHANGED_CHANNEL, wrapped);
    };
  },
});

contextBridge.exposeInMainWorld("cartographerSave", {
  saveMode(mode: "campaign" | "sandbox" | "quick-demo", rawJson: string): Promise<boolean> {
    return ipcRenderer.invoke("save:write-mode", mode, rawJson);
  },

  loadMode(mode: "campaign" | "sandbox" | "quick-demo"): Promise<string | null> {
    return ipcRenderer.invoke("save:read-mode", mode);
  },

  listSavedModes(): Promise<Array<"campaign" | "sandbox" | "quick-demo">> {
    return ipcRenderer.invoke("save:list-modes");
  },

  deleteMode(mode: "campaign" | "sandbox" | "quick-demo"): Promise<boolean> {
    return ipcRenderer.invoke("save:delete-mode", mode);
  },

  clearAll(): Promise<boolean> {
    return ipcRenderer.invoke("save:clear-all");
  },
});

contextBridge.exposeInMainWorld("cartographerApi", {
  getStatus(): Promise<ApiResult<ApiStatusResult>> {
    return ipcRenderer.invoke("api:status");
  },

  generateDrawing(
    request: EspressoDrawRequest,
  ): Promise<ApiResult<EspressoDrawResult>> {
    return ipcRenderer.invoke("api:generate-drawing", request);
  },

  compileNpcLoop(
    request: CompileNpcLoopRequest,
  ): Promise<ApiResult<CompileNpcLoopResult>> {
    return ipcRenderer.invoke("api:compile-npc-loop", request);
  },

  evaluateStructure(
    request: EvaluateStructureRequest,
  ): Promise<ApiResult<EvaluateStructureResult>> {
    return ipcRenderer.invoke("api:evaluate-structure", request);
  },

  evaluateStructureRedraw(
    request: EvaluateStructureRedrawRequest,
  ): Promise<ApiResult<EvaluateStructureRedrawResult>> {
    return ipcRenderer.invoke("api:evaluate-structure-redraw", request);
  },

  evaluateNpcFit(
    request: EvaluateNpcFitRequest,
  ): Promise<ApiResult<EvaluateNpcFitResult>> {
    return ipcRenderer.invoke("api:evaluate-npc-fit", request);
  },

  draftNpc(request: DraftNpcRequest): Promise<ApiResult<DraftNpcResult>> {
    return ipcRenderer.invoke("api:draft-npc", request);
  },

  normalizeNpcStep(
    request: NormalizeNpcStepRequest,
  ): Promise<ApiResult<NormalizeNpcStepResult>> {
    return ipcRenderer.invoke("api:normalize-npc-step", request);
  },

  categorizeBlueprint(
    request: CategorizeBlueprintRequest,
  ): Promise<ApiResult<CategorizeBlueprintResult>> {
    return ipcRenderer.invoke("api:categorize-blueprint", request);
  },

  locateStructureAnchors(
    request: LocateStructureAnchorsRequest,
  ): Promise<ApiResult<LocateStructureAnchorsResult>> {
    return ipcRenderer.invoke("api:locate-anchors", request);
  },

  getGradiumVoices(): Promise<ApiResult<GradiumVoicesResult>> {
    return ipcRenderer.invoke("api:gradium-voices");
  },

  synthesizeSpeech(
    request: GradiumTtsRequest,
  ): Promise<ApiResult<GradiumTtsResult>> {
    return ipcRenderer.invoke("api:gradium-tts", request);
  },

  scriptNpcVoices(
    request: ScriptNpcVoicesRequest,
  ): Promise<ApiResult<ScriptNpcVoicesResult>> {
    return ipcRenderer.invoke("api:script-npc-voices", request);
  },
});
