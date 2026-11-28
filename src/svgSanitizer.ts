export interface SanitizedSvg {
  svg: string;
  dataUrl: string;
  intrinsicWidth: number;
  intrinsicHeight: number;
  aspectRatio: number;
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

function sanitizeInlineStyle(styleValue: string): string {
  // Strip @import, expression(), and any url(...) that does not point to an internal #id.
  return styleValue
    .replace(/@import[^;]*;?/gi, "")
    .replace(/expression\s*\([^)]*\)/gi, "")
    .replace(/url\s*\(\s*(['"]?)([^)'"]+)\1\s*\)/gi, (_full, _quote, target: string) => {
      const cleaned = target.trim();
      return cleaned.startsWith("#") ? `url(${cleaned})` : "none";
    });
}

function sanitizeSvgMarkupStringFallback(rawSvg: string): {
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
      const sanitized = sanitizeInlineStyle(dq ?? sq ?? "");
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

function sanitizeElementTree(root: Element): void {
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
        const cleanedStyle = sanitizeInlineStyle(attr.value);
        if (cleanedStyle.trim()) {
          el.setAttribute(attr.name, cleanedStyle);
        } else {
          el.removeAttribute(attr.name);
        }
        continue;
      }
      // Guard presentation attributes like fill="url(...)" or filter="url(...)".
      if (/url\s*\(/i.test(attr.value)) {
        const cleanedUrlAttr = sanitizeInlineStyle(attr.value);
        el.setAttribute(attr.name, cleanedUrlAttr);
      }
    }

    if (el.localName.toLowerCase() === "style" && el.textContent) {
      el.textContent = sanitizeInlineStyle(el.textContent);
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

export function sanitizeSvgMarkup(rawSvg: string): {
  svg: string;
  intrinsicWidth: number;
  intrinsicHeight: number;
} {
  if (typeof DOMParser === "undefined" || typeof XMLSerializer === "undefined") {
    return sanitizeSvgMarkupStringFallback(rawSvg);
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
    return sanitizeSvgMarkupStringFallback(sliced);
  }

  sanitizeElementTree(root);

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

export function prepareSvgForParchment(rawSvg: string): SanitizedSvg {
  const { svg, intrinsicWidth, intrinsicHeight } = sanitizeSvgMarkup(rawSvg);
  const aspectRatio = intrinsicWidth / Math.max(intrinsicHeight, 1);
  return {
    svg,
    dataUrl: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    intrinsicWidth,
    intrinsicHeight,
    aspectRatio,
  };
}
