export interface SanitizedSvg {
  svg: string;
  dataUrl: string;
  intrinsicWidth: number;
  intrinsicHeight: number;
  aspectRatio: number;
}

export interface SanitizeSvgOptions {
  /**
   * When true (default), converts all fills/strokes/stops to strict monochrome
   * black/dark-sepia ink tones while keeping white/light backgrounds `#ffffff`
   * so they vanish cleanly under `mix-blend-mode: multiply`.
   */
  monochromeInk?: boolean;
  /**
   * Optional multiplier for calligraphic dip-pen outline widths (default `1`).
   * Useful when rendering small UI icons (e.g. `1.65`) so nib strokes stay crisp at 20-28px.
   */
  strokeScale?: number;
  /**
   * When true, computes a tight centered square `viewBox` around vector
   * coordinates (used when saving small UI icons so they fill 20-32px slots).
   */
  tightSquareCrop?: boolean;
  /**
   * When true, calibrates stroke weights and hatching specifically for small
   * 24-32px hand-inked UI icons so strokes stay bold and legible at a glance
   * instead of turning into faint sub-pixel hairlines.
   */
  iconMode?: boolean;
  /**
   * When true (used for placed parchment structures & NPCs, not background maps or UI icons),
   * emits a pure `#ffffff` silhouette + expanded halo cutout layer beneath the ink artwork
   * and strips any full-canvas white background rect. Inside an isolated `mix-blend-mode: multiply`
   * art layer, this cleanly masks/erases overlapping behind-drawings beneath the front silhouette
   * while letting the weathered parchment show through seamlessly.
   */
  silhouetteCutout?: boolean;
}

const DEFAULT_SVG_SIZE = 1024;

const FORBIDDEN_ELEMENTS = new Set([
  "script",
  "foreignobject",
  "iframe",
  "object",
  "embed",
  "applet",
  "audio",
  "video",
  "link",
  "meta",
  "base",
]);

const URL_ATTRIBUTES = new Set([
  "href",
  "xlink:href",
  "src",
  "action",
  "formaction",
]);

const COLOR_ATTRIBUTES = new Set([
  "fill",
  "stroke",
  "stop-color",
  "color",
  "flood-color",
  "lighting-color",
]);

const NAMED_RGB_COLORS: Readonly<Record<string, readonly [number, number, number]>> = {
  black: [0, 0, 0],
  white: [255, 255, 255],
  gray: [128, 128, 128],
  grey: [128, 128, 128],
  darkgray: [169, 169, 169],
  darkgrey: [169, 169, 169],
  dimgray: [105, 105, 105],
  dimgrey: [105, 105, 105],
  lightgray: [211, 211, 211],
  lightgrey: [211, 211, 211],
  silver: [192, 192, 192],
  red: [255, 0, 0],
  darkred: [139, 0, 0],
  crimson: [220, 20, 60],
  orange: [255, 165, 0],
  yellow: [255, 255, 0],
  gold: [255, 215, 0],
  green: [0, 128, 0],
  darkgreen: [0, 100, 0],
  olive: [128, 128, 0],
  teal: [0, 128, 128],
  cyan: [0, 255, 255],
  blue: [0, 0, 255],
  navy: [0, 0, 128],
  darkblue: [0, 0, 139],
  royalblue: [65, 105, 225],
  skyblue: [135, 206, 235],
  purple: [128, 0, 128],
  violet: [238, 130, 238],
  magenta: [255, 0, 255],
  pink: [255, 192, 203],
  brown: [165, 42, 42],
  saddlebrown: [139, 69, 19],
  sienna: [160, 82, 45],
  tan: [210, 180, 140],
  beige: [245, 245, 220],
  ivory: [255, 255, 240],
  cornsilk: [255, 248, 220],
};

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function byteToHex(n: number): string {
  return clampByte(n).toString(16).padStart(2, "0");
}

function parseCssColorToRgb(raw: string): readonly [number, number, number] | undefined {
  const lower = raw.trim().toLowerCase();
  if (!lower || lower === "none" || lower === "transparent" || lower === "currentcolor" || lower === "inherit") {
    return undefined;
  }
  if (lower.startsWith("url(")) {
    return undefined;
  }

  const named = NAMED_RGB_COLORS[lower];
  if (named) {
    return named;
  }

  const hex3 = /^#([0-9a-f]{3})$/i.exec(lower);
  if (hex3?.[1]) {
    const h = hex3[1];
    return [
      Number.parseInt(h[0]! + h[0]!, 16),
      Number.parseInt(h[1]! + h[1]!, 16),
      Number.parseInt(h[2]! + h[2]!, 16),
    ];
  }

  const hex6 = /^#([0-9a-f]{6})(?:[0-9a-f]{2})?$/i.exec(lower);
  if (hex6?.[1]) {
    const h = hex6[1];
    return [
      Number.parseInt(h.slice(0, 2), 16),
      Number.parseInt(h.slice(2, 4), 16),
      Number.parseInt(h.slice(4, 6), 16),
    ];
  }

  const rgbMatch =
    /^rgba?\(\s*([0-9.]+%?)\s*[,\s]\s*([0-9.]+%?)\s*[,\s]\s*([0-9.]+%?)(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/i.exec(
      lower,
    );
  if (rgbMatch?.[1] && rgbMatch[2] && rgbMatch[3]) {
    const parseChannel = (token: string): number =>
      token.endsWith("%")
        ? (Number.parseFloat(token) / 100) * 255
        : Number.parseFloat(token);
    return [
      clampByte(parseChannel(rgbMatch[1])),
      clampByte(parseChannel(rgbMatch[2])),
      clampByte(parseChannel(rgbMatch[3])),
    ];
  }

  return undefined;
}

export type DipPenTone =
  | "paper"
  | "open"
  | "hatch_light"
  | "hatch_medium"
  | "crosshatch"
  | "solid_ink";

export const IRON_GALL_INK = "#1e130a";
export const DEEP_IRON_GALL_INK = "#170d06";
export const WARM_SEPIA_INK = "#29190d";

const SHAPE_ELEMENTS = new Set([
  "path",
  "polygon",
  "polyline",
  "rect",
  "circle",
  "ellipse",
  "line",
]);

function computeRelativeLuminance(rgb: readonly [number, number, number]): number {
  const [r, g, b] = rgb;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

/**
 * Classifies a color into a hand-inked dip-pen treatment band:
 * - Light/mid surfaces stay open parchment (`open`) with crisp outlines (no grey wash!)
 * - Deeper surfaces use transparent pen hatching/crosshatching instead of solid grey fills.
 */
export function classifyDipPenTone(raw: string): DipPenTone | undefined {
  const rgb = parseCssColorToRgb(raw);
  if (!rgb) {
    return undefined;
  }
  const lum = computeRelativeLuminance(rgb);
  if (lum >= 0.88) {
    return "paper";
  }
  if (lum >= 0.56) {
    return "open";
  }
  if (lum >= 0.36) {
    return "hatch_light";
  }
  if (lum >= 0.21) {
    return "hatch_medium";
  }
  if (lum >= 0.11) {
    return "crosshatch";
  }
  return "solid_ink";
}

/**
 * Maps an arbitrary RGB color into a crisp monochrome dark-sepia ink color:
 * - Near-white tones snap to `#ffffff` (transparent under multiply).
 * - Dark/mid ink tones stay rich iron-gall sepia rather than muddy computer grey.
 */
export function toMonochromeInkColor(raw: string): string {
  const rgb = parseCssColorToRgb(raw);
  if (!rgb) {
    return raw;
  }
  const luminance = computeRelativeLuminance(rgb);

  if (luminance >= 0.88) {
    return "#ffffff";
  }

  // Push non-paper strokes/colors firmly toward dark iron-gall sepia ink.
  const t = Math.pow(Math.max(0, Math.min(1, luminance / 0.88)), 1.65) * 0.42;
  const inkR = 30 + t * (215 - 30);
  const inkG = 19 + t * (195 - 19);
  const inkB = 10 + t * (168 - 10);
  return `#${byteToHex(inkR)}${byteToHex(inkG)}${byteToHex(inkB)}`;
}

function buildDipPenDefsMarkup(maxDim: number, strokeScale = 1, iconMode = false): string {
  const unit = Math.max(0.25, maxDim / 1000);
  const s = Math.max(0.5, Math.min(12, strokeScale));
  // Generous, airy spacing between curved pen strokes so hatching reads as distinct bold hand-inked
  // lines with clear parchment breathing room instead of turning into a muddy pencil/grey wash.
  const spacingBoost = iconMode ? 2.6 : 2.05;
  const lightW = unit * 15 * spacingBoost;
  const medW = unit * 12 * spacingBoost;
  const crossW = unit * 11.5 * spacingBoost;
  const stippleW = unit * 17 * spacingBoost;
  const hatchStroke = (unit * (iconMode ? 3.2 : 2.55) * (iconMode ? 1 : Math.min(s, 1.5))).toFixed(2);
  const fineHatchStroke = (unit * (iconMode ? 2.4 : 2.05) * (iconMode ? 1 : Math.min(s, 1.5))).toFixed(2);
  const crossStroke = (unit * (iconMode ? 3.6 : 2.85) * (iconMode ? 1 : Math.min(s, 1.5))).toFixed(2);
  const dotRadius = (unit * (iconMode ? 2.4 : 1.65) * (iconMode ? 1 : Math.min(s, 1.35))).toFixed(2);
  const hatchOpacityLight = iconMode ? "0.58" : "0.74";
  const hatchOpacityMed = iconMode ? "0.72" : "0.84";
  const crossOpacityPrimary = iconMode ? "0.76" : "0.88";
  const crossOpacitySecondary = iconMode ? "0.48" : "0.64";
  const stippleOpacity = iconMode ? "0.48" : "0.66";
  // Lower-frequency, gentle displacement creates organic human wrist curves rather than fuzzy static.
  const displaceScale = Math.max(0.18, Math.min(iconMode ? 4.2 : 3.6, unit * (iconMode ? 3.4 : 3.2))).toFixed(2);
  const baseFreq = ((iconMode ? 0.023 : 0.019) / Math.max(0.35, Math.sqrt(unit))).toFixed(4);

  const lS = lightW.toFixed(2);
  const lMid = (lightW * 0.5).toFixed(2);
  const lArc = (unit * 1.35 * spacingBoost).toFixed(2);

  const mS = medW.toFixed(2);
  const mMid = (medW * 0.5).toFixed(2);
  const mArc = (unit * 1.15 * spacingBoost).toFixed(2);

  const cS = crossW.toFixed(2);
  const cMid = (crossW * 0.5).toFixed(2);
  const cArc = (unit * 1.05 * spacingBoost).toFixed(2);

  const stS = stippleW.toFixed(2);

  return [
    `<defs data-cartographer-ink-defs="true">`,
    `<filter id="cartographer-dip-pen" x="-5%" y="-5%" width="110%" height="110%">`,
    `<feTurbulence type="fractalNoise" baseFrequency="${baseFreq}" numOctaves="2" seed="7" result="nibNoise" />`,
    `<feDisplacementMap in="SourceGraphic" in2="nibNoise" scale="${displaceScale}" xChannelSelector="R" yChannelSelector="G" />`,
    `</filter>`,
    `<pattern id="ink-hatch-light" width="${lS}" height="${lS}" patternUnits="userSpaceOnUse" patternTransform="rotate(37)">`,
    `<path d="M 0 0 Q ${lArc} ${lMid} 0 ${lS}" fill="none" stroke="${WARM_SEPIA_INK}" stroke-width="${hatchStroke}" stroke-linecap="round" stroke-opacity="${hatchOpacityLight}" />`,
    `</pattern>`,
    `<pattern id="ink-hatch-medium" width="${mS}" height="${mS}" patternUnits="userSpaceOnUse" patternTransform="rotate(-35)">`,
    `<path d="M 0 0 Q -${mArc} ${mMid} 0 ${mS}" fill="none" stroke="${IRON_GALL_INK}" stroke-width="${hatchStroke}" stroke-linecap="round" stroke-opacity="${hatchOpacityMed}" />`,
    `</pattern>`,
    `<pattern id="ink-crosshatch" width="${cS}" height="${cS}" patternUnits="userSpaceOnUse" patternTransform="rotate(33)">`,
    `<path d="M 0 0 Q ${cArc} ${cMid} 0 ${cS}" fill="none" stroke="${DEEP_IRON_GALL_INK}" stroke-width="${crossStroke}" stroke-linecap="round" stroke-opacity="${crossOpacityPrimary}" />`,
    `<path d="M 0 ${cMid} Q ${cMid} ${(crossW * 0.5 - unit * 0.8 * spacingBoost).toFixed(2)} ${cS} ${cMid}" fill="none" stroke="${IRON_GALL_INK}" stroke-width="${fineHatchStroke}" stroke-linecap="round" stroke-opacity="${crossOpacitySecondary}" />`,
    `</pattern>`,
    `<pattern id="ink-stipple" width="${stS}" height="${stS}" patternUnits="userSpaceOnUse">`,
    `<circle cx="${(unit * 3.5 * spacingBoost).toFixed(2)}" cy="${(unit * 4.2 * spacingBoost).toFixed(2)}" r="${dotRadius}" fill="${WARM_SEPIA_INK}" fill-opacity="${stippleOpacity}" />`,
    `<path d="M ${(unit * 9.8 * spacingBoost).toFixed(2)} ${(unit * 10.6 * spacingBoost).toFixed(2)} Q ${(unit * 10.7 * spacingBoost).toFixed(2)} ${(unit * 11.2 * spacingBoost).toFixed(2)} ${(unit * 11.4 * spacingBoost).toFixed(2)} ${(unit * 12.1 * spacingBoost).toFixed(2)}" fill="none" stroke="${WARM_SEPIA_INK}" stroke-width="${fineHatchStroke}" stroke-linecap="round" stroke-opacity="${stippleOpacity}" />`,
    `</pattern>`,
    `</defs>`,
  ].join("");
}

function nibVariationMultiplier(index: number, iconMode = false): number {
  if (iconMode) {
    // Existing gentle calligraphic nib pressure curve for UI icons (0.74x..1.36x).
    const iconTable = [1.06, 1.32, 0.78, 1.18, 0.74, 1.36, 0.9, 1.22] as const;
    return iconTable[index % iconTable.length] ?? 1.0;
  }
  // Wider expressive dip-pen pressure contrast for structures/NPCs (0.68x..1.42x)
  // so strokes alternate between bold ink downstrokes and crisp hairline upstrokes.
  const artTable = [1.08, 1.38, 0.72, 1.24, 0.68, 1.42, 0.86, 1.28] as const;
  return artTable[index % artTable.length] ?? 1.0;
}

function shapeStrokeSizeFactor(spanRatio: number | undefined): number {
  if (spanRatio === undefined || !Number.isFinite(spanRatio) || spanRatio <= 0) {
    return 1.0;
  }
  if (spanRatio >= 0.2) {
    return 1.16;
  }
  if (spanRatio >= 0.07) {
    return 0.98;
  }
  if (spanRatio >= 0.03) {
    return 0.76;
  }
  return 0.58;
}

function estimatePathSpanRatio(d: string, maxDim: number): number | undefined {
  if (!d || maxDim <= 0) {
    return undefined;
  }
  const nums = d.match(/-?\d+(?:\.\d+)?/g);
  if (!nums || nums.length < 4) {
    return undefined;
  }
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  const boundMin = -maxDim * 0.2;
  const boundMax = maxDim * 1.2;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    const x = Number.parseFloat(nums[i]!);
    const y = Number.parseFloat(nums[i + 1]!);
    if (
      Number.isFinite(x) &&
      Number.isFinite(y) &&
      x >= boundMin &&
      x <= boundMax &&
      y >= boundMin &&
      y <= boundMax
    ) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  }
  if (!Number.isFinite(minX) || !Number.isFinite(maxX)) {
    return undefined;
  }
  const span = Math.max(maxX - minX, maxY - minY);
  return span > 0 ? span / maxDim : undefined;
}

function estimateElementSpanRatio(el: Element, maxDim: number): number | undefined {
  const tag = el.localName.toLowerCase();
  if (tag === "path") {
    return estimatePathSpanRatio(el.getAttribute("d") ?? "", maxDim);
  }
  if (tag === "rect") {
    const w = parsePositiveDimension(el.getAttribute("width")) ?? 0;
    const h = parsePositiveDimension(el.getAttribute("height")) ?? 0;
    const span = Math.max(w, h);
    return span > 0 ? span / maxDim : undefined;
  }
  if (tag === "circle") {
    const r = parsePositiveDimension(el.getAttribute("r")) ?? 0;
    return r > 0 ? (r * 2) / maxDim : undefined;
  }
  if (tag === "ellipse") {
    const rx = parsePositiveDimension(el.getAttribute("rx")) ?? 0;
    const ry = parsePositiveDimension(el.getAttribute("ry")) ?? 0;
    const span = Math.max(rx, ry) * 2;
    return span > 0 ? span / maxDim : undefined;
  }
  if (tag === "polygon" || tag === "polyline") {
    return estimatePathSpanRatio(el.getAttribute("points") ?? "", maxDim);
  }
  return undefined;
}

function estimateAttrsSpanRatio(tag: string, attrs: string, maxDim: number): number | undefined {
  if (tag === "path") {
    const dMatch = /\bd\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
    return estimatePathSpanRatio(dMatch?.[1] ?? dMatch?.[2] ?? "", maxDim);
  }
  if (tag === "rect") {
    const w = parsePositiveDimension(/\bwidth\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)?.[1] ?? null) ?? 0;
    const h = parsePositiveDimension(/\bheight\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)?.[1] ?? null) ?? 0;
    const span = Math.max(w, h);
    return span > 0 ? span / maxDim : undefined;
  }
  if (tag === "circle") {
    const r = parsePositiveDimension(/\br\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)?.[1] ?? null) ?? 0;
    return r > 0 ? (r * 2) / maxDim : undefined;
  }
  if (tag === "polygon" || tag === "polyline") {
    const ptsMatch = /\bpoints\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
    return estimatePathSpanRatio(ptsMatch?.[1] ?? ptsMatch?.[2] ?? "", maxDim);
  }
  return undefined;
}

interface CornerOvershootFlick {
  d: string;
  width: string;
  color: string;
}

/**
 * Finds prominent straight-edge architectural corners inside an SVG `<path d="...">`
 * (walls, roof eaves, beams, frames) and generates subtle curved dip-pen overshoot flicks
 * so vector buildings look genuinely hand-inked rather than computer-closed polygons.
 */
function buildPathCornerOvershoots(
  d: string,
  maxDim: number,
  seedOffset: number,
  maxFlicks: number,
  strokeScale = 1,
): CornerOvershootFlick[] {
  if (!d || maxFlicks <= 0 || maxDim <= 0) {
    return [];
  }
  const minEdgeLen = maxDim * 0.045;
  const tokenRegex = /([MmLlHhVvCcSsQqTtAaZz])|(-?\d+(?:\.\d+)?)/g;
  let cmd = "";
  let curX = 0;
  let curY = 0;
  let run: Array<{ x: number; y: number }> = [];
  const runs: Array<Array<{ x: number; y: number }>> = [];
  const numBuf: number[] = [];

  const flushRun = (): void => {
    if (run.length >= 3) {
      runs.push(run);
    }
    run = [];
  };

  const commitCommand = (): void => {
    if (!cmd) return;
    if (cmd === "M" || cmd === "L") {
      if (cmd === "M") {
        flushRun();
      }
      for (let i = 0; i + 1 < numBuf.length; i += 2) {
        curX = numBuf[i]!;
        curY = numBuf[i + 1]!;
        run.push({ x: curX, y: curY });
      }
    } else if (cmd === "H") {
      for (const xVal of numBuf) {
        curX = xVal;
        run.push({ x: curX, y: curY });
      }
    } else if (cmd === "V") {
      for (const yVal of numBuf) {
        curY = yVal;
        run.push({ x: curX, y: curY });
      }
    } else {
      // Curves or relative commands break straight architectural runs.
      flushRun();
      if (cmd === "C" && numBuf.length >= 6) {
        curX = numBuf[numBuf.length - 2]!;
        curY = numBuf[numBuf.length - 1]!;
      } else if ((cmd === "Q" || cmd === "S") && numBuf.length >= 4) {
        curX = numBuf[numBuf.length - 2]!;
        curY = numBuf[numBuf.length - 1]!;
      }
    }
    numBuf.length = 0;
  };

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(d)) !== null) {
    if (match[1]) {
      commitCommand();
      cmd = match[1];
    } else if (match[2]) {
      numBuf.push(Number.parseFloat(match[2]));
    }
  }
  commitCommand();
  flushRun();

  const unit = Math.max(0.25, maxDim / 1000);
  const s = Math.max(0.5, Math.min(4, strokeScale));
  const flicks: CornerOvershootFlick[] = [];
  let candidateIdx = seedOffset;

  for (const pts of runs) {
    for (let i = 1; i + 1 < pts.length && flicks.length < maxFlicks; i += 1) {
      const a = pts[i - 1]!;
      const b = pts[i]!;
      const c = pts[i + 1]!;
      const v1x = b.x - a.x;
      const v1y = b.y - a.y;
      const v2x = c.x - b.x;
      const v2y = c.y - b.y;
      const len1 = Math.hypot(v1x, v1y);
      const len2 = Math.hypot(v2x, v2y);
      if (len1 < minEdgeLen || len2 < minEdgeLen) {
        continue;
      }
      const u1x = v1x / len1;
      const u1y = v1y / len1;
      const u2x = v2x / len2;
      const u2y = v2y / len2;
      const dot = u1x * u2x + u1y * u2y;
      // Only add overshoots at crisp ~50°–130° corners, skipping near-collinear bends.
      if (Math.abs(dot) > 0.65) {
        continue;
      }

      candidateIdx += 1;
      // Deterministically skip some corners so overshoots feel hand-sketched rather than stamped everywhere.
      if (candidateIdx % 2 === 0 && flicks.length > 0) {
        continue;
      }

      const useIncoming = candidateIdx % 3 !== 0;
      const dirX = useIncoming ? u1x : -u2x;
      const dirY = useIncoming ? u1y : -u2y;
      const edgeLen = useIncoming ? len1 : len2;
      const overshoot = Math.min(maxDim * 0.0115, Math.max(maxDim * 0.0065, edgeLen * 0.055));
      const leadIn = Math.min(overshoot * 0.45, edgeLen * 0.03);
      const startX = b.x - dirX * leadIn;
      const startY = b.y - dirY * leadIn;
      const endX = b.x + dirX * overshoot;
      const endY = b.y + dirY * overshoot;
      const perpSign = candidateIdx % 2 === 0 ? 1 : -1;
      const bow = overshoot * 0.14 * perpSign;
      const ctrlX = (startX + endX) * 0.5 - dirY * bow;
      const ctrlY = (startY + endY) * 0.5 + dirX * bow;

      const f = (n: number): string => n.toFixed(2);
      const width = (unit * (4.4 + (candidateIdx % 3) * 0.85) * s).toFixed(2);
      flicks.push({
        d: `M ${f(startX)} ${f(startY)} Q ${f(ctrlX)} ${f(ctrlY)} ${f(endX)} ${f(endY)}`,
        width,
        color: candidateIdx % 3 === 0 ? IRON_GALL_INK : DEEP_IRON_GALL_INK,
      });
    }
  }

  return flicks;
}

function dipPenFillForTone(tone: DipPenTone, iconMode = false): string {
  if (iconMode) {
    // Keep UI icons completely open-core (no solid black blobs or crowded micro-hatching)
    // so every stroke has crisp parchment gaps and reads instantaneously at 36-44px.
    return "none";
  }
  switch (tone) {
    case "paper":
    case "open":
    case "hatch_light":
      // Keep light and mid-light interiors open unshaded parchment for authentic hand-inked breathing room.
      return "none";
    case "hatch_medium":
      return "url(#ink-hatch-light)";
    case "crosshatch":
      return "url(#ink-hatch-medium)";
    case "solid_ink":
      // Replace solid computer-black shapes with airy open crosshatching instead of opaque fill blobs.
      return "url(#ink-crosshatch)";
  }
}

function dipPenStrokeForTone(
  tone: DipPenTone,
  maxDim: number,
  index: number,
  strokeScale = 1,
  iconMode = false,
  spanRatio?: number,
): { color: string; width: string } {
  const unit = Math.max(0.22, maxDim / 1000);
  const s = Math.max(0.5, Math.min(12, strokeScale));
  const vary = nibVariationMultiplier(index, iconMode);
  if (iconMode) {
    // Crisp, medium-bold open-core dip-pen strokes (~1.2%-2.0% of viewBox) so 36-44px icons
    // stay bold and immediately readable while keeping clean gaps between adjacent lines.
    const iconUnit = unit * s;
    switch (tone) {
      case "paper":
        return { color: IRON_GALL_INK, width: (iconUnit * 9.5 * vary).toFixed(2) };
      case "open":
        return { color: DEEP_IRON_GALL_INK, width: (iconUnit * 12.0 * vary).toFixed(2) };
      case "hatch_light":
        return { color: DEEP_IRON_GALL_INK, width: (iconUnit * 13.0 * vary).toFixed(2) };
      case "hatch_medium":
        return { color: DEEP_IRON_GALL_INK, width: (iconUnit * 14.0 * vary).toFixed(2) };
      case "crosshatch":
        return { color: DEEP_IRON_GALL_INK, width: (iconUnit * 14.5 * vary).toFixed(2) };
      case "solid_ink":
        return { color: DEEP_IRON_GALL_INK, width: (iconUnit * 13.5 * vary).toFixed(2) };
    }
  }
  // Bold, expressive dip-pen ink outlines for map structures, landmarks, and NPCs:
  // calibrated so 1024px vector artwork scaled into ~200-350px parchment regions reads as
  // confident hand-drawn iron-gall ink (not faint hairline pencil), while tiny details
  // scale down via sizeFactor to preserve crisp open gaps.
  const sizeFactor = shapeStrokeSizeFactor(spanRatio);
  const k = unit * vary * sizeFactor * s;
  switch (tone) {
    case "paper":
      return { color: WARM_SEPIA_INK, width: (k * 3.8).toFixed(2) };
    case "open":
      return { color: IRON_GALL_INK, width: (k * 6.4).toFixed(2) };
    case "hatch_light":
      return { color: DEEP_IRON_GALL_INK, width: (k * 7.2).toFixed(2) };
    case "hatch_medium":
      return { color: DEEP_IRON_GALL_INK, width: (k * 7.9).toFixed(2) };
    case "crosshatch":
      return { color: DEEP_IRON_GALL_INK, width: (k * 8.5).toFixed(2) };
    case "solid_ink":
      return { color: DEEP_IRON_GALL_INK, width: (k * 8.2).toFixed(2) };
  }
}

function computeCalligraphicLineOvershoot(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  maxDim: number,
): { x1: number; y1: number; x2: number; y2: number } {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (!Number.isFinite(len) || len < maxDim * 0.006) {
    return { x1, y1, x2, y2 };
  }
  const overshoot = Math.min(maxDim * 0.007, len * 0.055);
  const ux = dx / len;
  const uy = dy / len;
  return {
    x1: Number((x1 - ux * overshoot).toFixed(2)),
    y1: Number((y1 - uy * overshoot).toFixed(2)),
    x2: Number((x2 + ux * overshoot).toFixed(2)),
    y2: Number((y2 + uy * overshoot).toFixed(2)),
  };
}

function buildOvershootRectStrokePaths(
  x: number,
  y: number,
  w: number,
  h: number,
  maxDim: number,
): ReadonlyArray<string> {
  const ovX = Math.min(maxDim * 0.0085, w * 0.065);
  const ovY = Math.min(maxDim * 0.0085, h * 0.065);
  const bowX = Math.min(maxDim * 0.0025, h * 0.025);
  const bowY = Math.min(maxDim * 0.0025, w * 0.025);
  const f = (n: number): string => n.toFixed(2);
  return [
    `M ${f(x - ovX)} ${f(y)} Q ${f(x + w * 0.5)} ${f(y - bowX)} ${f(x + w + ovX)} ${f(y)}`,
    `M ${f(x + w)} ${f(y - ovY)} Q ${f(x + w + bowY)} ${f(y + h * 0.5)} ${f(x + w)} ${f(y + h + ovY)}`,
    `M ${f(x + w + ovX)} ${f(y + h)} Q ${f(x + w * 0.5)} ${f(y + h + bowX)} ${f(x - ovX)} ${f(y + h)}`,
    `M ${f(x)} ${f(y + h + ovY)} Q ${f(x - bowY)} ${f(y + h * 0.5)} ${f(x)} ${f(y - ovY)}`,
  ];
}

function parsePositiveDimension(raw: string | null): number | undefined {
  if (!raw) {
    return undefined;
  }
  const trimmed = raw.trim();
  if (trimmed.endsWith("%")) {
    return undefined;
  }
  const match = /^([0-9]+(?:\.[0-9]+)?)(?:px)?$/i.exec(trimmed);
  if (!match?.[1]) {
    return undefined;
  }
  const value = Number.parseFloat(match[1]);
  return Number.isFinite(value) && value > 0 ? value : undefined;
}

export function parseViewBoxDimensions(
  viewBox: string | null,
): { width: number; height: number } | undefined {
  if (!viewBox) {
    return undefined;
  }
  const parts = viewBox
    .trim()
    .split(/[\s,]+/)
    .map((part) => Number.parseFloat(part));
  if (parts.length !== 4) {
    return undefined;
  }
  const width = parts[2];
  const height = parts[3];
  if (
    width === undefined ||
    height === undefined ||
    !Number.isFinite(width) ||
    !Number.isFinite(height) ||
    width <= 0 ||
    height <= 0
  ) {
    return undefined;
  }
  return { width, height };
}

function isSafeSvgReference(value: string): boolean {
  const trimmed = value.trim();
  // Only permit internal SVG fragment identifiers such as #grad1 or #clip-path.
  return trimmed === "" || trimmed.startsWith("#");
}

function sanitizeInlineStyle(styleValue: string, monochromeInk: boolean): string {
  // Strip @import, expression(), and any url(...) that does not point to an internal #id.
  let cleaned = styleValue
    .replace(/@import[^;]*;?/gi, "")
    .replace(/expression\s*\([^)]*\)/gi, "")
    .replace(/url\s*\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (_full, _quote, target: string) => {
      const normalized = target.trim();
      return normalized.startsWith("#") ? `url(${normalized})` : "none";
    });

  if (monochromeInk) {
    cleaned = cleaned.replace(
      /\b(fill|stroke|stop-color|color|flood-color)\s*:\s*([^;!}]+)/gi,
      (_match, prop: string, val: string) => {
        const lowerProp = prop.toLowerCase();
        if (lowerProp === "fill") {
          const tone = classifyDipPenTone(val);
          if (tone) {
            return `${prop}: ${dipPenFillForTone(tone)}`;
          }
        }
        return `${prop}: ${toMonochromeInkColor(val)}`;
      },
    );
  }

  return cleaned;
}

function computeTightSquareViewBox(
  svgMarkup: string,
  intrinsicWidth: number,
  intrinsicHeight: number,
  paddingRatio = 0.08,
): { minX: number; minY: number; size: number } | undefined {
  // Strip <defs> so pattern/filter coordinates do not skew artwork bounds.
  const body = svgMarkup.replace(/<defs\b[\s\S]*?<\/defs>/gi, "");
  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  const includePoint = (x: number, y: number): void => {
    if (
      Number.isFinite(x) &&
      Number.isFinite(y) &&
      x >= -intrinsicWidth * 0.1 &&
      x <= intrinsicWidth * 1.1 &&
      y >= -intrinsicHeight * 0.1 &&
      y <= intrinsicHeight * 1.1
    ) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
  };

  // Scan <path d="..."> numeric coordinate pairs (handling absolute M/L/C commands).
  const pathRegex = /\bd\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let match: RegExpExecArray | null;
  while ((match = pathRegex.exec(body)) !== null) {
    const d = match[1] ?? match[2] ?? "";
    const nums = d.match(/-?\d+(?:\.\d+)?/g);
    if (!nums) continue;
    for (let i = 0; i + 1 < nums.length; i += 2) {
      includePoint(Number.parseFloat(nums[i]!), Number.parseFloat(nums[i + 1]!));
    }
  }

  // Also scan <circle> / <ellipse> bounds.
  const circleRegex = /<(?:circle|ellipse)\b([^>]*?)>/gi;
  while ((match = circleRegex.exec(body)) !== null) {
    const attrs = match[1] ?? "";
    const cx = Number.parseFloat(/\bcx\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "");
    const cy = Number.parseFloat(/\bcy\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "");
    const r = Number.parseFloat(/\br\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "");
    const rx = Number.parseFloat(/\brx\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "");
    const ry = Number.parseFloat(/\bry\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "");
    const radX = Number.isFinite(rx) ? rx : Number.isFinite(r) ? r : 0;
    const radY = Number.isFinite(ry) ? ry : Number.isFinite(r) ? r : 0;
    if (Number.isFinite(cx) && Number.isFinite(cy)) {
      includePoint(cx - radX, cy - radY);
      includePoint(cx + radX, cy + radY);
    }
  }

  if (!Number.isFinite(minX) || !Number.isFinite(maxX) || maxX <= minX || maxY <= minY) {
    return undefined;
  }

  const bw = maxX - minX;
  const bh = maxY - minY;
  const span = Math.max(bw, bh);
  if (span < Math.max(intrinsicWidth, intrinsicHeight) * 0.08) {
    return undefined;
  }
  const pad = span * paddingRatio;
  const size = Number((span + pad * 2).toFixed(2));
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  return {
    minX: Number((cx - size * 0.5).toFixed(2)),
    minY: Number((cy - size * 0.5).toFixed(2)),
    size,
  };
}

function buildCutoutShapeMarkupFromString(
  tag: string,
  attrs: string,
  haloWidth: string,
  isOpenStroke: boolean,
): string {
  const cleanedAttrs = attrs
    .replace(/\s*\b(?:fill|stroke|stroke-width|stroke-linecap|stroke-linejoin|stroke-opacity|fill-opacity|opacity|style|filter)\s*=\s*(?:"[^"]*"|'[^']*')/gi, "")
    .trim();
  const fillVal = isOpenStroke ? "none" : "#ffffff";
  return `<${tag}${cleanedAttrs ? ` ${cleanedAttrs}` : ""} fill="${fillVal}" stroke="#ffffff" stroke-width="${haloWidth}" stroke-linecap="round" stroke-linejoin="round" />`;
}

function sanitizeSvgMarkupStringFallback(
  rawSvg: string,
  monochromeInk: boolean,
  strokeScale = 1,
  tightSquareCrop = false,
  iconMode = false,
  silhouetteCutout = false,
): {
  svg: string;
  intrinsicWidth: number;
  intrinsicHeight: number;
} {
  let cleaned = rawSvg.trim();
  const startIdx = cleaned.search(/<svg\b/i);
  const endIdx = cleaned.search(/<\/svg>/i);
  if (startIdx < 0 || endIdx < startIdx) {
    throw new Error("Input does not contain a complete <svg> document.");
  }
  cleaned = cleaned.slice(startIdx, endIdx + "</svg>".length);
  if (!/<(?:path|rect|circle|ellipse|polygon|polyline|line|text)\b/i.test(cleaned)) {
    throw new Error("SVG document contains no drawable vector elements.");
  }

  // Remove dangerous element blocks and self-closing tags.
  for (const tag of FORBIDDEN_ELEMENTS) {
    const paired = new RegExp(`<${tag}\\b[\\s\\S]*?<\\/${tag}\\s*>`, "gi");
    const selfClosing = new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi");
    cleaned = cleaned.replace(paired, "").replace(selfClosing, "");
  }

  // Strip event handler attributes (on*) and unsafe href/xlink:href/src URLs.
  cleaned = cleaned.replace(
    /\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
    "",
  );
  cleaned = cleaned.replace(
    /\s+(?:xlink:)?(?:href|src)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (match, dq: string | undefined, sq: string | undefined) => {
      const value = dq ?? sq ?? "";
      return isSafeSvgReference(value) ? match : "";
    },
  );
  cleaned = cleaned.replace(
    /\s+style\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
    (_match, dq: string | undefined, sq: string | undefined) => {
      const sanitized = sanitizeInlineStyle(dq ?? sq ?? "", monochromeInk);
      return ` style="${sanitized.replace(/"/g, "&quot;")}"`;
    },
  );

  const openTagMatch = /^<svg\b([^>]*)>/i.exec(cleaned);
  const openAttrs = openTagMatch?.[1] ?? "";
  const viewBoxMatch = /\bviewBox\s*=\s*["']([^"']+)["']/i.exec(openAttrs);
  const widthMatch = /\bwidth\s*=\s*["']([^"']+)["']/i.exec(openAttrs);
  const heightMatch = /\bheight\s*=\s*["']([^"']+)["']/i.exec(openAttrs);

  const vb = parseViewBoxDimensions(viewBoxMatch?.[1] ?? null);
  const parsedW = parsePositiveDimension(widthMatch?.[1] ?? null);
  const parsedH = parsePositiveDimension(heightMatch?.[1] ?? null);

  const intrinsicWidth = vb?.width ?? parsedW ?? DEFAULT_SVG_SIZE;
  const intrinsicHeight = vb?.height ?? parsedH ?? DEFAULT_SVG_SIZE;
  const maxDim = Math.max(intrinsicWidth, intrinsicHeight, 1);

  const alreadyInked = /data-cartographer-ink-defs\s*=\s*["']true["']/i.test(cleaned);

  const cornerFlicks: CornerOvershootFlick[] = [];
  const cutoutShapes: string[] = [];
  const MAX_TOTAL_CORNER_FLICKS = 16;
  const applyCutout = silhouetteCutout && monochromeInk && !iconMode;
  const cutoutHaloWidth = (maxDim * 0.03 * Math.max(0.85, Math.min(1.35, strokeScale))).toFixed(2);

  if (monochromeInk && !alreadyInked) {
    let shapeIdx = 0;
    cleaned = cleaned.replace(
      /<(path|polygon|polyline|rect|circle|ellipse|line)\b([^>]*?)(\/?)>/gi,
      (_full, tag: string, attrs: string, selfClose: string) => {
        const lowerTag = tag.toLowerCase();
        const fillMatch = /\bfill\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
        const rawFill = fillMatch ? (fillMatch[1] ?? fillMatch[2] ?? "") : "";
        const strokeMatch = /\bstroke\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
        const rawStroke = strokeMatch ? (strokeMatch[1] ?? strokeMatch[2] ?? "") : "";

        // Keep full-canvas white background rects pure #ffffff (or transparent when silhouetteCutout is enabled
        // so a bounding rectangle never masks behind-drawings outside the true silhouette).
        if (lowerTag === "rect") {
          const rw = parsePositiveDimension(
            /\bwidth\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)?.[1] ?? null,
          );
          const rh = parsePositiveDimension(
            /\bheight\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)?.[1] ?? null,
          );
          if (
            rw !== undefined &&
            rh !== undefined &&
            rw >= intrinsicWidth * 0.94 &&
            rh >= intrinsicHeight * 0.94
          ) {
            const bgFill = applyCutout ? "none" : "#ffffff";
            const bgAttrs = attrs
              .replace(/\bfill\s*=\s*(?:"[^"]*"|'[^']*')/gi, `fill="${bgFill}"`)
              .replace(/\bstroke\s*=\s*(?:"[^"]*"|'[^']*')/gi, 'stroke="none"');
            return `<${tag}${bgAttrs}${selfClose}>`;
          }
        }

        if (applyCutout) {
          const dVal =
            lowerTag === "path"
              ? (/\bd\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)?.[1] ??
                /\bd\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs)?.[2] ??
                "")
              : "";
          const isOpenStroke =
            lowerTag === "line" ||
            lowerTag === "polyline" ||
            (lowerTag === "path" &&
              rawFill.trim().toLowerCase() === "none" &&
              !/[zZ]\b/.test(dVal));
          cutoutShapes.push(
            buildCutoutShapeMarkupFromString(lowerTag, attrs, cutoutHaloWidth, isOpenStroke),
          );
        }

        const tone = rawFill && !/url\s*\(/i.test(rawFill) ? classifyDipPenTone(rawFill) : undefined;
        let nextAttrs = attrs.replace(
          /\b(stroke|stop-color|color|flood-color)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
          (_m, prop: string, dq: string | undefined, sq: string | undefined) => {
            const value = dq ?? sq ?? "";
            const safeVal = /url\s*\(/i.test(value)
              ? sanitizeInlineStyle(value, monochromeInk)
              : toMonochromeInkColor(value);
            return `${prop}="${safeVal}"`;
          },
        );

        // Extend explicit <line> endpoints slightly for calligraphic dip-pen corner overshoots.
        if (lowerTag === "line") {
          const x1 = Number.parseFloat(/\bx1\s*=\s*["']([^"']+)["']/i.exec(nextAttrs)?.[1] ?? "");
          const y1 = Number.parseFloat(/\by1\s*=\s*["']([^"']+)["']/i.exec(nextAttrs)?.[1] ?? "");
          const x2 = Number.parseFloat(/\bx2\s*=\s*["']([^"']+)["']/i.exec(nextAttrs)?.[1] ?? "");
          const y2 = Number.parseFloat(/\by2\s*=\s*["']([^"']+)["']/i.exec(nextAttrs)?.[1] ?? "");
          if (
            Number.isFinite(x1) &&
            Number.isFinite(y1) &&
            Number.isFinite(x2) &&
            Number.isFinite(y2)
          ) {
            const ext = computeCalligraphicLineOvershoot(x1, y1, x2, y2, maxDim);
            nextAttrs = nextAttrs
              .replace(/\bx1\s*=\s*["'][^"']+["']/i, `x1="${ext.x1}"`)
              .replace(/\by1\s*=\s*["'][^"']+["']/i, `y1="${ext.y1}"`)
              .replace(/\bx2\s*=\s*["'][^"']+["']/i, `x2="${ext.x2}"`)
              .replace(/\by2\s*=\s*["'][^"']+["']/i, `y2="${ext.y2}"`);
          }
        }

        const spanRatio = iconMode
          ? undefined
          : estimateAttrsSpanRatio(lowerTag, attrs, maxDim);

        if (
          !iconMode &&
          lowerTag === "path" &&
          tone !== "paper" &&
          (spanRatio === undefined || spanRatio >= 0.08) &&
          cornerFlicks.length < MAX_TOTAL_CORNER_FLICKS
        ) {
          const dMatch = /\bd\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
          const dVal = dMatch?.[1] ?? dMatch?.[2] ?? "";
          const remaining = MAX_TOTAL_CORNER_FLICKS - cornerFlicks.length;
          const added = buildPathCornerOvershoots(
            dVal,
            maxDim,
            shapeIdx,
            Math.min(2, remaining),
            strokeScale,
          );
          if (added.length > 0) {
            cornerFlicks.push(...added);
          }
        }

        if (tone) {
          const dipFill = dipPenFillForTone(tone, iconMode);
          nextAttrs = nextAttrs.replace(
            /\bfill\s*=\s*(?:"[^"]*"|'[^']*')/i,
            `fill="${dipFill}"`,
          );
          const hasVisibleStroke =
            rawStroke.trim().length > 0 && rawStroke.trim().toLowerCase() !== "none";
          if (!hasVisibleStroke) {
            const strokeSpec = dipPenStrokeForTone(
              tone,
              maxDim,
              shapeIdx++,
              strokeScale,
              iconMode,
              spanRatio,
            );
            nextAttrs = nextAttrs.replace(/\s*\bstroke\s*=\s*(?:"[^"]*"|'[^']*')/gi, "");
            nextAttrs = nextAttrs.replace(
              /\s*\bstroke-width\s*=\s*(?:"[^"]*"|'[^']*')/gi,
              "",
            );
            nextAttrs += ` stroke="${strokeSpec.color}" stroke-width="${strokeSpec.width}" stroke-linecap="round" stroke-linejoin="round"`;
          }
        } else if (fillMatch) {
          nextAttrs = nextAttrs.replace(
            /\bfill\s*=\s*(?:"([^"]*)"|'([^']*)')/i,
            (_m, dq: string | undefined, sq: string | undefined) => {
              const value = dq ?? sq ?? "";
              const safeVal = /url\s*\(/i.test(value)
                ? sanitizeInlineStyle(value, monochromeInk)
                : toMonochromeInkColor(value);
              return `fill="${safeVal}"`;
            },
          );
        }

        // Convert self-closing interior <rect> into open/hatched fill + 4 calligraphic overshoot strokes.
        if (lowerTag === "rect" && selfClose === "/" && tone && tone !== "paper") {
          const rx = Number.parseFloat(/\bx\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "0") || 0;
          const ry = Number.parseFloat(/\by\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? "0") || 0;
          const rw = parsePositiveDimension(/\bwidth\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? null);
          const rh = parsePositiveDimension(/\bheight\s*=\s*["']([^"']+)["']/i.exec(attrs)?.[1] ?? null);
          if (rw !== undefined && rh !== undefined && rw >= maxDim * 0.018 && rh >= maxDim * 0.018) {
            const dipFill = dipPenFillForTone(tone, iconMode);
            const rectSpanRatio = Math.max(rw, rh) / maxDim;
            const strokePaths = buildOvershootRectStrokePaths(rx, ry, rw, rh, maxDim)
              .map((d, edgeIdx) => {
                const edgeStroke = dipPenStrokeForTone(
                  tone,
                  maxDim,
                  shapeIdx + edgeIdx,
                  strokeScale,
                  iconMode,
                  rectSpanRatio,
                );
                return `<path d="${d}" fill="none" stroke="${edgeStroke.color}" stroke-width="${edgeStroke.width}" stroke-linecap="round" stroke-linejoin="round" />`;
              })
              .join("");
            shapeIdx += 4;
            const fillRect =
              dipFill !== "none"
                ? `<rect x="${rx}" y="${ry}" width="${rw}" height="${rh}" fill="${dipFill}" stroke="none" />`
                : "";
            return `<g data-cartographer-rect-ink="true">${fillRect}${strokePaths}</g>`;
          }
        }

        return `<${tag}${nextAttrs}${selfClose}>`;
      },
    );

    // Normalize remaining group/stop colors.
    cleaned = cleaned.replace(
      /\b(stop-color|color|flood-color)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
      (_match, prop: string, dq: string | undefined, sq: string | undefined) => {
        const value = dq ?? sq ?? "";
        return `${prop}="${toMonochromeInkColor(value)}"`;
      },
    );
  }

  if (!/\bxmlns\s*=/i.test(openAttrs)) {
    cleaned = cleaned.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!vb) {
    cleaned = cleaned.replace(
      /^<svg\b/i,
      `<svg viewBox="0 0 ${intrinsicWidth} ${intrinsicHeight}"`,
    );
  }
  if (!/\bpreserveAspectRatio\s*=/i.test(openAttrs)) {
    cleaned = cleaned.replace(
      /^<svg\b/i,
      '<svg preserveAspectRatio="xMidYMid meet"',
    );
  }

  if (monochromeInk && !alreadyInked) {
    const defsMarkup = buildDipPenDefsMarkup(maxDim, strokeScale, iconMode);
    const cutoutMarkup =
      applyCutout && cutoutShapes.length > 0
        ? `<g data-cartographer-cutout="true">${cutoutShapes.join("")}</g>`
        : "";
    const flicksMarkup =
      cornerFlicks.length > 0
        ? `<g data-cartographer-corner-flicks="true">${cornerFlicks
            .map(
              (f) =>
                `<path d="${f.d}" fill="none" stroke="${f.color}" stroke-width="${f.width}" stroke-linecap="round" stroke-opacity="0.88" />`,
            )
            .join("")}</g>`
        : "";
    cleaned = cleaned.replace(
      /^<svg\b[^>]*>/i,
      (openTag) =>
        `${openTag}${defsMarkup}${cutoutMarkup}<g filter="url(#cartographer-dip-pen)">`,
    );
    cleaned = cleaned.replace(/<\/svg>\s*$/i, `${flicksMarkup}</g></svg>`);
  }

  let finalWidth = intrinsicWidth;
  let finalHeight = intrinsicHeight;
  if (tightSquareCrop) {
    const crop = computeTightSquareViewBox(cleaned, intrinsicWidth, intrinsicHeight);
    if (crop) {
      finalWidth = crop.size;
      finalHeight = crop.size;
      cleaned = cleaned
        .replace(/\bviewBox\s*=\s*["'][^"']+["']/i, `viewBox="${crop.minX} ${crop.minY} ${crop.size} ${crop.size}"`)
        .replace(/\bwidth\s*=\s*["'][^"']+["']/i, `width="${crop.size}"`)
        .replace(/\bheight\s*=\s*["'][^"']+["']/i, `height="${crop.size}"`);
    }
  }

  return { svg: cleaned, intrinsicWidth: finalWidth, intrinsicHeight: finalHeight };
}

function isFullCanvasBackgroundRect(
  el: Element,
  intrinsicWidth: number,
  intrinsicHeight: number,
): boolean {
  if (el.localName.toLowerCase() !== "rect") {
    return false;
  }
  const w = parsePositiveDimension(el.getAttribute("width"));
  const h = parsePositiveDimension(el.getAttribute("height"));
  const x = Number.parseFloat(el.getAttribute("x") ?? "0") || 0;
  const y = Number.parseFloat(el.getAttribute("y") ?? "0") || 0;
  return (
    w !== undefined &&
    h !== undefined &&
    Math.abs(x) <= intrinsicWidth * 0.05 &&
    Math.abs(y) <= intrinsicHeight * 0.05 &&
    w >= intrinsicWidth * 0.94 &&
    h >= intrinsicHeight * 0.94
  );
}

function hasExplicitVisibleStroke(el: Element, inheritedStroke: string): boolean {
  const ownStroke = el.getAttribute("stroke");
  const stroke = (ownStroke ?? inheritedStroke).trim().toLowerCase();
  if (!stroke || stroke === "none" || stroke === "transparent") {
    return false;
  }
  const sw = el.getAttribute("stroke-width");
  if (sw !== null && Number.parseFloat(sw) === 0) {
    return false;
  }
  return true;
}

function cloneTreeAsWhiteSilhouette(
  doc: Document,
  source: Element,
  intrinsicWidth: number,
  intrinsicHeight: number,
  haloWidth: string,
): Element | null {
  const tag = source.localName.toLowerCase();
  if (
    tag === "defs" ||
    tag === "style" ||
    tag === "title" ||
    tag === "desc" ||
    tag === "text" ||
    tag === "tspan" ||
    tag === "pattern" ||
    tag === "clippath" ||
    tag === "mask" ||
    source.getAttribute("data-cartographer-corner-flicks") === "true" ||
    source.getAttribute("data-cartographer-cutout") === "true"
  ) {
    return null;
  }
  if (isFullCanvasBackgroundRect(source, intrinsicWidth, intrinsicHeight)) {
    return null;
  }

  const svgNs = "http://www.w3.org/2000/svg";
  const cutoutRectAttr = source.getAttribute("data-cutout-rect");
  if (cutoutRectAttr) {
    const parts = cutoutRectAttr.split(",");
    if (parts.length === 4) {
      const rectEl = doc.createElementNS(svgNs, "rect");
      rectEl.setAttribute("x", parts[0]!);
      rectEl.setAttribute("y", parts[1]!);
      rectEl.setAttribute("width", parts[2]!);
      rectEl.setAttribute("height", parts[3]!);
      rectEl.setAttribute("fill", "#ffffff");
      rectEl.setAttribute("stroke", "#ffffff");
      rectEl.setAttribute("stroke-width", haloWidth);
      rectEl.setAttribute("stroke-linejoin", "round");
      const transform = source.getAttribute("transform");
      if (transform) {
        rectEl.setAttribute("transform", transform);
      }
      return rectEl;
    }
  }
  if (SHAPE_ELEMENTS.has(tag)) {
    const clone = doc.createElementNS(svgNs, tag);
    for (const attr of Array.from(source.attributes)) {
      const lower = attr.name.toLowerCase();
      if (
        lower === "fill" ||
        lower === "stroke" ||
        lower === "stroke-width" ||
        lower === "stroke-linecap" ||
        lower === "stroke-linejoin" ||
        lower === "stroke-opacity" ||
        lower === "fill-opacity" ||
        lower === "opacity" ||
        lower === "style" ||
        lower === "filter" ||
        lower === "id"
      ) {
        continue;
      }
      clone.setAttribute(attr.name, attr.value);
    }
    const dVal = tag === "path" ? (source.getAttribute("d") ?? "") : "";
    const isOpenStroke =
      tag === "line" ||
      tag === "polyline" ||
      (tag === "path" &&
        source.getAttribute("fill") === "none" &&
        !/[zZ]\s*$/.test(dVal.trim()) &&
        !/[zZ]/.test(dVal));
    clone.setAttribute("fill", isOpenStroke ? "none" : "#ffffff");
    clone.setAttribute("stroke", "#ffffff");
    clone.setAttribute("stroke-width", haloWidth);
    clone.setAttribute("stroke-linecap", "round");
    clone.setAttribute("stroke-linejoin", "round");
    return clone;
  }

  const groupClone = doc.createElementNS(svgNs, "g");
  const transform = source.getAttribute("transform");
  if (transform) {
    groupClone.setAttribute("transform", transform);
  }
  let added = 0;
  for (const child of Array.from(source.children)) {
    const clonedChild = cloneTreeAsWhiteSilhouette(
      doc,
      child,
      intrinsicWidth,
      intrinsicHeight,
      haloWidth,
    );
    if (clonedChild) {
      groupClone.appendChild(clonedChild);
      added += 1;
    }
  }
  return added > 0 ? groupClone : null;
}

function sanitizeAndInkElementTree(
  doc: Document,
  root: Element,
  monochromeInk: boolean,
  intrinsicWidth: number,
  intrinsicHeight: number,
  strokeScale = 1,
  iconMode = false,
  silhouetteCutout = false,
): void {
  const maxDim = Math.max(intrinsicWidth, intrinsicHeight, 1);
  const alreadyInked = Boolean(root.querySelector('defs[data-cartographer-ink-defs="true"]'));
  const applyInkPass = monochromeInk && !alreadyInked;
  const applyCutout = silhouetteCutout && applyInkPass && !iconMode;
  const cutoutHaloWidth = (maxDim * 0.03 * Math.max(0.85, Math.min(1.35, strokeScale))).toFixed(2);
  let shapeIndex = 0;

  interface WalkFrame {
    el: Element;
    inheritedFill: string;
    inheritedStroke: string;
    inDefs: boolean;
  }

  const stack: WalkFrame[] = [
    {
      el: root,
      inheritedFill: root.getAttribute("fill") ?? "",
      inheritedStroke: root.getAttribute("stroke") ?? "",
      inDefs: false,
    },
  ];

  const rectReplacements: Array<{
    rect: Element;
    x: number;
    y: number;
    w: number;
    h: number;
    tone: DipPenTone;
    baseIndex: number;
  }> = [];
  const cornerFlicks: CornerOvershootFlick[] = [];
  const MAX_TOTAL_CORNER_FLICKS = 16;

  while (stack.length > 0) {
    const frame = stack.pop();
    if (!frame) {
      continue;
    }
    const { el, inheritedFill, inheritedStroke, inDefs } = frame;
    const tag = el.localName.toLowerCase();
    const isNowDefs = inDefs || tag === "defs" || tag === "pattern" || tag === "clippath" || tag === "mask";

    // Capture raw colors BEFORE attribute normalization so dip-pen tone classification sees original luminance.
    const rawFillAttr = el.getAttribute("fill");
    const rawStrokeAttr = el.getAttribute("stroke");
    const effectiveFill = (rawFillAttr ?? inheritedFill).trim();
    const effectiveStroke = (rawStrokeAttr ?? inheritedStroke).trim();

    const attrs = Array.from(el.attributes);
    for (const attr of attrs) {
      const lowerName = attr.name.toLowerCase();
      if (lowerName.startsWith("on")) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (URL_ATTRIBUTES.has(lowerName) && !isSafeSvgReference(attr.value)) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (lowerName === "style") {
        const cleanedStyle = sanitizeInlineStyle(attr.value, applyInkPass);
        if (cleanedStyle.trim()) {
          el.setAttribute(attr.name, cleanedStyle);
        } else {
          el.removeAttribute(attr.name);
        }
        continue;
      }
      if (/url\s*\(/i.test(attr.value)) {
        const cleanedUrlAttr = sanitizeInlineStyle(attr.value, applyInkPass);
        el.setAttribute(attr.name, cleanedUrlAttr);
        continue;
      }
      if (applyInkPass && COLOR_ATTRIBUTES.has(lowerName)) {
        el.setAttribute(attr.name, toMonochromeInkColor(attr.value));
        continue;
      }
    }

    if (tag === "style" && el.textContent) {
      el.textContent = sanitizeInlineStyle(el.textContent, applyInkPass);
    }

    // Apply expressive calligraphic dip-pen ink rendering to non-defs drawable shapes.
    if (applyInkPass && !isNowDefs) {
      if (tag === "text" || tag === "tspan") {
        el.setAttribute("fill", DEEP_IRON_GALL_INK);
        el.setAttribute("stroke", "none");
        el.setAttribute("font-family", 'Georgia, "Times New Roman", serif');
      } else if (SHAPE_ELEMENTS.has(tag)) {
        if (isFullCanvasBackgroundRect(el, intrinsicWidth, intrinsicHeight)) {
          el.setAttribute("fill", applyCutout ? "none" : "#ffffff");
          el.setAttribute("stroke", "none");
        } else {
          // Slightly extend explicit <line> endpoints past corners for calligraphic overshoot.
          if (tag === "line") {
            const x1 = Number.parseFloat(el.getAttribute("x1") ?? "");
            const y1 = Number.parseFloat(el.getAttribute("y1") ?? "");
            const x2 = Number.parseFloat(el.getAttribute("x2") ?? "");
            const y2 = Number.parseFloat(el.getAttribute("y2") ?? "");
            if (
              Number.isFinite(x1) &&
              Number.isFinite(y1) &&
              Number.isFinite(x2) &&
              Number.isFinite(y2)
            ) {
              const ext = computeCalligraphicLineOvershoot(x1, y1, x2, y2, maxDim);
              el.setAttribute("x1", String(ext.x1));
              el.setAttribute("y1", String(ext.y1));
              el.setAttribute("x2", String(ext.x2));
              el.setAttribute("y2", String(ext.y2));
            }
          }

          const strokedAlready = hasExplicitVisibleStroke(el, inheritedStroke);
          const rawFillIsGradient = /url\s*\(/i.test(effectiveFill);
          const tone = !rawFillIsGradient ? classifyDipPenTone(effectiveFill) : undefined;
          const spanRatio = iconMode ? undefined : estimateElementSpanRatio(el, maxDim);

          if (
            !iconMode &&
            tag === "path" &&
            tone !== "paper" &&
            (spanRatio === undefined || spanRatio >= 0.08) &&
            cornerFlicks.length < MAX_TOTAL_CORNER_FLICKS
          ) {
            const remaining = MAX_TOTAL_CORNER_FLICKS - cornerFlicks.length;
            const added = buildPathCornerOvershoots(
              el.getAttribute("d") ?? "",
              maxDim,
              shapeIndex,
              Math.min(2, remaining),
              strokeScale,
            );
            if (added.length > 0) {
              cornerFlicks.push(...added);
            }
          }

          if (strokedAlready) {
            // Preserve crisp linework (such as cartographic maps) in rich iron-gall ink,
            // stripping flat painted polygon washes to open parchment or curved hatching.
            el.setAttribute("stroke", IRON_GALL_INK);
            el.setAttribute("stroke-linecap", "round");
            el.setAttribute("stroke-linejoin", "round");
            const currentW = Number.parseFloat(el.getAttribute("stroke-width") ?? "");
            if (Number.isFinite(currentW) && currentW > 0) {
              const scaled = currentW * strokeScale;
              const minReadable = iconMode ? 0 : Math.max(0.25, maxDim / 1000) * 3.0 * strokeScale;
              el.setAttribute("stroke-width", Math.max(scaled, minReadable).toFixed(2));
            }
            if (tone === "paper" || tone === "open") {
              el.setAttribute("fill", "none");
            } else if (tone === "hatch_light") {
              el.setAttribute("fill", "url(#ink-stipple)");
            } else if (tone === "hatch_medium") {
              el.setAttribute("fill", "url(#ink-hatch-light)");
            } else if (tone === "crosshatch") {
              el.setAttribute("fill", "url(#ink-hatch-medium)");
            } else if (tone === "solid_ink") {
              el.setAttribute("fill", "url(#ink-crosshatch)");
            } else if (rawFillIsGradient) {
              el.setAttribute("fill", "none");
            }
          } else if (tone) {
            // Convert solid computer-painted filled shapes into open-core or pen-hatched
            // calligraphic dip-pen outlines with bold size-aware nib pressure variation.
            const strokeSpec = dipPenStrokeForTone(
              tone,
              maxDim,
              shapeIndex++,
              strokeScale,
              iconMode,
              spanRatio,
            );
            el.setAttribute("fill", dipPenFillForTone(tone, iconMode));
            el.setAttribute("stroke", strokeSpec.color);
            el.setAttribute("stroke-width", strokeSpec.width);
            el.setAttribute("stroke-linecap", "round");
            el.setAttribute("stroke-linejoin", "round");

            // Queue interior rectangles for calligraphic overshooting corner strokes.
            if (tone !== "paper" && tag === "rect" && !el.getAttribute("rx") && !el.getAttribute("ry")) {
              const rw = parsePositiveDimension(el.getAttribute("width"));
              const rh = parsePositiveDimension(el.getAttribute("height"));
              if (rw !== undefined && rh !== undefined && rw >= maxDim * 0.018 && rh >= maxDim * 0.018) {
                const rx = Number.parseFloat(el.getAttribute("x") ?? "0") || 0;
                const ry = Number.parseFloat(el.getAttribute("y") ?? "0") || 0;
                rectReplacements.push({
                  rect: el,
                  x: rx,
                  y: ry,
                  w: rw,
                  h: rh,
                  tone,
                  baseIndex: shapeIndex,
                });
                shapeIndex += 4;
              }
            }
          } else if (rawFillIsGradient) {
            const strokeSpec = dipPenStrokeForTone(
              "open",
              maxDim,
              shapeIndex++,
              strokeScale,
              iconMode,
              spanRatio,
            );
            el.setAttribute("fill", "none");
            el.setAttribute("stroke", strokeSpec.color);
            el.setAttribute("stroke-width", strokeSpec.width);
            el.setAttribute("stroke-linecap", "round");
            el.setAttribute("stroke-linejoin", "round");
          }
        }
      }
    }

    const children = Array.from(el.children);
    for (const child of children) {
      if (FORBIDDEN_ELEMENTS.has(child.localName.toLowerCase())) {
        child.remove();
      } else {
        stack.push({
          el: child,
          inheritedFill: effectiveFill,
          inheritedStroke: effectiveStroke,
          inDefs: isNowDefs,
        });
      }
    }
  }

  if (applyInkPass) {
    const svgNs = "http://www.w3.org/2000/svg";

    // Replace mechanical interior rects with open/hatched fill + 4 curved calligraphic overshooting strokes.
    for (const item of rectReplacements) {
      const parent = item.rect.parentNode;
      if (!parent) {
        continue;
      }
      const group = doc.createElementNS(svgNs, "g");
      group.setAttribute("data-cartographer-rect-ink", "true");
      group.setAttribute("data-cutout-rect", `${item.x},${item.y},${item.w},${item.h}`);
      const transform = item.rect.getAttribute("transform");
      if (transform) {
        group.setAttribute("transform", transform);
      }
      const dipFill = dipPenFillForTone(item.tone, iconMode);
      if (dipFill !== "none") {
        const fillRect = doc.createElementNS(svgNs, "rect");
        fillRect.setAttribute("x", String(item.x));
        fillRect.setAttribute("y", String(item.y));
        fillRect.setAttribute("width", String(item.w));
        fillRect.setAttribute("height", String(item.h));
        fillRect.setAttribute("fill", dipFill);
        fillRect.setAttribute("stroke", "none");
        group.appendChild(fillRect);
      }
      const paths = buildOvershootRectStrokePaths(item.x, item.y, item.w, item.h, maxDim);
      const rectSpanRatio = Math.max(item.w, item.h) / maxDim;
      paths.forEach((d, edgeIdx) => {
        const edgeStroke = dipPenStrokeForTone(
          item.tone,
          maxDim,
          item.baseIndex + edgeIdx,
          strokeScale,
          iconMode,
          rectSpanRatio,
        );
        const pathEl = doc.createElementNS(svgNs, "path");
        pathEl.setAttribute("d", d);
        pathEl.setAttribute("fill", "none");
        pathEl.setAttribute("stroke", edgeStroke.color);
        pathEl.setAttribute("stroke-width", edgeStroke.width);
        pathEl.setAttribute("stroke-linecap", "round");
        pathEl.setAttribute("stroke-linejoin", "round");
        group.appendChild(pathEl);
      });
      parent.replaceChild(group, item.rect);
    }

    // Inject dip-pen patterns & subtle organic line-imperfection filter at top of <svg>.
    const parser = new DOMParser();
    const defsDoc = parser.parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg">${buildDipPenDefsMarkup(maxDim, strokeScale, iconMode)}</svg>`,
      "image/svg+xml",
    );
    const defsNode = defsDoc.documentElement.firstElementChild;
    if (defsNode) {
      const importedDefs = doc.importNode(defsNode, true);
      root.insertBefore(importedDefs, root.firstChild);
    }

    // Wrap top-level artwork elements (excluding <defs> and <text>) in a dip-pen filtered group
    // so vector paths pick up subtle organic nib texture while text stays crisp.
    const inkGroup = doc.createElementNS(svgNs, "g");
    inkGroup.setAttribute("filter", "url(#cartographer-dip-pen)");

    const topChildren = Array.from(root.children);
    let movedAny = false;
    for (const child of topChildren) {
      const childTag = child.localName.toLowerCase();
      if (
        childTag === "defs" ||
        childTag === "style" ||
        childTag === "title" ||
        childTag === "desc" ||
        childTag === "text"
      ) {
        continue;
      }
      inkGroup.appendChild(child);
      movedAny = true;
    }
    if (cornerFlicks.length > 0) {
      const flickGroup = doc.createElementNS(svgNs, "g");
      flickGroup.setAttribute("data-cartographer-corner-flicks", "true");
      for (const flick of cornerFlicks) {
        const pathEl = doc.createElementNS(svgNs, "path");
        pathEl.setAttribute("d", flick.d);
        pathEl.setAttribute("fill", "none");
        pathEl.setAttribute("stroke", flick.color);
        pathEl.setAttribute("stroke-width", flick.width);
        pathEl.setAttribute("stroke-linecap", "round");
        pathEl.setAttribute("stroke-opacity", "0.88");
        flickGroup.appendChild(pathEl);
      }
      inkGroup.appendChild(flickGroup);
      movedAny = true;
    }
    if (movedAny) {
      if (applyCutout) {
        const cutoutGroup = doc.createElementNS(svgNs, "g");
        cutoutGroup.setAttribute("data-cartographer-cutout", "true");
        let cutoutCount = 0;
        for (const child of Array.from(inkGroup.children)) {
          const cloned = cloneTreeAsWhiteSilhouette(
            doc,
            child,
            intrinsicWidth,
            intrinsicHeight,
            cutoutHaloWidth,
          );
          if (cloned) {
            cutoutGroup.appendChild(cloned);
            cutoutCount += 1;
          }
        }
        if (cutoutCount > 0) {
          root.appendChild(cutoutGroup);
        }
      }
      root.appendChild(inkGroup);
    }
  }
}

export function sanitizeSvgMarkup(
  rawSvg: string,
  options: SanitizeSvgOptions = {},
): {
  svg: string;
  intrinsicWidth: number;
  intrinsicHeight: number;
} {
  const monochromeInk = options.monochromeInk ?? true;
  const strokeScale = options.strokeScale ?? 1;
  const tightSquareCrop = options.tightSquareCrop ?? false;
  const iconMode = options.iconMode ?? false;
  const silhouetteCutout = options.silhouetteCutout ?? false;

  if (typeof DOMParser === "undefined" || typeof XMLSerializer === "undefined") {
    return sanitizeSvgMarkupStringFallback(
      rawSvg,
      monochromeInk,
      strokeScale,
      tightSquareCrop,
      iconMode,
      silhouetteCutout,
    );
  }

  const trimmed = rawSvg.trim();
  const startIdx = trimmed.search(/<svg\b/i);
  const endIdx = trimmed.search(/<\/svg>/i);
  if (startIdx < 0 || endIdx < startIdx) {
    throw new Error("Input does not contain a complete <svg> document.");
  }
  const sliced = trimmed.slice(startIdx, endIdx + "</svg>".length);
  if (!/<(?:path|rect|circle|ellipse|polygon|polyline|line|text)\b/i.test(sliced)) {
    throw new Error("SVG document contains no drawable vector elements.");
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(sliced, "image/svg+xml");
  const root = doc.documentElement;
  if (
    !root ||
    root.localName.toLowerCase() !== "svg" ||
    doc.querySelector("parsererror")
  ) {
    return sanitizeSvgMarkupStringFallback(
      sliced,
      monochromeInk,
      strokeScale,
      tightSquareCrop,
      iconMode,
      silhouetteCutout,
    );
  }

  const vb = parseViewBoxDimensions(root.getAttribute("viewBox"));
  const attrW = parsePositiveDimension(root.getAttribute("width"));
  const attrH = parsePositiveDimension(root.getAttribute("height"));

  const intrinsicWidth = vb?.width ?? attrW ?? DEFAULT_SVG_SIZE;
  const intrinsicHeight = vb?.height ?? attrH ?? DEFAULT_SVG_SIZE;

  sanitizeAndInkElementTree(
    doc,
    root,
    monochromeInk,
    intrinsicWidth,
    intrinsicHeight,
    strokeScale,
    iconMode,
    silhouetteCutout,
  );

  root.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  if (!vb) {
    root.setAttribute("viewBox", `0 0 ${intrinsicWidth} ${intrinsicHeight}`);
  }
  root.setAttribute("width", String(intrinsicWidth));
  root.setAttribute("height", String(intrinsicHeight));
  root.setAttribute("preserveAspectRatio", "xMidYMid meet");

  const serializer = new XMLSerializer();
  let serialized = serializer.serializeToString(root);
  let finalWidth = intrinsicWidth;
  let finalHeight = intrinsicHeight;

  if (tightSquareCrop) {
    const crop = computeTightSquareViewBox(serialized, intrinsicWidth, intrinsicHeight);
    if (crop) {
      finalWidth = crop.size;
      finalHeight = crop.size;
      serialized = serialized
        .replace(/\bviewBox\s*=\s*["'][^"']+["']/i, `viewBox="${crop.minX} ${crop.minY} ${crop.size} ${crop.size}"`)
        .replace(/\bwidth\s*=\s*["'][^"']+["']/i, `width="${crop.size}"`)
        .replace(/\bheight\s*=\s*["'][^"']+["']/i, `height="${crop.size}"`);
    }
  }

  return {
    svg: serialized,
    intrinsicWidth: finalWidth,
    intrinsicHeight: finalHeight,
  };
}

const PREPARED_SVG_CACHE_MAX = 256;
const preparedSvgCache = new Map<string, SanitizedSvg>();

function hashSvgKey(rawSvg: string, options: SanitizeSvgOptions): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < rawSvg.length; i++) {
    h ^= rawSvg.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  const flags = [
    options.monochromeInk ?? true ? 1 : 0,
    options.strokeScale ?? 1,
    options.tightSquareCrop ? 1 : 0,
    options.iconMode ? 1 : 0,
    options.silhouetteCutout ? 1 : 0,
  ].join(",");
  return `${flags}|${rawSvg.length}|${(h >>> 0).toString(36)}|${rawSvg.slice(0, 24)}|${rawSvg.slice(-24)}`;
}

export function prepareSvgForParchment(
  rawSvg: string,
  options: SanitizeSvgOptions = {},
): SanitizedSvg {
  const key = hashSvgKey(rawSvg, options);
  const cached = preparedSvgCache.get(key);
  if (cached) {
    return cached;
  }
  const { svg, intrinsicWidth, intrinsicHeight } = sanitizeSvgMarkup(rawSvg, options);
  const aspectRatio = intrinsicWidth / Math.max(intrinsicHeight, 1);
  const result: SanitizedSvg = {
    svg,
    dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    intrinsicWidth,
    intrinsicHeight,
    aspectRatio,
  };
  if (preparedSvgCache.size >= PREPARED_SVG_CACHE_MAX) {
    const oldestKey = preparedSvgCache.keys().next().value;
    if (oldestKey !== undefined) {
      preparedSvgCache.delete(oldestKey);
    }
  }
  preparedSvgCache.set(key, result);
  return result;
}
