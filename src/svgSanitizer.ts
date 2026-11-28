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

/**
 * Maps an arbitrary RGB color into a crisp monochrome dark-sepia ink palette:
 * - Very light/paper tones snap to pure `#ffffff` (transparent under multiply).
 * - Dark/mid ink tones map smoothly along a warm iron-gall sepia ramp `#1e130a` -> `#ffffff`.
 */
export function toMonochromeInkColor(raw: string): string {
  const rgb = parseCssColorToRgb(raw);
  if (!rgb) {
    return raw;
  }
  const [r, g, b] = rgb;
  const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

  if (luminance >= 0.92) {
    return "#ffffff";
  }

  // Slight contrast curve so ink lines stay crisp and mid-tones hatch cleanly.
  const t = Math.pow(Math.max(0, Math.min(1, luminance / 0.92)), 1.08);
  const inkR = 30 + t * (255 - 30);
  const inkG = 19 + t * (255 - 19);
  const inkB = 10 + t * (255 - 10);
  return `#${byteToHex(inkR)}${byteToHex(inkG)}${byteToHex(inkB)}`;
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
      (_match, prop: string, val: string) => `${prop}: ${toMonochromeInkColor(val)}`,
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

  if (monochromeInk) {
    cleaned = cleaned.replace(
      /\b(fill|stroke|stop-color|color|flood-color)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi,
      (_match, prop: string, dq: string | undefined, sq: string | undefined) => {
        const value = dq ?? sq ?? "";
        const safeValue = /url\s*\(/i.test(value)
          ? sanitizeInlineStyle(value, monochromeInk)
          : toMonochromeInkColor(value);
        return `${prop}="${safeValue}"`;
      },
    );
  }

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

  return { svg: cleaned, intrinsicWidth, intrinsicHeight };
}

function sanitizeElementTree(root: Element, monochromeInk: boolean): void {
  const stack: Element[] = [root];

  while (stack.length > 0) {
    const el = stack.pop();
    if (!el) {
      continue;
    }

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
      // Guard presentation attributes like fill="url(...)" or filter="url(...)".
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

    if (el.localName.toLowerCase() === "style" && el.textContent) {
      el.textContent = sanitizeInlineStyle(el.textContent, monochromeInk);
    }

    const children = Array.from(el.children);
    for (const child of children) {
      if (FORBIDDEN_ELEMENTS.has(child.localName.toLowerCase())) {
        child.remove();
      } else {
        stack.push(child);
      }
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

  sanitizeElementTree(root, monochromeInk);

  const vb = parseViewBoxDimensions(root.getAttribute("viewBox"));
  const attrW = parsePositiveDimension(root.getAttribute("width"));
  const attrH = parsePositiveDimension(root.getAttribute("height"));

  const intrinsicWidth = vb?.width ?? attrW ?? DEFAULT_SVG_SIZE;
  const intrinsicHeight = vb?.height ?? attrH ?? DEFAULT_SVG_SIZE;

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
