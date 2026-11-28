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

function buildDipPenDefsMarkup(maxDim: number): string {
  const unit = Math.max(0.25, maxDim / 1000);
  const lightSpacing = (unit * 14).toFixed(2);
  const medSpacing = (unit * 9.5).toFixed(2);
  const crossSpacing = (unit * 8.5).toFixed(2);
  const stippleSpacing = (unit * 15).toFixed(2);
  const hatchStroke = (unit * 1.15).toFixed(2);
  const crossStroke = (unit * 1.25).toFixed(2);
  const dotRadius = (unit * 0.85).toFixed(2);
  const displaceScale = Math.max(0.14, Math.min(1.9, unit * 1.65)).toFixed(2);
  const baseFreq = (0.045 / Math.max(0.35, Math.sqrt(unit))).toFixed(4);

  return [
    `<defs data-cartographer-ink-defs="true">`,
    `<filter id="cartographer-dip-pen" x="-4%" y="-4%" width="108%" height="108%">`,
    `<feTurbulence type="fractalNoise" baseFrequency="${baseFreq}" numOctaves="2" seed="7" result="nibNoise" />`,
    `<feDisplacementMap in="SourceGraphic" in2="nibNoise" scale="${displaceScale}" xChannelSelector="R" yChannelSelector="G" />`,
    `</filter>`,
    `<pattern id="ink-hatch-light" width="${lightSpacing}" height="${lightSpacing}" patternUnits="userSpaceOnUse" patternTransform="rotate(38)">`,
    `<line x1="0" y1="0" x2="0" y2="${lightSpacing}" stroke="${WARM_SEPIA_INK}" stroke-width="${hatchStroke}" stroke-opacity="0.58" />`,
    `</pattern>`,
    `<pattern id="ink-hatch-medium" width="${medSpacing}" height="${medSpacing}" patternUnits="userSpaceOnUse" patternTransform="rotate(-36)">`,
    `<line x1="0" y1="0" x2="0" y2="${medSpacing}" stroke="${IRON_GALL_INK}" stroke-width="${hatchStroke}" stroke-opacity="0.72" />`,
    `</pattern>`,
    `<pattern id="ink-crosshatch" width="${crossSpacing}" height="${crossSpacing}" patternUnits="userSpaceOnUse" patternTransform="rotate(34)">`,
    `<line x1="0" y1="0" x2="0" y2="${crossSpacing}" stroke="${DEEP_IRON_GALL_INK}" stroke-width="${crossStroke}" stroke-opacity="0.78" />`,
    `<line x1="0" y1="0" x2="${crossSpacing}" y2="0" stroke="${IRON_GALL_INK}" stroke-width="${hatchStroke}" stroke-opacity="0.52" />`,
    `</pattern>`,
    `<pattern id="ink-stipple" width="${stippleSpacing}" height="${stippleSpacing}" patternUnits="userSpaceOnUse">`,
    `<circle cx="${(unit * 3.5).toFixed(2)}" cy="${(unit * 4.2).toFixed(2)}" r="${dotRadius}" fill="${WARM_SEPIA_INK}" fill-opacity="0.45" />`,
    `<circle cx="${(unit * 10.5).toFixed(2)}" cy="${(unit * 11.1).toFixed(2)}" r="${dotRadius}" fill="${WARM_SEPIA_INK}" fill-opacity="0.38" />`,
    `</pattern>`,
    `</defs>`,
  ].join("");
}

function nibVariationMultiplier(index: number): number {
  // Subtle deterministic nib pressure variation (0.86x..1.20x).
  const table = [1.0, 1.14, 0.9, 1.06, 0.86, 1.18, 0.95, 1.1] as const;
  return table[index % table.length] ?? 1.0;
}

function dipPenFillForTone(tone: DipPenTone): string {
  switch (tone) {
    case "paper":
    case "open":
      return "none";
    case "hatch_light":
      return "url(#ink-hatch-light)";
    case "hatch_medium":
      return "url(#ink-hatch-medium)";
    case "crosshatch":
      return "url(#ink-crosshatch)";
    case "solid_ink":
      return DEEP_IRON_GALL_INK;
  }
}

function dipPenStrokeForTone(
  tone: DipPenTone,
  maxDim: number,
  index: number,
): { color: string; width: string } {
  const unit = Math.max(0.22, maxDim / 1000);
  const vary = nibVariationMultiplier(index);
  switch (tone) {
    case "paper":
      return { color: WARM_SEPIA_INK, width: (unit * 1.45 * vary).toFixed(2) };
    case "open":
      return { color: IRON_GALL_INK, width: (unit * 2.35 * vary).toFixed(2) };
    case "hatch_light":
      return { color: IRON_GALL_INK, width: (unit * 2.7 * vary).toFixed(2) };
    case "hatch_medium":
      return { color: DEEP_IRON_GALL_INK, width: (unit * 2.95 * vary).toFixed(2) };
    case "crosshatch":
      return { color: DEEP_IRON_GALL_INK, width: (unit * 3.15 * vary).toFixed(2) };
    case "solid_ink":
      return { color: DEEP_IRON_GALL_INK, width: (unit * 1.6 * vary).toFixed(2) };
  }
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

function sanitizeSvgMarkupStringFallback(
  rawSvg: string,
  monochromeInk: boolean,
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

  if (monochromeInk) {
    let shapeIdx = 0;
    cleaned = cleaned.replace(
      /<(path|polygon|polyline|rect|circle|ellipse|line)\b([^>]*?)(\/?)>/gi,
      (_full, tag: string, attrs: string, selfClose: string) => {
        const lowerTag = tag.toLowerCase();
        const fillMatch = /\bfill\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
        const rawFill = fillMatch ? (fillMatch[1] ?? fillMatch[2] ?? "") : "";
        const strokeMatch = /\bstroke\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(attrs);
        const rawStroke = strokeMatch ? (strokeMatch[1] ?? strokeMatch[2] ?? "") : "";

        // Keep full-canvas white background rects pure #ffffff so they vanish under multiply.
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
            const bgAttrs = attrs
              .replace(/\bfill\s*=\s*(?:"[^"]*"|'[^']*')/gi, 'fill="#ffffff"')
              .replace(/\bstroke\s*=\s*(?:"[^"]*"|'[^']*')/gi, 'stroke="none"');
            return `<${tag}${bgAttrs}${selfClose}>`;
          }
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

        if (tone) {
          const dipFill = dipPenFillForTone(tone);
          nextAttrs = nextAttrs.replace(
            /\bfill\s*=\s*(?:"[^"]*"|'[^']*')/i,
            `fill="${dipFill}"`,
          );
          const hasVisibleStroke =
            rawStroke.trim().length > 0 && rawStroke.trim().toLowerCase() !== "none";
          if (!hasVisibleStroke && tone !== "paper") {
            const strokeSpec = dipPenStrokeForTone(tone, maxDim, shapeIdx++);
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

  if (monochromeInk) {
    const defsMarkup = buildDipPenDefsMarkup(maxDim);
    cleaned = cleaned.replace(/^<svg\b[^>]*>/i, (openTag) => `${openTag}${defsMarkup}`);
  }

  return { svg: cleaned, intrinsicWidth, intrinsicHeight };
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

function sanitizeAndInkElementTree(
  doc: Document,
  root: Element,
  monochromeInk: boolean,
  intrinsicWidth: number,
  intrinsicHeight: number,
): void {
  const maxDim = Math.max(intrinsicWidth, intrinsicHeight, 1);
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
        const cleanedStyle = sanitizeInlineStyle(attr.value, monochromeInk);
        if (cleanedStyle.trim()) {
          el.setAttribute(attr.name, cleanedStyle);
        } else {
          el.removeAttribute(attr.name);
        }
        continue;
      }
      if (/url\s*\(/i.test(attr.value)) {
        const cleanedUrlAttr = sanitizeInlineStyle(attr.value, monochromeInk);
        el.setAttribute(attr.name, cleanedUrlAttr);
        continue;
      }
      if (monochromeInk && COLOR_ATTRIBUTES.has(lowerName)) {
        el.setAttribute(attr.name, toMonochromeInkColor(attr.value));
        continue;
      }
    }

    if (tag === "style" && el.textContent) {
      el.textContent = sanitizeInlineStyle(el.textContent, monochromeInk);
    }

    // Apply authentic dip-pen ink rendering to non-defs drawable shapes.
    if (monochromeInk && !isNowDefs) {
      if (tag === "text" || tag === "tspan") {
        el.setAttribute("fill", DEEP_IRON_GALL_INK);
        el.setAttribute("stroke", "none");
        el.setAttribute("font-family", 'Georgia, "Times New Roman", serif');
      } else if (SHAPE_ELEMENTS.has(tag)) {
        if (isFullCanvasBackgroundRect(el, intrinsicWidth, intrinsicHeight)) {
          el.setAttribute("fill", "#ffffff");
          el.setAttribute("stroke", "none");
        } else {
          const strokedAlready = hasExplicitVisibleStroke(el, inheritedStroke);
          const rawFillIsGradient = /url\s*\(/i.test(effectiveFill);
          const tone = !rawFillIsGradient ? classifyDipPenTone(effectiveFill) : undefined;

          if (strokedAlready) {
            // Preserve crisp linework (such as F13 cartographic maps) in rich iron-gall ink,
            // stripping flat painted polygon washes to open parchment or light stipple/hatching.
            el.setAttribute("stroke", IRON_GALL_INK);
            el.setAttribute("stroke-linecap", "round");
            el.setAttribute("stroke-linejoin", "round");
            if (tone === "paper" || tone === "open") {
              el.setAttribute("fill", "none");
            } else if (tone === "hatch_light") {
              el.setAttribute("fill", "url(#ink-stipple)");
            } else if (tone === "hatch_medium") {
              el.setAttribute("fill", "url(#ink-hatch-light)");
            } else if (tone === "crosshatch") {
              el.setAttribute("fill", "url(#ink-hatch-medium)");
            } else if (rawFillIsGradient) {
              el.setAttribute("fill", "none");
            }
          } else if (tone) {
            // Convert solid computer-painted filled shapes into open-core or pen-hatched
            // dip-pen outlines with organic stroke-weight variation.
            const strokeSpec = dipPenStrokeForTone(tone, maxDim, shapeIndex++);
            el.setAttribute("fill", dipPenFillForTone(tone));
            if (tone === "paper") {
              el.setAttribute("stroke", "none");
            } else {
              el.setAttribute("stroke", strokeSpec.color);
              el.setAttribute("stroke-width", strokeSpec.width);
              el.setAttribute("stroke-linecap", "round");
              el.setAttribute("stroke-linejoin", "round");
            }
          } else if (rawFillIsGradient) {
            const strokeSpec = dipPenStrokeForTone("open", maxDim, shapeIndex++);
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

  if (monochromeInk) {
    // Inject dip-pen patterns & subtle organic line-imperfection filter at top of <svg>.
    const parser = new DOMParser();
    const defsDoc = parser.parseFromString(
      `<svg xmlns="http://www.w3.org/2000/svg">${buildDipPenDefsMarkup(maxDim)}</svg>`,
      "image/svg+xml",
    );
    const defsNode = defsDoc.documentElement.firstElementChild;
    if (defsNode) {
      const importedDefs = doc.importNode(defsNode, true);
      root.insertBefore(importedDefs, root.firstChild);
    }

    // Wrap top-level artwork elements (excluding <defs> and <text>) in a dip-pen filtered group
    // so vector paths pick up subtle organic nib texture while text stays crisp.
    const svgNs = "http://www.w3.org/2000/svg";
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
    if (movedAny) {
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

  if (typeof DOMParser === "undefined" || typeof XMLSerializer === "undefined") {
    return sanitizeSvgMarkupStringFallback(rawSvg, monochromeInk);
  }

  const trimmed = rawSvg.trim();
  const startIdx = trimmed.search(/<svg\b/i);
  const endIdx = trimmed.search(/<\/svg>/i);
  if (startIdx < 0 || endIdx < startIdx) {
    throw new Error("Input does not contain a complete <svg> document.");
  }
  const sliced = trimmed.slice(startIdx, endIdx + "</svg>".length);

  const parser = new DOMParser();
  const doc = parser.parseFromString(sliced, "image/svg+xml");
  const root = doc.documentElement;
  if (
    !root ||
    root.localName.toLowerCase() !== "svg" ||
    doc.querySelector("parsererror")
  ) {
    return sanitizeSvgMarkupStringFallback(sliced, monochromeInk);
  }

  const vb = parseViewBoxDimensions(root.getAttribute("viewBox"));
  const attrW = parsePositiveDimension(root.getAttribute("width"));
  const attrH = parsePositiveDimension(root.getAttribute("height"));

  const intrinsicWidth = vb?.width ?? attrW ?? DEFAULT_SVG_SIZE;
  const intrinsicHeight = vb?.height ?? attrH ?? DEFAULT_SVG_SIZE;

  sanitizeAndInkElementTree(doc, root, monochromeInk, intrinsicWidth, intrinsicHeight);

  root.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  if (!vb) {
    root.setAttribute("viewBox", `0 0 ${intrinsicWidth} ${intrinsicHeight}`);
  }
  root.setAttribute("width", String(intrinsicWidth));
  root.setAttribute("height", String(intrinsicHeight));
  root.setAttribute("preserveAspectRatio", "xMidYMid meet");

  const serializer = new XMLSerializer();
  return {
    svg: serializer.serializeToString(root),
    intrinsicWidth,
    intrinsicHeight,
  };
}

export function prepareSvgForParchment(
  rawSvg: string,
  options: SanitizeSvgOptions = {},
): SanitizedSvg {
  const { svg, intrinsicWidth, intrinsicHeight } = sanitizeSvgMarkup(rawSvg, options);
  const aspectRatio = intrinsicWidth / Math.max(intrinsicHeight, 1);
  return {
    svg,
    dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    intrinsicWidth,
    intrinsicHeight,
    aspectRatio,
  };
}
