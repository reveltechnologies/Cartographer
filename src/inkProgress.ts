/**
 * Gamified "hand-inking" progress bar model for Cartographer.
 *
 * Starts from a 20s baseline (e.g. for the founding Main Building) and continuously
 * adapts to live Espresso API response times: if Espresso finishes with lots of time
 * to spare, subsequent estimates tighten; if Espresso is slower, estimates expand to
 * match current API latency. If artwork is still being completed when the estimate
 * expires, emits charming cartographer mishap extensions (e.g. "Ink spilled! +8s").
 */

export type InkPaintingKind = "structure" | "npc" | "road" | "redraw";

export interface InkOvertimeMishap {
  label: string;
  /** Weight multiplier around the adaptive overtime step (default ~1.0). */
  weight: number;
}

export const INK_OVERTIME_MISHAPS: ReadonlyArray<InkOvertimeMishap> = [
  { label: "Ink spilled!", weight: 1.15 },
  { label: "Dipping quill for fresh ink…", weight: 0.85 },
  { label: "Blotting a wet ink smudge…", weight: 1.0 },
  { label: "Sharpening the feather nib…", weight: 0.85 },
  { label: "Adding finer crosshatching…", weight: 1.0 },
  { label: "Letting dark ink dry…", weight: 0.75 },
  { label: "Steadying lines along the edge…", weight: 0.9 },
];

export const DEFAULT_INK_BASELINE_SEC = 20;

export interface InkTimingCalibrator {
  /** Adaptive baseline duration (seconds) tuned to live Espresso API speed. */
  baselineSec: number;
  /** Number of non-cached completed Espresso generations observed. */
  sampleCount: number;
  /** Most recent non-cached generation duration in seconds (for inspection/debugging). */
  lastActualSec: number | undefined;
}

export interface InkPaintingProgressState {
  startedAtMs: number;
  baseDurationMs: number;
  targetDurationMs: number;
  overtimeCount: number;
  lastMishapIndex: number;
  activeMishapText: string | undefined;
  activeMishapUntilMs: number;
  baseLabel: string;
  /** Baseline used to scale overtime mishap additions proportionally. */
  overtimeUnitSec: number;
  /** Set once the AI artwork is ready so the bar finishes cleanly to 100% without new overtime mishaps. */
  readyToFinish: boolean;
  /** True once actual Espresso API completion latency has been recorded in the calibrator. */
  latencyRecorded: boolean;
}

export interface InkPaintingProgressSnapshot {
  /** Normalized progress in `[0, 1]`. Reaches `1` when `readyToFinish` and countdown ends. */
  progress: number;
  /** Whole remaining seconds (`0` once completed, `>= 1` while still waiting). */
  remainingSeconds: number;
  /** Status or active mishap message to show beneath the bar. */
  noteText: string;
  /** True while a fresh overtime mishap banner is highlighted. */
  isMishapActive: boolean;
  /** True if a new overtime mishap just fired on this tick (for subtle visual pulse). */
  mishapTriggered: boolean;
  /** True once the artwork is ready AND the countdown has reached the end. */
  completed: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function createInkTimingCalibrator(
  initialBaselineSec = DEFAULT_INK_BASELINE_SEC,
): InkTimingCalibrator {
  return {
    baselineSec: clamp(initialBaselineSec, 5, 120),
    sampleCount: 0,
    lastActualSec: undefined,
  };
}

/**
 * Updates the adaptive Espresso latency baseline after a real (non-cached) drawing finishes.
 * Skips instant cache hits (< 1.2s) so cached responses never collapse the live estimate.
 */
export function recordInkPaintingCompletion(
  calibrator: InkTimingCalibrator,
  actualDurationMs: number,
  options?: { cached?: boolean },
): number {
  if (options?.cached) {
    return calibrator.baselineSec;
  }
  const rawSec = actualDurationMs / 1000;
  if (!Number.isFinite(rawSec) || rawSec < 1.2) {
    return calibrator.baselineSec;
  }
  // Add a small 8% cushion so normal finishes land naturally near 90-100%,
  // while occasional slow API spikes trigger the playful overtime mishap.
  const targetSampleSec = clamp(rawSec * 1.08, 4, 120);
  // First sample adapts decisively from the 20s initial guess; later samples smooth with EWMA.
  const alpha = calibrator.sampleCount === 0 ? 0.65 : 0.45;
  calibrator.baselineSec = Number(
    clamp(
      calibrator.baselineSec * (1 - alpha) + targetSampleSec * alpha,
      4,
      120,
    ).toFixed(2),
  );
  calibrator.sampleCount += 1;
  calibrator.lastActualSec = Number(rawSec.toFixed(2));
  return calibrator.baselineSec;
}

/**
 * Computes an estimated painting duration dynamically centered on the live
 * Espresso API calibrator (starting at 20s for the initial Main Building) and
 * modulated gently by drawing footprint size.
 */
export function estimateInkPaintingDurationSec(
  sizeRatio: number,
  kind: InkPaintingKind = "structure",
  calibrator?: Readonly<InkTimingCalibrator>,
  isMainBuilding = false,
): number {
  const baseSec = calibrator?.baselineSec ?? DEFAULT_INK_BASELINE_SEC;
  if (isMainBuilding && (!calibrator || calibrator.sampleCount === 0)) {
    return Math.round(clamp(baseSec, 5, 120));
  }
  const safeRatio = Number.isFinite(sizeRatio) ? Math.max(0, sizeRatio) : 0.08;
  // Center multiplier around 1.0 for average drawings (~0.84x small .. 1.18x grand).
  const norm = clamp((Math.sqrt(safeRatio) - 0.1) / (0.51 - 0.1), 0, 1);
  let sizeMultiplier = 0.84 + norm * 0.34;
  if (kind === "npc") {
    sizeMultiplier = Math.min(sizeMultiplier, 0.96);
  } else if (kind === "road") {
    sizeMultiplier = clamp(0.86 + norm * 0.24, 0.86, 1.1);
  }
  return Math.round(clamp(baseSec * sizeMultiplier, 4, 120));
}

export function createInkPaintingProgress(input: {
  nowMs: number;
  sizeRatio: number;
  kind?: InkPaintingKind;
  baseLabel: string;
  calibrator?: Readonly<InkTimingCalibrator>;
  isMainBuilding?: boolean;
  seed?: number;
}): InkPaintingProgressState {
  const durationSec = estimateInkPaintingDurationSec(
    input.sizeRatio,
    input.kind ?? "structure",
    input.calibrator,
    Boolean(input.isMainBuilding),
  );
  const durationMs = durationSec * 1000;
  const seed = Math.abs(Math.floor(input.seed ?? input.nowMs)) % INK_OVERTIME_MISHAPS.length;
  const overtimeUnitSec = clamp(durationSec * 0.34, 4, 15);
  return {
    startedAtMs: input.nowMs,
    baseDurationMs: durationMs,
    targetDurationMs: durationMs,
    overtimeCount: 0,
    lastMishapIndex: seed - 1,
    activeMishapText: undefined,
    activeMishapUntilMs: 0,
    baseLabel: input.baseLabel,
    overtimeUnitSec,
    readyToFinish: false,
    latencyRecorded: false,
  };
}

/**
 * Advances the painting progress state to `nowMs`.
 * - While `readyToFinish` is false: if elapsed time reaches `targetDurationMs`, triggers a
 *   cartographer mishap extension (e.g. "Ink spilled! +Xs").
 * - Once `readyToFinish` is true (AI finished early): never triggers new mishaps and lets
 *   the bar fill smoothly all the way to 100% until the countdown naturally finishes.
 */
export function stepInkPaintingProgress(
  state: InkPaintingProgressState,
  nowMs: number,
): InkPaintingProgressSnapshot {
  const elapsedMs = Math.max(0, nowMs - state.startedAtMs);
  let mishapTriggered = false;

  if (!state.readyToFinish) {
    // Trigger a charming mishap extension whenever the painting reaches its estimate before completion.
    while (elapsedMs >= state.targetDurationMs - 350) {
      const nextIdx =
        state.overtimeCount === 0
          ? 0 // First overtime reliably showcases the iconic "Ink spilled! +Xs" moment!
          : (state.lastMishapIndex + 1 + (state.overtimeCount % 2)) %
            INK_OVERTIME_MISHAPS.length;
      const mishap = INK_OVERTIME_MISHAPS[nextIdx] ?? INK_OVERTIME_MISHAPS[0]!;
      const extraSeconds = Math.max(
        4,
        Math.min(18, Math.round(state.overtimeUnitSec * mishap.weight)),
      );
      state.lastMishapIndex = nextIdx;
      state.overtimeCount += 1;
      state.targetDurationMs += extraSeconds * 1000;
      state.activeMishapText = `${mishap.label} +${extraSeconds}s`;
      state.activeMishapUntilMs = nowMs + 4200;
      mishapTriggered = true;
    }
  }

  const completed = state.readyToFinish && elapsedMs >= state.targetDurationMs;
  const maxProgress = state.readyToFinish ? 1 : 0.96;
  const rawRatio = clamp(elapsedMs / Math.max(1000, state.targetDurationMs), 0, 1);
  // Subtle artisanal ease so the ink fill feels steady and alive from the very first second.
  const eased = completed
    ? 1
    : Math.min(maxProgress, 0.04 + rawRatio * (maxProgress - 0.04));
  const remainingMs = Math.max(0, state.targetDurationMs - elapsedMs);
  const remainingSeconds = completed
    ? 0
    : Math.max(1, Math.ceil(remainingMs / 1000));
  const isMishapActive =
    !completed &&
    Boolean(state.activeMishapText) &&
    nowMs <= state.activeMishapUntilMs;

  return {
    progress: eased,
    remainingSeconds,
    noteText: isMishapActive && state.activeMishapText
      ? state.activeMishapText
      : state.baseLabel,
    isMishapActive,
    mishapTriggered,
    completed,
  };
}
