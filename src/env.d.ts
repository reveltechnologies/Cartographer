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
} from "./apiTypes";

export interface CartographerWindowApi {
  isFullscreen(): Promise<boolean>;
  toggleFullscreen(): Promise<boolean>;
  onFullscreenChange(listener: (isFullscreen: boolean) => void): () => void;
}

export interface CartographerApiBridge {
  getStatus(): Promise<ApiResult<ApiStatusResult>>;
  generateDrawing(
    request: EspressoDrawRequest,
  ): Promise<ApiResult<EspressoDrawResult>>;
  compileNpcLoop(
    request: CompileNpcLoopRequest,
  ): Promise<ApiResult<CompileNpcLoopResult>>;
  evaluateStructure(
    request: EvaluateStructureRequest,
  ): Promise<ApiResult<EvaluateStructureResult>>;
  evaluateStructureRedraw(
    request: EvaluateStructureRedrawRequest,
  ): Promise<ApiResult<EvaluateStructureRedrawResult>>;
  evaluateNpcFit(
    request: EvaluateNpcFitRequest,
  ): Promise<ApiResult<EvaluateNpcFitResult>>;
  draftNpc(request: DraftNpcRequest): Promise<ApiResult<DraftNpcResult>>;
  normalizeNpcStep(
    request: NormalizeNpcStepRequest,
  ): Promise<ApiResult<NormalizeNpcStepResult>>;
  categorizeBlueprint(
    request: CategorizeBlueprintRequest,
  ): Promise<ApiResult<CategorizeBlueprintResult>>;
  locateStructureAnchors(
    request: LocateStructureAnchorsRequest,
  ): Promise<ApiResult<LocateStructureAnchorsResult>>;
  getGradiumVoices(): Promise<ApiResult<GradiumVoicesResult>>;
  synthesizeSpeech(
    request: GradiumTtsRequest,
  ): Promise<ApiResult<GradiumTtsResult>>;
  scriptNpcVoices(
    request: ScriptNpcVoicesRequest,
  ): Promise<ApiResult<ScriptNpcVoicesResult>>;
}

declare global {
  interface Window {
    cartographerWindow?: CartographerWindowApi;
    cartographerApi?: CartographerApiBridge;
  }
}
