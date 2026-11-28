import type { CompiledNpcLoop, NpcLoopReaction, NpcLoopStep } from "./apiTypes";

export interface ParchmentLandmark {
  id: string;
  subject: string;
  label: string;
  role: "map" | "structure" | "npc";
  centerX: number;
  centerY: number;
}

export type NpcLoopStatus = "playing" | "paused" | "completed";
export type NpcLoopPhase = "moving" | "acting";

export interface NpcReactionState {
  trigger: string;
  response: string;
  priority: "low" | "normal" | "high";
  remainingMs: number;
}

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
  blacksmith: ["smithy", "forge", "anvil", "armory", "farrier"],
  market: ["stall", "square", "bazaar", "plaza", "merchant", "shop", "bakery"],
  well: ["fountain", "cistern", "water", "pump"],
  gate: ["arch", "entrance", "wall", "watchtower", "rampart", "post"],
  lane: ["road", "street", "alley", "path", "bridge", "cobblestone"],
  dock: ["harbor", "pier", "wharf", "quay", "river", "bank"],
};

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
  const names = landmarks
    .filter((item) => item.role === "structure" || item.role === "map")
    .map((item) => item.subject.trim() || item.label.trim())
    .filter(Boolean);

  if (names.length === 0) {
    return undefined;
  }
  const unique = Array.from(new Set(names));
  return `Drawn landmarks on parchment: ${unique.join(", ")}`;
}

export function resolveStepTargetPosition(
  targetName: string,
  stepIndex: number,
  homeX: number,
  homeY: number,
  landmarks: ReadonlyArray<ParchmentLandmark>,
): {
  x: number;
  y: number;
  resolvedLabel: string;
  matchedLandmarkId: string | undefined;
} {
  const structures = landmarks.filter((item) => item.role === "structure");
  const maps = landmarks.filter((item) => item.role === "map");

  let bestLandmark: ParchmentLandmark | undefined;
  let bestScore = 0;

  for (const structure of structures) {
    const score = scoreLandmarkMatch(targetName, structure);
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
    // Stand slightly beside the structure's lower doorway area so both stay legible.
    const angleHash = hashString(`${bestLandmark.id}:${stepIndex}`) % 360;
    const radians = (angleHash * Math.PI) / 180;
    const offsetX = Math.cos(radians) * 0.045;
    const offsetY = 0.045 + Math.sin(radians) * 0.025;
    return {
      x: clamp(bestLandmark.centerX + offsetX, 0.08, 0.92),
      y: clamp(bestLandmark.centerY + offsetY, 0.14, 0.86),
      resolvedLabel: bestLandmark.label,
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

export function computeMoveDurationMs(
  fromX: number,
  fromY: number,
  targetX: number,
  targetY: number,
): number {
  const dist = Math.hypot(targetX - fromX, targetY - fromY);
  if (dist < 0.008) {
    return 0;
  }
  return Math.round(clamp(dist * 5200, 650, 2600));
}

function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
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
): NpcRuntimeState {
  const firstStep = loop.steps[0]!;
  const resolved = resolveStepTargetPosition(
    firstStep.target,
    0,
    currentX,
    currentY,
    landmarks,
  );
  const moveDurationMs = computeMoveDurationMs(
    currentX,
    currentY,
    resolved.x,
    resolved.y,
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
): void {
  const step = getCurrentNpcStep(runtime);
  const resolved = resolveStepTargetPosition(
    step.target,
    runtime.stepIndex,
    runtime.homeX,
    runtime.homeY,
    landmarks,
  );
  const moveDurationMs = computeMoveDurationMs(fromX, fromY, resolved.x, resolved.y);

  runtime.fromX = fromX;
  runtime.fromY = fromY;
  runtime.targetX = resolved.x;
  runtime.targetY = resolved.y;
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
): void {
  const step = getCurrentNpcStep(runtime);
  const resolved = resolveStepTargetPosition(
    step.target,
    runtime.stepIndex,
    runtime.homeX,
    runtime.homeY,
    landmarks,
  );
  const targetMoved =
    Math.hypot(resolved.x - runtime.targetX, resolved.y - runtime.targetY) > 0.01;
  runtime.resolvedTargetLabel = resolved.resolvedLabel;
  runtime.matchedLandmarkId = resolved.matchedLandmarkId;

  if (targetMoved) {
    const moveDurationMs = computeMoveDurationMs(
      currentX,
      currentY,
      resolved.x,
      resolved.y,
    );
    runtime.fromX = currentX;
    runtime.fromY = currentY;
    runtime.targetX = resolved.x;
    runtime.targetY = resolved.y;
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
): { completed: boolean } {
  const count = runtime.loop.steps.length;
  if (count <= 1) {
    if (runtime.loop.loopMode === "once") {
      runtime.status = "completed";
      return { completed: true };
    }
    assignRuntimeTarget(runtime, currentX, currentY, landmarks);
    return { completed: false };
  }

  let nextIndex = runtime.stepIndex + runtime.direction;
  if (runtime.loop.loopMode === "once") {
    if (nextIndex >= count) {
      runtime.status = "completed";
      runtime.phase = "acting";
      runtime.stepElapsedMs = runtime.stepDurationMs;
      return { completed: true };
    }
  } else if (runtime.loop.loopMode === "ping_pong") {
    if (nextIndex >= count) {
      runtime.direction = -1;
      nextIndex = count - 2;
    } else if (nextIndex < 0) {
      runtime.direction = 1;
      nextIndex = 1;
    }
  } else {
    // "repeat"
    nextIndex = ((nextIndex % count) + count) % count;
  }

  runtime.stepIndex = nextIndex;
  assignRuntimeTarget(runtime, currentX, currentY, landmarks);
  return { completed: false };
}

export function restartNpcRuntime(
  runtime: NpcRuntimeState,
  currentX: number,
  currentY: number,
  landmarks: ReadonlyArray<ParchmentLandmark>,
): void {
  runtime.stepIndex = 0;
  runtime.direction = 1;
  runtime.status = "playing";
  runtime.activeReaction = undefined;
  assignRuntimeTarget(runtime, currentX, currentY, landmarks);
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

export function advanceNpcRuntime(
  runtime: NpcRuntimeState,
  dtMs: number,
  currentX: number,
  currentY: number,
  landmarks: ReadonlyArray<ParchmentLandmark>,
): NpcAdvanceResult {
  const safeDt = Math.max(0, Math.min(dtMs, 500));
  let stepChanged = false;
  let statusChanged = false;
  let reactionChanged = false;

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

    const eased = easeInOutCubic(runtime.moveElapsedMs / runtime.moveDurationMs);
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
    | { step: NpcLoopStep; matchedLandmarkId: string | undefined }
    | undefined;
  if (runtime.stepElapsedMs >= runtime.stepDurationMs) {
    completedStep = {
      step: getCurrentNpcStep(runtime),
      matchedLandmarkId: runtime.matchedLandmarkId,
    };
    const prevStatus = runtime.status;
    stepNpcToNext(runtime, runtime.targetX, runtime.targetY, landmarks);
    stepChanged = true;
    statusChanged = runtime.status !== prevStatus;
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
