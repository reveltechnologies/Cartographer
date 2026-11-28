import type {
  ApiResult,
  ApiStatusResult,
  CompileNpcLoopRequest,
  CompileNpcLoopResult,
  EspressoDrawRequest,
  EspressoDrawResult,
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
}

declare global {
  interface Window {
    cartographerWindow?: CartographerWindowApi;
    cartographerApi?: CartographerApiBridge;
  }
}
