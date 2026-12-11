export type HandInkedFrameVariant = "selection" | "marquee" | "invalid" | "generating";

export interface HandInkedStroke {
  d: string;
  strokeWidth: number;
  opacity: number;
}

export interface HandInkedFrameSpec {
  width: number;
  height: number;
  color: string;
  strokes: HandInkedStroke[];
}

export interface BuildHandInkedFrameOptions {
  variant?: HandInkedFrameVariant;
  seed?: number;
}

function createSeededRandom(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

function fmt(n: number): string {
  return n.toFixed(1);
}

function frameColorForVariant(variant: HandInkedFrameVariant): string {
  switch (variant) {
    case "invalid":
      return "#7c2210";
    case "generating":
      return "#1e1209";
    case "marquee":
      return "#24160b";
    case "selection":
      return "#29190d";
  }
}

/**
 * Generates irregular, hand-drawn dip-pen dashed rectangle strokes with slight
 * nib wobble, varied dash lengths/weights, and subtle corner overshoots while
 * keeping the underlying `(0, 0, width, height)` box geometry exact.
 */
export function buildHandInkedFramePaths(
  rawWidth: number,
  rawHeight: number,
  options: BuildHandInkedFrameOptions = {},
): HandInkedFrameSpec {
  const width = Math.max(8, rawWidth);
  const height = Math.max(8, rawHeight);
  const variant = options.variant ?? "selection";
  const seed = options.seed ?? 17;
  const rand = createSeededRandom(seed);
  const color = frameColorForVariant(variant);
  const strokes: HandInkedStroke[] = [];

  // Slightly longer overshoots on larger frames, bounded neatly so small boxes stay tidy.
  const baseOvershoot = Math.min(7.5, Math.max(3.2, Math.min(width, height) * 0.045));

  interface EdgeDef {
    x0: number;
    y0: number;
    x1: number;
    y1: number;
    nx: number;
    ny: number;
  }

  const edges: EdgeDef[] = [
    { x0: 0, y0: 0, x1: width, y1: 0, nx: 0, ny: -1 }, // top
    { x0: width, y0: 0, x1: width, y1: height, nx: 1, ny: 0 }, // right
    { x0: width, y0: height, x1: 0, y1: height, nx: 0, ny: 1 }, // bottom
    { x0: 0, y0: height, x1: 0, y1: 0, nx: -1, ny: 0 }, // left
  ];

  const isContinuous = variant === "generating";

  for (const edge of edges) {
    const dx = edge.x1 - edge.x0;
    const dy = edge.y1 - edge.y0;
    const edgeLen = Math.hypot(dx, dy);
    if (edgeLen < 1) continue;

    const ux = dx / edgeLen;
    const uy = dy / edgeLen;

    const startOvershoot = baseOvershoot * (0.7 + rand() * 0.65);
    const endOvershoot = baseOvershoot * (0.7 + rand() * 0.65);

    const startT = -startOvershoot;
    const endT = edgeLen + endOvershoot;

    if (isContinuous) {
      // Hand-sketched slightly bowed continuous ink stroke with corner overshoots.
      const totalSpan = endT - startT;
      const midT = startT + totalSpan * (0.45 + rand() * 0.1);
      const sx = edge.x0 + ux * startT + edge.nx * ((rand() - 0.5) * 1.1);
      const sy = edge.y0 + uy * startT + edge.ny * ((rand() - 0.5) * 1.1);
      const ex = edge.x0 + ux * endT + edge.nx * ((rand() - 0.5) * 1.1);
      const ey = edge.y0 + uy * endT + edge.ny * ((rand() - 0.5) * 1.1);
      const bow = (rand() - 0.5) * 2.8;
      const cx = edge.x0 + ux * midT + edge.nx * bow;
      const cy = edge.y0 + uy * midT + edge.ny * bow;

      strokes.push({
        d: `M ${fmt(sx)} ${fmt(sy)} Q ${fmt(cx)} ${fmt(cy)} ${fmt(ex)} ${fmt(ey)}`,
        strokeWidth: Number((1.65 + rand() * 0.65).toFixed(2)),
        opacity: Number((0.82 + rand() * 0.14).toFixed(2)),
      });
      continue;
    }

    // Irregular hand-inked dashes walking from -startOvershoot to edgeLen + endOvershoot.
    let t = startT;
    let dashIndex = 0;
    while (t < endT) {
      const remaining = endT - t;
      const minDash = variant === "marquee" ? 10 : 12;
      const maxDash = variant === "marquee" ? 21 : 24;
      const rawDash = minDash + rand() * (maxDash - minDash);
      // Snap the last dash cleanly through the far corner overshoot.
      const dashLen = remaining < minDash + 7 ? remaining : Math.min(remaining, rawDash);
      const segEnd = t + dashLen;

      const driftStart = (rand() - 0.5) * 1.3;
      const driftEnd = (rand() - 0.5) * 1.3;
      const midBow = (rand() - 0.5) * 2.2;
      const midT = t + dashLen * (0.42 + rand() * 0.18);

      const sx = edge.x0 + ux * t + edge.nx * driftStart;
      const sy = edge.y0 + uy * t + edge.ny * driftStart;
      const ex = edge.x0 + ux * segEnd + edge.nx * driftEnd;
      const ey = edge.y0 + uy * segEnd + edge.ny * driftEnd;
      const cx = edge.x0 + ux * midT + edge.nx * midBow;
      const cy = edge.y0 + uy * midT + edge.ny * midBow;

      // Emphasize corner dashes slightly for crisp calligraphic framing.
      const isCorner = dashIndex === 0 || segEnd >= endT - 1;
      const baseWeight = variant === "invalid" ? 1.8 : 1.5;
      const strokeWidth = Number(
        (baseWeight + (isCorner ? 0.35 : 0) + rand() * 0.55).toFixed(2),
      );
      const opacity = Number(
        ((isCorner ? 0.86 : 0.74) + rand() * 0.16).toFixed(2),
      );

      strokes.push({
        d: `M ${fmt(sx)} ${fmt(sy)} Q ${fmt(cx)} ${fmt(cy)} ${fmt(ex)} ${fmt(ey)}`,
        strokeWidth,
        opacity,
      });

      const gap = (variant === "marquee" ? 5.5 : 6.5) + rand() * 5.2;
      t = segEnd + gap;
      dashIndex += 1;
    }
  }

  // On invalid/overlap frames, add quick hand-inked corner cross-ticks.
  if (variant === "invalid") {
    const tick = Math.min(9, Math.max(5, Math.min(width, height) * 0.08));
    const corners: Array<[number, number, number, number]> = [
      [0, 0, 1, 1],
      [width, 0, -1, 1],
      [width, height, -1, -1],
      [0, height, 1, -1],
    ];
    for (const [cx, cy, sx, sy] of corners) {
      const len = tick * (0.8 + rand() * 0.35);
      strokes.push({
        d: `M ${fmt(cx - sx * 2.5)} ${fmt(cy + sy * 2.5)} Q ${fmt(cx + sx * len * 0.4)} ${fmt(cy + sy * len * 0.6)} ${fmt(cx + sx * len)} ${fmt(cy + sy * len)}`,
        strokeWidth: 1.55,
        opacity: 0.72,
      });
    }
  }

  return { width, height, color, strokes };
}

const renderedFrameKeys = new WeakMap<SVGSVGElement, string>();

/**
 * Renders the generated hand-inked frame paths into an SVG element sized to
 * match its parent selection/marquee box exactly (`overflow: visible` allows
 * subtle corner overshoots to extend organically onto the parchment).
 * Memoized by rounded box dimensions, variant, and seed so moving a selected
 * item never tears down and rebuilds SVG DOM nodes at 60fps.
 */
export function renderHandInkedFrame(
  svgEl: SVGSVGElement,
  width: number,
  height: number,
  options: BuildHandInkedFrameOptions = {},
): void {
  const variant = options.variant ?? "selection";
  const seed = options.seed ?? 17;
  const roundedW = Math.max(8, Math.round(width));
  const roundedH = Math.max(8, Math.round(height));
  const cacheKey = `${roundedW}x${roundedH}:${variant}:${seed}`;
  if (renderedFrameKeys.get(svgEl) === cacheKey && svgEl.childElementCount > 0) {
    return;
  }
  renderedFrameKeys.set(svgEl, cacheKey);

  const spec = buildHandInkedFramePaths(roundedW, roundedH, options);
  const svgNs = "http://www.w3.org/2000/svg";

  svgEl.setAttribute("viewBox", `0 0 ${spec.width} ${spec.height}`);
  svgEl.setAttribute("preserveAspectRatio", "none");

  const fragment = document.createDocumentFragment();
  for (const stroke of spec.strokes) {
    const path = document.createElementNS(svgNs, "path");
    path.setAttribute("d", stroke.d);
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", spec.color);
    path.setAttribute("stroke-width", String(stroke.strokeWidth));
    path.setAttribute("stroke-opacity", String(stroke.opacity));
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    fragment.appendChild(path);
  }
  svgEl.replaceChildren(fragment);
}
