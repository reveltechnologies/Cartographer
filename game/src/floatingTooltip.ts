/**
 * Single top-level fixed viewport tooltip portal for all `[data-tooltip]` elements.
 *
 * Replaces CSS `[data-tooltip]::after` pseudo-elements so tooltips:
 * - Never get clipped by `overflow: hidden` inspect sheets (e.g. Castle / NPC / Building panels).
 * - Never inherit parent button opacity (`0.42` disabled / `0.84` dock), staying 100% solid opaque.
 * - Never leave Chromium GPU composite trail/edge artifacts on fade-in/out inside transformed layers.
 * - Automatically flip & clamp inside the viewport and work reliably on disabled buttons too.
 */

export type TooltipPreferredPos =
  | "top"
  | "bottom"
  | "bottom-left"
  | "bottom-right"
  | "top-right";

export interface TooltipPlacementInput {
  anchorRect: { left: number; top: number; right: number; bottom: number; width: number; height: number };
  /** Optional bounding rect of an open popup/submenu directly above the anchor (e.g. Ink Pen modes) that the tooltip must clear above. */
  clearAboveRect?: { top: number; bottom: number } | undefined;
  /** Minimum clearance in px above `anchorRect.top` when `clearAboveRect` is active (guards pop-in animations). */
  minClearAbovePx?: number | undefined;
  tipWidth: number;
  tipHeight: number;
  viewportWidth: number;
  viewportHeight: number;
  preferredPos?: TooltipPreferredPos;
  gap?: number;
  margin?: number;
}

export interface TooltipPlacementResult {
  left: number;
  top: number;
  resolvedSide: "top" | "bottom";
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function computeTooltipPlacement(
  input: TooltipPlacementInput,
): TooltipPlacementResult {
  const {
    anchorRect,
    clearAboveRect,
    minClearAbovePx = 0,
    tipWidth,
    tipHeight,
    viewportWidth,
    viewportHeight,
    preferredPos = "top",
    gap = 9,
    margin = 8,
  } = input;

  const wantsBottom =
    preferredPos === "bottom" ||
    preferredPos === "bottom-left" ||
    preferredPos === "bottom-right";

  const effectiveTopEdge = clearAboveRect
    ? Math.min(anchorRect.top - minClearAbovePx, clearAboveRect.top)
    : anchorRect.top;
  const aboveTop = effectiveTopEdge - gap - tipHeight;
  const belowTop = anchorRect.bottom + gap;
  const fitsAbove = aboveTop >= margin;
  const fitsBelow = belowTop + tipHeight <= viewportHeight - margin;

  let resolvedSide: "top" | "bottom";
  if (wantsBottom) {
    resolvedSide = fitsBelow || !fitsAbove ? "bottom" : "top";
  } else {
    resolvedSide = fitsAbove || !fitsBelow ? "top" : "bottom";
  }

  let rawLeft: number;
  if (preferredPos === "bottom-left") {
    rawLeft = anchorRect.left;
  } else if (preferredPos === "bottom-right" || preferredPos === "top-right") {
    rawLeft = anchorRect.right - tipWidth;
  } else {
    rawLeft = anchorRect.left + anchorRect.width * 0.5 - tipWidth * 0.5;
  }

  const rawTop = resolvedSide === "top" ? aboveTop : belowTop;
  const maxLeft = Math.max(margin, viewportWidth - tipWidth - margin);
  const maxTop = Math.max(margin, viewportHeight - tipHeight - margin);

  return {
    left: Math.round(clamp(rawLeft, margin, maxLeft)),
    top: Math.round(clamp(rawTop, margin, maxTop)),
    resolvedSide,
  };
}

function normalizePreferredPos(raw: string | undefined): TooltipPreferredPos {
  if (
    raw === "bottom" ||
    raw === "bottom-left" ||
    raw === "bottom-right" ||
    raw === "top-right"
  ) {
    return raw;
  }
  return "top";
}

function isElementVisible(el: HTMLElement): boolean {
  if (!el.isConnected || el.hidden) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

export function installFloatingTooltip(
  doc: Document = document,
): () => void {
  const existing = doc.getElementById("parchment-floating-tooltip");
  if (existing) {
    existing.remove();
  }

  const tipEl = doc.createElement("div");
  tipEl.id = "parchment-floating-tooltip";
  tipEl.className = "parchment-floating-tooltip";
  tipEl.setAttribute("role", "tooltip");
  tipEl.hidden = true;
  doc.body.appendChild(tipEl);

  let activeEl: HTMLElement | null = null;
  let pinnedTapEl: HTMLElement | null = null;
  let attrObserver: MutationObserver | null = null;

  const disconnectObserver = (): void => {
    if (attrObserver) {
      attrObserver.disconnect();
      attrObserver = null;
    }
  };

  const hide = (): void => {
    activeEl = null;
    pinnedTapEl = null;
    disconnectObserver();
    if (!tipEl.hidden) {
      tipEl.hidden = true;
      tipEl.textContent = "";
    }
  };

  const renderFor = (el: HTMLElement): void => {
    if (!isElementVisible(el)) {
      hide();
      return;
    }
    const text = el.dataset["tooltip"]?.trim() ?? "";
    if (!text) {
      hide();
      return;
    }

    const pos = normalizePreferredPos(el.dataset["tooltipPos"]);
    if (tipEl.textContent !== text) {
      tipEl.textContent = text;
    }
    tipEl.dataset["align"] =
      pos === "bottom-left"
        ? "left"
        : pos === "bottom-right" || pos === "top-right"
          ? "right"
          : "center";

    // Reveal off-position first so offsetWidth/offsetHeight reflect exact natural wrapped bounds.
    tipEl.hidden = false;
    const anchorRect = el.getBoundingClientRect();
    let clearAboveRect: { top: number; bottom: number } | undefined;
    let minClearAbovePx = 0;
    const clearAboveId = el.dataset["tooltipClearAbove"];
    if (clearAboveId) {
      const aboveEl = doc.getElementById(clearAboveId);
      if (aboveEl instanceof HTMLElement && isElementVisible(aboveEl)) {
        const r = aboveEl.getBoundingClientRect();
        clearAboveRect = { top: r.top, bottom: r.bottom };
        const rawMin = Number(el.dataset["tooltipClearMin"] ?? "0");
        if (Number.isFinite(rawMin) && rawMin > 0) {
          minClearAbovePx = rawMin;
        }
      }
    }
    const tipWidth = tipEl.offsetWidth || 120;
    const tipHeight = tipEl.offsetHeight || 28;
    const vw = doc.defaultView?.innerWidth ?? doc.documentElement.clientWidth;
    const vh = doc.defaultView?.innerHeight ?? doc.documentElement.clientHeight;

    const placed = computeTooltipPlacement({
      anchorRect,
      clearAboveRect,
      minClearAbovePx,
      tipWidth,
      tipHeight,
      viewportWidth: vw,
      viewportHeight: vh,
      preferredPos: pos,
    });
    tipEl.style.left = `${placed.left}px`;
    tipEl.style.top = `${placed.top}px`;
    tipEl.dataset["side"] = placed.resolvedSide;
  };

  const activate = (el: HTMLElement): void => {
    if (activeEl !== el) {
      disconnectObserver();
      activeEl = el;
      attrObserver = new MutationObserver(() => {
        if (!activeEl) return;
        renderFor(activeEl);
      });
      attrObserver.observe(el, {
        attributes: true,
        attributeFilter: [
          "data-tooltip",
          "data-tooltip-pos",
          "data-tooltip-clear-above",
          "aria-expanded",
          "hidden",
          "style",
          "class",
        ],
      });
    }
    renderFor(el);
  };

  const findTooltipHostAtPoint = (
    target: EventTarget | null,
    clientX?: number,
    clientY?: number,
  ): HTMLElement | null => {
    if (target instanceof Element) {
      const direct = target.closest<HTMLElement>("[data-tooltip]");
      if (direct && direct.dataset["tooltip"]?.trim()) {
        return direct;
      }
    }
    // Support tooltips on disabled <button disabled data-tooltip="..."> elements,
    // which browsers may skip in event.target during pointerover/pointermove.
    if (
      typeof clientX === "number" &&
      typeof clientY === "number" &&
      typeof doc.elementsFromPoint === "function"
    ) {
      const stack = doc.elementsFromPoint(clientX, clientY);
      for (const node of stack) {
        if (node === tipEl) continue;
        if (node instanceof HTMLElement && node.dataset["tooltip"]?.trim()) {
          return node;
        }
        // Stop once we pass through a non-disabled interactive container or reach the parchment surface.
        if (
          node instanceof HTMLElement &&
          (node.id === "parchment-canvas" || node.id === "stage")
        ) {
          break;
        }
      }
    }
    return null;
  };

  const onPointerMove = (ev: PointerEvent): void => {
    if (pinnedTapEl) {
      return;
    }
    if (ev.pointerType === "touch") {
      if (activeEl) hide();
      return;
    }
    // Do not show hover tooltips while actively dragging with a mouse button pressed.
    if (ev.buttons !== 0) {
      if (activeEl) hide();
      return;
    }
    const host = findTooltipHostAtPoint(ev.target, ev.clientX, ev.clientY);
    if (host) {
      activate(host);
    } else if (activeEl) {
      hide();
    }
  };

  const onPointerOver = (ev: PointerEvent): void => {
    if (pinnedTapEl || ev.pointerType === "touch") {
      return;
    }
    if (ev.buttons !== 0) {
      return;
    }
    const host = findTooltipHostAtPoint(ev.target, ev.clientX, ev.clientY);
    if (host) {
      activate(host);
    }
  };

  const onPointerLeaveWindow = (ev: PointerEvent): void => {
    if (pinnedTapEl) {
      return;
    }
    if (ev.relatedTarget === null) {
      hide();
    }
  };

  const onFocusIn = (ev: FocusEvent): void => {
    if (pinnedTapEl) {
      return;
    }
    const host = findTooltipHostAtPoint(ev.target);
    if (host && host.matches(":focus-visible")) {
      activate(host);
    }
  };

  const onFocusOut = (): void => {
    if (pinnedTapEl) {
      return;
    }
    hide();
  };

  const onPointerDown = (ev: PointerEvent): void => {
    const tapHost =
      ev.target instanceof Element
        ? ev.target.closest<HTMLElement>('[data-tooltip-tap="true"][data-tooltip]')
        : null;
    if (tapHost) {
      ev.stopPropagation();
      if (pinnedTapEl === tapHost && !tipEl.hidden) {
        hide();
      } else {
        pinnedTapEl = tapHost;
        activate(tapHost);
      }
      return;
    }
    hide();
  };

  const onDismiss = (): void => {
    if (pinnedTapEl) {
      return;
    }
    hide();
  };

  const onHardDismiss = (): void => {
    hide();
  };

  doc.addEventListener("pointerover", onPointerOver, true);
  doc.addEventListener("pointermove", onPointerMove, { capture: true, passive: true });
  doc.addEventListener("pointerout", onPointerLeaveWindow, true);
  doc.addEventListener("pointerdown", onPointerDown, true);
  doc.addEventListener("wheel", onHardDismiss, { capture: true, passive: true });
  doc.addEventListener("scroll", onDismiss, { capture: true, passive: true });
  doc.addEventListener("focusin", onFocusIn, true);
  doc.addEventListener("focusout", onFocusOut, true);
  doc.defaultView?.addEventListener("resize", onHardDismiss);
  doc.defaultView?.addEventListener("blur", onHardDismiss);

  return () => {
    hide();
    doc.removeEventListener("pointerover", onPointerOver, true);
    doc.removeEventListener("pointermove", onPointerMove, true);
    doc.removeEventListener("pointerout", onPointerLeaveWindow, true);
    doc.removeEventListener("pointerdown", onPointerDown, true);
    doc.removeEventListener("wheel", onHardDismiss, true);
    doc.removeEventListener("scroll", onDismiss, true);
    doc.removeEventListener("focusin", onFocusIn, true);
    doc.removeEventListener("focusout", onFocusOut, true);
    doc.defaultView?.removeEventListener("resize", onHardDismiss);
    doc.defaultView?.removeEventListener("blur", onHardDismiss);
    tipEl.remove();
  };
}
