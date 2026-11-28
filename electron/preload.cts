import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import type {
  ApiResult,
  ApiStatusResult,
  CompileNpcLoopRequest,
  CompileNpcLoopResult,
  EspressoDrawRequest,
  EspressoDrawResult,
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
});
