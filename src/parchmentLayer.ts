import type { ApiErrorPayload, ApiResult, EspressoDrawResult } from "./apiTypes";
import {
  formatStructureLabel,
  getTierDescriptor,
  MAP_SCALES,
  MAX_STRUCTURE_TIER,
  MIN_STRUCTURE_TIER,
  TOWN_PROMPT_SUGGESTIONS,
  type MapScale,
} from "./inkStyle";
import {
  fitAspectInsideRect,
  validateRegionFit,
  type ExistingPlacedBox,
  type RectBox,
} from "./regionFit";
import { prepareSvgForParchment, type SanitizedSvg } from "./svgSanitizer";

export type ParchmentLayerRole = "map" | "structure" | "npc";

export interface PlaceSvgInput {
  svg: string;
  label: string;
  subject?: string;
  role: ParchmentLayerRole;
  scaleLevel?: MapScale;
  tier?: number;
  cacheKey?: string;
  monochromeInk?: boolean;
  regionRect?: RectBox;
}

export interface ParchmentItemSnapshot {
  id: string;
  subject: string;
  label: string;
  role: ParchmentLayerRole;
  scaleLevel: MapScale;
  tier: number;
  cacheKey?: string;
  centerX: number;
  centerY: number;
  scale: number;
  intrinsicWidth: number;
  intrinsicHeight: number;
  busyAction?: "redraw" | "upgrade";
}

export interface GenerateParchmentItemRequest {
  subject: string;
  scale: MapScale;
  tier: number;
  role: ParchmentLayerRole;
  bypassCache?: boolean;
}

export type ParchmentItemGenerator = (
  request: GenerateParchmentItemRequest,
) => Promise<ApiResult<EspressoDrawResult>>;

interface ParchmentItemState {
  id: string;
  subject: string;
  label: string;
  role: ParchmentLayerRole;
  scaleLevel: MapScale;
  tier: number;
  cacheKey: string | undefined;
  monochromeInk: boolean;
  sanitized: SanitizedSvg;
  /** Normalized center coordinates (0..1) relative to stage dimensions. */
  centerX: number;
  centerY: number;
  /** Relative scale multiplier around the default or region-fitted base box. */
  scale: number;
  /** Normalized target region box when placed by drag-to-select on parchment. */
  regionBounds: { widthRatio: number; heightRatio: number } | undefined;
  /** Monotonic ordering within the same role (map < structure < npc). */
  order: number;
  busyAction: "redraw" | "upgrade" | undefined;
  element: HTMLDivElement;
  imgElement: HTMLImageElement;
}

export type ParchmentChangeListener = (
  items: ReadonlyArray<ParchmentItemSnapshot>,
  selectedId: string | null,
) => void;

export interface ParchmentLayerOptions {
  stage: HTMLElement;
  generateItem?: ParchmentItemGenerator;
  initialScale?: MapScale;
  onChange?: ParchmentChangeListener;
}

export interface ParchmentLayerController {
  placeSvg(input: PlaceSvgInput): ParchmentItemSnapshot;
  selectItem(id: string | null): void;
  getSelectedId(): string | null;
  getItems(): ReadonlyArray<ParchmentItemSnapshot>;
  getScale(): MapScale;
  setScale(scale: MapScale): void;
  redrawItem(id: string): Promise<void>;
  upgradeItem(id: string): Promise<void>;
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
const STRUCTURE_BASE_STAGE_FRACTION = 0.28;
const NPC_BASE_STAGE_FRACTION = 0.22;
const DRAG_SELECT_THRESHOLD_PX = 8;

const ROLE_Z_RANK: Readonly<Record<ParchmentLayerRole, number>> = {
  map: 0,
  structure: 1,
  npc: 2,
};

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

function formatApiError(error: ApiErrorPayload): string {
  const parts = [`HTTP ${error.status}`, error.code];
  if (error.retryAfterSeconds !== undefined) {
    parts.push(`wait ${error.retryAfterSeconds}s`);
  }
  return `[${parts.join(" · ")}] ${error.message}`;
}

function defaultRoleForScale(scale: MapScale): ParchmentLayerRole {
  return scale === "region" || scale === "continent" ? "map" : "structure";
}

function nextRoleCycle(role: ParchmentLayerRole): ParchmentLayerRole {
  if (role === "structure") {
    return "map";
  }
  if (role === "map") {
    return "npc";
  }
  return "structure";
}

function roleBadgeText(item: ParchmentItemState): string {
  if (item.role === "map") {
    return item.tier > 1 ? `Map · T${item.tier}` : "Map";
  }
  if (item.role === "npc") {
    return item.tier > 1 ? `NPC · T${item.tier}` : "NPC";
  }
  const scaleMeta = MAP_SCALES.find((entry) => entry.id === item.scaleLevel);
  return `${scaleMeta?.label ?? "Town"} · T${item.tier}`;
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
    regionBounds?: { widthRatio: number; heightRatio: number } | undefined;
  },
  stageWidth: number,
  stageHeight: number,
): RectBox {
  const safeW = Math.max(stageWidth, 1);
  const safeH = Math.max(stageHeight, 1);
  const ratio = Math.max(0.1, Math.min(10, item.aspectRatio));

  let baseWidth: number;
  let baseHeight: number;

  if (item.regionBounds) {
    const targetRegion: RectBox = {
      left: 0,
      top: 0,
      width: Math.max(36, item.regionBounds.widthRatio * safeW),
      height: Math.max(36, item.regionBounds.heightRatio * safeH),
    };
    const fitted = fitAspectInsideRect(targetRegion, ratio);
    baseWidth = fitted.width;
    baseHeight = fitted.height;
  } else if (item.role === "map") {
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
    const fraction =
      item.role === "structure" ? STRUCTURE_BASE_STAGE_FRACTION : NPC_BASE_STAGE_FRACTION;
    const targetSpan = Math.min(safeW, safeH) * fraction;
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
    const rankDiff = ROLE_Z_RANK[a.role] - ROLE_Z_RANK[b.role];
    if (rankDiff !== 0) {
      return rankDiff;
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

  const presets: ReadonlyArray<{ x: number; y: number }> = [
    { x: 0.5, y: 0.5 },
    { x: 0.34, y: 0.54 },
    { x: 0.66, y: 0.46 },
    { x: 0.44, y: 0.34 },
    { x: 0.58, y: 0.66 },
    { x: 0.3, y: 0.36 },
    { x: 0.7, y: 0.64 },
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
    subject: item.subject,
    label: item.label,
    role: item.role,
    scaleLevel: item.scaleLevel,
    tier: item.tier,
    centerX: item.centerX,
    centerY: item.centerY,
    scale: item.scale,
    intrinsicWidth: item.sanitized.intrinsicWidth,
    intrinsicHeight: item.sanitized.intrinsicHeight,
  };
  if (item.cacheKey !== undefined) {
    snapshot.cacheKey = item.cacheKey;
  }
  if (item.busyAction !== undefined) {
    snapshot.busyAction = item.busyAction;
  }
  return snapshot;
}

export function createParchmentLayer({
  stage,
  generateItem,
  initialScale = "town",
  onChange,
}: ParchmentLayerOptions): ParchmentLayerController {
  // Sibling layer right above #parchment-canvas without z-index/isolation so
  // mix-blend-mode: multiply blends directly onto the weathered parchment canvas.
  const artLayer = document.createElement("div");
  artLayer.id = "parchment-art-layer";
  artLayer.className = "parchment-art-layer";
  artLayer.setAttribute("aria-label", "Placed parchment maps, structures, and NPC illustrations");

  // Normal-blend overlay layer for crisp selection outline, handles, region marquee, and action menus.
  const selectionLayer = document.createElement("div");
  selectionLayer.id = "parchment-selection-layer";
  selectionLayer.className = "parchment-selection-layer";

  // --- Top-left Scale & Fit Status HUD (leaves top-right fullscreen untouched) ---
  const scaleHud = document.createElement("div");
  scaleHud.className = "parchment-scale-hud";

  const scaleGroup = document.createElement("div");
  scaleGroup.className = "parchment-scale-group";
  scaleGroup.setAttribute("role", "group");
  scaleGroup.setAttribute("aria-label", "Cartographer drawing scale");

  const scaleButtons = new Map<MapScale, HTMLButtonElement>();
  for (const scaleMeta of MAP_SCALES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "parchment-scale-btn";
    btn.dataset["scale"] = scaleMeta.id;
    btn.textContent = scaleMeta.label;
    btn.title = scaleMeta.hint;
    scaleButtons.set(scaleMeta.id, btn);
    scaleGroup.appendChild(btn);
  }

  const statusBanner = document.createElement("div");
  statusBanner.className = "parchment-status-banner";
  statusBanner.setAttribute("role", "status");
  statusBanner.setAttribute("aria-live", "polite");
  statusBanner.textContent = "Drag on parchment to draw · Click object for actions";

  scaleHud.append(scaleGroup, statusBanner);

  // --- Region Selection Marquee & Floating Prompt Popover ---
  const regionMarquee = document.createElement("div");
  regionMarquee.className = "parchment-region-marquee";
  regionMarquee.hidden = true;

  const regionTag = document.createElement("div");
  regionTag.className = "parchment-region-tag";
  regionMarquee.appendChild(regionTag);

  const regionWarning = document.createElement("div");
  regionWarning.className = "parchment-region-warning";
  regionWarning.setAttribute("role", "alert");
  regionWarning.hidden = true;

  const regionPromptBox = document.createElement("form");
  regionPromptBox.className = "parchment-region-prompt";
  regionPromptBox.hidden = true;
  regionPromptBox.setAttribute("aria-label", "Draw in selected parchment region");

  const promptHeader = document.createElement("div");
  promptHeader.className = "parchment-prompt-header";
  const promptTitle = document.createElement("span");
  promptTitle.className = "parchment-prompt-title";
  const promptSizeHint = document.createElement("span");
  promptSizeHint.className = "parchment-prompt-size";
  promptHeader.append(promptTitle, promptSizeHint);

  const promptInputRow = document.createElement("div");
  promptInputRow.className = "parchment-prompt-row";
  const promptInput = document.createElement("input");
  promptInput.type = "text";
  promptInput.className = "parchment-prompt-input";
  promptInput.setAttribute("aria-label", "Structure or map prompt");

  const promptSubmitBtn = document.createElement("button");
  promptSubmitBtn.type = "submit";
  promptSubmitBtn.className = "parchment-prompt-submit";
  promptSubmitBtn.textContent = "Draw";

  const promptCancelBtn = document.createElement("button");
  promptCancelBtn.type = "button";
  promptCancelBtn.className = "parchment-prompt-cancel";
  promptCancelBtn.textContent = "×";
  promptCancelBtn.title = "Cancel selection (Esc)";
  promptCancelBtn.setAttribute("aria-label", "Cancel region selection");

  promptInputRow.append(promptInput, promptSubmitBtn, promptCancelBtn);

  const suggestionRow = document.createElement("div");
  suggestionRow.className = "parchment-prompt-chips";
  for (const suggestion of TOWN_PROMPT_SUGGESTIONS) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "parchment-prompt-chip";
    chip.textContent = suggestion;
    chip.addEventListener("click", () => {
      promptInput.value = suggestion;
      promptInput.focus();
      clearPromptInlineError();
    });
    suggestionRow.appendChild(chip);
  }

  const promptErrorEl = document.createElement("div");
  promptErrorEl.className = "parchment-prompt-error";
  promptErrorEl.hidden = true;

  regionPromptBox.append(promptHeader, promptInputRow, suggestionRow, promptErrorEl);

  // --- Placed Object Selection Box & Compact Action Menu ---
  const selectionBox = document.createElement("div");
  selectionBox.className = "parchment-selection-box";
  selectionBox.hidden = true;

  const busyBadge = document.createElement("div");
  busyBadge.className = "parchment-busy-badge";
  busyBadge.hidden = true;
  selectionBox.appendChild(busyBadge);

  const toolbar = document.createElement("div");
  toolbar.className = "parchment-item-toolbar";

  const toolbarMainRow = document.createElement("div");
  toolbarMainRow.className = "parchment-toolbar-row";

  const roleBtn = document.createElement("button");
  roleBtn.type = "button";
  roleBtn.className = "parchment-tool-btn parchment-tool-role";
  roleBtn.title = "Switch layer role (Structure / Map / NPC)";

  const labelEl = document.createElement("span");
  labelEl.className = "parchment-tool-label";

  const redrawBtn = document.createElement("button");
  redrawBtn.type = "button";
  redrawBtn.className = "parchment-tool-btn parchment-tool-primary";
  redrawBtn.textContent = "Redraw";
  redrawBtn.title = "Regenerate monochrome ink drawing in this footprint";

  const upgradeBtn = document.createElement("button");
  upgradeBtn.type = "button";
  upgradeBtn.className = "parchment-tool-btn parchment-tool-primary";
  upgradeBtn.textContent = "Upgrade";
  upgradeBtn.title = "Upgrade structure tier and redraw";

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "parchment-tool-btn parchment-tool-danger";
  removeBtn.textContent = "Remove";
  removeBtn.title = "Remove from parchment (Delete)";

  toolbarMainRow.append(roleBtn, labelEl, redrawBtn, upgradeBtn, removeBtn);

  const toolbarSubRow = document.createElement("div");
  toolbarSubRow.className = "parchment-toolbar-row parchment-toolbar-subrow";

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

  toolbarSubRow.append(zoomOutBtn, scaleReadout, zoomInBtn, backBtn, frontBtn);

  toolbar.append(toolbarMainRow, toolbarSubRow);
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

  selectionLayer.append(regionMarquee, regionWarning, regionPromptBox, selectionBox);

  // Insert directly after #parchment-canvas so DOM order is:
  // canvas -> artLayer (multiply) -> selectionLayer (normal) -> scaleHud -> fullscreen HUD -> dev panel.
  const canvas = stage.querySelector("#parchment-canvas");
  if (canvas?.nextSibling) {
    stage.insertBefore(artLayer, canvas.nextSibling);
    stage.insertBefore(selectionLayer, artLayer.nextSibling);
    stage.insertBefore(scaleHud, selectionLayer.nextSibling);
  } else {
    stage.append(artLayer, selectionLayer, scaleHud);
  }

  const items = new Map<string, ParchmentItemState>();
  const listeners = new Set<ParchmentChangeListener>();
  if (onChange) {
    listeners.add(onChange);
  }

  let activeScale: MapScale = initialScale;
  let selectedId: string | null = null;
  let nextIdCounter = 1;
  let nextOrderCounter = 1;
  let statusResetTimer: number | undefined;
  let invalidMarqueeTimer: number | undefined;

  let pendingRegion:
    | {
        rect: RectBox;
        generating: boolean;
      }
    | undefined;

  const getStageSize = (): { width: number; height: number } => {
    const rect = stage.getBoundingClientRect();
    return {
      width: rect.width || window.innerWidth,
      height: rect.height || window.innerHeight,
    };
  };

  const getExistingBoxes = (excludeId?: string): ExistingPlacedBox[] => {
    const { width: stageW, height: stageH } = getStageSize();
    const boxes: ExistingPlacedBox[] = [];
    for (const item of items.values()) {
      if (item.id === excludeId) {
        continue;
      }
      boxes.push({
        id: item.id,
        label: item.label,
        role: item.role,
        rect: computeItemBox(
          {
            role: item.role,
            centerX: item.centerX,
            centerY: item.centerY,
            scale: item.scale,
            aspectRatio: item.sanitized.aspectRatio,
            regionBounds: item.regionBounds,
          },
          stageW,
          stageH,
        ),
      });
    }
    return boxes;
  };

  const showStatusMessage = (
    message: string,
    tone: "idle" | "info" | "warning" = "idle",
    autoResetMs?: number,
  ): void => {
    window.clearTimeout(statusResetTimer);
    statusBanner.textContent = message;
    statusBanner.dataset["tone"] = tone;
    if (autoResetMs !== undefined) {
      statusResetTimer = window.setTimeout(() => {
        statusBanner.textContent = "Drag on parchment to draw · Click object for actions";
        statusBanner.dataset["tone"] = "idle";
      }, autoResetMs);
    }
  };

  const clearPromptInlineError = (): void => {
    promptErrorEl.textContent = "";
    promptErrorEl.hidden = true;
  };

  const dismissPendingRegion = (): void => {
    window.clearTimeout(invalidMarqueeTimer);
    pendingRegion = undefined;
    regionMarquee.hidden = true;
    delete regionMarquee.dataset["state"];
    regionWarning.hidden = true;
    regionPromptBox.hidden = true;
    clearPromptInlineError();
  };

  const syncScaleUi = (): void => {
    const meta = MAP_SCALES.find((entry) => entry.id === activeScale) ?? MAP_SCALES[0]!;
    for (const [scaleId, btn] of scaleButtons.entries()) {
      const active = scaleId === activeScale;
      btn.dataset["active"] = active ? "true" : "false";
      btn.setAttribute("aria-pressed", String(active));
    }
    promptTitle.textContent = `Draw (${meta.label} scale · Ink)`;
    promptInput.placeholder = meta.placeholder;
    suggestionRow.hidden = activeScale !== "town";
  };

  const setScale = (scale: MapScale): void => {
    activeScale = scale;
    syncScaleUi();
    const meta = MAP_SCALES.find((entry) => entry.id === scale);
    if (meta) {
      showStatusMessage(meta.hint, "info", 3200);
    }
  };

  for (const [scaleId, btn] of scaleButtons.entries()) {
    btn.addEventListener("click", () => {
      setScale(scaleId);
    });
  }
  syncScaleUi();

  const positionFloatingNearRect = (
    floatingEl: HTMLElement,
    rect: RectBox,
    estimatedWidth: number,
    estimatedHeight: number,
  ): void => {
    const { width: stageW, height: stageH } = getStageSize();
    const margin = 12;
    const preferredLeft = rect.left + rect.width * 0.5 - estimatedWidth * 0.5;
    const clampedLeft = clamp(
      preferredLeft,
      margin,
      Math.max(margin, stageW - estimatedWidth - margin),
    );

    const spaceBelow = stageH - (rect.top + rect.height);
    const preferredTop =
      spaceBelow >= estimatedHeight + margin
        ? rect.top + rect.height + 10
        : Math.max(margin, rect.top - estimatedHeight - 10);

    floatingEl.style.left = `${clampedLeft}px`;
    floatingEl.style.top = `${clamp(preferredTop, margin, Math.max(margin, stageH - estimatedHeight - margin))}px`;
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
        regionBounds: selected.regionBounds,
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
    selectionBox.dataset["toolbarPosition"] = box.top < 78 ? "bottom" : "top";

    roleBtn.textContent = roleBadgeText(selected);
    labelEl.textContent = selected.label;
    labelEl.title = `${selected.label} (${selected.scaleLevel} scale, tier ${selected.tier})`;
    scaleReadout.textContent = `${Math.round(selected.scale * 100)}%`;

    const isBusy = selected.busyAction !== undefined;
    const canGenerate = generateItem !== undefined;
    const atMaxTier = selected.tier >= MAX_STRUCTURE_TIER;

    redrawBtn.hidden = !canGenerate;
    redrawBtn.disabled = isBusy;
    redrawBtn.textContent = selected.busyAction === "redraw" ? "Redrawing…" : "Redraw";

    upgradeBtn.hidden = !canGenerate;
    upgradeBtn.disabled = isBusy || atMaxTier;
    upgradeBtn.textContent =
      selected.busyAction === "upgrade"
        ? "Upgrading…"
        : atMaxTier
          ? `Max (T${MAX_STRUCTURE_TIER})`
          : `Upgrade → T${selected.tier + 1}`;

    removeBtn.disabled = isBusy;

    if (selected.busyAction) {
      busyBadge.hidden = false;
      busyBadge.textContent =
        selected.busyAction === "upgrade"
          ? `Inking Tier ${selected.tier + 1} upgrade…`
          : "Re-inking drawing…";
    } else {
      busyBadge.hidden = true;
    }
  };

  const layoutItem = (item: ParchmentItemState, stageW: number, stageH: number): void => {
    const box = computeItemBox(
      {
        role: item.role,
        centerX: item.centerX,
        centerY: item.centerY,
        scale: item.scale,
        aspectRatio: item.sanitized.aspectRatio,
        regionBounds: item.regionBounds,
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
    item.element.dataset["busy"] = item.busyAction ? "true" : "false";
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
    if (next !== null && !pendingRegion?.generating) {
      dismissPendingRegion();
    }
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
    dismissPendingRegion();
    updateSelectionOverlay();
    emitChange();
  };

  const redrawItem = async (id: string): Promise<void> => {
    if (!generateItem) {
      return;
    }
    const item = items.get(id);
    if (!item || item.busyAction) {
      return;
    }

    item.busyAction = "redraw";
    layout();
    emitChange();
    showStatusMessage(`Redrawing "${item.label}" in monochrome ink…`, "info");

    try {
      const result = await generateItem({
        subject: item.subject,
        scale: item.scaleLevel,
        tier: item.tier,
        role: item.role,
        bypassCache: true,
      });

      const current = items.get(id);
      if (!current) {
        return;
      }

      if (!result.ok) {
        showStatusMessage(formatApiError(result.error), "warning", 5200);
        return;
      }

      const prepared = prepareSvgForParchment(result.data.svg, {
        monochromeInk: current.monochromeInk,
      });
      current.sanitized = prepared;
      current.cacheKey = result.data.cacheKey;
      current.imgElement.src = prepared.dataUrl;
      showStatusMessage(`Redrew "${current.label}" cleanly onto parchment.`, "info", 3000);
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed to redraw SVG.";
      showStatusMessage(msg, "warning", 5200);
    } finally {
      const current = items.get(id);
      if (current) {
        current.busyAction = undefined;
        layout();
        emitChange();
      }
    }
  };

  const upgradeItem = async (id: string): Promise<void> => {
    if (!generateItem) {
      return;
    }
    const item = items.get(id);
    if (!item || item.busyAction || item.tier >= MAX_STRUCTURE_TIER) {
      return;
    }

    const nextTier = Math.min(MAX_STRUCTURE_TIER, item.tier + 1);
    const tierDesc = getTierDescriptor(nextTier);
    item.busyAction = "upgrade";
    layout();
    emitChange();
    showStatusMessage(
      `Upgrading "${item.subject}" to Tier ${nextTier} (${tierDesc.title})…`,
      "info",
    );

    try {
      const result = await generateItem({
        subject: item.subject,
        scale: item.scaleLevel,
        tier: nextTier,
        role: item.role,
        bypassCache: false,
      });

      const current = items.get(id);
      if (!current) {
        return;
      }

      if (!result.ok) {
        showStatusMessage(formatApiError(result.error), "warning", 5200);
        return;
      }

      const prepared = prepareSvgForParchment(result.data.svg, {
        monochromeInk: current.monochromeInk,
      });
      current.tier = nextTier;
      current.label = formatStructureLabel(current.subject, nextTier);
      current.sanitized = prepared;
      current.cacheKey = result.data.cacheKey;
      current.imgElement.src = prepared.dataUrl;
      current.imgElement.alt = current.label;
      current.element.setAttribute("aria-label", `${roleBadgeText(current)}: ${current.label}`);
      showStatusMessage(
        `Upgraded to ${current.label}!`,
        "info",
        3400,
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed to upgrade drawing.";
      showStatusMessage(msg, "warning", 5200);
    } finally {
      const current = items.get(id);
      if (current) {
        current.busyAction = undefined;
        layout();
        emitChange();
      }
    }
  };

  // --- Dragging state for existing items ---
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

  // --- Drag-to-select region state on empty parchment ---
  let regionDragState:
    | {
        pointerId: number;
        startX: number;
        startY: number;
        currentX: number;
        currentY: number;
        moved: boolean;
      }
    | undefined;

  const getDraggedRect = (state: {
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  }): RectBox => ({
    left: Math.min(state.startX, state.currentX),
    top: Math.min(state.startY, state.currentY),
    width: Math.abs(state.currentX - state.startX),
    height: Math.abs(state.currentY - state.startY),
  });

  const renderMarquee = (
    rect: RectBox,
    visualState: "valid" | "invalid" | "generating",
    tagText: string,
  ): void => {
    regionMarquee.hidden = false;
    regionMarquee.style.left = `${rect.left}px`;
    regionMarquee.style.top = `${rect.top}px`;
    regionMarquee.style.width = `${rect.width}px`;
    regionMarquee.style.height = `${rect.height}px`;
    regionMarquee.dataset["state"] = visualState;
    regionTag.textContent = tagText;
  };

  const showFitWarningAtRegion = (rect: RectBox, message: string): void => {
    window.clearTimeout(invalidMarqueeTimer);
    renderMarquee(rect, "invalid", "Cannot fit");
    regionPromptBox.hidden = true;
    regionWarning.textContent = message;
    regionWarning.hidden = false;
    positionFloatingNearRect(regionWarning, rect, 290, 56);
    showStatusMessage(message, "warning", 4600);

    invalidMarqueeTimer = window.setTimeout(() => {
      if (!pendingRegion) {
        regionMarquee.hidden = true;
        regionWarning.hidden = true;
      }
    }, 3600);
  };

  const openRegionPrompt = (rect: RectBox): void => {
    window.clearTimeout(invalidMarqueeTimer);
    pendingRegion = { rect, generating: false };
    regionWarning.hidden = true;
    renderMarquee(
      rect,
      "valid",
      `${Math.round(rect.width)}×${Math.round(rect.height)}px`,
    );
    promptSizeHint.textContent = `${Math.round(rect.width)}×${Math.round(rect.height)}px`;
    promptInput.value = "";
    promptInput.disabled = false;
    promptSubmitBtn.disabled = false;
    clearPromptInlineError();

    regionPromptBox.hidden = false;
    positionFloatingNearRect(
      regionPromptBox,
      rect,
      320,
      activeScale === "town" ? 132 : 96,
    );
    promptInput.focus();
  };

  const onRegionPromptSubmit = async (event: SubmitEvent): Promise<void> => {
    event.preventDefault();
    if (!pendingRegion || pendingRegion.generating) {
      return;
    }

    const subject = promptInput.value.trim();
    const targetRole = defaultRoleForScale(activeScale);
    const fit = validateRegionFit({
      rect: pendingRegion.rect,
      existingBoxes: getExistingBoxes(),
      prompt: subject,
      scale: activeScale,
      targetRole,
    });

    if (!fit.valid) {
      promptErrorEl.textContent = fit.message;
      promptErrorEl.hidden = false;
      renderMarquee(pendingRegion.rect, "invalid", "Cannot fit");
      showStatusMessage(fit.message, "warning", 4800);
      promptInput.focus();
      return;
    }

    if (!generateItem) {
      promptErrorEl.textContent = "Drawing API is not connected.";
      promptErrorEl.hidden = false;
      return;
    }

    const targetRect = pendingRegion.rect;
    pendingRegion.generating = true;
    clearPromptInlineError();
    promptInput.disabled = true;
    promptSubmitBtn.disabled = true;
    regionPromptBox.hidden = true;
    renderMarquee(targetRect, "generating", `Inking "${subject}"…`);
    showStatusMessage(
      `Drawing "${subject}" in monochrome ink (${activeScale} scale)…`,
      "info",
    );

    try {
      const result = await generateItem({
        subject,
        scale: activeScale,
        tier: MIN_STRUCTURE_TIER,
        role: targetRole,
        bypassCache: false,
      });

      if (!result.ok) {
        if (pendingRegion) {
          pendingRegion.generating = false;
          promptInput.disabled = false;
          promptSubmitBtn.disabled = false;
          renderMarquee(targetRect, "invalid", "Retry");
          regionPromptBox.hidden = false;
          promptErrorEl.textContent = formatApiError(result.error);
          promptErrorEl.hidden = false;
          promptInput.focus();
        }
        showStatusMessage(formatApiError(result.error), "warning", 5200);
        return;
      }

      dismissPendingRegion();
      placeSvg({
        svg: result.data.svg,
        subject,
        label: formatStructureLabel(subject, MIN_STRUCTURE_TIER),
        role: targetRole,
        scaleLevel: activeScale,
        tier: MIN_STRUCTURE_TIER,
        cacheKey: result.data.cacheKey,
        monochromeInk: true,
        regionRect: targetRect,
      });
      showStatusMessage(
        `Placed "${formatStructureLabel(subject, MIN_STRUCTURE_TIER)}" onto parchment.`,
        "info",
        3000,
      );
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed to generate drawing.";
      if (pendingRegion) {
        pendingRegion.generating = false;
        promptInput.disabled = false;
        promptSubmitBtn.disabled = false;
        renderMarquee(targetRect, "invalid", "Error");
        regionPromptBox.hidden = false;
        promptErrorEl.textContent = msg;
        promptErrorEl.hidden = false;
      }
      showStatusMessage(msg, "warning", 5200);
    }
  };

  regionPromptBox.addEventListener("submit", (event) => {
    void onRegionPromptSubmit(event);
  });

  promptCancelBtn.addEventListener("click", () => {
    dismissPendingRegion();
  });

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
    setItemRole(item.id, nextRoleCycle(item.role));
  });

  redrawBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      void redrawItem(selectedId);
    }
  });

  upgradeBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      void upgradeItem(selectedId);
    }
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

  // --- Empty parchment pointer handlers: click to deselect, drag to select region ---
  const onArtLayerPointerDown = (event: PointerEvent): void => {
    if (event.target !== artLayer || event.button !== 0) {
      return;
    }
    if (pendingRegion?.generating) {
      return;
    }

    const stageRect = stage.getBoundingClientRect();
    const x = clamp(event.clientX - stageRect.left, 0, stageRect.width);
    const y = clamp(event.clientY - stageRect.top, 0, stageRect.height);

    regionDragState = {
      pointerId: event.pointerId,
      startX: x,
      startY: y,
      currentX: x,
      currentY: y,
      moved: false,
    };
    artLayer.setPointerCapture(event.pointerId);
  };

  const onArtLayerPointerMove = (event: PointerEvent): void => {
    if (!regionDragState || regionDragState.pointerId !== event.pointerId) {
      return;
    }
    const stageRect = stage.getBoundingClientRect();
    regionDragState.currentX = clamp(event.clientX - stageRect.left, 0, stageRect.width);
    regionDragState.currentY = clamp(event.clientY - stageRect.top, 0, stageRect.height);

    const dist = Math.hypot(
      regionDragState.currentX - regionDragState.startX,
      regionDragState.currentY - regionDragState.startY,
    );
    if (!regionDragState.moved && dist >= DRAG_SELECT_THRESHOLD_PX) {
      regionDragState.moved = true;
      selectItem(null);
      dismissPendingRegion();
    }

    if (!regionDragState.moved) {
      return;
    }

    const rect = getDraggedRect(regionDragState);
    const liveFit = validateRegionFit({
      rect,
      existingBoxes: getExistingBoxes(),
      scale: activeScale,
      targetRole: defaultRoleForScale(activeScale),
    });

    const dimLabel = `${Math.round(rect.width)}×${Math.round(rect.height)}px`;
    if (liveFit.valid) {
      renderMarquee(rect, "valid", dimLabel);
      regionWarning.hidden = true;
    } else {
      const shortReason =
        liveFit.code === "overlap"
          ? "Overlaps object"
          : liveFit.code === "bad_aspect_ratio"
            ? "Too squished"
            : "Too small";
      renderMarquee(rect, "invalid", `${dimLabel} · ${shortReason}`);
    }
  };

  const endRegionDrag = (event: PointerEvent): void => {
    if (!regionDragState || regionDragState.pointerId !== event.pointerId) {
      return;
    }
    const finished = regionDragState;
    regionDragState = undefined;
    if (artLayer.hasPointerCapture(event.pointerId)) {
      artLayer.releasePointerCapture(event.pointerId);
    }

    if (!finished.moved) {
      selectItem(null);
      dismissPendingRegion();
      return;
    }

    const rect = getDraggedRect(finished);
    const fit = validateRegionFit({
      rect,
      existingBoxes: getExistingBoxes(),
      scale: activeScale,
      targetRole: defaultRoleForScale(activeScale),
    });

    if (!fit.valid) {
      showFitWarningAtRegion(rect, fit.message);
      return;
    }

    openRegionPrompt(rect);
  };

  artLayer.addEventListener("pointerdown", onArtLayerPointerDown);
  artLayer.addEventListener("pointermove", onArtLayerPointerMove);
  artLayer.addEventListener("pointerup", endRegionDrag);
  artLayer.addEventListener("pointercancel", endRegionDrag);

  // Keyboard shortcuts for selection & dismiss (strictly preserving F fullscreen & inputs).
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      const devPanel = document.getElementById("dev-api-panel");
      if (devPanel && devPanel.hidden !== true) {
        return;
      }
      if (pendingRegion && !pendingRegion.generating) {
        event.preventDefault();
        dismissPendingRegion();
        return;
      }
      if (selectedId) {
        event.preventDefault();
        selectItem(null);
      }
      return;
    }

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
    const monochromeInk = input.monochromeInk ?? true;
    const sanitized = prepareSvgForParchment(input.svg, { monochromeInk });
    const id = `parchment-item-${nextIdCounter++}`;
    const tier = clamp(input.tier ?? MIN_STRUCTURE_TIER, MIN_STRUCTURE_TIER, MAX_STRUCTURE_TIER);
    const scaleLevel: MapScale = input.scaleLevel ?? activeScale;
    const subject = (input.subject ?? input.label).trim() || "Structure";
    const label = input.label.trim() || formatStructureLabel(subject, tier);

    const { width: stageW, height: stageH } = getStageSize();
    let centerX: number;
    let centerY: number;
    let regionBounds: { widthRatio: number; heightRatio: number } | undefined;

    if (input.regionRect) {
      centerX = clamp(
        (input.regionRect.left + input.regionRect.width * 0.5) / Math.max(stageW, 1),
        0.04,
        0.96,
      );
      centerY = clamp(
        (input.regionRect.top + input.regionRect.height * 0.5) / Math.max(stageH, 1),
        0.04,
        0.96,
      );
      regionBounds = {
        widthRatio: Math.max(36, input.regionRect.width) / Math.max(stageW, 1),
        heightRatio: Math.max(36, input.regionRect.height) / Math.max(stageH, 1),
      };
    } else {
      const sameRoleCount = Array.from(items.values()).filter(
        (existing) => existing.role === input.role,
      ).length;
      const defaults = defaultPlacementCenter(input.role, sameRoleCount);
      centerX = defaults.centerX;
      centerY = defaults.centerY;
    }

    const element = document.createElement("div");
    element.className = "parchment-item";
    element.dataset["itemId"] = id;
    element.dataset["role"] = input.role;
    element.setAttribute("role", "button");

    const img = document.createElement("img");
    img.className = "parchment-item-img";
    img.src = sanitized.dataUrl;
    img.alt = label;
    img.draggable = false;
    element.appendChild(img);

    const state: ParchmentItemState = {
      id,
      subject,
      label,
      role: input.role,
      scaleLevel,
      tier,
      cacheKey: input.cacheKey,
      monochromeInk,
      sanitized,
      centerX,
      centerY,
      scale: 1,
      regionBounds,
      order: nextOrderCounter++,
      busyAction: undefined,
      element,
      imgElement: img,
    };
    element.setAttribute("aria-label", `${roleBadgeText(state)}: ${label}`);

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
    window.clearTimeout(statusResetTimer);
    window.clearTimeout(invalidMarqueeTimer);
    listeners.clear();
    artLayer.removeEventListener("pointerdown", onArtLayerPointerDown);
    artLayer.removeEventListener("pointermove", onArtLayerPointerMove);
    artLayer.removeEventListener("pointerup", endRegionDrag);
    artLayer.removeEventListener("pointercancel", endRegionDrag);
    window.removeEventListener("keydown", onKeyDown);
    artLayer.remove();
    selectionLayer.remove();
    scaleHud.remove();
  };

  return {
    placeSvg,
    selectItem,
    getSelectedId: () => selectedId,
    getItems,
    getScale: () => activeScale,
    setScale,
    redrawItem,
    upgradeItem,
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
