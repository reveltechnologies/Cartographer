import type { MapScale } from "./inkStyle";

export interface RectBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ExistingPlacedBox {
  id: string;
  label: string;
  role: "map" | "structure" | "npc";
  rect: RectBox;
}

export type FitValidationErrorCode =
  | "empty_prompt"
  | "too_small"
  | "bad_aspect_ratio"
  | "overlap";

export type FitValidationResult =
  | { valid: true }
  | {
      valid: false;
      code: FitValidationErrorCode;
      message: string;
      overlappingId?: string;
    };

export interface ValidateRegionFitInput {
  rect: RectBox;
  existingBoxes: ReadonlyArray<ExistingPlacedBox>;
  prompt?: string;
  hasReferenceImage?: boolean;
  scale?: MapScale;
  targetRole?: "map" | "structure" | "npc";
}

export const MIN_STRUCTURE_WIDTH_PX = 64;
export const MIN_STRUCTURE_HEIGHT_PX = 64;
export const MIN_LINEAR_MINOR_AXIS_PX = 42;
export const MIN_LINEAR_MAJOR_AXIS_PX = 96;

const STANDARD_MIN_ASPECT = 0.4;
const STANDARD_MAX_ASPECT = 2.5;
const LINEAR_MIN_ASPECT = 0.16;
const LINEAR_MAX_ASPECT = 6.0;
const MAP_MIN_ASPECT = 0.42;
const MAP_MAX_ASPECT = 2.4;

/** Forgiving edge inset (px) so adjacent structures can border each other cleanly. */
const OVERLAP_INSET_PX = 6;

const LINEAR_FEATURE_RE =
  /\b(lane|road|street|alley|path|bridge|wall|rampart|fence|canal|river|stream|brook|aqueduct|promenade|pier|dock|quay)\b/i;

export function isLinearFeaturePrompt(prompt: string | undefined): boolean {
  if (!prompt) {
    return false;
  }
  return LINEAR_FEATURE_RE.test(prompt);
}

export function rectsOverlap(a: RectBox, b: RectBox, inset = OVERLAP_INSET_PX): boolean {
  const aLeft = a.left + inset;
  const aRight = a.left + a.width - inset;
  const aTop = a.top + inset;
  const aBottom = a.top + a.height - inset;

  const bLeft = b.left + inset;
  const bRight = b.left + b.width - inset;
  const bTop = b.top + inset;
  const bBottom = b.top + b.height - inset;

  if (aRight <= aLeft || aBottom <= aTop || bRight <= bLeft || bBottom <= bTop) {
    return false;
  }

  return aLeft < bRight && aRight > bLeft && aTop < bBottom && aBottom > bTop;
}

/**
 * Validates that a player-dragged parchment rectangle is large enough, has a
 * sensible aspect ratio for the requested structure/scale, and does not overlap
 * existing placed structures/NPCs.
 */
export function validateRegionFit(input: ValidateRegionFitInput): FitValidationResult {
  const {
    rect,
    existingBoxes,
    prompt,
    hasReferenceImage = false,
    scale = "town",
    targetRole = "structure",
  } = input;
  const width = Math.max(0, rect.width);
  const height = Math.max(0, rect.height);

  if (prompt !== undefined && prompt.trim().length === 0 && !hasReferenceImage) {
    return {
      valid: false,
      code: "empty_prompt",
      message: "Sketch inside the region or enter what to draw (e.g. tavern, blacksmith, well, lane).",
    };
  }

  const isLinear = isLinearFeaturePrompt(prompt);
  if (isLinear) {
    const minor = Math.min(width, height);
    const major = Math.max(width, height);
    if (minor < MIN_LINEAR_MINOR_AXIS_PX || major < MIN_LINEAR_MAJOR_AXIS_PX) {
      return {
        valid: false,
        code: "too_small",
        message: `Selected lane/path area is too small (${Math.round(width)}×${Math.round(height)}px). Drag at least ${MIN_LINEAR_MAJOR_AXIS_PX}×${MIN_LINEAR_MINOR_AXIS_PX}px.`,
      };
    }
  } else if (width < MIN_STRUCTURE_WIDTH_PX || height < MIN_STRUCTURE_HEIGHT_PX) {
    return {
      valid: false,
      code: "too_small",
      message: `Selected area is too small (${Math.round(width)}×${Math.round(height)}px). Drag at least ${MIN_STRUCTURE_WIDTH_PX}×${MIN_STRUCTURE_HEIGHT_PX}px so ink details fit cleanly.`,
    };
  }

  const aspect = width / Math.max(height, 1);
  let minAspect = STANDARD_MIN_ASPECT;
  let maxAspect = STANDARD_MAX_ASPECT;

  if (isLinear) {
    minAspect = LINEAR_MIN_ASPECT;
    maxAspect = LINEAR_MAX_ASPECT;
  } else if (scale === "region" || scale === "continent" || targetRole === "map") {
    minAspect = MAP_MIN_ASPECT;
    maxAspect = MAP_MAX_ASPECT;
  }

  if (aspect < minAspect || aspect > maxAspect) {
    const shapeHint = aspect > maxAspect ? "too wide and flat" : "too narrow and tall";
    const subjectLabel = prompt?.trim() ? `"${prompt.trim()}"` : `a ${scale} structure`;
    return {
      valid: false,
      code: "bad_aspect_ratio",
      message: `Selected area is ${shapeHint} (${aspect.toFixed(2)}:1) for ${subjectLabel}. Drag a more balanced rectangle (${minAspect}:1 to ${maxAspect}:1).`,
    };
  }

  for (const existing of existingBoxes) {
    // Allow drawing town structures/NPCs on top of an underlying background map sheet.
    if (targetRole !== "map" && existing.role === "map") {
      continue;
    }
    if (rectsOverlap(rect, existing.rect)) {
      return {
        valid: false,
        code: "overlap",
        overlappingId: existing.id,
        message: `Selected area overlaps "${existing.label}". Drag an open space on the parchment or move the existing drawing first.`,
      };
    }
  }

  return { valid: true };
}

/**
 * Fits an SVG of a given intrinsic aspect ratio cleanly inside a target region
 * without stretching or overflowing either axis.
 */
export function fitAspectInsideRect(region: RectBox, aspectRatio: number): RectBox {
  const safeW = Math.max(1, region.width);
  const safeH = Math.max(1, region.height);
  const ratio = Math.max(0.1, Math.min(10, aspectRatio));

  let width: number;
  let height: number;
  if (safeW / safeH > ratio) {
    height = safeH;
    width = height * ratio;
  } else {
    width = safeW;
    height = width / ratio;
  }

  return {
    left: region.left + (safeW - width) * 0.5,
    top: region.top + (safeH - height) * 0.5,
    width,
    height,
  };
}
