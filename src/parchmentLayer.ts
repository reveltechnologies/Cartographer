import { prepareSvgForParchment, type SanitizedSvg } from "./svgSanitizer";

export type ParchmentLayerRole = "map" | "npc";

export interface PlaceSvgInput {
  svg: string;
  label: string;
  role: ParchmentLayerRole;
  cacheKey?: string;
}

export interface ParchmentItemSnapshot {
  id: string;
  label: string;
  role: ParchmentLayerRole;
  cacheKey?: string;
  centerX: number;
  centerY: number;
  scale: number;
  intrinsicWidth: number;
  intrinsicHeight: number;
}

interface ParchmentItemState {
  id: string;
  label: string;
  role: ParchmentLayerRole;
  cacheKey: string | undefined;
  sanitized: SanitizedSvg;
  /** Normalized center coordinates (0..1) relative to stage dimensions. */
  centerX: number;
  centerY: number;
  /** Relative scale multiplier around the role's default parchment fit size. */
  scale: number;
  /** Monotonic ordering within the same role (maps always sit below NPCs). */
  order: number;
  element: HTMLDivElement;
}

export type ParchmentChangeListener = (
  items: ReadonlyArray<ParchmentItemSnapshot>,
  selectedId: string | null,
) => void;

export interface ParchmentLayerOptions {
  stage: HTMLElement;
  onChange?: ParchmentChangeListener;
}

export interface ParchmentLayerController {
  placeSvg(input: PlaceSvgInput): ParchmentItemSnapshot;
  selectItem(id: string | null): void;
  getSelectedId(): string | null;
  getItems(): ReadonlyArray<ParchmentItemSnapshot>;
  removeItem(id: string): boolean;
  setItemRole(id: string, role: ParchmentLayerRole): void;
  scaleItem(id: string, nextScale: number): void;
  bringForward(id: string): void;
  sendBackward(id: string): void;
  clear(): void;
  layout(): void;
  subscribe(listener: ParchmentChangeListener): () => void;
  destroy(): void;
}

type HandleCorner = "nw" | "ne" | "sw" | "se";

const MIN_SCALE = 0.25;
const MAX_SCALE = 3.2;
const MAP_BASE_STAGE_FRACTION = 0.68;
const NPC_BASE_STAGE_FRACTION = 0.24;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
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

/**
 * Computes rendered pixel dimensions for a placed SVG while preserving aspect ratio
 * and scaling cleanly across window resizes and fullscreen toggles.
 */
export function computeItemBox(
  item: {
    role: ParchmentLayerRole;
    centerX: number;
    centerY: number;
    scale: number;
    aspectRatio: number;
  },
  stageWidth: number,
  stageHeight: number,
): { left: number; top: number; width: number; height: number } {
  const safeW = Math.max(stageWidth, 1);
  const safeH = Math.max(stageHeight, 1);
  const ratio = Math.max(0.1, Math.min(10, item.aspectRatio));

  let baseWidth: number;
  let baseHeight: number;

  if (item.role === "map") {
    const maxW = safeW * MAP_BASE_STAGE_FRACTION;
    const maxH = safeH * MAP_BASE_STAGE_FRACTION;
    if (maxW / maxH > ratio) {
      baseHeight = maxH;
      baseWidth = baseHeight * ratio;
    } else {
      baseWidth = maxW;
      baseHeight = baseWidth / ratio;
    }
  } else {
    const targetSpan = Math.min(safeW, safeH) * NPC_BASE_STAGE_FRACTION;
    if (ratio >= 1) {
      baseWidth = targetSpan;
      baseHeight = targetSpan / ratio;
    } else {
      baseHeight = targetSpan;
      baseWidth = targetSpan * ratio;
    }
  }

  const width = Math.max(36, baseWidth * item.scale);
  const height = Math.max(36, baseHeight * item.scale);
  const left = item.centerX * safeW - width * 0.5;
  const top = item.centerY * safeH - height * 0.5;

  return { left, top, width, height };
}

export function sortItemsForRender<T extends { role: ParchmentLayerRole; order: number }>(
  items: ReadonlyArray<T>,
): T[] {
  return [...items].sort((a, b) => {
    if (a.role !== b.role) {
      return a.role === "map" ? -1 : 1;
    }
    return a.order - b.order;
  });
}

function defaultPlacementCenter(
  role: ParchmentLayerRole,
  existingSameRoleCount: number,
): { centerX: number; centerY: number } {
  if (role === "map") {
    const offset = (existingSameRoleCount % 4) * 0.025;
    return {
      centerX: clamp(0.5 + offset, 0.2, 0.8),
      centerY: clamp(0.5 + offset * 0.8, 0.2, 0.8),
    };
  }

  // Spread newly placed NPCs gracefully around the center so multiple NPCs stay visible.
  const presets: ReadonlyArray<{ x: number; y: number }> = [
    { x: 0.5, y: 0.5 },
    { x: 0.36, y: 0.54 },
    { x: 0.64, y: 0.46 },
    { x: 0.44, y: 0.36 },
    { x: 0.58, y: 0.64 },
    { x: 0.32, y: 0.38 },
    { x: 0.68, y: 0.62 },
  ];
  const preset = presets[existingSameRoleCount % presets.length];
  return {
    centerX: preset ? preset.x : 0.5,
    centerY: preset ? preset.y : 0.5,
  };
}

function toSnapshot(item: ParchmentItemState): ParchmentItemSnapshot {
  const snapshot: ParchmentItemSnapshot = {
    id: item.id,
    label: item.label,
    role: item.role,
    centerX: item.centerX,
    centerY: item.centerY,
    scale: item.scale,
    intrinsicWidth: item.sanitized.intrinsicWidth,
    intrinsicHeight: item.sanitized.intrinsicHeight,
  };
  if (item.cacheKey !== undefined) {
    snapshot.cacheKey = item.cacheKey;
  }
  return snapshot;
}

export function createParchmentLayer({
  stage,
  onChange,
}: ParchmentLayerOptions): ParchmentLayerController {
  // Sibling layer right above #parchment-canvas without z-index/isolation so
  // mix-blend-mode: multiply blends directly onto the weathered parchment canvas.
  const artLayer = document.createElement("div");
  artLayer.id = "parchment-art-layer";
  artLayer.className = "parchment-art-layer";
  artLayer.setAttribute("aria-label", "Placed parchment maps and NPC illustrations");

  // Normal-blend overlay layer for crisp selection outline, handles, and mini-toolbar.
  const selectionLayer = document.createElement("div");
  selectionLayer.id = "parchment-selection-layer";
  selectionLayer.className = "parchment-selection-layer";

  const selectionBox = document.createElement("div");
  selectionBox.className = "parchment-selection-box";
  selectionBox.hidden = true;

  const toolbar = document.createElement("div");
  toolbar.className = "parchment-item-toolbar";

  const roleBtn = document.createElement("button");
  roleBtn.type = "button";
  roleBtn.className = "parchment-tool-btn parchment-tool-role";
  roleBtn.title = "Switch layer between Map (bottom) and NPC (top)";

  const labelEl = document.createElement("span");
  labelEl.className = "parchment-tool-label";

  const zoomOutBtn = document.createElement("button");
  zoomOutBtn.type = "button";
  zoomOutBtn.className = "parchment-tool-btn";
  zoomOutBtn.textContent = "−";
  zoomOutBtn.title = "Scale down (-)";
  zoomOutBtn.setAttribute("aria-label", "Scale down");

  const scaleReadout = document.createElement("span");
  scaleReadout.className = "parchment-tool-scale";

  const zoomInBtn = document.createElement("button");
  zoomInBtn.type = "button";
  zoomInBtn.className = "parchment-tool-btn";
  zoomInBtn.textContent = "+";
  zoomInBtn.title = "Scale up (+)";
  zoomInBtn.setAttribute("aria-label", "Scale up");

  const backBtn = document.createElement("button");
  backBtn.type = "button";
  backBtn.className = "parchment-tool-btn";
  backBtn.textContent = "↓";
  backBtn.title = "Send backward within layer";
  backBtn.setAttribute("aria-label", "Send backward");

  const frontBtn = document.createElement("button");
  frontBtn.type = "button";
  frontBtn.className = "parchment-tool-btn";
  frontBtn.textContent = "↑";
  frontBtn.title = "Bring forward within layer";
  frontBtn.setAttribute("aria-label", "Bring forward");

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "parchment-tool-btn parchment-tool-danger";
  removeBtn.textContent = "×";
  removeBtn.title = "Remove from parchment (Delete)";
  removeBtn.setAttribute("aria-label", "Remove from parchment");

  toolbar.append(
    roleBtn,
    labelEl,
    zoomOutBtn,
    scaleReadout,
    zoomInBtn,
    backBtn,
    frontBtn,
    removeBtn,
  );
  selectionBox.appendChild(toolbar);

  const handles: Record<HandleCorner, HTMLButtonElement> = {
    nw: document.createElement("button"),
    ne: document.createElement("button"),
    sw: document.createElement("button"),
    se: document.createElement("button"),
  };

  for (const corner of ["nw", "ne", "sw", "se"] as const) {
    const handle = handles[corner];
    handle.type = "button";
    handle.className = `parchment-handle parchment-handle-${corner}`;
    handle.dataset["corner"] = corner;
    handle.setAttribute("aria-label", `Resize from ${corner} corner`);
    selectionBox.appendChild(handle);
  }

  selectionLayer.appendChild(selectionBox);

  // Insert directly after #parchment-canvas so DOM order is:
  // canvas -> artLayer (multiply) -> selectionLayer (normal) -> HUD/dev panel.
  const canvas = stage.querySelector("#parchment-canvas");
  if (canvas?.nextSibling) {
    stage.insertBefore(artLayer, canvas.nextSibling);
    stage.insertBefore(selectionLayer, artLayer.nextSibling);
  } else {
    stage.append(artLayer, selectionLayer);
  }

  const items = new Map<string, ParchmentItemState>();
  const listeners = new Set<ParchmentChangeListener>();
  if (onChange) {
    listeners.add(onChange);
  }
  let selectedId: string | null = null;
  let nextIdCounter = 1;
  let nextOrderCounter = 1;

  const getStageSize = (): { width: number; height: number } => {
    const rect = stage.getBoundingClientRect();
    return {
      width: rect.width || window.innerWidth,
      height: rect.height || window.innerHeight,
    };
  };

  const emitChange = (): void => {
    if (listeners.size === 0) {
      return;
    }
    const ordered = sortItemsForRender(Array.from(items.values())).map(toSnapshot);
    for (const listener of listeners) {
      listener(ordered, selectedId);
    }
  };

  const syncDomOrder = (): void => {
    const ordered = sortItemsForRender(Array.from(items.values()));
    for (const item of ordered) {
      artLayer.appendChild(item.element);
    }
  };

  const updateSelectionOverlay = (): void => {
    const selected = selectedId ? items.get(selectedId) : undefined;
    if (!selected) {
      selectionBox.hidden = true;
      return;
    }

    const { width: stageW, height: stageH } = getStageSize();
    const box = computeItemBox(
      {
        role: selected.role,
        centerX: selected.centerX,
        centerY: selected.centerY,
        scale: selected.scale,
        aspectRatio: selected.sanitized.aspectRatio,
      },
      stageW,
      stageH,
    );

    selectionBox.hidden = false;
    selectionBox.style.left = `${box.left}px`;
    selectionBox.style.top = `${box.top}px`;
    selectionBox.style.width = `${box.width}px`;
    selectionBox.style.height = `${box.height}px`;
    selectionBox.dataset["role"] = selected.role;
    selectionBox.dataset["toolbarPosition"] = box.top < 54 ? "bottom" : "top";

    roleBtn.textContent = selected.role === "map" ? "Map" : "NPC";
    labelEl.textContent = selected.label;
    labelEl.title = selected.label;
    scaleReadout.textContent = `${Math.round(selected.scale * 100)}%`;
  };

  const layoutItem = (item: ParchmentItemState, stageW: number, stageH: number): void => {
    const box = computeItemBox(
      {
        role: item.role,
        centerX: item.centerX,
        centerY: item.centerY,
        scale: item.scale,
        aspectRatio: item.sanitized.aspectRatio,
      },
      stageW,
      stageH,
    );
    item.element.style.left = `${box.left}px`;
    item.element.style.top = `${box.top}px`;
    item.element.style.width = `${box.width}px`;
    item.element.style.height = `${box.height}px`;
    item.element.dataset["selected"] = item.id === selectedId ? "true" : "false";
    item.element.dataset["role"] = item.role;
  };

  const layout = (): void => {
    const { width: stageW, height: stageH } = getStageSize();
    for (const item of items.values()) {
      layoutItem(item, stageW, stageH);
    }
    updateSelectionOverlay();
  };

  const selectItem = (id: string | null): void => {
    const next = id && items.has(id) ? id : null;
    if (selectedId === next) {
      updateSelectionOverlay();
      return;
    }
    selectedId = next;
    layout();
    emitChange();
  };

  const scaleItem = (id: string, nextScale: number): void => {
    const item = items.get(id);
    if (!item) {
      return;
    }
    item.scale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    const { width: stageW, height: stageH } = getStageSize();
    layoutItem(item, stageW, stageH);
    updateSelectionOverlay();
    emitChange();
  };

  const setItemRole = (id: string, role: ParchmentLayerRole): void => {
    const item = items.get(id);
    if (!item || item.role === role) {
      return;
    }
    item.role = role;
    item.order = nextOrderCounter++;
    syncDomOrder();
    layout();
    emitChange();
  };

  const bringForward = (id: string): void => {
    const item = items.get(id);
    if (!item) {
      return;
    }
    item.order = nextOrderCounter++;
    syncDomOrder();
    emitChange();
  };

  const sendBackward = (id: string): void => {
    const item = items.get(id);
    if (!item) {
      return;
    }
    let minOrder = item.order;
    for (const other of items.values()) {
      if (other.role === item.role && other.order < minOrder) {
        minOrder = other.order;
      }
    }
    item.order = minOrder - 1;
    syncDomOrder();
    emitChange();
  };

  const removeItem = (id: string): boolean => {
    const item = items.get(id);
    if (!item) {
      return false;
    }
    item.element.remove();
    items.delete(id);
    if (selectedId === id) {
      selectedId = null;
    }
    updateSelectionOverlay();
    emitChange();
    return true;
  };

  const clear = (): void => {
    for (const item of items.values()) {
      item.element.remove();
    }
    items.clear();
    selectedId = null;
    updateSelectionOverlay();
    emitChange();
  };

  // --- Dragging state ---
  let dragState:
    | {
        itemId: string;
        pointerId: number;
        startClientX: number;
        startClientY: number;
        originCenterX: number;
        originCenterY: number;
      }
    | undefined;

  // --- Corner resize state ---
  let resizeState:
    | {
        itemId: string;
        pointerId: number;
        corner: HandleCorner;
        startDist: number;
        originScale: number;
        centerClientX: number;
        centerClientY: number;
      }
    | undefined;

  const attachItemPointerHandlers = (
    element: HTMLDivElement,
    itemId: string,
  ): void => {
    element.addEventListener("pointerdown", (event: PointerEvent) => {
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      const item = items.get(itemId);
      if (!item) {
        return;
      }
      selectItem(itemId);

      dragState = {
        itemId,
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        originCenterX: item.centerX,
        originCenterY: item.centerY,
      };
      element.dataset["dragging"] = "true";
      element.setPointerCapture(event.pointerId);
    });

    element.addEventListener("pointermove", (event: PointerEvent) => {
      if (!dragState || dragState.itemId !== itemId || dragState.pointerId !== event.pointerId) {
        return;
      }
      const item = items.get(itemId);
      if (!item) {
        return;
      }
      const { width: stageW, height: stageH } = getStageSize();
      const dx = (event.clientX - dragState.startClientX) / Math.max(stageW, 1);
      const dy = (event.clientY - dragState.startClientY) / Math.max(stageH, 1);

      item.centerX = clamp(dragState.originCenterX + dx, 0.04, 0.96);
      item.centerY = clamp(dragState.originCenterY + dy, 0.04, 0.96);
      layoutItem(item, stageW, stageH);
      updateSelectionOverlay();
    });

    const endDrag = (event: PointerEvent): void => {
      if (!dragState || dragState.itemId !== itemId || dragState.pointerId !== event.pointerId) {
        return;
      }
      dragState = undefined;
      delete element.dataset["dragging"];
      if (element.hasPointerCapture(event.pointerId)) {
        element.releasePointerCapture(event.pointerId);
      }
      emitChange();
    };

    element.addEventListener("pointerup", endDrag);
    element.addEventListener("pointercancel", endDrag);

    element.addEventListener(
      "wheel",
      (event: WheelEvent) => {
        if (selectedId !== itemId) {
          return;
        }
        event.preventDefault();
        const item = items.get(itemId);
        if (!item) {
          return;
        }
        const factor = event.deltaY < 0 ? 1.08 : 1 / 1.08;
        scaleItem(itemId, item.scale * factor);
      },
      { passive: false },
    );
  };

  for (const corner of ["nw", "ne", "sw", "se"] as const) {
    const handle = handles[corner];
    handle.addEventListener("pointerdown", (event: PointerEvent) => {
      if (event.button !== 0 || !selectedId) {
        return;
      }
      event.stopPropagation();
      event.preventDefault();
      const item = items.get(selectedId);
      if (!item) {
        return;
      }
      const stageRect = stage.getBoundingClientRect();
      const centerClientX = stageRect.left + item.centerX * stageRect.width;
      const centerClientY = stageRect.top + item.centerY * stageRect.height;
      const startDist = Math.max(
        16,
        Math.hypot(event.clientX - centerClientX, event.clientY - centerClientY),
      );

      resizeState = {
        itemId: item.id,
        pointerId: event.pointerId,
        corner,
        startDist,
        originScale: item.scale,
        centerClientX,
        centerClientY,
      };
      handle.setPointerCapture(event.pointerId);
    });

    handle.addEventListener("pointermove", (event: PointerEvent) => {
      if (!resizeState || resizeState.corner !== corner || resizeState.pointerId !== event.pointerId) {
        return;
      }
      const item = items.get(resizeState.itemId);
      if (!item) {
        return;
      }
      const dist = Math.max(
        12,
        Math.hypot(
          event.clientX - resizeState.centerClientX,
          event.clientY - resizeState.centerClientY,
        ),
      );
      const ratio = dist / resizeState.startDist;
      item.scale = clamp(resizeState.originScale * ratio, MIN_SCALE, MAX_SCALE);
      const { width: stageW, height: stageH } = getStageSize();
      layoutItem(item, stageW, stageH);
      updateSelectionOverlay();
    });

    const endResize = (event: PointerEvent): void => {
      if (!resizeState || resizeState.corner !== corner || resizeState.pointerId !== event.pointerId) {
        return;
      }
      resizeState = undefined;
      if (handle.hasPointerCapture(event.pointerId)) {
        handle.releasePointerCapture(event.pointerId);
      }
      emitChange();
    };

    handle.addEventListener("pointerup", endResize);
    handle.addEventListener("pointercancel", endResize);
  }

  // Toolbar button handlers
  roleBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!selectedId) {
      return;
    }
    const item = items.get(selectedId);
    if (!item) {
      return;
    }
    setItemRole(item.id, item.role === "map" ? "npc" : "map");
  });

  zoomOutBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!selectedId) {
      return;
    }
    const item = items.get(selectedId);
    if (item) {
      scaleItem(item.id, item.scale / 1.15);
    }
  });

  zoomInBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!selectedId) {
      return;
    }
    const item = items.get(selectedId);
    if (item) {
      scaleItem(item.id, item.scale * 1.15);
    }
  });

  backBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      sendBackward(selectedId);
    }
  });

  frontBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      bringForward(selectedId);
    }
  });

  removeBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      removeItem(selectedId);
    }
  });

  // Deselect when clicking empty parchment background.
  const onArtLayerPointerDown = (event: PointerEvent): void => {
    if (event.target === artLayer) {
      selectItem(null);
    }
  };
  artLayer.addEventListener("pointerdown", onArtLayerPointerDown);

  // Keyboard shortcuts for selected item (strictly preserving F fullscreen & inputs).
  const onKeyDown = (event: KeyboardEvent): void => {
    if (
      !selectedId ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      isEditableTarget(event.target)
    ) {
      return;
    }

    const item = items.get(selectedId);
    if (!item) {
      return;
    }

    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      removeItem(item.id);
      return;
    }

    if (event.key === "Escape") {
      // Only deselect if the dev panel is not open (dev panel handles Escape first).
      const devPanel = document.getElementById("dev-api-panel");
      if (!devPanel || devPanel.hidden === true) {
        selectItem(null);
      }
      return;
    }

    if (event.key === "+" || event.key === "=" || event.key === "]") {
      event.preventDefault();
      scaleItem(item.id, item.scale * 1.1);
      return;
    }

    if (event.key === "-" || event.key === "_" || event.key === "[") {
      event.preventDefault();
      scaleItem(item.id, item.scale / 1.1);
      return;
    }

    const nudgeStep = event.shiftKey ? 0.03 : 0.01;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      item.centerX = clamp(item.centerX - nudgeStep, 0.04, 0.96);
      layout();
      emitChange();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      item.centerX = clamp(item.centerX + nudgeStep, 0.04, 0.96);
      layout();
      emitChange();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      item.centerY = clamp(item.centerY - nudgeStep, 0.04, 0.96);
      layout();
      emitChange();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      item.centerY = clamp(item.centerY + nudgeStep, 0.04, 0.96);
      layout();
      emitChange();
    }
  };
  window.addEventListener("keydown", onKeyDown);

  const placeSvg = (input: PlaceSvgInput): ParchmentItemSnapshot => {
    const sanitized = prepareSvgForParchment(input.svg);
    const id = `parchment-item-${nextIdCounter++}`;
    const sameRoleCount = Array.from(items.values()).filter(
      (existing) => existing.role === input.role,
    ).length;
    const { centerX, centerY } = defaultPlacementCenter(input.role, sameRoleCount);

    const element = document.createElement("div");
    element.className = "parchment-item";
    element.dataset["itemId"] = id;
    element.dataset["role"] = input.role;
    element.setAttribute("role", "button");
    element.setAttribute("aria-label", `${input.role === "map" ? "Map" : "NPC"}: ${input.label}`);

    const img = document.createElement("img");
    img.className = "parchment-item-img";
    img.src = sanitized.dataUrl;
    img.alt = input.label;
    img.draggable = false;
    element.appendChild(img);

    const state: ParchmentItemState = {
      id,
      label: input.label.trim() || (input.role === "map" ? "Map Sheet" : "NPC Drawing"),
      role: input.role,
      cacheKey: input.cacheKey,
      sanitized,
      centerX,
      centerY,
      scale: 1,
      order: nextOrderCounter++,
      element,
    };

    items.set(id, state);
    attachItemPointerHandlers(element, id);
    syncDomOrder();
    selectedId = id;
    layout();
    emitChange();

    return toSnapshot(state);
  };

  const getItems = (): ReadonlyArray<ParchmentItemSnapshot> =>
    sortItemsForRender(Array.from(items.values())).map(toSnapshot);

  const subscribe = (listener: ParchmentChangeListener): (() => void) => {
    listeners.add(listener);
    listener(getItems(), selectedId);
    return () => {
      listeners.delete(listener);
    };
  };

  const destroy = (): void => {
    listeners.clear();
    artLayer.removeEventListener("pointerdown", onArtLayerPointerDown);
    window.removeEventListener("keydown", onKeyDown);
    artLayer.remove();
    selectionLayer.remove();
  };

  return {
    placeSvg,
    selectItem,
    getSelectedId: () => selectedId,
    getItems,
    removeItem,
    setItemRole,
    scaleItem,
    bringForward,
    sendBackward,
    clear,
    layout,
    subscribe,
    destroy,
  };
}
