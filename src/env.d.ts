export interface CartographerWindowApi {
  isFullscreen(): Promise<boolean>;
  toggleFullscreen(): Promise<boolean>;
  onFullscreenChange(listener: (isFullscreen: boolean) => void): () => void;
}

declare global {
  interface Window {
    cartographerWindow?: CartographerWindowApi;
  }
}
