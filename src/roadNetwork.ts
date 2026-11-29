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
  widthRatio: number;
  cost: RoadCostBundle;
  summary: string;
  /** Optional F13-generated custom road motif/swatch SVG data URL. */
  swatchSvg?: string;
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

export function computePolylineLength(points: ReadonlyArray<RoadPoint>): number {
  if (points.length < 2) {
    return 0;
  }
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

/**
 * Smooths raw pointer-traced coordinates and resamples them into an evenly spaced
 * normalized polyline while preserving exact endpoints.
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

/**
 * Builds a smooth quadratic midpoint SVG path string in stage pixels from normalized road points.
 */
export function buildSmoothRoadPathD(
  points: ReadonlyArray<RoadPoint>,
  stageW: number,
  stageH: number,
): string {
  if (points.length < 2) {
    return "";
  }
  const px = (p: RoadPoint): { x: number; y: number } => ({
    x: p.x * stageW,
    y: p.y * stageH,
  });
  const first = px(points[0]!);
  if (points.length === 2) {
    const second = px(points[1]!);
    return `M ${first.x.toFixed(1)} ${first.y.toFixed(1)} L ${second.x.toFixed(1)} ${second.y.toFixed(1)}`;
  }

  const parts: string[] = [`M ${first.x.toFixed(1)} ${first.y.toFixed(1)}`];
  for (let i = 1; i < points.length - 1; i += 1) {
    const curr = px(points[i]!);
    const next = px(points[i + 1]!);
    const midX = (curr.x + next.x) * 0.5;
    const midY = (curr.y + next.y) * 0.5;
    parts.push(
      `Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`,
    );
  }
  const last = px(points[points.length - 1]!);
  parts.push(`L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`);
  return parts.join(" ");
}

function buildOffsetRoadPathD(
  points: ReadonlyArray<RoadPoint>,
  stageW: number,
  stageH: number,
  offsetPx: number,
): string {
  if (points.length < 2) {
    return "";
  }
  const offsetPts: RoadPoint[] = [];
  for (let i = 0; i < points.length; i += 1) {
    const prev = points[Math.max(0, i - 1)]!;
    const next = points[Math.min(points.length - 1, i + 1)]!;
    const dx = (next.x - prev.x) * stageW;
    const dy = (next.y - prev.y) * stageH;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const curr = points[i]!;
    offsetPts.push({
      x: (curr.x * stageW + nx * offsetPx) / Math.max(stageW, 1),
      y: (curr.y * stageH + ny * offsetPx) / Math.max(stageH, 1),
    });
  }
  return buildSmoothRoadPathD(offsetPts, stageW, stageH);
}

/**
 * Generates hand-inked cartographic SVG detail elements for a rendered road
 * (left/right borders, cobble arcs, cart ruts, royal carpet weave, or timber planks).
 */
export function buildRoadInkDetails(
  road: ParchmentRoad,
  stageW: number,
  stageH: number,
): {
  centerD: string;
  leftRailD: string;
  rightRailD: string;
  innerLeftD?: string;
  innerRightD?: string;
  widthPx: number;
  texturePaths: string[];
  accentStroke: string;
  fillTint: string;
} {
  const minDim = Math.min(stageW, stageH);
  const widthPx = Math.max(14, Math.min(34, road.widthRatio * minDim));
  const half = widthPx * 0.5;
  const centerD = buildSmoothRoadPathD(road.points, stageW, stageH);
  const leftRailD = buildOffsetRoadPathD(road.points, stageW, stageH, -half);
  const rightRailD = buildOffsetRoadPathD(road.points, stageW, stageH, half);

  const texturePaths: string[] = [];
  const totalPx = computePolylineLength(
    road.points.map((p) => ({ x: p.x * stageW, y: p.y * stageH })),
  );
  const stepPx =
    road.styleKind === "cobblestone"
      ? 11
      : road.styleKind === "plank"
        ? 9
        : road.styleKind === "stone"
          ? 16
          : road.styleKind === "royal_carpet"
            ? 12
            : 15;
  const steps = Math.max(2, Math.min(90, Math.floor(totalPx / stepPx)));

  for (let i = 1; i < steps; i += 1) {
    const frac = i / steps;
    const p = samplePolylineAtFraction(road.points, frac);
    const pBefore = samplePolylineAtFraction(road.points, Math.max(0, frac - 0.015));
    const pAfter = samplePolylineAtFraction(road.points, Math.min(1, frac + 0.015));
    const tx = (pAfter.x - pBefore.x) * stageW;
    const ty = (pAfter.y - pBefore.y) * stageH;
    const tLen = Math.hypot(tx, ty) || 1;
    const ux = tx / tLen;
    const uy = ty / tLen;
    const nx = -uy;
    const ny = ux;
    const cx = p.x * stageW;
    const cy = p.y * stageH;

    if (road.styleKind === "cobblestone") {
      const span = half * 0.72;
      const bow = (i % 2 === 0 ? 1 : -1) * 2.6;
      const x1 = cx - nx * span;
      const y1 = cy - ny * span;
      const x2 = cx + nx * span;
      const y2 = cy + ny * span;
      const qx = cx + ux * bow;
      const qy = cy + uy * bow;
      texturePaths.push(
        `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${qx.toFixed(1)} ${qy.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`,
      );
      const midOff = (i % 2 === 0 ? 0.28 : -0.28) * half;
      const sx = cx + nx * midOff - ux * 2.4;
      const sy = cy + ny * midOff - uy * 2.4;
      const ex = cx + nx * midOff + ux * 2.4;
      const ey = cy + ny * midOff + uy * 2.4;
      texturePaths.push(`M ${sx.toFixed(1)} ${sy.toFixed(1)} L ${ex.toFixed(1)} ${ey.toFixed(1)}`);
    } else if (road.styleKind === "plank" || road.styleKind === "stone") {
      const span = half * (road.styleKind === "plank" ? 0.92 : 0.82);
      const x1 = cx - nx * span;
      const y1 = cy - ny * span;
      const x2 = cx + nx * span;
      const y2 = cy + ny * span;
      texturePaths.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    } else if (road.styleKind === "royal_carpet") {
      const span = half * 0.52;
      const x1 = cx - nx * span - ux * 3;
      const y1 = cy - ny * span - uy * 3;
      const x2 = cx + nx * span + ux * 3;
      const y2 = cy + ny * span + uy * 3;
      texturePaths.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
      const x3 = cx + nx * span - ux * 3;
      const y3 = cy + ny * span - uy * 3;
      const x4 = cx - nx * span + ux * 3;
      const y4 = cy - ny * span + uy * 3;
      texturePaths.push(`M ${x3.toFixed(1)} ${y3.toFixed(1)} L ${x4.toFixed(1)} ${y4.toFixed(1)}`);
    } else {
      // Dirt or custom road: subtle hand-inked cart rut dashes & pebbles.
      const rutOff = (i % 2 === 0 ? 0.34 : -0.34) * half;
      const x1 = cx + nx * rutOff - ux * 4.5;
      const y1 = cy + ny * rutOff - uy * 4.5;
      const x2 = cx + nx * rutOff + ux * 4.5;
      const y2 = cy + ny * rutOff + uy * 4.5;
      texturePaths.push(`M ${x1.toFixed(1)} ${y1.toFixed(1)} L ${x2.toFixed(1)} ${y2.toFixed(1)}`);
    }
  }

  const innerLeftD =
    road.styleKind === "royal_carpet"
      ? buildOffsetRoadPathD(road.points, stageW, stageH, -half * 0.68)
      : undefined;
  const innerRightD =
    road.styleKind === "royal_carpet"
      ? buildOffsetRoadPathD(road.points, stageW, stageH, half * 0.68)
      : undefined;

  return {
    centerD,
    leftRailD,
    rightRailD,
    ...(innerLeftD !== undefined ? { innerLeftD } : {}),
    ...(innerRightD !== undefined ? { innerRightD } : {}),
    widthPx,
    texturePaths,
    accentStroke: road.styleKind === "royal_carpet" ? "#6d1b16" : "#2b1a0c",
    fillTint:
      road.styleKind === "royal_carpet"
        ? "rgba(132, 34, 24, 0.2)"
        : road.styleKind === "cobblestone" || road.styleKind === "stone"
          ? "rgba(62, 42, 22, 0.08)"
          : "rgba(92, 62, 28, 0.07)",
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

  // Build lightweight graph of road vertices + start/end projections + junctions/crossings.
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

  // Connect nearby road endpoints/vertices across distinct roads (junctions) and crossing segments.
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
