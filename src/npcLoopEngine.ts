import type {
  CompiledNpcLoop,
  NormalizedPoint,
  NormalizeNpcStepRequest,
  NpcActionType,
  NpcLoopReaction,
  NpcLoopStep,
  StructureAnchors,
} from "./apiTypes";

export interface ParchmentLandmark {
  id: string;
  subject: string;
  label: string;
  role: "map" | "structure" | "npc";
  centerX: number;
  centerY: number;
  /** Rendered width normalized to stage width (0..1), used to resolve positional anchors. */
  widthRatio?: number;
  /** Rendered height normalized to stage height (0..1), used to resolve positional anchors. */
  heightRatio?: number;
  /** Gemini-defined positional anchors (door, workSpot, restSpot) in normalized [0..1] box space. */
  anchors?: StructureAnchors;
  isMainBuilding?: boolean;
  concealsInside?: boolean;
  housingSlots?: number;
  supportsRest?: boolean;
  conversionDescription?: string;
  workRoles?: ReadonlyArray<string>;
}

export interface OverlapItemBox {
  id: string;
  role: "map" | "structure" | "npc";
  order: number;
  x: number;
  y: number;
  width: number;
  height: number;
  visible?: boolean;
}

export interface OverlapPairHit {
  pairKey: string;
  backId: string;
  frontId: string;
}

export type NpcLoopStatus = "playing" | "paused" | "completed";
export type NpcLoopPhase = "moving" | "acting";

export interface NpcReactionState {
  trigger: string;
  response: string;
  priority: "low" | "normal" | "high";
  remainingMs: number;
}

export interface NpcPathPoint {
  x: number;
  y: number;
}

export type NpcPathResolver = (
  from: NpcPathPoint,
  target: NpcPathPoint,
) => ReadonlyArray<NpcPathPoint>;

export interface NpcRuntimeState {
  loop: CompiledNpcLoop;
  instruction: string;
  status: NpcLoopStatus;
  stepIndex: number;
  direction: 1 | -1;
  phase: NpcLoopPhase;
  homeX: number;
  homeY: number;
  fromX: number;
  fromY: number;
  targetX: number;
  targetY: number;
  /** Polyline waypoints from (fromX, fromY) to (targetX, targetY) — follows drawn roads when connected. */
  waypoints: ReadonlyArray<NpcPathPoint>;
  moveElapsedMs: number;
  moveDurationMs: number;
  stepElapsedMs: number;
  stepDurationMs: number;
  resolvedTargetLabel: string;
  matchedLandmarkId: string | undefined;
  activeReaction: NpcReactionState | undefined;
}

export interface NpcAdvanceResult {
  x: number;
  y: number;
  stepChanged: boolean;
  statusChanged: boolean;
  reactionChanged: boolean;
  completedStep?: {
    step: NpcLoopStep;
    matchedLandmarkId: string | undefined;
    loopCompleted?: boolean;
  };
}

const STOP_WORDS = new Set([
  "the",
  "a",
  "an",
  "at",
  "to",
  "of",
  "in",
  "on",
  "by",
  "near",
  "old",
  "north",
  "south",
  "east",
  "west",
  "main",
  "town",
  "village",
]);

const LANDMARK_SYNONYMS: Readonly<Record<string, ReadonlyArray<string>>> = {
  tavern: ["inn", "pub", "alehouse", "hearth", "bar", "lodge"],
  home: ["house", "cottage", "dwelling", "homestead", "residence", "cabin"],
  blacksmith: ["smithy", "forge", "anvil", "armory", "farrier"],
  market: ["stall", "square", "bazaar", "plaza", "merchant", "shop", "bakery"],
  well: ["fountain", "cistern", "water", "pump"],
  gate: ["arch", "entrance", "wall", "watchtower", "rampart", "post"],
  lane: ["road", "street", "alley", "path", "bridge", "cobblestone"],
  dock: ["harbor", "pier", "wharf", "quay", "river", "bank"],
};

const OUTDOOR_STEP_PATTERN =
  /\b(garden|yard|porch|outside|outdoors|courtyard|front of|beside|patio|veranda|lawn|street|lane|road|square|plaza|well|gate|stall|patrol|stroll|wander)\b/i;

export function isOutdoorStepText(text: string): boolean {
  return OUTDOOR_STEP_PATTERN.test(text);
}

/**
 * Determines whether an NPC executing `step` at a matched structure should
 * step inside (and be concealed by the building's roof/walls).
 * Explicit outdoor cues like "stay at the garden of home 2" keep the NPC visible outside.
 */
export function shouldStepEnterInterior(
  step: Pick<NpcLoopStep, "action" | "target" | "summary" | "entersInterior">,
  structureConcealsInside: boolean,
): boolean {
  if (!structureConcealsInside) {
    return false;
  }
  const combined = `${step.target} ${step.summary}`;
  if (isOutdoorStepText(combined)) {
    return false;
  }
  if (step.entersInterior === false) {
    return false;
  }
  if (step.entersInterior === true) {
    return true;
  }
  if (step.action === "patrol" || step.action === "guard") {
    return false;
  }
  return true;
}

/**
 * Assigns clean numbered landmark names when multiple structures share the same
 * subject (e.g. "Home 1", "Home 2"), while leaving singletons unnumbered ("Tavern").
 */
export function getNumberedLandmarkNames(
  landmarks: ReadonlyArray<ParchmentLandmark>,
): Map<string, { displayName: string; ordinal: number; totalOfKind: number }> {
  const structures = landmarks.filter((item) => item.role === "structure");
  const groups = new Map<string, ParchmentLandmark[]>();

  for (const structure of structures) {
    const base = (structure.subject.trim() || structure.label.trim()).toLowerCase();
    const list = groups.get(base) ?? [];
    list.push(structure);
    groups.set(base, list);
  }

  const result = new Map<
    string,
    { displayName: string; ordinal: number; totalOfKind: number }
  >();
  for (const list of groups.values()) {
    for (let i = 0; i < list.length; i += 1) {
      const item = list[i]!;
      const baseLabel = item.subject.trim() || item.label.trim() || "Structure";
      const capitalized = baseLabel.charAt(0).toUpperCase() + baseLabel.slice(1);
      const displayName = list.length > 1 ? `${capitalized} ${i + 1}` : capitalized;
      result.set(item.id, {
        displayName,
        ordinal: i + 1,
        totalOfKind: list.length,
      });
    }
  }
  return result;
}

function extractRequestedOrdinal(targetText: string): number | undefined {
  const match = /\b(\d+)\b/.exec(targetText);
  if (!match?.[1]) {
    return undefined;
  }
  const num = Number(match[1]);
  return Number.isInteger(num) && num >= 1 && num <= 99 ? num : undefined;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !STOP_WORDS.has(token));
}

function expandSynonyms(tokens: ReadonlyArray<string>): Set<string> {
  const expanded = new Set<string>(tokens);
  for (const token of tokens) {
    for (const [canonical, aliases] of Object.entries(LANDMARK_SYNONYMS)) {
      if (token === canonical || aliases.includes(token)) {
        expanded.add(canonical);
        for (const alias of aliases) {
          expanded.add(alias);
        }
      }
    }
  }
  return expanded;
}

function scoreLandmarkMatch(targetText: string, landmark: ParchmentLandmark): number {
  const normalizedTarget = targetText.trim().toLowerCase();
  const normalizedSubject = landmark.subject.trim().toLowerCase();
  const normalizedLabel = landmark.label.trim().toLowerCase();

  if (!normalizedTarget) {
    return 0;
  }
  if (normalizedTarget === normalizedSubject || normalizedTarget === normalizedLabel) {
    return 100;
  }
  if (
    normalizedSubject.length >= 3 &&
    (normalizedTarget.includes(normalizedSubject) ||
      normalizedSubject.includes(normalizedTarget))
  ) {
    return 75;
  }

  const targetTokens = tokenize(normalizedTarget);
  const landmarkTokens = tokenize(`${normalizedSubject} ${normalizedLabel}`);
  if (targetTokens.length === 0 || landmarkTokens.length === 0) {
    return 0;
  }

  let score = 0;
  const landmarkSet = new Set(landmarkTokens);
  for (const token of targetTokens) {
    if (landmarkSet.has(token)) {
      score += 35;
    }
  }

  if (score === 0) {
    const expandedTarget = expandSynonyms(targetTokens);
    for (const token of landmarkTokens) {
      if (expandedTarget.has(token)) {
        score += 22;
      }
    }
  }

  return score;
}

export function buildMapContextFromLandmarks(
  landmarks: ReadonlyArray<ParchmentLandmark>,
): string | undefined {
  const numbered = getNumberedLandmarkNames(landmarks);
  const names: string[] = [];

  for (const item of landmarks) {
    if (item.role === "structure") {
      const info = numbered.get(item.id);
      const baseName =
        info?.displayName || item.subject.trim() || item.label.trim();
      if (!baseName) {
        continue;
      }
      const notes: string[] = [];
      if (item.housingSlots && item.housingSlots > 0) {
        notes.push(`+${item.housingSlots} housing`);
      }
      if (item.supportsRest) {
        notes.push("rest");
      }
      if (item.conversionDescription) {
        notes.push(item.conversionDescription);
      }
      if (item.workRoles && item.workRoles.length > 0) {
        notes.push(`roles: ${item.workRoles.slice(0, 3).join("/")}`);
      }
      names.push(notes.length > 0 ? `${baseName} (${notes.join("; ")})` : baseName);
    } else if (item.role === "map") {
      const mapName = item.subject.trim() || item.label.trim();
      if (mapName) {
        names.push(mapName);
      }
    }
  }

  if (names.length === 0) {
    return undefined;
  }
  const unique = Array.from(new Set(names));
  return `Drawn landmarks on parchment: ${unique.join(", ")}`;
}

function resolveAnchorToStage(
  landmark: ParchmentLandmark,
  anchor: NormalizedPoint,
): { x: number; y: number } {
  const w =
    typeof landmark.widthRatio === "number" &&
    Number.isFinite(landmark.widthRatio) &&
    landmark.widthRatio > 0
      ? landmark.widthRatio
      : 0.16;
  const h =
    typeof landmark.heightRatio === "number" &&
    Number.isFinite(landmark.heightRatio) &&
    landmark.heightRatio > 0
      ? landmark.heightRatio
      : 0.18;
  const ax = clamp(anchor.x, 0.05, 0.95);
  const ay = clamp(anchor.y, 0.05, 0.98);
  return {
    x: landmark.centerX + (ax - 0.5) * w,
    y: landmark.centerY + (ay - 0.5) * h,
  };
}

export function resolveStepTargetPosition(
  targetName: string,
  stepIndex: number,
  homeX: number,
  homeY: number,
  landmarks: ReadonlyArray<ParchmentLandmark>,
  action?: NpcActionType,
): {
  x: number;
  y: number;
  resolvedLabel: string;
  matchedLandmarkId: string | undefined;
} {
  const structures = landmarks.filter((item) => item.role === "structure");
  const maps = landmarks.filter((item) => item.role === "map");
  const numbered = getNumberedLandmarkNames(landmarks);
  const requestedOrdinal = extractRequestedOrdinal(targetName);
  const isOutdoorSpot = isOutdoorStepText(targetName);

  let bestLandmark: ParchmentLandmark | undefined;
  let bestScore = 0;

  for (const structure of structures) {
    let score = scoreLandmarkMatch(targetName, structure);
    if (score > 0 && requestedOrdinal !== undefined) {
      const info = numbered.get(structure.id);
      if (info) {
        if (info.ordinal === requestedOrdinal) {
          score += 55;
        } else {
          score = Math.max(1, score - 20);
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestLandmark = structure;
    }
  }

  if (!bestLandmark) {
    for (const mapItem of maps) {
      const score = scoreLandmarkMatch(targetName, mapItem);
      if (score > bestScore) {
        bestScore = score;
        bestLandmark = mapItem;
      }
    }
  }

  if (bestLandmark && bestScore > 0) {
    const info = numbered.get(bestLandmark.id);
    const resolvedLabel = info?.displayName ?? bestLandmark.label;
    const anchors = bestLandmark.anchors;

    if (isOutdoorSpot) {
      const outdoorAnchor = anchors?.restSpot ?? anchors?.workSpot;
      if (outdoorAnchor) {
        const pt = resolveAnchorToStage(bestLandmark, outdoorAnchor);
        return {
          x: pt.x,
          y: pt.y,
          resolvedLabel: targetName.trim() || resolvedLabel,
          matchedLandmarkId: bestLandmark.id,
        };
      }
      // Position visibly outside/in the garden beside the building.
      const side = hashString(`${bestLandmark.id}:garden:${stepIndex}`) % 2 === 0 ? 1 : -1;
      return {
        x: bestLandmark.centerX + side * 0.068,
        y: bestLandmark.centerY + 0.062,
        resolvedLabel: targetName.trim() || resolvedLabel,
        matchedLandmarkId: bestLandmark.id,
      };
    }

    // Use Gemini-defined structural anchor coordinates (door / workSpot / restSpot)
    // so NPCs walk cleanly to the building's actual doorway instead of a random offset.
    if (anchors) {
      const isWorkAction =
        action === "craft" ||
        action === "gather" ||
        action === "trade" ||
        action === "guard";
      const chosenAnchor =
        !bestLandmark.concealsInside && isWorkAction && anchors.workSpot
          ? anchors.workSpot
          : action === "rest" && !bestLandmark.concealsInside && anchors.restSpot
            ? anchors.restSpot
            : anchors.door ?? anchors.workSpot ?? anchors.restSpot;
      if (chosenAnchor) {
        const pt = resolveAnchorToStage(bestLandmark, chosenAnchor);
        return {
          x: pt.x,
          y: pt.y,
          resolvedLabel,
          matchedLandmarkId: bestLandmark.id,
        };
      }
    }

    // Fallback when no explicit structural anchors were provided.
    const angleHash = hashString(`${bestLandmark.id}:${stepIndex}`) % 360;
    const radians = (angleHash * Math.PI) / 180;
    const offsetX = Math.cos(radians) * 0.036;
    const offsetY = 0.036 + Math.sin(radians) * 0.02;
    return {
      x: bestLandmark.centerX + offsetX,
      y: bestLandmark.centerY + offsetY,
      resolvedLabel,
      matchedLandmarkId: bestLandmark.id,
    };
  }

  // Deterministic parchment waypoint so NPCs visibly roam even before all landmarks are drawn.
  const h1 = hashString(targetName.trim().toLowerCase() || `step-${stepIndex}`);
  const h2 = hashString(`${targetName.trim().toLowerCase()}:y:${stepIndex}`);
  const angle = ((h1 % 360) * Math.PI) / 180;
  const radiusX = 0.14 + ((h1 >>> 8) % 100) / 100 * 0.18;
  const radiusY = 0.12 + ((h2 >>> 8) % 100) / 100 * 0.16;

  return {
    x: clamp(homeX + Math.cos(angle) * radiusX, 0.14, 0.86),
    y: clamp(homeY + Math.sin(angle) * radiusY, 0.18, 0.82),
    resolvedLabel: targetName.trim() || `Waypoint ${stepIndex + 1}`,
    matchedLandmarkId: undefined,
  };
}

export function computeStepDurationMs(durationTicks: number): number {
  const safeTicks = Number.isFinite(durationTicks) ? Math.max(1, durationTicks) : 5;
  // Map game ticks (1..100) onto a responsive visual cadence (1.6s..4.6s).
  return Math.round(clamp(1400 + safeTicks * 110, 1600, 4600));
}

function computeWaypointsLength(points: ReadonlyArray<NpcPathPoint>): number {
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

function sampleWaypoints(
  points: ReadonlyArray<NpcPathPoint>,
  t: number,
): NpcPathPoint {
  if (points.length === 0) {
    return { x: 0.5, y: 0.5 };
  }
  if (points.length === 1 || t <= 0) {
    return { x: points[0]!.x, y: points[0]!.y };
  }
  if (t >= 1) {
    const last = points[points.length - 1]!;
    return { x: last.x, y: last.y };
  }
  const total = computeWaypointsLength(points);
  if (total <= 1e-6) {
    return { x: points[0]!.x, y: points[0]!.y };
  }
  const targetDist = t * total;
  let acc = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (acc + segLen >= targetDist && segLen > 1e-6) {
      const local = (targetDist - acc) / segLen;
      return {
        x: a.x + (b.x - a.x) * local,
        y: a.y + (b.y - a.y) * local,
      };
    }
    acc += segLen;
  }
  const last = points[points.length - 1]!;
  return { x: last.x, y: last.y };
}

function buildMoveWaypoints(
  fromX: number,
  fromY: number,
  targetX: number,
  targetY: number,
  resolvePath?: NpcPathResolver,
): ReadonlyArray<NpcPathPoint> {
  if (resolvePath) {
    const resolved = resolvePath({ x: fromX, y: fromY }, { x: targetX, y: targetY });
    if (resolved.length >= 2) {
      return resolved;
    }
  }
  return [
    { x: fromX, y: fromY },
    { x: targetX, y: targetY },
  ];
}

export function computeMoveDurationMs(
  fromX: number,
  fromY: number,
  targetX: number,
  targetY: number,
  pathLength?: number,
): number {
  const dist =
    pathLength !== undefined && Number.isFinite(pathLength)
      ? pathLength
      : Math.hypot(targetX - fromX, targetY - fromY);
  if (dist < 0.008) {
    return 0;
  }
  // Unhurried, realistic medieval walking pace (~0.057 map units/sec, steady across long journeys).
  return Math.round(clamp(dist * 17500, 1400, 24000));
}

/**
 * Gentle start/stop walking curve: softly accelerates in the first ~10% and
 * decelerates in the last ~10% while holding a steady, unhurried stride across
 * the middle of the journey (avoiding mid-walk speed surges).
 */
function easeWalkStride(t: number): number {
  const x = clamp(t, 0, 1);
  const cubic = x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  return x * 0.72 + cubic * 0.28;
}

export function getCurrentNpcStep(runtime: NpcRuntimeState): NpcLoopStep {
  return runtime.loop.steps[runtime.stepIndex] ?? runtime.loop.steps[0]!;
}

export function createNpcRuntime(
  loop: CompiledNpcLoop,
  instruction: string,
  currentX: number,
  currentY: number,
  landmarks: ReadonlyArray<ParchmentLandmark>,
  autoPlay = true,
  resolvePath?: NpcPathResolver,
): NpcRuntimeState {
  const firstStep = loop.steps[0]!;
  const resolved = resolveStepTargetPosition(
    firstStep.target,
    0,
    currentX,
    currentY,
    landmarks,
    firstStep.action,
  );
  const waypoints = buildMoveWaypoints(
    currentX,
    currentY,
    resolved.x,
    resolved.y,
    resolvePath,
  );
  const moveDurationMs = computeMoveDurationMs(
    currentX,
    currentY,
    resolved.x,
    resolved.y,
    computeWaypointsLength(waypoints),
  );

  return {
    loop,
    instruction,
    status: autoPlay ? "playing" : "paused",
    stepIndex: 0,
    direction: 1,
    phase: moveDurationMs > 0 ? "moving" : "acting",
    homeX: currentX,
    homeY: currentY,
    fromX: currentX,
    fromY: currentY,
    targetX: resolved.x,
    targetY: resolved.y,
    waypoints,
    moveElapsedMs: 0,
    moveDurationMs,
    stepElapsedMs: 0,
    stepDurationMs: computeStepDurationMs(firstStep.durationTicks),
    resolvedTargetLabel: resolved.resolvedLabel,
    matchedLandmarkId: resolved.matchedLandmarkId,
    activeReaction: undefined,
  };
}

function assignRuntimeTarget(
  runtime: NpcRuntimeState,
  fromX: number,
  fromY: number,
  landmarks: ReadonlyArray<ParchmentLandmark>,
  resolvePath?: NpcPathResolver,
): void {
  const step = getCurrentNpcStep(runtime);
  const resolved = resolveStepTargetPosition(
    step.target,
    runtime.stepIndex,
    runtime.homeX,
    runtime.homeY,
    landmarks,
    step.action,
  );
  const waypoints = buildMoveWaypoints(
    fromX,
    fromY,
    resolved.x,
    resolved.y,
    resolvePath,
  );
  const moveDurationMs = computeMoveDurationMs(
    fromX,
    fromY,
    resolved.x,
    resolved.y,
    computeWaypointsLength(waypoints),
  );

  runtime.fromX = fromX;
  runtime.fromY = fromY;
  runtime.targetX = resolved.x;
  runtime.targetY = resolved.y;
  runtime.waypoints = waypoints;
  runtime.moveElapsedMs = 0;
  runtime.moveDurationMs = moveDurationMs;
  runtime.stepElapsedMs = 0;
  runtime.stepDurationMs = computeStepDurationMs(step.durationTicks);
  runtime.phase = moveDurationMs > 0 ? "moving" : "acting";
  runtime.resolvedTargetLabel = resolved.resolvedLabel;
  runtime.matchedLandmarkId = resolved.matchedLandmarkId;
}

export function retargetNpcRuntime(
  runtime: NpcRuntimeState,
  currentX: number,
  currentY: number,
  landmarks: ReadonlyArray<ParchmentLandmark>,
  resolvePath?: NpcPathResolver,
): void {
  const step = getCurrentNpcStep(runtime);
  const resolved = resolveStepTargetPosition(
    step.target,
    runtime.stepIndex,
    runtime.homeX,
    runtime.homeY,
    landmarks,
    step.action,
  );
  const targetMoved =
    Math.hypot(resolved.x - runtime.targetX, resolved.y - runtime.targetY) > 0.01;
  runtime.resolvedTargetLabel = resolved.resolvedLabel;
  runtime.matchedLandmarkId = resolved.matchedLandmarkId;

  if (targetMoved || (resolvePath && runtime.phase === "moving")) {
    const waypoints = buildMoveWaypoints(
      currentX,
      currentY,
      resolved.x,
      resolved.y,
      resolvePath,
    );
    const moveDurationMs = computeMoveDurationMs(
      currentX,
      currentY,
      resolved.x,
      resolved.y,
      computeWaypointsLength(waypoints),
    );
    runtime.fromX = currentX;
    runtime.fromY = currentY;
    runtime.targetX = resolved.x;
    runtime.targetY = resolved.y;
    runtime.waypoints = waypoints;
    runtime.moveElapsedMs = 0;
    runtime.moveDurationMs = moveDurationMs;
    if (moveDurationMs > 0) {
      runtime.phase = "moving";
    }
  }
}

export function stepNpcToNext(
  runtime: NpcRuntimeState,
  currentX: number,
  currentY: number,
  landmarks: ReadonlyArray<ParchmentLandmark>,
  resolvePath?: NpcPathResolver,
): { completed: boolean; loopWrapped: boolean } {
  const count = runtime.loop.steps.length;
  if (count <= 1) {
    if (runtime.loop.loopMode === "once") {
      runtime.status = "completed";
      return { completed: true, loopWrapped: true };
    }
    assignRuntimeTarget(runtime, currentX, currentY, landmarks, resolvePath);
    return { completed: false, loopWrapped: true };
  }

  let nextIndex = runtime.stepIndex + runtime.direction;
  let loopWrapped = false;
  if (runtime.loop.loopMode === "once") {
    if (nextIndex >= count) {
      runtime.status = "completed";
      runtime.phase = "acting";
      runtime.stepElapsedMs = runtime.stepDurationMs;
      return { completed: true, loopWrapped: true };
    }
  } else if (runtime.loop.loopMode === "ping_pong") {
    if (nextIndex >= count) {
      runtime.direction = -1;
      nextIndex = count - 2;
      loopWrapped = true;
    } else if (nextIndex < 0) {
      runtime.direction = 1;
      nextIndex = 1;
      loopWrapped = true;
    }
  } else {
    // "repeat"
    if (nextIndex >= count) {
      loopWrapped = true;
    }
    nextIndex = ((nextIndex % count) + count) % count;
  }

  runtime.stepIndex = nextIndex;
  assignRuntimeTarget(runtime, currentX, currentY, landmarks, resolvePath);
  return { completed: false, loopWrapped };
}

export function restartNpcRuntime(
  runtime: NpcRuntimeState,
  currentX: number,
  currentY: number,
  landmarks: ReadonlyArray<ParchmentLandmark>,
  resolvePath?: NpcPathResolver,
): void {
  runtime.stepIndex = 0;
  runtime.direction = 1;
  runtime.status = "playing";
  runtime.activeReaction = undefined;
  assignRuntimeTarget(runtime, currentX, currentY, landmarks, resolvePath);
}

export function triggerNpcReaction(
  runtime: NpcRuntimeState,
  reactionIndex: number,
  durationMs = 3200,
): NpcLoopReaction | undefined {
  const reaction = runtime.loop.reactions[reactionIndex];
  if (!reaction) {
    return undefined;
  }
  runtime.activeReaction = {
    trigger: reaction.trigger,
    response: reaction.response,
    priority: reaction.priority,
    remainingMs: Math.max(600, durationMs),
  };
  return reaction;
}

export interface AdvanceNpcRuntimeOptions {
  /** When true, the NPC is starving (out of food) and stands still without progressing productive steps. */
  isHungry?: boolean;
  /** Optional road-following path resolver for smooth road travel between structures. */
  resolvePath?: NpcPathResolver;
}

export function advanceNpcRuntime(
  runtime: NpcRuntimeState,
  dtMs: number,
  currentX: number,
  currentY: number,
  landmarks: ReadonlyArray<ParchmentLandmark>,
  options?: AdvanceNpcRuntimeOptions,
): NpcAdvanceResult {
  const safeDt = Math.max(0, Math.min(dtMs, 500));
  let stepChanged = false;
  let statusChanged = false;
  let reactionChanged = false;

  // Out-of-food hunger state: NPC stands still (or remains at their current home/spot)
  // rather than continuing normal productive loop progression while starving.
  if (options?.isHungry) {
    return {
      x: currentX,
      y: currentY,
      stepChanged: false,
      statusChanged: false,
      reactionChanged: false,
    };
  }

  if (runtime.activeReaction) {
    runtime.activeReaction.remainingMs -= safeDt;
    if (runtime.activeReaction.remainingMs <= 0) {
      runtime.activeReaction = undefined;
      reactionChanged = true;
    } else {
      return {
        x: currentX,
        y: currentY,
        stepChanged: false,
        statusChanged: false,
        reactionChanged: false,
      };
    }
  }

  if (runtime.status !== "playing") {
    return {
      x: currentX,
      y: currentY,
      stepChanged,
      statusChanged,
      reactionChanged,
    };
  }

  if (runtime.phase === "moving") {
    runtime.moveElapsedMs += safeDt;
    if (runtime.moveDurationMs <= 0 || runtime.moveElapsedMs >= runtime.moveDurationMs) {
      runtime.phase = "acting";
      runtime.moveElapsedMs = runtime.moveDurationMs;
      runtime.stepElapsedMs = 0;
      return {
        x: runtime.targetX,
        y: runtime.targetY,
        stepChanged: true,
        statusChanged,
        reactionChanged,
      };
    }

    const eased = easeWalkStride(runtime.moveElapsedMs / runtime.moveDurationMs);
    if (runtime.waypoints.length >= 2) {
      const pt = sampleWaypoints(runtime.waypoints, eased);
      return {
        x: pt.x,
        y: pt.y,
        stepChanged,
        statusChanged,
        reactionChanged,
      };
    }
    return {
      x: runtime.fromX + (runtime.targetX - runtime.fromX) * eased,
      y: runtime.fromY + (runtime.targetY - runtime.fromY) * eased,
      stepChanged,
      statusChanged,
      reactionChanged,
    };
  }

  // Acting phase
  runtime.stepElapsedMs += safeDt;
  let completedStep:
    | {
        step: NpcLoopStep;
        matchedLandmarkId: string | undefined;
        loopCompleted?: boolean;
      }
    | undefined;
  if (runtime.stepElapsedMs >= runtime.stepDurationMs) {
    const finishedStep = getCurrentNpcStep(runtime);
    const finishedLandmarkId = runtime.matchedLandmarkId;
    const prevStatus = runtime.status;
    // Preserve the NPC's real current position when transitioning to the next step so
    // it never teleports to the new destination for a single frame before walking there.
    const stayX = runtime.targetX;
    const stayY = runtime.targetY;
    const { loopWrapped } = stepNpcToNext(
      runtime,
      stayX,
      stayY,
      landmarks,
      options?.resolvePath,
    );
    completedStep = {
      step: finishedStep,
      matchedLandmarkId: finishedLandmarkId,
      ...(loopWrapped ? { loopCompleted: true } : {}),
    };
    stepChanged = true;
    statusChanged = runtime.status !== prevStatus;
    return {
      x: stayX,
      y: stayY,
      stepChanged,
      statusChanged,
      reactionChanged,
      completedStep,
    };
  }

  return {
    x: runtime.targetX,
    y: runtime.targetY,
    stepChanged,
    statusChanged,
    reactionChanged,
    ...(completedStep !== undefined ? { completedStep } : {}),
  };
}

/**
 * Updates a single rung of an NPC's live behavior loop without resetting
 * unrelated steps or interrupting movement unless the currently active step changed.
 */
export function updateNpcLoopStep(
  runtime: NpcRuntimeState,
  stepIndex: number,
  updatedStep: NpcLoopStep,
  currentX: number,
  currentY: number,
  landmarks: ReadonlyArray<ParchmentLandmark>,
  resolvePath?: NpcPathResolver,
): boolean {
  if (stepIndex < 0 || stepIndex >= runtime.loop.steps.length) {
    return false;
  }
  const existing = runtime.loop.steps[stepIndex]!;
  const nextStep: NpcLoopStep = {
    ...updatedStep,
    id: updatedStep.id || existing.id || `step_${stepIndex + 1}`,
    order: stepIndex + 1,
  };
  const nextSteps = runtime.loop.steps.slice();
  nextSteps[stepIndex] = nextStep;
  runtime.loop = {
    ...runtime.loop,
    steps: nextSteps,
  };

  if (stepIndex === runtime.stepIndex) {
    assignRuntimeTarget(runtime, currentX, currentY, landmarks, resolvePath);
  }
  return true;
}

/**
 * Appends a single step to the NPC's live behavior ladder without disrupting
 * the currently running step.
 */
export function addNpcLoopStep(
  runtime: NpcRuntimeState,
  newStep: NpcLoopStep,
): number {
  const nextIndex = runtime.loop.steps.length;
  const step: NpcLoopStep = {
    ...newStep,
    id: newStep.id || `step_${nextIndex + 1}`,
    order: nextIndex + 1,
  };
  runtime.loop = {
    ...runtime.loop,
    steps: [...runtime.loop.steps, step],
  };
  return nextIndex;
}

/**
 * Removes a single step from the NPC's live behavior ladder (always keeping
 * at least 1 step) without resetting unrelated steps.
 */
export function removeNpcLoopStep(
  runtime: NpcRuntimeState,
  stepIndex: number,
  currentX: number,
  currentY: number,
  landmarks: ReadonlyArray<ParchmentLandmark>,
  resolvePath?: NpcPathResolver,
): boolean {
  if (
    runtime.loop.steps.length <= 1 ||
    stepIndex < 0 ||
    stepIndex >= runtime.loop.steps.length
  ) {
    return false;
  }
  const nextSteps = runtime.loop.steps
    .filter((_, idx) => idx !== stepIndex)
    .map((step, idx) => ({ ...step, order: idx + 1 }));

  runtime.loop = {
    ...runtime.loop,
    steps: nextSteps,
  };

  if (stepIndex < runtime.stepIndex) {
    runtime.stepIndex -= 1;
  } else if (stepIndex === runtime.stepIndex) {
    runtime.stepIndex = Math.min(runtime.stepIndex, nextSteps.length - 1);
    assignRuntimeTarget(runtime, currentX, currentY, landmarks, resolvePath);
  }
  return true;
}

function inferActionFromEditText(
  editText: string,
  fallback: NpcActionType,
): NpcActionType {
  const lower = editText.toLowerCase();
  if (/\b(stay|wait|linger|watch|admire|sit|pause)\b/.test(lower)) return "wait";
  if (/\b(rest|sleep|nap|relax|lounge)\b/.test(lower)) return "rest";
  if (/\b(patrol|march|roam|walk around|circle)\b/.test(lower)) return "patrol";
  if (/\b(guard|watch over|protect|stand guard)\b/.test(lower)) return "guard";
  if (/\b(trade|sell|buy|barter|haggle|serve)\b/.test(lower)) return "trade";
  if (/\b(craft|forge|bake|brew|hammer|repair|build|cook)\b/.test(lower)) return "craft";
  if (/\b(gather|fetch|collect|pick|harvest|haul)\b/.test(lower)) return "gather";
  if (/\b(joke|sing|juggle|chat|greet|talk|play|entertain|visit)\b/.test(lower))
    return "interact";
  if (/\b(go to|walk to|head to|move to|travel to)\b/.test(lower)) return "move_to";
  return fallback;
}

function inferTargetFromEditText(editText: string, fallbackTarget: string): string {
  const prepMatch =
    /\b(?:at|in|by|near|to|outside|inside|around|behind|beside)\s+(?:the\s+)?([^,.!?]+)/i.exec(
      editText,
    );
  if (prepMatch?.[1]?.trim()) {
    return prepMatch[1].trim();
  }
  return fallbackTarget || "Town Square";
}

/**
 * Deterministic fallback single-step normalizer used when Gemini is offline or unavailable.
 */
export function formatCompactStepSummary(
  step: Pick<NpcLoopStep, "action" | "target" | "summary">,
  maxChars = 34,
): string {
  const cleaned = step.summary
    .trim()
    .replace(/\s+/g, " ")
    .replace(/[.!]+$/, "");
  if (!cleaned) {
    return `${step.action.replace("_", " ")} @ ${step.target}`;
  }
  if (cleaned.length <= maxChars) {
    return cleaned;
  }
  const sliced = cleaned.slice(0, Math.max(12, maxChars - 1));
  const lastSpace = sliced.lastIndexOf(" ");
  const cut = lastSpace >= Math.floor(maxChars * 0.55) ? sliced.slice(0, lastSpace) : sliced;
  return `${cut.trimEnd()}…`;
}

export function buildFallbackNormalizedStep(
  request: NormalizeNpcStepRequest,
): NpcLoopStep {
  const stepIndex = Math.max(0, Math.round(request.stepIndex || 0));
  const current = request.currentStep;
  const editText = request.editText?.trim() ?? "";

  const action: NpcActionType =
    request.presetAction ??
    (editText
      ? inferActionFromEditText(editText, current?.action ?? "interact")
      : (current?.action ?? "interact"));

  const target =
    request.presetTarget?.trim() ||
    (editText
      ? inferTargetFromEditText(editText, current?.target ?? "Town Square")
      : (current?.target ?? "Town Square"));

  const summary = editText
    ? editText.charAt(0).toUpperCase() + editText.slice(1)
    : `${action.replace("_", " ")} at ${target}`;

  const entersInterior = !isOutdoorStepText(`${target} ${summary}`) &&
    action !== "patrol" &&
    action !== "guard";

  return {
    id: current?.id || `step_${stepIndex + 1}`,
    order: stepIndex + 1,
    action,
    target,
    summary,
    durationTicks: current?.durationTicks ?? 7,
    entersInterior,
  };
}

const ROLE_DEPTH_WEIGHT: Readonly<Record<"map" | "structure" | "npc", number>> = {
  map: 0,
  structure: 1,
  npc: 2,
};

/**
 * Detects pairwise bounding-box overlaps among visible placed structures/NPCs
 * and returns each overlapping pair with the frontmost item ID determined by
 * Cartographer's render z-order (`map < structure < npc`, then `order` ascending).
 */
export function detectOverlappingFrontItems(
  boxes: ReadonlyArray<OverlapItemBox>,
): OverlapPairHit[] {
  const active = boxes
    .filter(
      (box) =>
        box.visible !== false &&
        box.role !== "map" &&
        box.width > 0 &&
        box.height > 0,
    )
    .sort((a, b) => {
      const roleDiff = ROLE_DEPTH_WEIGHT[a.role] - ROLE_DEPTH_WEIGHT[b.role];
      if (roleDiff !== 0) {
        return roleDiff;
      }
      return a.order - b.order;
    });

  const hits: OverlapPairHit[] = [];
  for (let i = 0; i < active.length; i += 1) {
    const back = active[i]!;
    // Slightly inset each box by 10% so visual ink figures must meaningfully overlap.
    const bx1 = back.x + back.width * 0.1;
    const by1 = back.y + back.height * 0.1;
    const bx2 = back.x + back.width * 0.9;
    const by2 = back.y + back.height * 0.9;

    for (let j = i + 1; j < active.length; j += 1) {
      const front = active[j]!;
      const fx1 = front.x + front.width * 0.1;
      const fy1 = front.y + front.height * 0.1;
      const fx2 = front.x + front.width * 0.9;
      const fy2 = front.y + front.height * 0.9;

      if (bx1 < fx2 && bx2 > fx1 && by1 < fy2 && by2 > fy1) {
        hits.push({
          pairKey: `${back.id}|${front.id}`,
          backId: back.id,
          frontId: front.id,
        });
      }
    }
  }
  return hits;
}
