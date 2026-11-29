import type { MapScale } from "./inkStyle";
import type { RectBox } from "./regionFit";

export interface LevelBoundary {
  scale: MapScale;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
}

export interface MapCameraState {
  /** Normalized world X coordinate currently at viewport center (0.5 = map center). */
  centerX: number;
  /** Normalized world Y coordinate currently at viewport center (0.5 = map center). */
  centerY: number;
  /** Camera zoom factor (1.0 = crisp 1:1 base stage scale). */
  zoom: number;
}

export interface CameraZoomBounds {
  minZoom: number;
  maxZoom: number;
}

export interface CameraWorldTransform {
  tx: number;
  ty: number;
  zoom: number;
}

export interface HandInkedCornerStroke {
  d: string;
  strokeWidth: number;
  opacity: number;
  corner: "nw" | "ne" | "sw" | "se";
  edge: "top" | "right" | "bottom" | "left" | "corner";
  axis: "h" | "v" | "accent";
  dashIndex: number;
}

export interface LevelBoundaryStrokesSpec {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  color: string;
  strokes: HandInkedCornerStroke[];
}

/**
 * Generous world-space footprint of the weathered parchment sheet (centered at 0.5, 0.5).
 * Covers all map scales from Town through Continent plus future expansion headroom so the
 * paper sheet moves and zooms in lockstep with placed ink objects without ever showing edges.
 */
export const PARCHMENT_SHEET_WORLD_BOUNDS = {
  minX: -1.65,
  maxX: 2.65,
  minY: -1.55,
  maxY: 2.55,
  width: 4.3,
  height: 4.1,
} as const;

/**
 * Small outer parchment margin (in normalized stage units) allowed outside the
 * level boundary so the four-corner `- - -` ink markers sit comfortably in view
 * while strictly preventing the camera from drifting far outside the level square.
 */
export const CAMERA_OUTER_MARGIN = 0.08;
export const MAX_CAMERA_ZOOM = 2.8;
/** Start cleanly inside the active level borders so borders are discovered via panning or zooming out. */
export const DEFAULT_CAMERA_ZOOM = 1.38;

/** Outer parchment margin tailored to the current sheet surface so folded edges & oak tabletop frame cleanly. */
export function getCameraOuterMarginForSurface(
  surfaceMode: "normal" | "folded" | "wooden_table" = "normal",
): number {
  if (surfaceMode === "wooden_table") {
    return 0.72;
  }
  if (surfaceMode === "folded") {
    return 0.36;
  }
  return CAMERA_OUTER_MARGIN;
}

function makeCenteredBoundary(
  scale: MapScale,
  width: number,
  height: number,
): LevelBoundary {
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  return {
    scale,
    minX: Number((0.5 - halfW).toFixed(4)),
    maxX: Number((0.5 + halfW).toFixed(4)),
    minY: Number((0.5 - halfH).toFixed(4)),
    maxY: Number((0.5 + halfH).toFixed(4)),
    width,
    height,
  };
}

/**
 * Centered playable level boundaries per map scale.
 * `town` starts framed cleanly inside the parchment viewport so all four `- - -`
 * hand-inked corners are immediately visible, and upgrading to `city`, `district`,
 * `region`, or `continent` expands the playable square outward smoothly around center.
 */
export const LEVEL_BOUNDARIES: Readonly<Record<MapScale, LevelBoundary>> = {
  town: makeCenteredBoundary("town", 0.92, 0.86),
  city: makeCenteredBoundary("city", 1.64, 1.52),
  district: makeCenteredBoundary("district", 2.2, 2.02),
  region: makeCenteredBoundary("region", 2.84, 2.6),
  continent: makeCenteredBoundary("continent", 3.56, 3.24),
};

export function getLevelBoundary(scale: MapScale): LevelBoundary {
  return LEVEL_BOUNDARIES[scale] ?? LEVEL_BOUNDARIES.town;
}

export function interpolateBoundary(
  from: Readonly<LevelBoundary>,
  to: Readonly<LevelBoundary>,
  t: number,
): LevelBoundary {
  const u = Math.min(1, Math.max(0, t));
  const eased = 1 - Math.pow(1 - u, 3);
  const width = from.width + (to.width - from.width) * eased;
  const height = from.height + (to.height - from.height) * eased;
  const minX = from.minX + (to.minX - from.minX) * eased;
  const maxX = from.maxX + (to.maxX - from.maxX) * eased;
  const minY = from.minY + (to.minY - from.minY) * eased;
  const maxY = from.maxY + (to.maxY - from.maxY) * eased;
  return {
    scale: to.scale,
    minX,
    maxX,
    minY,
    maxY,
    width,
    height,
  };
}

export function createInitialCameraState(
  scale: MapScale = "town",
): MapCameraState {
  const boundary = getLevelBoundary(scale);
  return clampCameraToBoundary(
    {
      centerX: (boundary.minX + boundary.maxX) * 0.5,
      centerY: (boundary.minY + boundary.maxY) * 0.5,
      zoom: DEFAULT_CAMERA_ZOOM,
    },
    boundary,
  );
}

/**
 * Computes strict zoom bounds for the active level boundary so the player can
 * zoom out far enough to view the entire level square with a tidy parchment
 * margin, but never far outside the level boundary.
 */
export function getCameraZoomBounds(
  boundary: Readonly<LevelBoundary>,
  outerMargin = CAMERA_OUTER_MARGIN,
): CameraZoomBounds {
  const paddedW = Math.max(0.2, boundary.width + outerMargin * 2);
  const paddedH = Math.max(0.2, boundary.height + outerMargin * 2);
  const fitZoom = Math.min(1 / paddedW, 1 / paddedH);
  const minZoom = Number(Math.max(0.06, Math.min(1.0, fitZoom)).toFixed(4));
  return {
    minZoom,
    maxZoom: MAX_CAMERA_ZOOM,
  };
}

/**
 * Strictly clamps camera zoom and pan center inside the active level boundary
 * (plus the small parchment margin) so the viewport never exposes far outside
 * the active level square.
 */
export function clampCameraToBoundary(
  camera: Readonly<MapCameraState>,
  boundary: Readonly<LevelBoundary>,
  outerMargin = CAMERA_OUTER_MARGIN,
): MapCameraState {
  const { minZoom, maxZoom } = getCameraZoomBounds(boundary, outerMargin);
  const safeZoom = Number.isFinite(camera.zoom)
    ? Math.min(maxZoom, Math.max(minZoom, camera.zoom))
    : DEFAULT_CAMERA_ZOOM;

  const halfViewW = 0.5 / safeZoom;
  const halfViewH = 0.5 / safeZoom;

  const outerMinX = boundary.minX - outerMargin;
  const outerMaxX = boundary.maxX + outerMargin;
  const outerMinY = boundary.minY - outerMargin;
  const outerMaxY = boundary.maxY + outerMargin;

  const minCenterX = outerMinX + halfViewW;
  const maxCenterX = outerMaxX - halfViewW;
  const midX = (boundary.minX + boundary.maxX) * 0.5;
  const centerX =
    minCenterX <= maxCenterX
      ? Math.min(maxCenterX, Math.max(minCenterX, Number.isFinite(camera.centerX) ? camera.centerX : midX))
      : midX;

  const minCenterY = outerMinY + halfViewH;
  const maxCenterY = outerMaxY - halfViewH;
  const midY = (boundary.minY + boundary.maxY) * 0.5;
  const centerY =
    minCenterY <= maxCenterY
      ? Math.min(maxCenterY, Math.max(minCenterY, Number.isFinite(camera.centerY) ? camera.centerY : midY))
      : midY;

  return {
    centerX,
    centerY,
    zoom: safeZoom,
  };
}

/**
 * Returns the CSS `translate3d(tx, ty, 0) scale(zoom)` parameters for the
 * world plane (`transform-origin: 0 0`) given stage dimensions and camera state.
 */
export function computeWorldPlaneTransform(
  camera: Readonly<MapCameraState>,
  stageWidth: number,
  stageHeight: number,
): CameraWorldTransform {
  const safeW = Math.max(1, stageWidth);
  const safeH = Math.max(1, stageHeight);
  return {
    tx: safeW * 0.5 - camera.centerX * safeW * camera.zoom,
    ty: safeH * 0.5 - camera.centerY * safeH * camera.zoom,
    zoom: camera.zoom,
  };
}

/**
 * Computes the exact CSS transform (`translate3d(tx, ty, 0) scale(zoom)`) and
 * base CSS pixel size for `#parchment-canvas` so the weathered parchment sheet
 * moves and scales in 1:1 lockstep with `#parchment-world-plane`.
 */
export function computeParchmentSheetTransform(
  camera: Readonly<MapCameraState>,
  stageWidth: number,
  stageHeight: number,
): {
  tx: number;
  ty: number;
  zoom: number;
  widthPx: number;
  heightPx: number;
} {
  const safeW = Math.max(1, stageWidth);
  const safeH = Math.max(1, stageHeight);
  const world = computeWorldPlaneTransform(camera, safeW, safeH);
  return {
    tx: world.tx + PARCHMENT_SHEET_WORLD_BOUNDS.minX * safeW * world.zoom,
    ty: world.ty + PARCHMENT_SHEET_WORLD_BOUNDS.minY * safeH * world.zoom,
    zoom: world.zoom,
    widthPx: Math.max(1, Math.round(PARCHMENT_SHEET_WORLD_BOUNDS.width * safeW)),
    heightPx: Math.max(1, Math.round(PARCHMENT_SHEET_WORLD_BOUNDS.height * safeH)),
  };
}

export function worldNormToScreen(
  worldNormX: number,
  worldNormY: number,
  camera: Readonly<MapCameraState>,
  stageWidth: number,
  stageHeight: number,
): { x: number; y: number } {
  const safeW = Math.max(1, stageWidth);
  const safeH = Math.max(1, stageHeight);
  return {
    x: (worldNormX - camera.centerX) * safeW * camera.zoom + safeW * 0.5,
    y: (worldNormY - camera.centerY) * safeH * camera.zoom + safeH * 0.5,
  };
}

export function screenToWorldNorm(
  screenX: number,
  screenY: number,
  camera: Readonly<MapCameraState>,
  stageWidth: number,
  stageHeight: number,
): { x: number; y: number } {
  const safeW = Math.max(1, stageWidth);
  const safeH = Math.max(1, stageHeight);
  const z = Math.max(0.05, camera.zoom);
  return {
    x: camera.centerX + (screenX - safeW * 0.5) / (safeW * z),
    y: camera.centerY + (screenY - safeH * 0.5) / (safeH * z),
  };
}

export function worldRectToScreenRect(
  worldRect: Readonly<RectBox>,
  camera: Readonly<MapCameraState>,
  stageWidth: number,
  stageHeight: number,
): RectBox {
  const { tx, ty, zoom } = computeWorldPlaneTransform(camera, stageWidth, stageHeight);
  return {
    left: worldRect.left * zoom + tx,
    top: worldRect.top * zoom + ty,
    width: worldRect.width * zoom,
    height: worldRect.height * zoom,
  };
}

export function screenRectToWorldRect(
  screenRect: Readonly<RectBox>,
  camera: Readonly<MapCameraState>,
  stageWidth: number,
  stageHeight: number,
): RectBox {
  const { tx, ty, zoom } = computeWorldPlaneTransform(camera, stageWidth, stageHeight);
  const invZ = 1 / Math.max(0.05, zoom);
  return {
    left: (screenRect.left - tx) * invZ,
    top: (screenRect.top - ty) * invZ,
    width: screenRect.width * invZ,
    height: screenRect.height * invZ,
  };
}

/**
 * Applies a right-click drag delta (in screen pixels) to `originCamera` and
 * strictly clamps the resulting camera center inside `boundary`.
 */
export function panCameraByScreenDelta(
  originCamera: Readonly<MapCameraState>,
  deltaScreenX: number,
  deltaScreenY: number,
  stageWidth: number,
  stageHeight: number,
  boundary: Readonly<LevelBoundary>,
  outerMargin = CAMERA_OUTER_MARGIN,
): MapCameraState {
  const safeW = Math.max(1, stageWidth);
  const safeH = Math.max(1, stageHeight);
  const z = Math.max(0.05, originCamera.zoom);
  return clampCameraToBoundary(
    {
      centerX: originCamera.centerX - deltaScreenX / (safeW * z),
      centerY: originCamera.centerY - deltaScreenY / (safeH * z),
      zoom: originCamera.zoom,
    },
    boundary,
    outerMargin,
  );
}

/**
 * Smoothly zooms the camera around a cursor screen position (`screenX, screenY`)
 * while strictly clamping both zoom and center inside `boundary`.
 */
export function zoomCameraAtScreenPoint(
  camera: Readonly<MapCameraState>,
  zoomMultiplier: number,
  screenX: number,
  screenY: number,
  stageWidth: number,
  stageHeight: number,
  boundary: Readonly<LevelBoundary>,
  outerMargin = CAMERA_OUTER_MARGIN,
): MapCameraState {
  const safeW = Math.max(1, stageWidth);
  const safeH = Math.max(1, stageHeight);
  const { minZoom, maxZoom } = getCameraZoomBounds(boundary, outerMargin);
  const anchorWorld = screenToWorldNorm(screenX, screenY, camera, safeW, safeH);
  const nextZoom = Math.min(maxZoom, Math.max(minZoom, camera.zoom * zoomMultiplier));
  const nextCenterX = anchorWorld.x - (screenX - safeW * 0.5) / (safeW * nextZoom);
  const nextCenterY = anchorWorld.y - (screenY - safeH * 0.5) / (safeH * nextZoom);
  return clampCameraToBoundary(
    {
      centerX: nextCenterX,
      centerY: nextCenterY,
      zoom: nextZoom,
    },
    boundary,
    outerMargin,
  );
}

/**
 * Clamps a world normalized point `(x, y)` inside the playable level boundary
 * with an optional small inner inset so structures/roads/NPCs stay cleanly inside.
 */
export function clampPointToLevelBoundary(
  x: number,
  y: number,
  boundary: Readonly<LevelBoundary>,
  inset = 0.025,
): { x: number; y: number } {
  const safeInsetX = Math.min(inset, boundary.width * 0.25);
  const safeInsetY = Math.min(inset, boundary.height * 0.25);
  return {
    x: Math.min(boundary.maxX - safeInsetX, Math.max(boundary.minX + safeInsetX, x)),
    y: Math.min(boundary.maxY - safeInsetY, Math.max(boundary.minY + safeInsetY, y)),
  };
}

export function isPointInsideLevelBoundary(
  x: number,
  y: number,
  boundary: Readonly<LevelBoundary>,
  inset = 0,
): boolean {
  const safeInsetX = Math.min(inset, boundary.width * 0.25);
  const safeInsetY = Math.min(inset, boundary.height * 0.25);
  return (
    x >= boundary.minX + safeInsetX &&
    x <= boundary.maxX - safeInsetX &&
    y >= boundary.minY + safeInsetY &&
    y <= boundary.maxY - safeInsetY
  );
}

/**
 * Clamps a placed item's center coordinate so its FULL bounding box
 * (`widthRatio` x `heightRatio` in normalized world units) stays strictly
 * inside the active level boundary.
 */
export function clampBoxCenterToLevelBoundary(
  centerX: number,
  centerY: number,
  widthRatio: number,
  heightRatio: number,
  boundary: Readonly<LevelBoundary>,
  inset = 0.008,
): { x: number; y: number } {
  const safeW = Math.max(0, Number.isFinite(widthRatio) ? widthRatio : 0);
  const safeH = Math.max(0, Number.isFinite(heightRatio) ? heightRatio : 0);
  const padX = Math.min(safeW * 0.5 + inset, boundary.width * 0.49);
  const padY = Math.min(safeH * 0.5 + inset, boundary.height * 0.49);
  const minX = boundary.minX + padX;
  const maxX = boundary.maxX - padX;
  const minY = boundary.minY + padY;
  const maxY = boundary.maxY - padY;
  const midX = (boundary.minX + boundary.maxX) * 0.5;
  const midY = (boundary.minY + boundary.maxY) * 0.5;
  return {
    x: minX <= maxX ? Math.min(maxX, Math.max(minX, centerX)) : midX,
    y: minY <= maxY ? Math.min(maxY, Math.max(minY, centerY)) : midY,
  };
}

/**
 * Clamps a screen-pixel point into the screen-projected active level boundary
 * so interactive region drags and path traces cannot extend out of bounds.
 */
export function clampScreenPointToLevelBoundary(
  screenX: number,
  screenY: number,
  camera: Readonly<MapCameraState>,
  stageWidth: number,
  stageHeight: number,
  boundary: Readonly<LevelBoundary>,
  inset = 0.006,
): { x: number; y: number } {
  const safeW = Math.max(1, stageWidth);
  const safeH = Math.max(1, stageHeight);
  const world = screenToWorldNorm(screenX, screenY, camera, safeW, safeH);
  const clamped = clampPointToLevelBoundary(world.x, world.y, boundary, inset);
  return worldNormToScreen(clamped.x, clamped.y, camera, safeW, safeH);
}

// --- Custom Hand-Inked Full Four-Sided `- - -` Boundary Indicator ---

function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function fmt(n: number): string {
  return n.toFixed(1);
}

/**
 * Builds custom hand-inked `- - -` dash/tick SVG strokes continuously across
 * ALL FOUR SIDES (top, right, bottom, left) and all four corners of the active
 * level boundary at full visibility/opacity at all times — zero side fade-out,
 * zero corner-only fading, zero CSS borders or `stroke-dasharray`.
 */
export function buildLevelBoundaryCornerStrokes(
  boundary: Readonly<LevelBoundary>,
  stageWidth: number,
  stageHeight: number,
  options: { zoom?: number; seed?: number } = {},
): LevelBoundaryStrokesSpec {
  const safeW = Math.max(1, stageWidth);
  const safeH = Math.max(1, stageHeight);
  const rand = createSeededRng(options.seed ?? 4099);

  const left = boundary.minX * safeW;
  const right = boundary.maxX * safeW;
  const top = boundary.minY * safeH;
  const bottom = boundary.maxY * safeH;
  const width = Math.max(16, right - left);
  const height = Math.max(16, bottom - top);

  // Constant world-space ink dash metrics per level (never changes with camera zoom).
  const baseDashLen = 22;
  const baseGap = 12;
  const baseWeight = 2.6;
  const scaleComp = 1;

  interface EdgeDef {
    edge: "top" | "right" | "bottom" | "left";
    axis: "h" | "v";
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    nx: number;
    ny: number;
    startCorner: "nw" | "ne" | "sw" | "se";
    endCorner: "nw" | "ne" | "sw" | "se";
  }

  const edges: ReadonlyArray<EdgeDef> = [
    {
      edge: "top",
      axis: "h",
      x0: left,
      y0: top,
      x1: right,
      y1: top,
      nx: 0,
      ny: -1,
      startCorner: "nw",
      endCorner: "ne",
    },
    {
      edge: "right",
      axis: "v",
      x0: right,
      y0: top,
      x1: right,
      y1: bottom,
      nx: 1,
      ny: 0,
      startCorner: "ne",
      endCorner: "se",
    },
    {
      edge: "bottom",
      axis: "h",
      x0: right,
      y0: bottom,
      x1: left,
      y1: bottom,
      nx: 0,
      ny: 1,
      startCorner: "se",
      endCorner: "sw",
    },
    {
      edge: "left",
      axis: "v",
      x0: left,
      y0: bottom,
      x1: left,
      y1: top,
      nx: -1,
      ny: 0,
      startCorner: "sw",
      endCorner: "nw",
    },
  ];

  const strokes: HandInkedCornerStroke[] = [];

  for (const edgeDef of edges) {
    const dx = edgeDef.x1 - edgeDef.x0;
    const dy = edgeDef.y1 - edgeDef.y0;
    const edgeLen = Math.hypot(dx, dy);
    if (edgeLen < 1) {
      continue;
    }
    const ux = dx / edgeLen;
    const uy = dy / edgeLen;

    // Slight calligraphic overshoot past both vertices so corners cross crisply like dip-pen ink.
    const overshootStart = (2.6 + rand() * 2.0) * scaleComp;
    const overshootEnd = (2.6 + rand() * 2.0) * scaleComp;
    const startT = -overshootStart;
    const endT = edgeLen + overshootEnd;

    let cursor = startT;
    let dashIdx = 0;
    while (cursor < endT) {
      const remaining = endT - cursor;
      const rawLen = baseDashLen * (0.88 + rand() * 0.24);
      const dashLen = remaining < baseDashLen + baseGap * 0.75 ? remaining : Math.min(remaining, rawLen);
      const segEnd = cursor + dashLen;
      const midT = cursor + dashLen * (0.44 + rand() * 0.14);

      const driftStart = (rand() - 0.5) * 1.45 * scaleComp;
      const driftEnd = (rand() - 0.5) * 1.45 * scaleComp;
      const bow = (rand() - 0.5) * 2.3 * scaleComp;

      const sx = edgeDef.x0 + ux * cursor + edgeDef.nx * driftStart;
      const sy = edgeDef.y0 + uy * cursor + edgeDef.ny * driftStart;
      const cx = edgeDef.x0 + ux * midT + edgeDef.nx * bow;
      const cy = edgeDef.y0 + uy * midT + edgeDef.ny * bow;
      const ex = edgeDef.x0 + ux * segEnd + edgeDef.nx * driftEnd;
      const ey = edgeDef.y0 + uy * segEnd + edgeDef.ny * driftEnd;

      const isNearStart = cursor + dashLen * 0.5 <= edgeLen * 0.5;
      const weight = Number(
        (baseWeight * (0.94 + rand() * 0.16)).toFixed(2),
      );

      strokes.push({
        d: `M ${fmt(sx)} ${fmt(sy)} Q ${fmt(cx)} ${fmt(cy)} ${fmt(ex)} ${fmt(ey)}`,
        strokeWidth: Math.max(1.5, weight),
        opacity: 1,
        corner: isNearStart ? edgeDef.startCorner : edgeDef.endCorner,
        edge: edgeDef.edge,
        axis: edgeDef.axis,
        dashIndex: dashIdx,
      });

      cursor = segEnd + baseGap * (0.88 + rand() * 0.24);
      dashIdx += 1;
    }
  }

  // Crisp hand-inked corner registration ticks at all four vertices (full visibility).
  const corners: ReadonlyArray<{
    id: "nw" | "ne" | "sw" | "se";
    cx: number;
    cy: number;
    dx: 1 | -1;
    dy: 1 | -1;
  }> = [
    { id: "nw", cx: left, cy: top, dx: 1, dy: 1 },
    { id: "ne", cx: right, cy: top, dx: -1, dy: 1 },
    { id: "sw", cx: left, cy: bottom, dx: 1, dy: -1 },
    { id: "se", cx: right, cy: bottom, dx: -1, dy: -1 },
  ];

  for (const corner of corners) {
    const tickStart = 4.5 * scaleComp;
    const tickEnd = 10.5 * scaleComp;
    const tx0 = corner.cx + corner.dx * tickStart;
    const ty0 = corner.cy + corner.dy * tickStart;
    const tx1 = corner.cx + corner.dx * tickEnd;
    const ty1 = corner.cy + corner.dy * tickEnd;
    const tmx = (tx0 + tx1) * 0.5 + (rand() - 0.5) * 1.1 * scaleComp;
    const tmy = (ty0 + ty1) * 0.5 + (rand() - 0.5) * 1.1 * scaleComp;
    strokes.push({
      d: `M ${fmt(tx0)} ${fmt(ty0)} Q ${fmt(tmx)} ${fmt(tmy)} ${fmt(tx1)} ${fmt(ty1)}`,
      strokeWidth: Number(Math.max(1.4, baseWeight * 0.72).toFixed(2)),
      opacity: 1,
      corner: corner.id,
      edge: "corner",
      axis: "accent",
      dashIndex: 0,
    });
  }

  return {
    left,
    top,
    right,
    bottom,
    width,
    height,
    color: "#24160b",
    strokes,
  };
}

const renderedBoundaryKeys = new WeakMap<SVGSVGElement, string>();

/**
 * Renders the custom hand-inked four-corner `- - -` boundary paths into an SVG
 * layer inside the world plane. Memoized by rounded boundary + zoom bucket so
 * panning stays pure GPU transform with zero SVG DOM churn.
 */
export function renderLevelBoundaryCorners(
  svgEl: SVGSVGElement,
  boundary: Readonly<LevelBoundary>,
  stageWidth: number,
  stageHeight: number,
  options: { zoom?: number; seed?: number; skipRebuildIfPopulated?: boolean } = {},
): void {
  if (options.skipRebuildIfPopulated && svgEl.childElementCount > 0) {
    return;
  }
  const safeW = Math.max(1, Math.round(stageWidth));
  const safeH = Math.max(1, Math.round(stageHeight));
  const seed = options.seed ?? 4099;
  // Memoize strictly by boundary geometry + stage size (never by zoom) so the - - - ink art
  // is drawn once per level and stays unchanged until a new level/scale is unlocked.
  const key = `${boundary.minX.toFixed(3)}:${boundary.maxX.toFixed(3)}:${boundary.minY.toFixed(3)}:${boundary.maxY.toFixed(3)}:${safeW}x${safeH}:${seed}`;

  if (renderedBoundaryKeys.get(svgEl) === key && svgEl.childElementCount > 0) {
    return;
  }
  renderedBoundaryKeys.set(svgEl, key);

  const spec = buildLevelBoundaryCornerStrokes(boundary, safeW, safeH, options);
  const svgNs = "http://www.w3.org/2000/svg";

  svgEl.setAttribute("viewBox", `0 0 ${safeW} ${safeH}`);
  const fragment = document.createDocumentFragment();
  for (const stroke of spec.strokes) {
    const pathEl = document.createElementNS(svgNs, "path");
    pathEl.setAttribute("d", stroke.d);
    pathEl.setAttribute("fill", "none");
    pathEl.setAttribute("stroke", spec.color);
    pathEl.setAttribute("stroke-width", String(stroke.strokeWidth));
    pathEl.setAttribute("stroke-opacity", String(stroke.opacity));
    pathEl.setAttribute("stroke-linecap", "round");
    pathEl.setAttribute("stroke-linejoin", "round");
    pathEl.dataset["corner"] = stroke.corner;
    pathEl.dataset["axis"] = stroke.axis;
    fragment.appendChild(pathEl);
  }
  svgEl.replaceChildren(fragment);
}
