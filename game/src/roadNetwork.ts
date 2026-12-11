export interface RoadPoint {
  /** Normalized X coordinate on the parchment (0..1). */
  x: number;
  /** Normalized Y coordinate on the parchment (0..1). */
  y: number;
}

export type RoadStyleKind =
  | "dirt"
  | "cobblestone"
  | "royal_carpet"
  | "stone"
  | "plank"
  | "custom";

export interface RoadCostBundle {
  ink: number;
  coins: number;
  supplies: number;
}

export interface ParchmentRoad {
  id: string;
  label: string;
  prompt: string;
  styleKind: RoadStyleKind;
  points: RoadPoint[];
  /** True when the traced path forms a closed loop (e.g. a circle/ring road). */
  closed?: boolean;
  widthRatio: number;
  cost: RoadCostBundle;
  summary: string;
  /** Optional custom road motif/swatch SVG data URL. */
  swatchSvg?: string;
  /** Optional base64 PNG reference sketch submitted by the player for this road. */
  referenceImage?: string;
  /** Zoom scale tier at which this road was drawn ("detail" village lane vs "overview" regional highway). */
  scaleTier?: "detail" | "overview" | "world";
  createdAt: number;
}

export const ROAD_PROMPT_SUGGESTIONS: ReadonlyArray<string> = [
  "dirty road",
  "cobblestone road",
  "red carpet road",
  "flagstone lane",
  "timber boardwalk",
];

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function inferRoadStyleKind(text: string): RoadStyleKind {
  const clean = text.trim().toLowerCase();
  if (!clean) {
    return "dirt";
  }
  if (/\b(red\s*carpet|royal\s*carpet|carpet|velvet|crimson\s*runner|runner|tapestry)\b/i.test(clean)) {
    return "royal_carpet";
  }
  if (/\b(cobble|cobblestone|cobbles|pebble\s*road|paved)\b/i.test(clean)) {
    return "cobblestone";
  }
  if (/\b(plank|boardwalk|timber|wood|wooden|bridge|pier)\b/i.test(clean)) {
    return "plank";
  }
  if (/\b(flagstone|stone|marble|brick|slate|granite|roman)\b/i.test(clean)) {
    return "stone";
  }
  if (/\b(dirt|dirty|mud|muddy|earth|trail|footpath|path|country|forest|cart\s*track)\b/i.test(clean)) {
    return "dirt";
  }
  return "custom";
}

export function computePolylineLength(
  points: ReadonlyArray<RoadPoint>,
  closed = false,
): number {
  if (points.length < 2) {
    return 0;
  }
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  if (closed && points.length >= 3) {
    const last = points[points.length - 1]!;
    const first = points[0]!;
    total += Math.hypot(first.x - last.x, first.y - last.y);
  }
  return total;
}

/**
 * Detects whether a traced road polyline forms a closed loop (such as a circle
 * or ring road) so start/end joints can be blended seamlessly without a pinch.
 */
export function isClosedRoadLoop(points: ReadonlyArray<RoadPoint>): boolean {
  if (points.length < 6) {
    return false;
  }
  const totalLen = computePolylineLength(points, false);
  if (totalLen < 0.14) {
    return false;
  }
  const first = points[0]!;
  const last = points[points.length - 1]!;
  const endGap = Math.hypot(last.x - first.x, last.y - first.y);
  return endGap <= Math.min(0.085, Math.max(0.04, totalLen * 0.14));
}

/**
 * Smooths raw pointer-traced coordinates and resamples them into an evenly spaced
 * normalized polyline while preserving clean open endpoints or seamless closed loops.
 */
export function simplifyAndResampleRoadPath(
  rawPoints: ReadonlyArray<RoadPoint>,
  stepDist = 0.024,
  bounds?: { minX: number; maxX: number; minY: number; maxY: number },
): RoadPoint[] {
  const minX = bounds?.minX ?? -2.5;
  const maxX = bounds?.maxX ?? 3.5;
  const minY = bounds?.minY ?? -2.5;
  const maxY = bounds?.maxY ?? 3.5;

  if (rawPoints.length < 2) {
    return rawPoints.map((p) => ({
      x: clamp(p.x, minX, maxX),
      y: clamp(p.y, minY, maxY),
    }));
  }

  // Deduplicate near-identical consecutive samples.
  const deduped: RoadPoint[] = [
    {
      x: clamp(rawPoints[0]!.x, minX, maxX),
      y: clamp(rawPoints[0]!.y, minY, maxY),
    },
  ];
  for (let i = 1; i < rawPoints.length; i += 1) {
    const pt = rawPoints[i]!;
    const prev = deduped[deduped.length - 1]!;
    if (Math.hypot(pt.x - prev.x, pt.y - prev.y) >= 0.004 || i === rawPoints.length - 1) {
      deduped.push({
        x: clamp(pt.x, minX, maxX),
        y: clamp(pt.y, minY, maxY),
      });
    }
  }
  if (deduped.length < 2) {
    return deduped;
  }

  const closedLoop = isClosedRoadLoop(deduped);

  if (closedLoop) {
    // Drop near-duplicate closing vertex and run periodic Laplacian smoothing so the loop seam has zero kink.
    let ring = deduped.slice();
    const seamDist = Math.hypot(
      ring[ring.length - 1]!.x - ring[0]!.x,
      ring[ring.length - 1]!.y - ring[0]!.y,
    );
    if (seamDist < 0.015 && ring.length > 5) {
      ring = ring.slice(0, ring.length - 1);
    }
    for (let pass = 0; pass < 3; pass += 1) {
      const n = ring.length;
      const next: RoadPoint[] = [];
      for (let i = 0; i < n; i += 1) {
        const prev = ring[(i - 1 + n) % n]!;
        const curr = ring[i]!;
        const after = ring[(i + 1) % n]!;
        next.push({
          x: clamp(prev.x * 0.25 + curr.x * 0.5 + after.x * 0.25, minX, maxX),
          y: clamp(prev.y * 0.25 + curr.y * 0.5 + after.y * 0.25, minY, maxY),
        });
      }
      ring = next;
    }

    // Close explicitly for uniform arc-length resampling, then return closed ring with identical endpoints.
    const closedSource = [...ring, { x: ring[0]!.x, y: ring[0]!.y }];
    const totalLen = computePolylineLength(closedSource, false);
    if (totalLen < 1e-4) {
      return closedSource;
    }
    const segmentCount = Math.max(8, Math.min(72, Math.ceil(totalLen / Math.max(0.01, stepDist))));
    const resampled: RoadPoint[] = [];
    for (let i = 0; i < segmentCount; i += 1) {
      resampled.push(samplePolylineAtFraction(closedSource, i / segmentCount));
    }
    // Pin closing vertex exactly to start vertex so downstream closed-loop checks match cleanly.
    resampled.push({ x: resampled[0]!.x, y: resampled[0]!.y });
    return resampled;
  }

  // Two gentle Laplacian smoothing passes (keeping start and end pinned).
  let smoothed = deduped;
  for (let pass = 0; pass < 2; pass += 1) {
    const next: RoadPoint[] = [smoothed[0]!];
    for (let i = 1; i < smoothed.length - 1; i += 1) {
      const prev = smoothed[i - 1]!;
      const curr = smoothed[i]!;
      const after = smoothed[i + 1]!;
      next.push({
        x: prev.x * 0.25 + curr.x * 0.5 + after.x * 0.25,
        y: prev.y * 0.25 + curr.y * 0.5 + after.y * 0.25,
      });
    }
    next.push(smoothed[smoothed.length - 1]!);
    smoothed = next;
  }

  const totalLen = computePolylineLength(smoothed);
  if (totalLen < 1e-4) {
    return [smoothed[0]!, smoothed[smoothed.length - 1]!];
  }

  const segmentCount = Math.max(2, Math.min(72, Math.ceil(totalLen / Math.max(0.01, stepDist))));
  const resampled: RoadPoint[] = [];
  for (let i = 0; i <= segmentCount; i += 1) {
    resampled.push(samplePolylineAtFraction(smoothed, i / segmentCount));
  }
  return resampled;
}

/**
 * Samples a polyline cleanly at normalized arc-length fraction `t` in [0..1].
 */
export function samplePolylineAtFraction(
  points: ReadonlyArray<RoadPoint>,
  t: number,
): RoadPoint {
  if (points.length === 0) {
    return { x: 0.5, y: 0.5 };
  }
  if (points.length === 1) {
    return { x: points[0]!.x, y: points[0]!.y };
  }
  const clamped = clamp(t, 0, 1);
  if (clamped <= 0) {
    return { x: points[0]!.x, y: points[0]!.y };
  }
  if (clamped >= 1) {
    const last = points[points.length - 1]!;
    return { x: last.x, y: last.y };
  }

  const totalLen = computePolylineLength(points);
  if (totalLen <= 1e-6) {
    return { x: points[0]!.x, y: points[0]!.y };
  }
  const targetDist = clamped * totalLen;
  let acc = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + segLen >= targetDist && segLen > 1e-6) {
      const localT = (targetDist - acc) / segLen;
      return {
        x: a.x + (b.x - a.x) * localT,
        y: a.y + (b.y - a.y) * localT,
      };
    }
    acc += segLen;
  }
  const last = points[points.length - 1]!;
  return { x: last.x, y: last.y };
}

export function computeRoadCost(
  points: ReadonlyArray<RoadPoint>,
  styleKind: RoadStyleKind,
): RoadCostBundle {
  const len = computePolylineLength(points);
  const lengthUnits = Math.max(1, Math.min(8, Math.ceil(len / 0.14)));
  switch (styleKind) {
    case "royal_carpet":
      return {
        ink: 3 + lengthUnits * 2,
        coins: 4 + lengthUnits * 4,
        supplies: Math.max(1, Math.floor(lengthUnits * 0.8)),
      };
    case "cobblestone":
    case "stone":
      return {
        ink: 3 + lengthUnits,
        coins: 2 + lengthUnits * 2,
        supplies: Math.max(1, Math.floor(lengthUnits * 0.5)),
      };
    case "plank":
      return {
        ink: 3 + lengthUnits,
        coins: 1 + lengthUnits,
        supplies: Math.max(1, Math.ceil(lengthUnits * 0.7)),
      };
    case "dirt":
    default:
      return {
        ink: 2 + lengthUnits,
        coins: lengthUnits,
        supplies: 0,
      };
  }
}

function getEffectiveLoopVertices(
  points: ReadonlyArray<RoadPoint>,
  closed: boolean,
): RoadPoint[] {
  if (!closed || points.length < 4) {
    return points.slice();
  }
  const first = points[0]!;
  const last = points[points.length - 1]!;
  if (Math.hypot(last.x - first.x, last.y - first.y) < 0.012) {
    return points.slice(0, points.length - 1);
  }
  return points.slice();
}

/**
 * Builds a smooth quadratic midpoint SVG path string in stage pixels from normalized road points.
 * Supports both open paths and seamless closed loops (zero pinch at the closing joint).
 */
export function buildSmoothRoadPathD(
  points: ReadonlyArray<RoadPoint>,
  stageW: number,
  stageH: number,
  closed = false,
): string {
  const verts = getEffectiveLoopVertices(points, closed);
  if (verts.length < 2) {
    return "";
  }
  const px = (p: RoadPoint): { x: number; y: number } => ({
    x: p.x * stageW,
    y: p.y * stageH,
  });

  if (closed && verts.length >= 3) {
    const n = verts.length;
    const pLast = px(verts[n - 1]!);
    const pFirst = px(verts[0]!);
    const startMidX = (pLast.x + pFirst.x) * 0.5;
    const startMidY = (pLast.y + pFirst.y) * 0.5;
    const parts: string[] = [`M ${startMidX.toFixed(1)} ${startMidY.toFixed(1)}`];
    for (let i = 0; i < n; i += 1) {
      const curr = px(verts[i]!);
      const next = px(verts[(i + 1) % n]!);
      const midX = (curr.x + next.x) * 0.5;
      const midY = (curr.y + next.y) * 0.5;
      parts.push(
        `Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`,
      );
    }
    parts.push("Z");
    return parts.join(" ");
  }

  const first = px(verts[0]!);
  if (verts.length === 2) {
    const second = px(verts[1]!);
    return `M ${first.x.toFixed(1)} ${first.y.toFixed(1)} L ${second.x.toFixed(1)} ${second.y.toFixed(1)}`;
  }

  const parts: string[] = [`M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`];
  for (let i = 1; i < verts.length - 1; i += 1) {
    const curr = px(verts[i]!);
    const next = px(verts[i + 1]!);
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    parts.push(
      `Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`,
    );
  }
  const last = px(verts[verts.length - 1]!);
  parts.push(`L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`);
  return parts.join(" ");
}

function computeSmoothedNormals(
  verts: ReadonlyArray<RoadPoint>,
  stageW: number,
  stageH: number,
  closed: boolean,
): Array<{ nx: number; ny: number; ux: number; uy: number }> {
  const n = verts.length;
  const rawNormals: Array<{ nx: number; ny: number }> = [];
  for (let i = 0; i < n; i += 1) {
    const prev = closed ? verts[(i - 1 + n) % n]! : verts[Math.max(0, i - 1)]!;
    const next = closed ? verts[(i + 1) % n]! : verts[Math.min(n - 1, i + 1)]!;
    const dx = (next.x - prev.x) * stageW;
    const dy = (next.y - prev.y) * stageH;
    const len = Math.hypot(dx, dy) || 1;
    rawNormals.push({ nx: -dy / len, ny: dx / len });
  }

  // Smooth normals gently across neighboring vertices so sharp bends & circle seams never pinch.
  const smoothed: Array<{ nx: number; ny: number; ux: number; uy: number }> = [];
  for (let i = 0; i < n; i += 1) {
    const pIdx = closed ? (i - 1 + n) % n : Math.max(0, i - 1);
    const nIdx = closed ? (i + 1) % n : Math.min(n - 1, i + 1);
    const pN = rawNormals[pIdx]!;
    const cN = rawNormals[i]!;
    const aN = rawNormals[nIdx]!;
    const sx = pN.nx * 0.25 + cN.nx * 0.5 + aN.nx * 0.25;
    const sy = pN.ny * 0.25 + cN.ny * 0.5 + aN.ny * 0.25;
    const sLen = Math.hypot(sx, sy) || 1;
    const nx = sx / sLen;
    const ny = sy / sLen;
    smoothed.push({ nx, ny, ux: ny, uy: -nx });
  }
  return smoothed;
}

function buildOffsetRoadPathD(
  points: ReadonlyArray<RoadPoint>,
  stageW: number,
  stageH: number,
  offsetPx: number,
  closed = false,
): string {
  const verts = getEffectiveLoopVertices(points, closed);
  if (verts.length < 2) {
    return "";
  }
  const normals = computeSmoothedNormals(verts, stageW, stageH, closed);
  const safeW = Math.max(stageW, 1);
  const safeH = Math.max(stageH, 1);
  const offsetPts: RoadPoint[] = verts.map((curr, i) => {
    const n = normals[i]!;
    return {
      x: (curr.x * stageW + n.nx * offsetPx) / safeW,
      y: (curr.y * stageH + n.ny * offsetPx) / safeH,
    };
  });
  return buildSmoothRoadPathD(offsetPts, stageW, stageH, closed);
}

/**
 * Samples a road polyline and its unit tangent vector cleanly at arc-length fraction `t`,
 * handling closed loops seamlessly without end-of-array discontinuities.
 */
export function sampleRoadPointAndTangent(
  points: ReadonlyArray<RoadPoint>,
  t: number,
  stageW: number,
  stageH: number,
  closed = false,
): { x: number; y: number; ux: number; uy: number; angleDeg: number } {
  const p = samplePolylineAtFraction(points, t);
  const delta = 0.014;
  const tBefore = closed ? (t - delta + 1) % 1 : Math.max(0, t - delta);
  const tAfter = closed ? (t + delta) % 1 : Math.min(1, t + delta);
  const pBefore = samplePolylineAtFraction(points, tBefore);
  const pAfter = samplePolylineAtFraction(points, tAfter);
  const tx = (pAfter.x - pBefore.x) * stageW;
  const ty = (pAfter.y - pBefore.y) * stageH;
  const tLen = Math.hypot(tx, ty) || 1;
  const ux = tx / tLen;
  const uy = ty / tLen;
  return {
    x: p.x * stageW,
    y: p.y * stageH,
    ux,
    uy,
    angleDeg: (Math.atan2(uy, ux) * 180) / Math.PI,
  };
}

function hashPromptSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface RoadInkDetails {
  centerD: string;
  /** Combined primary hand-inked surface contour path (cobbles, flagstones, planks, ruts, tapestry). */
  primaryTextureD: string;
  /** Combined fine calligraphic pen-hatching & accent strokes path. */
  fineHatchD: string;
  /** Optional ornate double inner rails (for royal/carpet/arcane roads). */
  innerLeftD?: string;
  innerRightD?: string;
  /** Legacy array kept populated for tests & compatibility. */
  leftRailD: string;
  rightRailD: string;
  texturePaths: string[];
  widthPx: number;
  accentStroke: string;
  fillTint: string;
  closed: boolean;
}

/**
 * Generates rich, dense, pure-ink hand-drawn cartographic road geometry matching
 * the player's prompt & style (interlocking cobblestones, running-bond flagstones/bricks,
 * timber planks with woodgrain & pegs, twin cart-wheel dirt ruts with pebbles & grass tufts,
 * royal embroidered carpet runner, plus prompt-driven botanical/arcane/frost/mud details).
 * Outputs combined SVG path strings so each road renders in just 3–5 DOM nodes at 60fps.
 */
export function buildRoadInkDetails(
  road: ParchmentRoad,
  stageW: number,
  stageH: number,
): RoadInkDetails {
  const closed = road.closed ?? isClosedRoadLoop(road.points);
  const minDim = Math.min(stageW, stageH);
  const widthPx = Math.max(16, Math.min(34, road.widthRatio * minDim));
  const half = widthPx * 0.5;
  const centerD = buildSmoothRoadPathD(road.points, stageW, stageH, closed);
  const leftRailD = buildOffsetRoadPathD(road.points, stageW, stageH, -half, closed);
  const rightRailD = buildOffsetRoadPathD(road.points, stageW, stageH, half, closed);

  const promptLower = `${road.prompt} ${road.label}`.toLowerCase();
  const hasBotanical = /\b(moss|mossy|grass|grassy|flower|floral|vine|ivy|garden|rose|petal|leaf|meadow|forest|overgrown)\b/i.test(
    promptLower,
  );
  const hasBrick = /\b(brick|masonry|paver|tile|tiled|checker|mosaic)\b/i.test(promptLower);
  const hasGoldOrRoyal =
    road.styleKind === "royal_carpet" ||
    /\b(gold|golden|gilded|yellow|royal|king|queen|palace|imperial|crimson|velvet|carpet)\b/i.test(
      promptLower,
    );
  const hasFrost = /\b(snow|snowy|ice|icy|frost|frozen|winter)\b/i.test(promptLower);
  const hasArcane = /\b(magic|magical|rune|arcane|enchanted|star|celestial|crystal|glow)\b/i.test(
    promptLower,
  );
  const hasMud = /\b(mud|muddy|swamp|marsh|wet|puddle|bog)\b/i.test(promptLower);

  const seed = hashPromptSeed(promptLower || road.id);
  const randAt = (n: number): number =>
    ((((seed + Math.imul(n, 2654435761)) >>> 0) % 1000) / 1000);

  const primaryParts: string[] = [];
  const hatchParts: string[] = [];

  const totalPx = computePolylineLength(
    road.points.map((p) => ({ x: p.x * stageW, y: p.y * stageH })),
    closed,
  );
  const stepPx =
    road.styleKind === "cobblestone"
      ? 9.5
      : road.styleKind === "plank"
        ? 8.0
        : road.styleKind === "stone" || hasBrick
          ? 12.0
          : road.styleKind === "royal_carpet"
            ? 10.5
            : 12.5;
  const steps = Math.max(3, Math.min(110, Math.floor(totalPx / stepPx)));
  const startIdx = closed ? 0 : 1;
  const endIdx = closed ? steps : steps - 1;

  // Helper to emit a rounded hand-inked stone/cobble contour oriented along (ux, uy)/(nx, ny).
  const pushRoundedStone = (
    cx: number,
    cy: number,
    ux: number,
    uy: number,
    nx: number,
    ny: number,
    rx: number,
    ry: number,
    wobble: number,
  ): void => {
    const p0x = cx - ux * rx;
    const p0y = cy - uy * rx;
    const p1x = cx + nx * ry + ux * (wobble * 1.1);
    const p1y = cy + ny * ry + uy * (wobble * 1.1);
    const p2x = cx + ux * rx;
    const p2y = cy + uy * rx;
    const p3x = cx - nx * ry - ux * (wobble * 1.1);
    const p3y = cy - ny * ry - uy * (wobble * 1.1);
    primaryParts.push(
      `M ${p0x.toFixed(1)} ${p0y.toFixed(1)} Q ${p1x.toFixed(1)} ${p1y.toFixed(1)} ${p2x.toFixed(1)} ${p2y.toFixed(1)} Q ${p3x.toFixed(1)} ${p3y.toFixed(1)} ${p0x.toFixed(1)} ${p0y.toFixed(1)}`,
    );
  };

  // Continuous wavy cart ruts for dirt roads (organic hand-inked wheel tracks)
  if (
    road.styleKind === "dirt" &&
    !hasBrick &&
    !hasArcane &&
    !hasFrost
  ) {
    for (const side of [-0.34, 0.34]) {
      const rutSegs: string[] = [];
      let penDown = false;
      for (let i = startIdx; i < endIdx; i += 1) {
        const frac = i / steps;
        const sample = sampleRoadPointAndTangent(road.points, frac, stageW, stageH, closed);
        const nx = -sample.uy;
        const ny = sample.ux;
        const r = randAt(i * 7 + (side > 0 ? 11 : 3));
        const off = side * half + (r - 0.5) * 2.0;
        const rx = sample.x + nx * off;
        const ry = sample.y + ny * off;
        // Occasional natural hand-inked break in the cart track
        if (r > 0.84) {
          penDown = false;
          continue;
        }
        if (!penDown) {
          rutSegs.push(`M ${rx.toFixed(1)} ${ry.toFixed(1)}`);
          penDown = true;
        } else {
          rutSegs.push(`L ${rx.toFixed(1)} ${ry.toFixed(1)}`);
        }
      }
      if (rutSegs.length >= 2) {
        primaryParts.push(rutSegs.join(" "));
      }
    }
  }

  for (let i = startIdx; i < endIdx; i += 1) {
    const frac = i / steps;
    const sample = sampleRoadPointAndTangent(road.points, frac, stageW, stageH, closed);
    const { x: cx, y: cy, ux, uy } = sample;
    const nx = -uy;
    const ny = ux;
    const r0 = randAt(i * 13 + 1) - 0.5;
    const r1 = randAt(i * 17 + 5) - 0.5;

    if (road.styleKind === "cobblestone") {
      // Interlocking 3-row staggered cobblestones filling the road width naturally
      const lanes = i % 2 === 0 ? [-0.52, 0.04, 0.54] : [-0.28, 0.3];
      for (let l = 0; l < lanes.length; l += 1) {
        const lane = lanes[l]!;
        const rL = randAt(i * 23 + l * 7) - 0.5;
        const px = cx + nx * (half * lane) + ux * (rL * 2.2);
        const py = cy + ny * (half * lane) + uy * (rL * 2.2);
        const rx = 3.5 + (rL + 0.5) * 1.4;
        const ry = half * (0.21 + (randAt(i * 31 + l) * 0.06));
        pushRoundedStone(px, py, ux, uy, nx, ny, rx, ry, rL);
        // Subtle pen-hatch shading arc inside every other cobble
        if ((i + l) % 2 === 0) {
          const hx1 = px - ux * (rx * 0.45) + nx * (ry * 0.2);
          const hy1 = py - uy * (rx * 0.45) + ny * (ry * 0.2);
          const hx2 = px + ux * (rx * 0.35) + nx * (ry * 0.35);
          const hy2 = py + uy * (rx * 0.35) + ny * (ry * 0.35);
          hatchParts.push(`M ${hx1.toFixed(1)} ${hy1.toFixed(1)} L ${hx2.toFixed(1)} ${hy2.toFixed(1)}`);
        }
      }
    } else if (road.styleKind === "plank") {
      // Crisp timber planks across the road with nail pegs and woodgrain curves
      const span = half * 0.92;
      const bow = r0 * 1.5;
      const x1 = cx - nx * span;
      const y1 = cy - ny * span;
      const x2 = cx + nx * span;
      const y2 = cy + ny * span;
      const qx = cx + ux * bow;
      const qy = cy + uy * bow;
      primaryParts.push(
        `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
      );
      // Nail/peg ticks on both plank ends
      for (const side of [-0.72, 0.72]) {
        const px = cx + nx * (half * side) + ux * (stepPx * 0.48);
        const py = cy + ny * (half * side) + uy * (stepPx * 0.48);
        primaryParts.push(
          `M ${(px - ux * 0.9).toFixed(1)} ${(py - uy * 0.9).toFixed(1)} L ${(px + ux * 0.9).toFixed(1)} ${(py + uy * 0.9).toFixed(1)}`,
        );
      }
      // Fine woodgrain streak along the plank face
      const gx = cx + ux * (stepPx * 0.48) + nx * (r1 * half * 0.45);
      const gy = cy + uy * (stepPx * 0.48) + ny * (r1 * half * 0.45);
      const gSpan = half * 0.36;
      hatchParts.push(
        `M ${(gx - nx * gSpan).toFixed(1)} ${(gy - ny * gSpan).toFixed(1)} Q ${(gx + ux * 1.1).toFixed(1)} ${(gy + uy * 1.1).toFixed(1)} ${(gx + nx * gSpan).toFixed(1)} ${(gy + ny * gSpan).toFixed(1)}`,
      );
    } else if (road.styleKind === "stone" || hasBrick) {
      // Running-bond medieval flagstone / brick masonry blocks with subtle stone hatching
      const span = half * 0.92;
      const x1 = cx - nx * span;
      const y1 = cy - ny * span;
      const x2 = cx + nx * span;
      const y2 = cy + ny * span;
      primaryParts.push(
        `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${(cx + ux * r0 * 1.2).toFixed(1)} ${(cy + uy * r0 * 1.2).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
      );
      const joints = i % 2 === 0 ? [-0.28, 0.34] : [0.02];
      for (const jOff of joints) {
        const sx = cx + nx * (half * jOff);
        const sy = cy + ny * (half * jOff);
        const ex = sx + ux * (stepPx * 0.96);
        const ey = sy + uy * (stepPx * 0.96);
        primaryParts.push(`M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`);
      }
      if (i % 2 === 0) {
        const hx = cx + ux * (stepPx * 0.45) + nx * (r1 * half * 0.45);
        const hy = cy + uy * (stepPx * 0.45) + ny * (r1 * half * 0.45);
        hatchParts.push(
          `M ${(hx - ux * 2.2 - nx * 2.2).toFixed(1)} ${(hy - uy * 2.2 - ny * 2.2).toFixed(1)} L ${(hx + ux * 2.2 + nx * 2.2).toFixed(1)} ${(hy + uy * 2.2 + ny * 2.2).toFixed(1)}`,
        );
      }
    } else if (road.styleKind === "royal_carpet") {
      // Ornate medieval royal tapestry: interlocking diamond lattice + inner embroidered pip
      const dWid = half * 0.56;
      const dLen = stepPx * 0.46;
      const topX = cx + ux * dLen;
      const topY = cy + uy * dLen;
      const rightX = cx + nx * dWid;
      const rightY = cy + ny * dWid;
      const botX = cx - ux * dLen;
      const botY = cy - uy * dLen;
      const leftX = cx - nx * dWid;
      const leftY = cy - ny * dWid;
      primaryParts.push(
        `M ${topX.toFixed(1)} ${topY.toFixed(1)} L ${rightX.toFixed(1)} ${rightY.toFixed(1)} L ${botX.toFixed(1)} ${botY.toFixed(1)} L ${leftX.toFixed(1)} ${leftY.toFixed(1)} Z`,
      );
      // Fine filigree inner cross inside every diamond
      hatchParts.push(
        `M ${(cx - ux * 2.3).toFixed(1)} ${(cy - uy * 2.3).toFixed(1)} L ${(cx + ux * 2.3).toFixed(1)} ${(cy + uy * 2.3).toFixed(1)} M ${(cx - nx * 2.3).toFixed(1)} ${(cy - ny * 2.3).toFixed(1)} L ${(cx + nx * 2.3).toFixed(1)} ${(cy + ny * 2.3).toFixed(1)}`,
      );
    } else if (hasArcane) {
      // Arcane rune road: nested runic diamonds + radiating ink ticks
      const dLen = 4.8;
      const dWid = half * 0.48;
      primaryParts.push(
        `M ${(cx + ux * dLen).toFixed(1)} ${(cy + uy * dLen).toFixed(1)} L ${(cx + nx * dWid).toFixed(1)} ${(cy + ny * dWid).toFixed(1)} L ${(cx - ux * dLen).toFixed(1)} ${(cy - uy * dLen).toFixed(1)} L ${(cx - nx * dWid).toFixed(1)} ${(cy - ny * dWid).toFixed(1)} Z`,
      );
      hatchParts.push(
        `M ${(cx - nx * (half * 0.72)).toFixed(1)} ${(cy - ny * (half * 0.72)).toFixed(1)} L ${(cx - nx * (half * 0.54)).toFixed(1)} ${(cy - ny * (half * 0.54)).toFixed(1)} M ${(cx + nx * (half * 0.54)).toFixed(1)} ${(cy + ny * (half * 0.54)).toFixed(1)} L ${(cx + nx * (half * 0.72)).toFixed(1)} ${(cy + ny * (half * 0.72)).toFixed(1)}`,
      );
    } else if (hasFrost) {
      // Winter / frost path: crisp ink snowdrift arcs & 6-point crystal ticks
      const span = half * 0.68;
      primaryParts.push(
        `M ${(cx - nx * span).toFixed(1)} ${(cy - ny * span).toFixed(1)} Q ${(cx + ux * 3.0).toFixed(1)} ${(cy + uy * 3.0).toFixed(1)} ${(cx + nx * (span * 0.5)).toFixed(1)} ${(cy + ny * (span * 0.5)).toFixed(1)}`,
      );
      if (i % 2 === 0) {
        const fx = cx + nx * (r1 * half * 0.5);
        const fy = cy + ny * (r1 * half * 0.5);
        hatchParts.push(
          `M ${(fx - 2.6).toFixed(1)} ${fy.toFixed(1)} L ${(fx + 2.6).toFixed(1)} ${fy.toFixed(1)} M ${fx.toFixed(1)} ${(fy - 2.6).toFixed(1)} L ${fx.toFixed(1)} ${(fy + 2.6).toFixed(1)}`,
        );
      }
    } else {
      // Dirt / custom earth road: hand-inked pebbles, earth hatch strokes & subtle verge grass ticks
      const px = cx + nx * (r0 * half * 0.7);
      const py = cy + ny * (r0 * half * 0.7);
      pushRoundedStone(px, py, ux, uy, nx, ny, 2.0, 1.5, r1);
      // Fine horizontal earth-grain hatching along the verge
      const edgeSide = i % 2 === 0 ? 1 : -1;
      const hx = cx + nx * (edgeSide * half * 0.78);
      const hy = cy + ny * (edgeSide * half * 0.78);
      hatchParts.push(
        `M ${(hx - nx * (edgeSide * 2.8)).toFixed(1)} ${(hy - ny * (edgeSide * 2.8)).toFixed(1)} L ${(hx + nx * (edgeSide * 1.2) + ux * 1.5).toFixed(1)} ${(hy + ny * (edgeSide * 1.2) + uy * 1.5).toFixed(1)}`,
      );
    }

    // Prompt-driven decorative ink ornaments (botanical grass/flowers or mud puddles)
    if (hasBotanical && i % 2 === 0) {
      const edgeSide = i % 4 === 0 ? 1 : -1;
      const bx = cx + nx * (edgeSide * (half + 1.2));
      const by = cy + ny * (edgeSide * (half + 1.2));
      const tipX = bx + nx * (edgeSide * 5.2);
      const tipY = by + ny * (edgeSide * 5.2);
      primaryParts.push(
        `M ${(bx - ux * 2.4).toFixed(1)} ${(by - uy * 2.4).toFixed(1)} Q ${tipX.toFixed(1)} ${tipY.toFixed(1)} ${(bx + ux * 2.4).toFixed(1)} ${(by + uy * 2.4).toFixed(1)}`,
      );
    } else if (hasMud && i % 3 === 0) {
      const mx = cx + nx * (r1 * half * 0.42);
      const my = cy + ny * (r1 * half * 0.42);
      hatchParts.push(
        `M ${(mx - ux * 4.5).toFixed(1)} ${(my - uy * 4.5).toFixed(1)} Q ${(mx + nx * 3.4).toFixed(1)} ${(my + ny * 3.4).toFixed(1)} ${(mx + ux * 4.5).toFixed(1)} ${(my + uy * 4.5).toFixed(1)} Q ${(mx - nx * 2.6).toFixed(1)} ${(my - ny * 2.6).toFixed(1)} ${(mx - ux * 4.5).toFixed(1)} ${(my - uy * 4.5).toFixed(1)}`,
      );
    }
  }

  const innerLeftD =
    hasGoldOrRoyal || hasArcane
      ? buildOffsetRoadPathD(road.points, stageW, stageH, -half * 0.72, closed)
      : undefined;
  const innerRightD =
    hasGoldOrRoyal || hasArcane
      ? buildOffsetRoadPathD(road.points, stageW, stageH, half * 0.72, closed)
      : undefined;

  return {
    centerD,
    primaryTextureD: primaryParts.join(" "),
    fineHatchD: hatchParts.join(" "),
    leftRailD,
    rightRailD,
    ...(innerLeftD !== undefined ? { innerLeftD } : {}),
    ...(innerRightD !== undefined ? { innerRightD } : {}),
    widthPx,
    texturePaths: primaryParts,
    accentStroke: "#1f1208",
    fillTint: "none",
    closed,
  };
}

// --- Road Graph Pathfinding for NPC Movement ---

interface SegmentProjection {
  point: RoadPoint;
  dist: number;
  roadIdx: number;
  segIdx: number;
  t: number;
}

function projectPointOnSegment(
  p: RoadPoint,
  a: RoadPoint,
  b: RoadPoint,
): { point: RoadPoint; dist: number; t: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lenSq = dx * dx + dy * dy;
  if (lenSq <= 1e-10) {
    return { point: { x: a.x, y: a.y }, dist: Math.hypot(p.x - a.x, p.y - a.y), t: 0 };
  }
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
  const projX = a.x + dx * t;
  const projY = a.y + dy * t;
  return {
    point: { x: projX, y: projY },
    dist: Math.hypot(p.x - projX, p.y - projY),
    t,
  };
}

function findNearestRoadProjection(
  p: RoadPoint,
  roads: ReadonlyArray<Pick<ParchmentRoad, "points">>,
): SegmentProjection | undefined {
  let best: SegmentProjection | undefined;
  for (let rIdx = 0; rIdx < roads.length; rIdx += 1) {
    const pts = roads[rIdx]!.points;
    for (let sIdx = 0; sIdx + 1 < pts.length; sIdx += 1) {
      const res = projectPointOnSegment(p, pts[sIdx]!, pts[sIdx + 1]!);
      if (!best || res.dist < best.dist) {
        best = {
          point: res.point,
          dist: res.dist,
          roadIdx: rIdx,
          segIdx: sIdx,
          t: res.t,
        };
      }
    }
  }
  return best;
}

function segmentIntersection(
  a: RoadPoint,
  b: RoadPoint,
  c: RoadPoint,
  d: RoadPoint,
): RoadPoint | undefined {
  const rX = b.x - a.x;
  const rY = b.y - a.y;
  const sX = d.x - c.x;
  const sY = d.y - c.y;
  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) < 1e-9) {
    return undefined;
  }
  const qpx = c.x - a.x;
  const qpy = c.y - a.y;
  const t = (qpx * sY - qpy * sX) / denom;
  const u = (qpx * rY - qpy * rX) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) {
    return { x: a.x + t * rX, y: a.y + t * rY };
  }
  return undefined;
}

/**
 * Finds a road-following waypoint path from `from` to `target` using all placed
 * roads on the parchment. Automatically bridges nearby junctions and road crossings,
 * and falls back cleanly to a direct path when no sensible road connects the two points.
 */
interface BaseRoadGraph {
  nodes: RoadPoint[];
  adj: Array<Array<{ to: number; weight: number }>>;
  roadVertexIds: number[][];
}

const baseRoadGraphCache = new WeakMap<
  ReadonlyArray<Pick<ParchmentRoad, "points">>,
  BaseRoadGraph
>();

function getOrBuildBaseRoadGraph(
  roads: ReadonlyArray<Pick<ParchmentRoad, "points">>,
): BaseRoadGraph {
  const cached = baseRoadGraphCache.get(roads);
  if (cached) {
    return cached;
  }
  const nodes: RoadPoint[] = [];
  const adj: Array<Array<{ to: number; weight: number }>> = [];
  const roadVertexIds: number[][] = [];

  const addNode = (pt: RoadPoint): number => {
    const id = nodes.length;
    nodes.push({ x: pt.x, y: pt.y });
    adj.push([]);
    return id;
  };
  const connect = (u: number, v: number, weightOverride?: number): void => {
    if (u === v) return;
    const pu = nodes[u]!;
    const pv = nodes[v]!;
    const w = weightOverride ?? Math.hypot(pv.x - pu.x, pv.y - pu.y);
    adj[u]!.push({ to: v, weight: w });
    adj[v]!.push({ to: u, weight: w });
  };

  for (let rIdx = 0; rIdx < roads.length; rIdx += 1) {
    const pts = roads[rIdx]!.points;
    const ids: number[] = [];
    for (const pt of pts) {
      ids.push(addNode(pt));
    }
    for (let i = 1; i < ids.length; i += 1) {
      connect(ids[i - 1]!, ids[i]!);
    }
    roadVertexIds.push(ids);
  }

  const JUNCTION_RADIUS = 0.055;
  for (let rA = 0; rA < roads.length; rA += 1) {
    const idsA = roadVertexIds[rA]!;
    const ptsA = roads[rA]!.points;
    for (let rB = rA + 1; rB < roads.length; rB += 1) {
      const idsB = roadVertexIds[rB]!;
      const ptsB = roads[rB]!.points;

      for (let i = 0; i < idsA.length; i += 1) {
        const pa = ptsA[i]!;
        for (let j = 0; j < idsB.length; j += 1) {
          const pb = ptsB[j]!;
          const d = Math.hypot(pa.x - pb.x, pa.y - pb.y);
          if (d <= JUNCTION_RADIUS) {
            connect(idsA[i]!, idsB[j]!, d);
          }
        }
      }

      for (let i = 0; i + 1 < ptsA.length; i += 1) {
        for (let j = 0; j + 1 < ptsB.length; j += 1) {
          const hit = segmentIntersection(ptsA[i]!, ptsA[i + 1]!, ptsB[j]!, ptsB[j + 1]!);
          if (hit) {
            const crossId = addNode(hit);
            connect(crossId, idsA[i]!);
            connect(crossId, idsA[i + 1]!);
            connect(crossId, idsB[j]!);
            connect(crossId, idsB[j + 1]!);
          }
        }
      }
    }
  }

  const graph: BaseRoadGraph = { nodes, adj, roadVertexIds };
  baseRoadGraphCache.set(roads, graph);
  return graph;
}

export function findRoadFollowingPath(
  from: RoadPoint,
  target: RoadPoint,
  roads: ReadonlyArray<Pick<ParchmentRoad, "points">>,
): { waypoints: RoadPoint[]; usedRoad: boolean } {
  const directDist = Math.hypot(target.x - from.x, target.y - from.y);
  if (directDist < 0.015 || roads.length === 0) {
    return { waypoints: [from, target], usedRoad: false };
  }

  const startProj = findNearestRoadProjection(from, roads);
  const endProj = findNearestRoadProjection(target, roads);
  const MAX_ACCESS_DIST = 0.28;
  if (
    !startProj ||
    !endProj ||
    startProj.dist > MAX_ACCESS_DIST ||
    endProj.dist > MAX_ACCESS_DIST
  ) {
    return { waypoints: [from, target], usedRoad: false };
  }

  // Clone cached base road graph before inserting temporary start/end projection nodes.
  const base = getOrBuildBaseRoadGraph(roads);
  const nodes: RoadPoint[] = base.nodes.slice();
  const adj: Array<Array<{ to: number; weight: number }>> = base.adj.map((list) => list.slice());
  const roadVertexIds = base.roadVertexIds;

  const addNode = (pt: RoadPoint): number => {
    const id = nodes.length;
    nodes.push({ x: pt.x, y: pt.y });
    adj.push([]);
    return id;
  };
  const connect = (u: number, v: number, weightOverride?: number): void => {
    if (u === v) return;
    const pu = nodes[u]!;
    const pv = nodes[v]!;
    const w = weightOverride ?? Math.hypot(pv.x - pu.x, pv.y - pu.y);
    adj[u]!.push({ to: v, weight: w });
    adj[v]!.push({ to: u, weight: w });
  };

  // Insert projected start & end nodes on their respective road segments.
  const startNode = addNode(startProj.point);
  const startSegIds = roadVertexIds[startProj.roadIdx]!;
  connect(startNode, startSegIds[startProj.segIdx]!);
  connect(startNode, startSegIds[startProj.segIdx + 1]!);

  const endNode = addNode(endProj.point);
  const endSegIds = roadVertexIds[endProj.roadIdx]!;
  connect(endNode, endSegIds[endProj.segIdx]!);
  connect(endNode, endSegIds[endProj.segIdx + 1]!);

  if (
    startProj.roadIdx === endProj.roadIdx &&
    startProj.segIdx === endProj.segIdx
  ) {
    connect(startNode, endNode);
  }

  // Run Dijkstra on the compact road graph.
  const n = nodes.length;
  const dist = new Float64Array(n);
  dist.fill(Number.POSITIVE_INFINITY);
  const prev = new Int32Array(n);
  prev.fill(-1);
  const visited = new Uint8Array(n);
  dist[startNode] = 0;

  for (let iter = 0; iter < n; iter += 1) {
    let u = -1;
    let bestD = Number.POSITIVE_INFINITY;
    for (let i = 0; i < n; i += 1) {
      if (!visited[i] && dist[i]! < bestD) {
        bestD = dist[i]!;
        u = i;
      }
    }
    if (u < 0 || u === endNode) {
      break;
    }
    visited[u] = 1;
    for (const edge of adj[u]!) {
      const alt = bestD + edge.weight;
      if (alt < dist[edge.to]!) {
        dist[edge.to] = alt;
        prev[edge.to] = u;
      }
    }
  }

  const roadDist = dist[endNode]!;
  if (!Number.isFinite(roadDist) || roadDist < 0.015) {
    return { waypoints: [from, target], usedRoad: false };
  }

  const totalViaRoad = startProj.dist + roadDist + endProj.dist;
  // Use roads whenever they form a connected reasonable route (allowing scenic curves).
  if (totalViaRoad > Math.max(directDist * 2.8 + 0.18, 0.36)) {
    return { waypoints: [from, target], usedRoad: false };
  }

  const chain: RoadPoint[] = [];
  let cur = endNode;
  while (cur !== -1) {
    chain.push(nodes[cur]!);
    cur = prev[cur]!;
  }
  chain.reverse();

  // Assemble clean waypoint path starting at `from` and ending at `target`.
  const waypoints: RoadPoint[] = [{ x: from.x, y: from.y }];
  for (const pt of chain) {
    const last = waypoints[waypoints.length - 1]!;
    if (Math.hypot(pt.x - last.x, pt.y - last.y) > 0.005) {
      waypoints.push(pt);
    }
  }
  const last = waypoints[waypoints.length - 1]!;
  if (Math.hypot(target.x - last.x, target.y - last.y) > 0.005) {
    waypoints.push({ x: target.x, y: target.y });
  } else {
    waypoints[waypoints.length - 1] = { x: target.x, y: target.y };
  }

  return { waypoints, usedRoad: true };
}

/**
 * Snaps an open road's start/end points smoothly onto any nearby existing road
 * (within `snapRadius`) and gently curves the approach vertices so T-junctions
 * and merges flow naturally without jagged stubs or gaps.
 */
export function snapAndCurveRoadEndpointsToNetwork(
  points: ReadonlyArray<RoadPoint>,
  existingRoads: ReadonlyArray<Pick<ParchmentRoad, "points">>,
  closed = false,
  snapRadius = 0.055,
): RoadPoint[] {
  if (closed || points.length < 3 || existingRoads.length === 0) {
    return points.map((p) => ({ x: p.x, y: p.y }));
  }

  const out = points.map((p) => ({ x: p.x, y: p.y }));

  const snapEnd = (isStart: boolean): void => {
    const idx = isStart ? 0 : out.length - 1;
    const neighborIdx = isStart ? 1 : out.length - 2;
    const farIdx = isStart ? 2 : out.length - 3;
    const endPt = out[idx]!;
    const proj = findNearestRoadProjection(endPt, existingRoads);
    if (!proj || proj.dist > snapRadius) {
      return;
    }

    // Snap endpoint onto the existing road centerline
    out[idx] = { x: proj.point.x, y: proj.point.y };

    // Curve the 1-2 approach points gently toward the snapped junction so the entry bends smoothly
    const prevNeighbor = out[neighborIdx]!;
    const shiftX = proj.point.x - endPt.x;
    const shiftY = proj.point.y - endPt.y;
    out[neighborIdx] = {
      x: prevNeighbor.x + shiftX * 0.45,
      y: prevNeighbor.y + shiftY * 0.45,
    };
    if (farIdx >= 0 && farIdx < out.length && farIdx !== idx) {
      const farPt = out[farIdx]!;
      out[farIdx] = {
        x: farPt.x + shiftX * 0.16,
        y: farPt.y + shiftY * 0.16,
      };
    }
  };

  snapEnd(true);
  snapEnd(false);
  return out;
}

export interface RoadJunctionBlend {
  cx: number;
  cy: number;
  maskRadius: number;
  fillTint: string;
  accentStroke: string;
  filletPaths: string[];
}

/**
 * Computes smooth curved crossroads & T-junction blends wherever two roads
 * cross or meet. Each junction emits a cutout mask radius (erasing internal
 * crossing border rails inside the multiply layer) plus curved quadratic Bézier
 * corner fillets connecting the two roads' outer rails seamlessly.
 */
export function buildRoadJunctionBlends(
  roads: ReadonlyArray<ParchmentRoad>,
  stageW: number,
  stageH: number,
): RoadJunctionBlend[] {
  if (roads.length < 2) {
    return [];
  }
  const minDim = Math.min(stageW, stageH);
  const blends: RoadJunctionBlend[] = [];

  const roadWidthPx = (road: ParchmentRoad): number =>
    Math.max(15, Math.min(34, road.widthRatio * minDim));

  const addJunction = (
    jx: number,
    jy: number,
    uAx: number,
    uAy: number,
    uBx: number,
    uBy: number,
    roadA: ParchmentRoad,
    roadB: ParchmentRoad,
    branchDirsB: ReadonlyArray<1 | -1>,
    branchDirsA: ReadonlyArray<1 | -1>,
  ): void => {
    // Deduplicate nearby junctions (within 18px)
    for (const existing of blends) {
      if (Math.hypot(existing.cx - jx, existing.cy - jy) < 18) {
        return;
      }
    }

    const wA = roadWidthPx(roadA);
    const wB = roadWidthPx(roadB);
    const halfA = wA * 0.5;
    const halfB = wB * 0.5;
    const crossSin = Math.abs(uAx * uBy - uAy * uBx);
    // Nearly parallel touching roads don't need cross fillets
    if (crossSin < 0.22) {
      return;
    }

    const filletSpan = Math.max(halfA, halfB) * 1.45;
    const filletPaths: string[] = [];

    // Emit smooth quadratic fillet curves rounding each valid outer corner between road A and road B.
    for (const dirA of branchDirsA) {
      const aUx = uAx * dirA;
      const aUy = uAy * dirA;
      for (const dirB of branchDirsB) {
        const bUx = uBx * dirB;
        const bUy = uBy * dirB;
        // Pick the side of A that faces toward branch B, and the side of B facing toward branch A.
        const nAx = -aUy;
        const nAy = aUx;
        const sideA = nAx * bUx + nAy * bUy >= 0 ? 1 : -1;
        const nBx = -bUy;
        const nBy = bUx;
        const sideB = nBx * aUx + nBy * aUy >= 0 ? 1 : -1;

        const pAx = jx + aUx * filletSpan + nAx * (sideA * halfA);
        const pAy = jy + aUy * filletSpan + nAy * (sideA * halfA);
        const pBx = jx + bUx * filletSpan + nBx * (sideB * halfB);
        const pBy = jy + bUy * filletSpan + nBy * (sideB * halfB);

        // Control point sits near the sharp corner intersection so Q curves the corner organically.
        const cornerX = jx + nAx * (sideA * halfA) + nBx * (sideB * halfB);
        const cornerY = jy + nAy * (sideA * halfA) + nBy * (sideB * halfB);
        const ctrlX = cornerX * 0.72 + jx * 0.28;
        const ctrlY = cornerY * 0.72 + jy * 0.28;

        filletPaths.push(
          `M ${pAx.toFixed(1)} ${pAy.toFixed(1)} Q ${ctrlX.toFixed(1)} ${ctrlY.toFixed(1)} ${pBx.toFixed(1)} ${pBy.toFixed(1)}`,
        );
      }
    }

    const accentStroke = "#1f1208";
    const fillTint = "none";

    blends.push({
      cx: jx,
      cy: jy,
      maskRadius: Math.max(halfA, halfB) * 1.18,
      fillTint,
      accentStroke,
      filletPaths,
    });
  };

  for (let aIdx = 0; aIdx < roads.length; aIdx += 1) {
    const roadA = roads[aIdx]!;
    const ptsA = roadA.points;
    for (let bIdx = aIdx + 1; bIdx < roads.length; bIdx += 1) {
      const roadB = roads[bIdx]!;
      const ptsB = roadB.points;

      // 1) Detect direct segment crossings (4-way curved crossroads)
      for (let i = 0; i + 1 < ptsA.length; i += 1) {
        const a0 = ptsA[i]!;
        const a1 = ptsA[i + 1]!;
        for (let j = 0; j + 1 < ptsB.length; j += 1) {
          const b0 = ptsB[j]!;
          const b1 = ptsB[j + 1]!;
          const hit = segmentIntersection(a0, a1, b0, b1);
          if (!hit) continue;
          const daX = (a1.x - a0.x) * stageW;
          const daY = (a1.y - a0.y) * stageH;
          const daLen = Math.hypot(daX, daY) || 1;
          const dbX = (b1.x - b0.x) * stageW;
          const dbY = (b1.y - b0.y) * stageH;
          const dbLen = Math.hypot(dbX, dbY) || 1;
          addJunction(
            hit.x * stageW,
            hit.y * stageH,
            daX / daLen,
            daY / daLen,
            dbX / dbLen,
            dbY / dbLen,
            roadA,
            roadB,
            [-1, 1],
            [-1, 1],
          );
        }
      }

      // 2) Detect T-junctions where an open endpoint of one road meets the other road
      const checkEndpointMeeting = (
        sourceRoad: ParchmentRoad,
        targetRoad: ParchmentRoad,
      ): void => {
        if (sourceRoad.closed || sourceRoad.points.length < 2) return;
        const endpoints: ReadonlyArray<{ idx: number; nextIdx: number }> = [
          { idx: 0, nextIdx: 1 },
          { idx: sourceRoad.points.length - 1, nextIdx: sourceRoad.points.length - 2 },
        ];
        for (const ep of endpoints) {
          const epPt = sourceRoad.points[ep.idx]!;
          const inPt = sourceRoad.points[ep.nextIdx]!;
          const proj = findNearestRoadProjection(epPt, [targetRoad]);
          if (!proj || proj.dist > 0.032) continue;
          const segA = targetRoad.points[proj.segIdx]!;
          const segB = targetRoad.points[proj.segIdx + 1]!;
          const tX = (segB.x - segA.x) * stageW;
          const tY = (segB.y - segA.y) * stageH;
          const tLen = Math.hypot(tX, tY) || 1;
          const sX = (inPt.x - epPt.x) * stageW;
          const sY = (inPt.y - epPt.y) * stageH;
          const sLen = Math.hypot(sX, sY) || 1;
          addJunction(
            proj.point.x * stageW,
            proj.point.y * stageH,
            tX / tLen,
            tY / tLen,
            sX / sLen,
            sY / sLen,
            targetRoad,
            sourceRoad,
            [1],
            [-1, 1],
          );
        }
      };

      checkEndpointMeeting(roadA, roadB);
      checkEndpointMeeting(roadB, roadA);
    }
  }

  return blends;
}

export interface RoadSnapCandidate {
  point: RoadPoint;
  dist: number;
  kind: "existing-road" | "self-start" | "self-road";
}

/**
 * Finds the closest snap/bind point on either an existing road or an earlier
 * section of the road currently being traced (prioritizing closing onto the
 * start point for clean loops, while skipping the most recent few samples).
 */
export function findRoadSnapTarget(
  cursor: RoadPoint,
  currentPoints: ReadonlyArray<RoadPoint>,
  existingRoads: ReadonlyArray<Pick<ParchmentRoad, "points">>,
  snapRadius = 0.045,
): RoadSnapCandidate | undefined {
  let best: RoadSnapCandidate | undefined;

  // 1) Check snapping onto any existing road segment
  if (existingRoads.length > 0) {
    const proj = findNearestRoadProjection(cursor, existingRoads);
    if (proj && proj.dist <= snapRadius) {
      best = {
        point: proj.point,
        dist: proj.dist,
        kind: "existing-road",
      };
    }
  }

  // 2) Check closing onto the start point of the current road (clean circle/loop snap)
  if (currentPoints.length >= 6) {
    const startPt = currentPoints[0]!;
    const distToStart = Math.hypot(cursor.x - startPt.x, cursor.y - startPt.y);
    if (distToStart <= snapRadius * 1.15 && (!best || distToStart <= best.dist + 0.008)) {
      best = {
        point: { x: startPt.x, y: startPt.y },
        dist: distToStart,
        kind: "self-start",
      };
    }

    // 3) Check snapping onto any earlier segment of the current road (excluding recent trailing samples)
    const eligibleEnd = currentPoints.length - 6;
    for (let i = 0; i + 1 < eligibleEnd; i += 1) {
      const seg = projectPointOnSegment(cursor, currentPoints[i]!, currentPoints[i + 1]!);
      if (seg.dist <= snapRadius && (!best || seg.dist < best.dist)) {
        best = {
          point: seg.point,
          dist: seg.dist,
          kind: "self-road",
        };
      }
    }
  }

  return best;
}

/**
 * Returns true if an open road endpoint connects cleanly to another road, an
 * earlier/later non-adjacent segment of the SAME road (such as a P-loop or
 * circle-with-tail), or a nearby structure/door anchor.
 */
export function isRoadEndpointConnected(
  endpoint: RoadPoint,
  otherRoads: ReadonlyArray<Pick<ParchmentRoad, "points">>,
  structureAnchors: ReadonlyArray<RoadPoint>,
  selfContext?: { points: ReadonlyArray<RoadPoint>; isStart: boolean },
): boolean {
  if (otherRoads.length > 0) {
    const proj = findNearestRoadProjection(endpoint, otherRoads);
    if (proj && proj.dist <= 0.048) {
      return true;
    }
  }
  if (selfContext && selfContext.points.length >= 8) {
    const pts = selfContext.points;
    const minSeg = selfContext.isStart ? 5 : 0;
    const maxSeg = selfContext.isStart ? pts.length - 2 : pts.length - 7;
    for (let i = minSeg; i <= maxSeg; i += 1) {
      const hit = projectPointOnSegment(endpoint, pts[i]!, pts[i + 1]!);
      if (hit.dist <= 0.048) {
        return true;
      }
    }
  }
  for (const anchor of structureAnchors) {
    if (Math.hypot(endpoint.x - anchor.x, endpoint.y - anchor.y) <= 0.068) {
      return true;
    }
  }
  return false;
}


