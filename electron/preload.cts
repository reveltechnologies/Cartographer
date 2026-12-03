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
    const wrapped = (_event: IpcRendererEvent, isFullscreen: boolean) => {
      listener(Boolean(isFullscreen));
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
