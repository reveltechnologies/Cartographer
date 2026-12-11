import { isNativeMobileApp, isTouchDevice } from "./platform";
import { createInkIconElement } from "./uiIcons";

interface WebkitDocument extends Document {
  webkitFullscreenElement?: Element | null;
  webkitFullscreenEnabled?: boolean;
  webkitExitFullscreen?: () => Promise<void> | void;
}

interface WebkitElement extends HTMLElement {
  webkitRequestFullscreen?: () => Promise<void> | void;
}

export interface FullscreenControlOptions {
  button: HTMLButtonElement;
  notice: HTMLElement;
  target?: HTMLElement;
}

function getFullscreenElement(): Element | null {
  const doc = document as WebkitDocument;
  return document.fullscreenElement ?? doc.webkitFullscreenElement ?? null;
}

function isFullscreenSupported(target: HTMLElement): boolean {
  const doc = document as WebkitDocument;
  const el = target as WebkitElement;
  const enabled = document.fullscreenEnabled ?? doc.webkitFullscreenEnabled ?? true;
  const hasRequest =
    typeof target.requestFullscreen === "function" ||
    typeof el.webkitRequestFullscreen === "function";

  return Boolean(enabled && hasRequest);
}

async function enterFullscreen(target: HTMLElement): Promise<void> {
  const el = target as WebkitElement;
  if (typeof target.requestFullscreen === "function") {
    await target.requestFullscreen();
    return;
  }
  if (typeof el.webkitRequestFullscreen === "function") {
    await el.webkitRequestFullscreen();
    return;
  }
  throw new Error("Fullscreen API unavailable");
}

async function exitFullscreen(): Promise<void> {
  const doc = document as WebkitDocument;
  if (typeof document.exitFullscreen === "function") {
    await document.exitFullscreen();
    return;
  }
  if (typeof doc.webkitExitFullscreen === "function") {
    await doc.webkitExitFullscreen();
  }
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    target.isContentEditable ||
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT"
  );
}

export function setupFullscreenControl({
  button,
  notice,
  target = document.documentElement,
}: FullscreenControlOptions): () => void {
  const desktopWindow = window.cartographerWindow;
  // Mobile / native Android games run natively fullscreen and must never show a fullscreen toggle button.
  if (!desktopWindow && (isNativeMobileApp() || isTouchDevice())) {
    button.hidden = true;
    button.style.display = "none";
    notice.hidden = true;
    const corner = button.closest<HTMLElement>(".hud-corner");
    if (corner) {
      corner.hidden = true;
      corner.style.display = "none";
    }
    return () => {};
  }
  let noticeTimer: number | undefined;
  let hideTimer: number | undefined;

  // Mount hand-inked fullscreen icon assets (local ink SVGs with bold fallback).
  if (button.childElementCount === 0) {
    button.append(
      createInkIconElement("tool-fullscreen-enter", {
        size: 40,
        className: "icon icon-enter",
      }),
      createInkIconElement("tool-fullscreen-exit", {
        size: 40,
        className: "icon icon-exit",
      }),
    );
  }

  const showNotice = (message: string): void => {
    window.clearTimeout(noticeTimer);
    window.clearTimeout(hideTimer);

    notice.textContent = message;
    notice.hidden = false;
    requestAnimationFrame(() => {
      notice.dataset["visible"] = "true";
    });

    noticeTimer = window.setTimeout(() => {
      notice.dataset["visible"] = "false";
      hideTimer = window.setTimeout(() => {
        notice.hidden = true;
      }, 200);
    }, 3200);
  };

  const applyButtonState = (active: boolean): void => {
    const label = active ? "Exit fullscreen (F)" : "Enter fullscreen (F)";
    button.dataset["fullscreen"] = active ? "true" : "false";
    button.setAttribute("aria-pressed", String(active));
    button.setAttribute("aria-label", label);
    button.dataset["tooltip"] = label;
    button.dataset["tooltipPos"] = "bottom-right";
    button.removeAttribute("title");
  };

  const syncDomButtonState = (): void => {
    applyButtonState(getFullscreenElement() !== null);
  };

  const toggleFullscreen = async (): Promise<void> => {
    if (desktopWindow) {
      try {
        const active = await desktopWindow.toggleFullscreen();
        applyButtonState(active);
      } catch {
        showNotice("Could not toggle desktop fullscreen window.");
      }
      return;
    }

    if (getFullscreenElement() !== null) {
      try {
        await exitFullscreen();
      } catch {
        showNotice("Could not exit browser fullscreen. Press Esc to exit.");
      } finally {
        syncDomButtonState();
      }
      return;
    }

    if (!isFullscreenSupported(target)) {
      showNotice("Browser fullscreen is unavailable here; using full viewport.");
      return;
    }

    try {
      await enterFullscreen(target);
    } catch {
      showNotice("Browser fullscreen was blocked; stage remains full viewport.");
    } finally {
      syncDomButtonState();
    }
  };

  const onButtonClick = (): void => {
    void toggleFullscreen();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (
      event.repeat ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      isEditableTarget(event.target)
    ) {
      return;
    }

    if (event.key === "f" || event.key === "F") {
      event.preventDefault();
      void toggleFullscreen();
    }
  };

  button.addEventListener("click", onButtonClick);
  window.addEventListener("keydown", onKeyDown);

  let removeDesktopListener: (() => void) | undefined;
  if (desktopWindow) {
    removeDesktopListener = desktopWindow.onFullscreenChange(applyButtonState);
    void desktopWindow
      .isFullscreen()
      .then(applyButtonState)
      .catch(() => {
        applyButtonState(false);
      });
  } else {
    document.addEventListener("fullscreenchange", syncDomButtonState);
    document.addEventListener("webkitfullscreenchange", syncDomButtonState);
    syncDomButtonState();
  }

  return () => {
    window.clearTimeout(noticeTimer);
    window.clearTimeout(hideTimer);
    button.removeEventListener("click", onButtonClick);
    window.removeEventListener("keydown", onKeyDown);
    if (removeDesktopListener) {
      removeDesktopListener();
    } else {
      document.removeEventListener("fullscreenchange", syncDomButtonState);
      document.removeEventListener("webkitfullscreenchange", syncDomButtonState);
    }
  };
}
