export type ActiveInkPenPhase = "idle" | "traveling" | "drawing" | "returning";

export interface PenPoint {
  x: number;
  y: number;
}

export interface PenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ActiveInkPenState {
  phase: ActiveInkPenPhase;
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
  targetRect: PenRect | undefined;
  fromX: number;
  fromY: number;
  fromRotationDeg: number;
  fromScale: number;
  phaseElapsedMs: number;
  phaseDurationMs: number;
  drawElapsedMs: number;
  returnRequested: boolean;
  minDrawSweepMs: number;
}

export interface PenPose {
  x: number;
  y: number;
  rotationDeg: number;
  scale: number;
}

const DEFAULT_MIN_DRAW_SWEEP_MS = 340;
const PEN_NIB_OFFSET_X = 12;
const PEN_NIB_OFFSET_Y = -12;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function easeInOutCubic(t: number): number {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function computeTravelDurationMs(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
): number {
  const dist = Math.hypot(toX - fromX, toY - fromY);
  return Math.round(clamp(280 + dist * 0.32, 300, 540));
}

/**
 * Computes the continuous calligraphic painting pose (center X/Y, tilt, scale)
 * for the active ink pen sweeping inside `rect`.
 * Using `drawElapsedMs = 0` yields the exact entry pose that the `traveling`
 * phase targets, guaranteeing C0 positional continuity with zero 1-frame snap.
 */
export function computePenSweepPose(rect: PenRect, drawElapsedMs: number): PenPose {
  const t = Math.max(0, drawElapsedMs) / 1000;
  const cx = rect.left + rect.width * 0.5;
  const cy = rect.top + rect.height * 0.5;
  const rx = Math.max(10, Math.min(rect.width * 0.3, 140));
  const ry = Math.max(10, Math.min(rect.height * 0.26, 120));

  const nibX =
    cx +
    Math.sin(t * 2.55) * rx * 0.92 +
    Math.cos(t * 5.1) * rx * 0.14;
  const nibY =
    cy +
    Math.sin(t * 1.65 - Math.PI * 0.25) * ry * 0.84 +
    Math.sin(t * 4.2) * ry * 0.15;

  const rotationDeg = -10 + Math.cos(t * 2.55) * 9 + Math.sin(t * 5.1) * 3;
  const scale = 1.14 + Math.sin(t * 3.8) * 0.04;

  return {
    x: nibX + PEN_NIB_OFFSET_X,
    y: nibY + PEN_NIB_OFFSET_Y,
    rotationDeg,
    scale,
  };
}

export function createInitialInkPenState(home: PenPoint = { x: 0, y: 0 }): ActiveInkPenState {
  return {
    phase: "idle",
    x: home.x,
    y: home.y,
    rotationDeg: 0,
    scale: 1,
    targetRect: undefined,
    fromX: home.x,
    fromY: home.y,
    fromRotationDeg: 0,
    fromScale: 1,
    phaseElapsedMs: 0,
    phaseDurationMs: 0,
    drawElapsedMs: 0,
    returnRequested: false,
    minDrawSweepMs: DEFAULT_MIN_DRAW_SWEEP_MS,
  };
}

/**
 * Transitions the pen state machine from `idle` into `traveling` toward `targetRect`.
 * Returns `false` if the pen is already busy (preventing overlapping drawings by design).
 */
export function beginInkPenTravel(
  state: ActiveInkPenState,
  home: PenPoint,
  targetRect: PenRect,
  minDrawSweepMs = DEFAULT_MIN_DRAW_SWEEP_MS,
): boolean {
  if (state.phase !== "idle") {
    return false;
  }
  const entry = computePenSweepPose(targetRect, 0);
  state.phase = "traveling";
  state.x = home.x;
  state.y = home.y;
  state.rotationDeg = 0;
  state.scale = 1;
  state.fromX = home.x;
  state.fromY = home.y;
  state.fromRotationDeg = 0;
  state.fromScale = 1;
  state.targetRect = { ...targetRect };
  state.phaseElapsedMs = 0;
  state.phaseDurationMs = computeTravelDurationMs(home.x, home.y, entry.x, entry.y);
  state.drawElapsedMs = 0;
  state.returnRequested = false;
  state.minDrawSweepMs = Math.max(0, minDrawSweepMs);
  return true;
}

/**
 * Signals that generation completed (or failed) so the pen eases smoothly back
 * to its dock home from its exact current coordinates with zero snap.
 */
export function requestInkPenReturn(
  state: ActiveInkPenState,
  home: PenPoint,
  immediateReturn = false,
): void {
  if (state.phase === "idle" || state.phase === "returning") {
    return;
  }
  state.returnRequested = true;
  if (
    immediateReturn ||
    (state.phase === "drawing" && state.drawElapsedMs >= state.minDrawSweepMs)
  ) {
    startReturnFromCurrentPose(state, home);
  }
}

function startReturnFromCurrentPose(
  state: ActiveInkPenState,
  home: PenPoint,
): void {
  state.phase = "returning";
  state.fromX = state.x;
  state.fromY = state.y;
  state.fromRotationDeg = state.rotationDeg;
  state.fromScale = state.scale;
  state.phaseElapsedMs = 0;
  state.phaseDurationMs = computeTravelDurationMs(state.x, state.y, home.x, home.y);
}

/**
 * Advances the active ink pen state machine by `dtMs` using smooth cubic easing
 * and continuous sweep kinematics. Guarantees zero single-frame teleport glitches
 * across idle -> traveling -> drawing -> returning -> idle.
 */
export function stepInkPenState(
  state: ActiveInkPenState,
  dtMs: number,
  home: PenPoint,
): { phaseChanged: boolean; arrivedIdle: boolean } {
  if (state.phase === "idle") {
    state.x = home.x;
    state.y = home.y;
    state.rotationDeg = 0;
    state.scale = 1;
    return { phaseChanged: false, arrivedIdle: false };
  }

  const safeDt = Math.max(0, Math.min(dtMs, 64));
  const prevPhase = state.phase;

  if (state.phase === "traveling") {
    const rect = state.targetRect;
    if (!rect) {
      startReturnFromCurrentPose(state, home);
      return { phaseChanged: true, arrivedIdle: false };
    }
    const entry = computePenSweepPose(rect, 0);
    state.phaseElapsedMs += safeDt;
    const progress =
      state.phaseDurationMs > 0
        ? clamp(state.phaseElapsedMs / state.phaseDurationMs, 0, 1)
        : 1;
    const eased = easeInOutCubic(progress);

    // Subtle upward calligraphic arc during flight so the pen glides gracefully across the parchment.
    const arcLift = Math.sin(progress * Math.PI) * 26;
    state.x = state.fromX + (entry.x - state.fromX) * eased;
    state.y = state.fromY + (entry.y - state.fromY) * eased - arcLift;
    state.rotationDeg =
      state.fromRotationDeg + (entry.rotationDeg - state.fromRotationDeg) * eased;
    state.scale = state.fromScale + (entry.scale - state.fromScale) * eased;

    if (progress >= 1) {
      state.phase = "drawing";
      state.phaseElapsedMs = 0;
      state.drawElapsedMs = 0;
      state.x = entry.x;
      state.y = entry.y;
      state.rotationDeg = entry.rotationDeg;
      state.scale = entry.scale;
    }
    return { phaseChanged: state.phase !== prevPhase, arrivedIdle: false };
  }

  if (state.phase === "drawing") {
    const rect = state.targetRect;
    if (!rect) {
      startReturnFromCurrentPose(state, home);
      return { phaseChanged: true, arrivedIdle: false };
    }
    state.drawElapsedMs += safeDt;
    const pose = computePenSweepPose(rect, state.drawElapsedMs);
    state.x = pose.x;
    state.y = pose.y;
    state.rotationDeg = pose.rotationDeg;
    state.scale = pose.scale;

    if (state.returnRequested && state.drawElapsedMs >= state.minDrawSweepMs) {
      startReturnFromCurrentPose(state, home);
      return { phaseChanged: true, arrivedIdle: false };
    }
    return { phaseChanged: false, arrivedIdle: false };
  }

  // Returning phase: interpolate smoothly from current pose back to live dock home.
  state.phaseElapsedMs += safeDt;
  const progress =
    state.phaseDurationMs > 0
      ? clamp(state.phaseElapsedMs / state.phaseDurationMs, 0, 1)
      : 1;
  const eased = easeInOutCubic(progress);
  const arcLift = Math.sin(progress * Math.PI) * 20;

  state.x = state.fromX + (home.x - state.fromX) * eased;
  state.y = state.fromY + (home.y - state.fromY) * eased - arcLift;
  state.rotationDeg = state.fromRotationDeg * (1 - eased);
  state.scale = state.fromScale + (1 - state.fromScale) * eased;

  if (progress >= 1) {
    state.phase = "idle";
    state.x = home.x;
    state.y = home.y;
    state.rotationDeg = 0;
    state.scale = 1;
    state.targetRect = undefined;
    state.phaseElapsedMs = 0;
    state.phaseDurationMs = 0;
    state.drawElapsedMs = 0;
    state.returnRequested = false;
    return { phaseChanged: true, arrivedIdle: true };
  }

  return { phaseChanged: false, arrivedIdle: false };
}

export interface ActiveInkPenControllerOptions {
  hostLayer: HTMLElement;
  stageElement: HTMLElement;
  getHomeAnchorElement: () => HTMLElement | null;
  createPenIcon: (size: number) => HTMLElement;
  onStateChange?: (isBusy: boolean, phase: ActiveInkPenPhase) => void;
}

export interface ActiveInkPenController {
  isBusy(): boolean;
  getPhase(): ActiveInkPenPhase;
  getState(): Readonly<ActiveInkPenState>;
  start(targetRect: PenRect, minDrawSweepMs?: number): boolean;
  updateTargetRect(targetRect: PenRect): void;
  finish(options?: { immediateReturn?: boolean }): void;
  resetImmediate(): void;
  destroy(): void;
}

const PEN_VISUAL_SIZE = 44;

export function createActiveInkPenController(
  options: ActiveInkPenControllerOptions,
): ActiveInkPenController {
  const {
    hostLayer,
    stageElement,
    getHomeAnchorElement,
    createPenIcon,
    onStateChange,
  } = options;

  const root = document.createElement("div");
  root.id = "parchment-active-pen";
  root.className = "parchment-active-pen";
  root.setAttribute("aria-hidden", "true");
  root.hidden = true;
  root.dataset["phase"] = "idle";

  const iconEl = createPenIcon(PEN_VISUAL_SIZE);
  iconEl.classList.add("parchment-active-pen-icon");
  const nibPulse = document.createElement("span");
  nibPulse.className = "parchment-active-pen-nib";
  root.append(iconEl, nibPulse);
  hostLayer.appendChild(root);

  const measureHomeInStage = (): PenPoint => {
    const stageRect = stageElement.getBoundingClientRect();
    const anchor = getHomeAnchorElement();
    if (anchor) {
      const r = anchor.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        return {
          x: r.left + r.width * 0.5 - stageRect.left,
          y: r.top + r.height * 0.5 - stageRect.top,
        };
      }
    }
    return {
      x: Math.max(40, stageRect.width * 0.5),
      y: Math.max(40, stageRect.height - 40),
    };
  };

  const state = createInitialInkPenState(measureHomeInStage());
  let rafId: number | undefined;
  let lastTs: number | undefined;

  const applyTransform = (): void => {
    const half = PEN_VISUAL_SIZE * 0.5;
    const tx = state.x - half;
    const ty = state.y - half;
    root.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${state.rotationDeg.toFixed(2)}deg) scale(${state.scale.toFixed(3)})`;
    if (root.dataset["phase"] !== state.phase) {
      root.dataset["phase"] = state.phase;
    }
    const shouldHide = state.phase === "idle";
    if (root.hidden !== shouldHide) {
      root.hidden = shouldHide;
    }
  };

  const notify = (): void => {
    onStateChange?.(state.phase !== "idle", state.phase);
  };

  const stopLoop = (): void => {
    if (rafId !== undefined) {
      window.cancelAnimationFrame(rafId);
      rafId = undefined;
    }
    lastTs = undefined;
  };

  const tick = (now: number): void => {
    rafId = undefined;
    const dtMs = lastTs !== undefined ? Math.min(64, Math.max(0, now - lastTs)) : 16;
    lastTs = now;

    const home = measureHomeInStage();
    const { phaseChanged, arrivedIdle } = stepInkPenState(state, dtMs, home);
    applyTransform();

    if (phaseChanged) {
      notify();
    }

    if (!arrivedIdle && state.phase !== "idle") {
      rafId = window.requestAnimationFrame(tick);
    } else {
      lastTs = undefined;
    }
  };

  const ensureLoop = (): void => {
    if (rafId !== undefined || state.phase === "idle") {
      return;
    }
    lastTs = undefined;
    rafId = window.requestAnimationFrame(tick);
  };

  const start = (
    targetRect: PenRect,
    minDrawSweepMs = DEFAULT_MIN_DRAW_SWEEP_MS,
  ): boolean => {
    const home = measureHomeInStage();
    const started = beginInkPenTravel(state, home, targetRect, minDrawSweepMs);
    if (!started) {
      return false;
    }
    applyTransform();
    notify();
    ensureLoop();
    return true;
  };

  const updateTargetRect = (targetRect: PenRect): void => {
    if (state.phase === "idle") {
      return;
    }
    state.targetRect = { ...targetRect };
  };

  const finish = (finishOptions?: { immediateReturn?: boolean }): void => {
    if (state.phase === "idle") {
      return;
    }
    const home = measureHomeInStage();
    const prevPhase = state.phase;
    requestInkPenReturn(state, home, Boolean(finishOptions?.immediateReturn));
    applyTransform();
    if (state.phase !== prevPhase) {
      notify();
    }
    ensureLoop();
  };

  const resetImmediate = (): void => {
    stopLoop();
    const home = measureHomeInStage();
    const wasBusy = state.phase !== "idle";
    Object.assign(state, createInitialInkPenState(home));
    applyTransform();
    if (wasBusy) {
      notify();
    }
  };

  const destroy = (): void => {
    stopLoop();
    root.remove();
  };

  return {
    isBusy: () => state.phase !== "idle",
    getPhase: () => state.phase,
    getState: () => state,
    start,
    updateTargetRect,
    finish,
    resetImmediate,
    destroy,
  };
}
