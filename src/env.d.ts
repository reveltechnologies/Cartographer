export interface CartographerWindowApi {
  isFullscreen(): Promise<boolean>;
  toggleFullscreen(): Promise<boolean>;
  onFullscreenChange(listener: (isFullscreen: boolean) => void): () => void;
}

export interface CartographerSaveBridge {
  saveMode(mode: "campaign" | "sandbox" | "quick-demo", rawJson: string): Promise<boolean>;
  loadMode(mode: "campaign" | "sandbox" | "quick-demo"): Promise<string | null>;
  listSavedModes(): Promise<Array<"campaign" | "sandbox" | "quick-demo">>;
  deleteMode(mode: "campaign" | "sandbox" | "quick-demo"): Promise<boolean>;
  clearAll(): Promise<boolean>;
}

declare global {
  interface Window {
    cartographerWindow?: CartographerWindowApi;
    cartographerSave?: CartographerSaveBridge;
  }
}

export {};
