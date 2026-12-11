/**
 * Runtime platform & touch-input detection helpers for Cartographer.
 * Distinguishes native Android (Capacitor) / mobile touch devices from desktop / Electron.
 */

interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    getPlatform?: () => string;
  };
}

export function isNativeMobileApp(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  const cap = (window as CapacitorWindow).Capacitor;
  if (typeof cap?.isNativePlatform === "function") {
    try {
      return cap.isNativePlatform();
    } catch {
      return false;
    }
  }
  return false;
}

export function isTouchDevice(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  if (isNativeMobileApp()) {
    return true;
  }
  try {
    if (window.matchMedia?.("(pointer: coarse)").matches) {
      return true;
    }
  } catch {
    // ignore matchMedia errors in non-browser test environments
  }
  const touchPoints =
    typeof navigator !== "undefined" ? navigator.maxTouchPoints ?? 0 : 0;
  return touchPoints > 0 && window.innerWidth <= 1024;
}

export function isCompactMobileViewport(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  return isTouchDevice() || window.innerHeight <= 520 || window.innerWidth <= 768;
}

export function lockLandscapeOrientation(): void {
  if (typeof window === "undefined") {
    return;
  }
  const orientation = window.screen?.orientation as
    | (ScreenOrientation & { lock?: (orientation: string) => Promise<void> })
    | undefined;
  if (typeof orientation?.lock === "function") {
    void orientation.lock("landscape").catch(() => {
      // Browsers outside fullscreen or unsupported environments may reject; native Android enforces sensorLandscape.
    });
  }
}
