import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";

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
