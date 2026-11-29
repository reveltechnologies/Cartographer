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
 * Small outer parchment margin (in normalized stage units) allowed outside the
 * level boundary so the four-corner `- - -` ink markers sit comfortably in view
 * while strictly preventing the camera from drifting far outside the level square.
 */
export const CAMERA_OUTER_MARGIN = 0.08;
export const MAX_CAMERA_ZOOM = 2.8;
export const DEFAULT_CAMERA_ZOOM = 1.0;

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
  const minZoom = Number(Math.max(0.22, Math.min(1.0, fitZoom)).toFixed(4));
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
): MapCameraState {
  const safeW = Math.max(1, stageWidth);
  const safeH = Math.max(1, stageHeight);
  const { minZoom, maxZoom } = getCameraZoomBounds(boundary);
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

// --- Custom Hand-Inked Four-Corner `- - -` Boundary Indicator ---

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
 * Builds custom hand-inked `- - -` dash/tick SVG strokes at all four corners of
 * the active level boundary. Every dash is an individual organic quadratic Bézier
 * dip-pen path with slight nib curvature, varied dash lengths, tapered stroke
 * weight, and warm dark-sepia ink color — never CSS borders or `stroke-dasharray`.
 */
export function buildLevelBoundaryCornerStrokes(
  boundary: Readonly<LevelBoundary>,
  stageWidth: number,
  stageHeight: number,
  options: { zoom?: number; seed?: number } = {},
): LevelBoundaryStrokesSpec {
  const safeW = Math.max(1, stageWidth);
  const safeH = Math.max(1, stageHeight);
  const zoom = Math.max(0.25, options.zoom ?? 1);
  const rand = createSeededRng(options.seed ?? 4099);

  const left = boundary.minX * safeW;
  const right = boundary.maxX * safeW;
  const top = boundary.minY * safeH;
  const bottom = boundary.maxY * safeH;
  const width = Math.max(16, right - left);
  const height = Math.max(16, bottom - top);

  // Keep corner dashes legible and proportionate across scales & zoom levels.
  const scaleComp = 1 / Math.sqrt(Math.max(0.35, zoom));
  const minSpan = Math.min(width, height);
  const baseDashLen = Math.min(
    minSpan * 0.055,
    Math.max(14, Math.min(26, minSpan * 0.026)) * scaleComp,
  );
  const baseGap = baseDashLen * 0.56;
  const baseWeight = Math.max(1.5, Math.min(3.4, 2.25 * scaleComp));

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

  const strokes: HandInkedCornerStroke[] = [];

  for (const corner of corners) {
    // Emit 3 distinct hand-inked `- - -` dashes radiating along each axis from the corner.
    const axes: ReadonlyArray<{ axis: "h" | "v"; ux: number; uy: number; nx: number; ny: number }> = [
      { axis: "h", ux: corner.dx, uy: 0, nx: 0, ny: corner.dy },
      { axis: "v", ux: 0, uy: corner.dy, nx: corner.dx, ny: 0 },
    ];

    for (const { axis, ux, uy, nx, ny } of axes) {
      // Slight calligraphic overshoot at the corner vertex on the first dash.
      let cursor = -(2.4 + rand() * 2.2) * scaleComp;
      for (let dashIdx = 0; dashIdx < 3; dashIdx += 1) {
        const taper = dashIdx === 0 ? 1.08 : dashIdx === 1 ? 0.94 : 0.78;
        const dashLen = baseDashLen * taper * (0.9 + rand() * 0.22);
        const startT = cursor;
        const endT = startT + dashLen;
        const midT = startT + dashLen * (0.44 + rand() * 0.14);

        const driftStart = (rand() - 0.5) * 1.4 * scaleComp;
        const driftEnd = (rand() - 0.5) * 1.5 * scaleComp;
        const bow = (rand() - 0.5) * 2.4 * scaleComp;

        const sx = corner.cx + ux * startT + nx * driftStart;
        const sy = corner.cy + uy * startT + ny * driftStart;
        const cx = corner.cx + ux * midT + nx * bow;
        const cy = corner.cy + uy * midT + ny * bow;
        const ex = corner.cx + ux * endT + nx * driftEnd;
        const ey = corner.cy + uy * endT + ny * driftEnd;

        const weight = Number(
          (baseWeight * (dashIdx === 0 ? 1.08 : dashIdx === 1 ? 0.94 : 0.8) + (rand() - 0.5) * 0.24).toFixed(2),
        );
        const opacity = Number(
          (dashIdx === 0 ? 0.86 : dashIdx === 1 ? 0.74 : 0.6).toFixed(2),
        );

        strokes.push({
          d: `M ${fmt(sx)} ${fmt(sy)} Q ${fmt(cx)} ${fmt(cy)} ${fmt(ex)} ${fmt(ey)}`,
          strokeWidth: Math.max(1.2, weight),
          opacity,
          corner: corner.id,
          axis,
          dashIndex: dashIdx,
        });

        cursor = endT + baseGap * (0.88 + rand() * 0.26);
      }
    }

    // Subtle hand-inked inner diagonal corner registration tick (cartographic hairline)
    const tickStart = 4.2 * scaleComp;
    const tickEnd = 9.4 * scaleComp;
    const tx0 = corner.cx + corner.dx * tickStart;
    const ty0 = corner.cy + corner.dy * tickStart;
    const tx1 = corner.cx + corner.dx * tickEnd;
    const ty1 = corner.cy + corner.dy * tickEnd;
    const tmx = (tx0 + tx1) * 0.5 + (rand() - 0.5) * 1.1 * scaleComp;
    const tmy = (ty0 + ty1) * 0.5 + (rand() - 0.5) * 1.1 * scaleComp;
    strokes.push({
      d: `M ${fmt(tx0)} ${fmt(ty0)} Q ${fmt(tmx)} ${fmt(tmy)} ${fmt(tx1)} ${fmt(ty1)}`,
      strokeWidth: Number(Math.max(1.1, baseWeight * 0.62).toFixed(2)),
      opacity: 0.52,
      corner: corner.id,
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
  options: { zoom?: number; seed?: number } = {},
): void {
  const safeW = Math.max(1, Math.round(stageWidth));
  const safeH = Math.max(1, Math.round(stageHeight));
  const zoomBucket = Math.round((options.zoom ?? 1) * 10);
  const seed = options.seed ?? 4099;
  const key = `${boundary.minX.toFixed(3)}:${boundary.maxX.toFixed(3)}:${boundary.minY.toFixed(3)}:${boundary.maxY.toFixed(3)}:${safeW}x${safeH}:z${zoomBucket}:${seed}`;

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
