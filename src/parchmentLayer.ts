import type {
  ApiErrorPayload,
  ApiResult,
  CategorizeBlueprintRequest,
  CategorizeBlueprintResult,
  CompiledNpcLoop,
  CompileNpcLoopRequest,
  CompileNpcLoopResult,
  DraftNpcRequest,
  DraftNpcResult,
  EspressoDrawResult,
  EvaluateNpcFitRequest,
  EvaluateNpcFitResult,
  EvaluateStructureRedrawRequest,
  EvaluateStructureRedrawResult,
  EvaluateStructureRequest,
  EvaluateStructureResult,
  LocateStructureAnchorsRequest,
  LocateStructureAnchorsResult,
  NormalizeNpcStepRequest,
  NormalizeNpcStepResult,
  NpcActionType,
  NpcFitStructureInput,
  NpcLoopStep,
  RegionCreationCategory,
  StructureAnchors,
  StructureConversionSpec,
  StructureSizeCategory,
} from "./apiTypes";
import {
  createActiveInkPenController,
  type ActiveInkPenPhase,
} from "./activeInkPen";
import {
  buildCategorySummaries,
  CATALOG_ALL_FILTER,
  CATALOG_FAVORITES_FILTER,
  createBlueprintCatalogStore,
  FALLBACK_CATALOG_CATEGORY,
  filterBlueprints,
  isStarterUniqueBlueprint,
  type BlueprintEntry,
  type BlueprintKind,
  type RememberBlueprintInput,
} from "./blueprintCatalog";
import {
  classifyCreationCategory,
  formatStructureLabel,
  MAIN_BUILDING_SUGGESTIONS,
  MAP_SCALES,
  MIN_STRUCTURE_TIER,
  RULER_NPC_SUGGESTIONS,
  TOWN_NPC_PRESETS,
  TOWN_PROMPT_SUGGESTIONS,
  type MapScale,
} from "./inkStyle";
import {
  addNpcLoopStep,
  advanceNpcRuntime,
  buildFallbackNormalizedStep,
  buildMapContextFromLandmarks,
  createNpcRuntime,
  formatCompactStepSummary,
  getCurrentNpcStep,
  getNumberedLandmarkNames,
  removeNpcLoopStep,
  restartNpcRuntime,
  retargetNpcRuntime,
  shouldStepEnterInterior,
  stepNpcToNext,
  triggerNpcReaction,
  updateNpcLoopStep,
  type NpcLoopStatus,
  type NpcRuntimeState,
  type ParchmentLandmark,
} from "./npcLoopEngine";
import {
  applyNpcFoodUpkeep,
  checkHousingCapacity,
  checkPlacementCapacity,
  clampNonNegativeBundle,
  computeFallbackNpcDraft,
  computeFallbackNpcFit,
  computeFallbackStructureEconomy,
  computeFallbackStructureRedraw,
  computePlacementReward,
  createInitialProgressionState,
  defaultStructureAnchors,
  doesStructureConcealInside,
  enforceMainBuildingSpec,
  enforceRulerNpcSpec,
  evaluateMedievalThemeGuardrail,
  evaluateScaleUnlock,
  formatCostShort,
  formatMissingResources,
  formatRewardShort,
  getActiveLimits,
  getFoundingStage,
  grantResources,
  inferRecommendedScale,
  isNonWorkingNpcRole,
  isScaleUnlocked,
  NPC_SPAWN_COST,
  REDRAW_COST,
  refundResources,
  resolveNpcStepEconomy,
  SCALE_RULES,
  spendResources,
  unlockMapScale,
  type FoundingStage,
  type ProgressionState,
  type ResourceBundle,
  type SettlementCounts,
} from "./progressionEngine";
import {
  fitAspectInsideRect,
  rectsOverlap,
  validateRegionFit,
  type ExistingPlacedBox,
  type RectBox,
} from "./regionFit";
import { renderHandInkedFrame } from "./handInkedFrame";
import {
  createRegionSketchPad,
  type RegionSketchPadController,
  type SketchPadSnapshot,
} from "./sketchPad";
import {
  computeRasterTargetDimensions,
  createSvgRasterCache,
  shouldReRasterize,
} from "./svgRasterizer";
import { prepareSvgForParchment, type SanitizedSvg } from "./svgSanitizer";
import {
  createInkIconElement,
  setInkIconSanitizer,
  type InkIconId,
} from "./uiIcons";

export type ParchmentLayerRole = "map" | "structure" | "npc";
export type ParchmentToolMode = "select" | "draw" | "erase";

export interface PlaceSvgInput {
  svg: string;
  label: string;
  subject?: string;
  npcRole?: string;
  role: ParchmentLayerRole;
  scaleLevel?: MapScale;
  tier?: number;
  cacheKey?: string;
  monochromeInk?: boolean;
  regionRect?: RectBox;
  centerX?: number;
  centerY?: number;
  scale?: number;
  loop?: CompiledNpcLoop;
  loopInstruction?: string;
  autoPlayLoop?: boolean;
  cost?: ResourceBundle;
  housingSlots?: number;
  housingCost?: number;
  foodUpkeep?: number;
  visitYield?: ResourceBundle;
  conversion?: StructureConversionSpec;
  workRoles?: string[];
  supportsRest?: boolean;
  sizeCategory?: StructureSizeCategory;
  recommendedScale?: number;
  anchors?: StructureAnchors;
  isMainBuilding?: boolean;
  isRuler?: boolean;
  creationCategory?: RegionCreationCategory;
  drawingPrompt?: string;
  concealsInside?: boolean;
  canWork?: boolean;
  grantsWorkYield?: boolean;
  economySummary?: string;
  regionAreaRatio?: number;
  playInkReveal?: boolean;
  selectAfterPlace?: boolean;
}

export interface ParchmentItemSnapshot {
  id: string;
  subject: string;
  label: string;
  npcRole?: string;
  role: ParchmentLayerRole;
  scaleLevel: MapScale;
  tier: number;
  cacheKey?: string;
  centerX: number;
  centerY: number;
  scale: number;
  intrinsicWidth: number;
  intrinsicHeight: number;
  housingSlots?: number;
  housingCost?: number;
  foodUpkeep?: number;
  isHungry?: boolean;
  visitYield?: ResourceBundle;
  conversion?: StructureConversionSpec;
  supportsRest?: boolean;
  sizeCategory?: StructureSizeCategory;
  recommendedScale?: number;
  anchors?: StructureAnchors;
  isMainBuilding?: boolean;
  isRuler?: boolean;
  concealsInside?: boolean;
  canWork?: boolean;
  grantsWorkYield?: boolean;
  workIssue?: string;
  restIssue?: string;
  insideStructureId?: string;
  economySummary?: string;
  busyAction?: "redraw" | "compile";
  hasLoop?: boolean;
  loopStatus?: NpcLoopStatus;
  loopStepText?: string;
}

export interface GenerateParchmentItemRequest {
  subject: string;
  category?: RegionCreationCategory;
  referenceImage?: string;
  scale: MapScale;
  tier: number;
  role: ParchmentLayerRole;
  bypassCache?: boolean;
}

export type ParchmentItemGenerator = (
  request: GenerateParchmentItemRequest,
) => Promise<ApiResult<EspressoDrawResult>>;

export type ParchmentNpcLoopCompiler = (
  request: CompileNpcLoopRequest,
) => Promise<ApiResult<CompileNpcLoopResult>>;

export type ParchmentStructureEvaluator = (
  request: EvaluateStructureRequest,
) => Promise<ApiResult<EvaluateStructureResult>>;

export type ParchmentStructureRedrawEvaluator = (
  request: EvaluateStructureRedrawRequest,
) => Promise<ApiResult<EvaluateStructureRedrawResult>>;

export type ParchmentNpcFitEvaluator = (
  request: EvaluateNpcFitRequest,
) => Promise<ApiResult<EvaluateNpcFitResult>>;

export type ParchmentNpcDrafter = (
  request: DraftNpcRequest,
) => Promise<ApiResult<DraftNpcResult>>;

export type ParchmentNpcStepNormalizer = (
  request: NormalizeNpcStepRequest,
) => Promise<ApiResult<NormalizeNpcStepResult>>;

export type ParchmentBlueprintCategorizer = (
  request: CategorizeBlueprintRequest,
) => Promise<ApiResult<CategorizeBlueprintResult>>;

export type ParchmentStructureAnchorLocator = (
  request: LocateStructureAnchorsRequest,
) => Promise<ApiResult<LocateStructureAnchorsResult>>;

export interface ProgressionSnapshot {
  resources: ResourceBundle;
  housingUsed: number;
  housingCapacity: number;
  unlockedScales: ReadonlyArray<MapScale>;
  activeScale: MapScale;
  highestScale: MapScale;
  maxStructures: number;
  maxNpcs: number;
  counts: SettlementCounts;
  renown: number;
  stepsCompleted: number;
  sandboxMode: boolean;
}

export type ProgressionChangeListener = (snapshot: ProgressionSnapshot) => void;

export interface SpawnNpcInput {
  name: string;
  npcRole: string;
  appearance?: string;
  instruction?: string;
  compiledLoop?: CompiledNpcLoop;
  autoPlayLoop?: boolean;
  bypassEconomy?: boolean;
}

interface ParchmentItemState {
  id: string;
  subject: string;
  label: string;
  npcRole: string | undefined;
  role: ParchmentLayerRole;
  scaleLevel: MapScale;
  tier: number;
  cacheKey: string | undefined;
  monochromeInk: boolean;
  rawSvg: string;
  sanitized: SanitizedSvg;
  /** Normalized center coordinates (0..1) relative to stage dimensions. */
  centerX: number;
  centerY: number;
  /** Relative scale multiplier around the default or region-fitted base box. */
  scale: number;
  /** Normalized target region box when placed by drag-to-select on parchment. */
  regionBounds: { widthRatio: number; heightRatio: number } | undefined;
  /** Monotonic ordering within the same role (map < structure < npc). */
  order: number;
  cost: ResourceBundle;
  housingSlots: number;
  housingCost: number;
  foodUpkeep: number;
  isHungry: boolean;
  visitYield: ResourceBundle | undefined;
  conversion: StructureConversionSpec | undefined;
  workRoles: string[];
  supportsRest: boolean;
  sizeCategory: StructureSizeCategory | undefined;
  recommendedScale: number | undefined;
  anchors: StructureAnchors | undefined;
  isMainBuilding: boolean;
  isRuler: boolean;
  creationCategory: RegionCreationCategory;
  drawingPrompt: string | undefined;
  concealsInside: boolean;
  canWork: boolean;
  grantsWorkYield: boolean;
  insideStructureId: string | undefined;
  economySummary: string | undefined;
  regionAreaRatio: number;
  busyAction: "redraw" | "compile" | undefined;
  npcRuntime: NpcRuntimeState | undefined;
  fitResult: EvaluateNpcFitResult | undefined;
  fitKey: string;
  badgeElement: HTMLDivElement | undefined;
  statusElement: HTMLDivElement | undefined;
  element: HTMLDivElement;
  imgElement: HTMLImageElement;
  rasterUrl: string | undefined;
  rasterWidth: number;
  rasterHeight: number;
  rasterToken: number;
  lastBoxW: number;
  lastBoxH: number;
  lastBadgeText: string;
  lastBadgeStatus: string;
  lastBadgeHidden: boolean | undefined;
  lastStatusKey: string;
}

interface RegionEditDraft {
  kind: BlueprintKind;
  rect: RectBox;
  mode: "sketch" | "text";
  text: string;
  sketchSnapshot: SketchPadSnapshot | undefined;
  redrawItemId?: string;
  previousReferenceImage?: string;
}

interface PendingPreviewState {
  kind: "structure" | "npc";
  subject: string;
  label: string;
  npcRole: string | undefined;
  role: ParchmentLayerRole;
  scaleLevel: MapScale;
  tier: number;
  cacheKey: string | undefined;
  rawSvg: string;
  sanitized: SanitizedSvg;
  centerX: number;
  centerY: number;
  scale: number;
  regionBounds: { widthRatio: number; heightRatio: number } | undefined;
  regionAreaRatio: number;
  cost: ResourceBundle;
  revisedTotalCost?: ResourceBundle;
  housingSlots: number;
  housingCost: number;
  foodUpkeep: number;
  visitYield: ResourceBundle | undefined;
  conversion?: StructureConversionSpec;
  workRoles?: string[];
  supportsRest?: boolean;
  sizeCategory: StructureSizeCategory | undefined;
  recommendedScale?: number;
  anchors?: StructureAnchors;
  isMainBuilding?: boolean;
  isRuler?: boolean;
  creationCategory?: RegionCreationCategory;
  catalogCategory?: string;
  drawingPrompt?: string;
  regionDraft?: RegionEditDraft;
  sourceBlueprintId?: string;
  redrawTargetId?: string;
  changeSummary?: string;
  concealsInside: boolean;
  canWork: boolean;
  grantsWorkYield: boolean;
  summary: string | undefined;
  source: "gemini" | "fallback";
  loop: CompiledNpcLoop | undefined;
  loopInstruction: string | undefined;
  element: HTMLDivElement;
  imgElement: HTMLImageElement;
  rasterWidth: number;
  rasterHeight: number;
  rasterToken: number;
}

export type ParchmentChangeListener = (
  items: ReadonlyArray<ParchmentItemSnapshot>,
  selectedId: string | null,
) => void;

export interface ParchmentLayerOptions {
  stage: HTMLElement;
  generateItem?: ParchmentItemGenerator;
  compileLoop?: ParchmentNpcLoopCompiler;
  evaluateStructure?: ParchmentStructureEvaluator;
  evaluateStructureRedraw?: ParchmentStructureRedrawEvaluator;
  evaluateNpcFit?: ParchmentNpcFitEvaluator;
  draftNpc?: ParchmentNpcDrafter;
  normalizeStep?: ParchmentNpcStepNormalizer;
  categorizeBlueprint?: ParchmentBlueprintCategorizer;
  locateAnchors?: ParchmentStructureAnchorLocator;
  initialScale?: MapScale;
  onChange?: ParchmentChangeListener;
}

export interface ParchmentLayerController {
  placeSvg(input: PlaceSvgInput): ParchmentItemSnapshot;
  spawnNpc(input: SpawnNpcInput): Promise<ParchmentItemSnapshot | undefined>;
  getBlueprints(kind?: BlueprintKind): ReadonlyArray<BlueprintEntry>;
  toggleCatalog(open?: boolean, kind?: BlueprintKind): void;
  placeBlueprint(id: string): boolean;
  attachNpcLoop(
    id: string,
    loop: CompiledNpcLoop,
    instruction?: string,
    autoPlay?: boolean,
  ): boolean;
  compileLoopForNpc(
    id: string,
    instruction: string,
    npcName?: string,
    npcRole?: string,
  ): Promise<boolean>;
  toggleNpcLoopPlayback(id: string): void;
  stepNpcLoop(id: string): void;
  locateNpc(id: string): boolean;
  triggerReactionForNpc(id: string, reactionIndex: number): void;
  setAllLoopsPlaying(playing: boolean): void;
  getMapContext(): string | undefined;
  getProgression(): ProgressionSnapshot;
  setSandboxMode(enabled: boolean): void;
  grantDevResources(delta?: Partial<ResourceBundle>): void;
  unlockScale(scale: MapScale): boolean;
  subscribeProgression(listener: ProgressionChangeListener): () => void;
  selectItem(id: string | null): void;
  getSelectedId(): string | null;
  getTool(): ParchmentToolMode;
  setTool(tool: ParchmentToolMode): void;
  isPenBusy(): boolean;
  getItems(): ReadonlyArray<ParchmentItemSnapshot>;
  getScale(): MapScale;
  setScale(scale: MapScale): void;
  redrawItem(id: string): Promise<void>;
  removeItem(id: string): boolean;
  setItemRole(id: string, role: ParchmentLayerRole): void;
  scaleItem(id: string, nextScale: number): void;
  bringForward(id: string): void;
  sendBackward(id: string): void;
  clear(): void;
  layout(): void;
  subscribe(listener: ParchmentChangeListener): () => void;
  destroy(): void;
}

type HandleCorner = "nw" | "ne" | "sw" | "se";

const MIN_SCALE = 0.25;
const MAX_SCALE = 3.2;
const MAP_BASE_STAGE_FRACTION = 0.68;
const STRUCTURE_BASE_STAGE_FRACTION = 0.28;
const NPC_BASE_STAGE_FRACTION = 0.16;
const DRAG_SELECT_THRESHOLD_PX = 8;

const ROLE_Z_RANK: Readonly<Record<ParchmentLayerRole, number>> = {
  map: 0,
  structure: 1,
  npc: 2,
};

function setInkTooltip(
  el: HTMLElement,
  text: string,
  pos: "top" | "bottom" | "bottom-left" | "bottom-right" = "top",
): void {
  el.dataset["tooltip"] = text;
  el.dataset["tooltipPos"] = pos;
  el.removeAttribute("title");
}

function hashSeedFromId(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) || 17;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tag = target.tagName;
  return (
    target.isContentEditable ||
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT"
  );
}

function formatApiError(error: ApiErrorPayload): string {
  const parts = [`HTTP ${error.status}`, error.code];
  if (error.retryAfterSeconds !== undefined) {
    parts.push(`wait ${error.retryAfterSeconds}s`);
  }
  return `[${parts.join(" · ")}] ${error.message}`;
}

function defaultRoleForScale(scale: MapScale): ParchmentLayerRole {
  return scale === "region" || scale === "continent" ? "map" : "structure";
}

function roleBadgeText(item: ParchmentItemState): string {
  if (item.role === "map") {
    return "Map";
  }
  if (item.role === "npc") {
    return "NPC";
  }
  const scaleMeta = MAP_SCALES.find((entry) => entry.id === item.scaleLevel);
  return scaleMeta?.label ?? "Town";
}

/**
 * Computes rendered pixel dimensions for a placed SVG while preserving aspect ratio
 * and scaling cleanly across window resizes and fullscreen toggles.
 */
export function computeItemBox(
  item: {
    role: ParchmentLayerRole;
    centerX: number;
    centerY: number;
    scale: number;
    aspectRatio: number;
    regionBounds?: { widthRatio: number; heightRatio: number } | undefined;
  },
  stageWidth: number,
  stageHeight: number,
): RectBox {
  const safeW = Math.max(stageWidth, 1);
  const safeH = Math.max(stageHeight, 1);
  const ratio = Math.max(0.1, Math.min(10, item.aspectRatio));

  let baseWidth: number;
  let baseHeight: number;

  if (item.regionBounds) {
    const targetRegion: RectBox = {
      left: 0,
      top: 0,
      width: Math.max(36, item.regionBounds.widthRatio * safeW),
      height: Math.max(36, item.regionBounds.heightRatio * safeH),
    };
    const fitted = fitAspectInsideRect(targetRegion, ratio);
    baseWidth = fitted.width;
    baseHeight = fitted.height;
  } else if (item.role === "map") {
    const maxW = safeW * MAP_BASE_STAGE_FRACTION;
    const maxH = safeH * MAP_BASE_STAGE_FRACTION;
    if (maxW / maxH > ratio) {
      baseHeight = maxH;
      baseWidth = baseHeight * ratio;
    } else {
      baseWidth = maxW;
      baseHeight = baseWidth / ratio;
    }
  } else {
    const fraction =
      item.role === "structure" ? STRUCTURE_BASE_STAGE_FRACTION : NPC_BASE_STAGE_FRACTION;
    const targetSpan = Math.min(safeW, safeH) * fraction;
    if (ratio >= 1) {
      baseWidth = targetSpan;
      baseHeight = targetSpan / ratio;
    } else {
      baseHeight = targetSpan;
      baseWidth = targetSpan * ratio;
    }
  }

  const width = Math.max(36, baseWidth * item.scale);
  const height = Math.max(36, baseHeight * item.scale);
  const left = item.centerX * safeW - width * 0.5;
  const top = item.centerY * safeH - height * 0.5;

  return { left, top, width, height };
}

const EXPLICIT_SIZE_MODIFIER_RE =
  /\b(tiny|miniature|mini|wee|petite|small|large|big|tall|huge|giant|colossal|gigantic|massive|enormous|towering|monumental)\b/i;

/**
 * Computes common-sense preview dimensions/scale from Gemini's `recommendedScale`
 * relative to the parchment stage while preserving aspect ratio and respecting
 * explicit size modifiers like "giant" or "tiny".
 */
export function computeCommonSensePreviewBounds(input: {
  role: ParchmentLayerRole;
  recommendedScale?: number;
  aspectRatio: number;
  stageWidth: number;
  stageHeight: number;
  drawnRect?: RectBox;
  promptText?: string;
}): {
  regionBounds?: { widthRatio: number; heightRatio: number };
  scale: number;
} {
  const safeW = Math.max(input.stageWidth, 1);
  const safeH = Math.max(input.stageHeight, 1);
  const ratio = Math.max(0.15, Math.min(8, input.aspectRatio || 1));

  if (input.role === "npc") {
    const scale = clamp(input.recommendedScale ?? 0.72, 0.35, 2.0);
    return { scale };
  }

  if (input.role === "map") {
    if (input.drawnRect) {
      return {
        regionBounds: {
          widthRatio: Math.max(36, input.drawnRect.width) / safeW,
          heightRatio: Math.max(36, input.drawnRect.height) / safeH,
        },
        scale: 1,
      };
    }
    return { scale: 1 };
  }

  // Structure / landmark / nature: combine Gemini's common-sense map scale with
  // the drawn footprint (giving strong weight to explicit modifiers like "giant" / "tiny").
  const recScale = clamp(input.recommendedScale ?? 1.0, 0.45, 2.2);
  const baseSpan = Math.min(safeW, safeH) * STRUCTURE_BASE_STAGE_FRACTION;
  const recommendedSpan = baseSpan * recScale;
  const hasExplicitSize = EXPLICIT_SIZE_MODIFIER_RE.test(input.promptText ?? "");

  let targetSpan = recommendedSpan;
  if (input.drawnRect) {
    const drawnSpan = Math.max(input.drawnRect.width, input.drawnRect.height);
    const weight = hasExplicitSize ? 0.88 : 0.65;
    targetSpan = recommendedSpan * weight + drawnSpan * (1 - weight);
  }

  let width: number;
  let height: number;
  if (ratio >= 1) {
    width = targetSpan;
    height = width / ratio;
  } else {
    height = targetSpan;
    width = height * ratio;
  }

  const maxW = safeW * 0.64;
  const maxH = safeH * 0.68;
  if (width > maxW) {
    const k = maxW / width;
    width *= k;
    height *= k;
  }
  if (height > maxH) {
    const k = maxH / height;
    width *= k;
    height *= k;
  }
  width = Math.max(48, width);
  height = Math.max(48, height);

  return {
    regionBounds: {
      widthRatio: width / safeW,
      heightRatio: height / safeH,
    },
    scale: 1,
  };
}

export function sortItemsForRender<T extends { role: ParchmentLayerRole; order: number }>(
  items: ReadonlyArray<T>,
): T[] {
  return [...items].sort((a, b) => {
    const rankDiff = ROLE_Z_RANK[a.role] - ROLE_Z_RANK[b.role];
    if (rankDiff !== 0) {
      return rankDiff;
    }
    return a.order - b.order;
  });
}

function defaultPlacementCenter(
  role: ParchmentLayerRole,
  existingSameRoleCount: number,
): { centerX: number; centerY: number } {
  if (role === "map") {
    const offset = (existingSameRoleCount % 4) * 0.025;
    return {
      centerX: clamp(0.5 + offset, 0.2, 0.8),
      centerY: clamp(0.5 + offset * 0.8, 0.2, 0.8),
    };
  }

  const presets: ReadonlyArray<{ x: number; y: number }> = [
    { x: 0.5, y: 0.5 },
    { x: 0.34, y: 0.54 },
    { x: 0.66, y: 0.46 },
    { x: 0.44, y: 0.34 },
    { x: 0.58, y: 0.66 },
    { x: 0.3, y: 0.36 },
    { x: 0.7, y: 0.64 },
  ];
  const preset = presets[existingSameRoleCount % presets.length];
  return {
    centerX: preset ? preset.x : 0.5,
    centerY: preset ? preset.y : 0.5,
  };
}

function formatNpcStepSummary(runtime: NpcRuntimeState): string {
  if (runtime.activeReaction) {
    return `! ${runtime.activeReaction.trigger}: ${runtime.activeReaction.response}`;
  }
  const step = getCurrentNpcStep(runtime);
  const verb = runtime.phase === "moving" ? "→" : "@";
  return `${step.action} ${verb} ${runtime.resolvedTargetLabel}`;
}

const ACTION_GLYPHS = {
  redraw:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round"><path d="M19.2 11.2 A7.4 7.4 0 1 1 16.5 5.8"/><path d="M16.8 3.2 L17.3 6.9 L13.6 7.1"/></svg>`,
  adjust:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 9.5 L4.5 4.5 L9.5 4.5"/><path d="M19.5 14.5 L19.5 19.5 L14.5 19.5"/><path d="M5 5 L10 10"/><path d="M19 19 L14 14"/></svg>`,
  erase:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 6.5 Q12 12 17.5 17.5"/><path d="M17.5 6.5 Q12 12 6.5 17.5"/></svg>`,
  play:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M8.2 5.8 Q13.6 8.9 18.4 12 Q13.6 15.1 8.2 18.2 Z"/></svg>`,
  pause:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 6.2 L8.8 17.8"/><path d="M15.2 6.2 L15 17.8"/></svg>`,
  step:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 12 Q10.5 11.7 15.5 12"/><path d="M11.8 7.5 L16.2 12 L11.8 16.5"/><path d="M18.8 6.8 L18.8 17.2"/></svg>`,
  loop:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17.5 Q10 15.2 14.5 10.5 L18.5 6.5 Q17.4 4.8 15.5 4.5 L11.5 8.5 Q7 13 5 17.5 Z"/><path d="M4.5 19.5 Q12 20 19.5 18.6"/></svg>`,
  confirm:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5.2 12.6 Q8.4 15.6 10.2 17.6 Q14.2 11.8 19.2 6.4"/></svg>`,
  cancel:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M6.4 6.4 Q12 12 17.6 17.6"/><path d="M17.6 6.4 Q12 12 6.4 17.6"/></svg>`,
  pen:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 19.5 Q8.6 17.4 12.8 15.2 L19.2 8.6 Q18.4 5.9 15.4 4.8 L8.8 11.2 Q6.6 15.4 4.5 19.5 Z"/><path d="M4.5 19.5 L10.6 13.4"/><circle cx="11.5" cy="12.5" r="1.1" fill="currentColor" stroke="none"/></svg>`,
  sketchEraser:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round"><path d="M4.6 15.6 L13.4 6.8 Q15 5.4 16.8 7 L19.6 9.8 Q21 11.4 19.4 13 L13 19.2 L7.6 19.2 Z"/><path d="M9.6 11 L15.8 16.8"/><path d="M4 20.6 L18.5 20.6" stroke-dasharray="2.5 2.5"/></svg>`,
  textMode:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round"><path d="M5.4 6.8 Q12 5.9 18.6 6.8"/><path d="M5.4 6.8 L5.2 9.1"/><path d="M18.6 6.8 L18.8 9.1"/><path d="M12 6.5 Q11.7 12.5 12 18.6"/><path d="M8.6 18.6 Q12 18.2 15.4 18.6"/></svg>`,
  backToEdit:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9.2 7.2 L4.8 11.4 L9.2 15.6"/><path d="M5.4 11.4 H14.4 Q19.2 11.4 19.2 15.6 Q19.2 18.8 15.2 19"/></svg>`,
  statusNoWork:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M9.2 7.2 L15.4 7.2 L17.6 9.5 L15.4 11.4 L9.2 11.4 Z"/><path d="M11.6 11.4 L11.4 19.2"/><path d="M4.8 19.2 L19.2 4.8" stroke-width="2.3"/></svg>`,
  statusNoRest:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M16.2 14.8 A6.4 6.4 0 1 1 10.6 6.2 A5.2 5.2 0 0 0 16.2 14.8 Z"/><path d="M4.8 19.2 L19.2 4.8" stroke-width="2.3"/></svg>`,
  castleHub:
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.0" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 18.8 H19.5"/><path d="M6.2 18.8 V8.2 H8.8 V10.5 H10.8 V6.6 H13.2 V10.5 H15.2 V8.2 H17.8 V18.8"/><path d="M10.2 18.8 V14.6 Q12 13 13.8 14.6 V18.8"/></svg>`,
} as const;

function makeGlyphImg(svgMarkup: string, inkColor = "#1f1208"): HTMLImageElement {
  const img = document.createElement("img");
  img.className = "parchment-circle-glyph";
  img.alt = "";
  img.draggable = false;
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    svgMarkup.replace(/currentColor/g, inkColor),
  )}`;
  return img;
}

function setCircleGlyph(
  btn: HTMLButtonElement,
  svgMarkup: string,
  inkColor = "#1f1208",
): void {
  btn.replaceChildren(makeGlyphImg(svgMarkup, inkColor));
}

function createActionCircleButton(
  glyphSvg: string,
  ariaLabel: string,
  tooltipText: string,
  variant: "default" | "primary" | "confirm" | "danger" = "default",
): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "parchment-circle-btn";
  btn.dataset["variant"] = variant;
  btn.setAttribute("aria-label", ariaLabel);
  setInkTooltip(btn, tooltipText, "top");
  const inkColor =
    variant === "danger"
      ? "#7c2210"
      : variant === "confirm"
        ? "#1e4219"
        : "#1f1208";
  btn.appendChild(makeGlyphImg(glyphSvg, inkColor));
  return btn;
}

function createResourceChip(
  iconId: InkIconId,
  valueText: string,
  tone: "normal" | "deficit" | "gain" = "normal",
): HTMLSpanElement {
  const chip = document.createElement("span");
  chip.className = "parchment-cost-chip";
  chip.dataset["tone"] = tone;
  const icon = createInkIconElement(iconId, { size: 20, className: "parchment-cost-icon" });
  const text = document.createElement("span");
  text.className = "parchment-cost-val";
  text.textContent = valueText;
  chip.append(icon, text);
  return chip;
}

const STRUCTURED_ACTION_OPTIONS: ReadonlyArray<{
  value: NpcActionType;
  label: string;
}> = [
  { value: "move_to", label: "Walk to" },
  { value: "interact", label: "Interact" },
  { value: "trade", label: "Trade" },
  { value: "craft", label: "Craft" },
  { value: "gather", label: "Gather" },
  { value: "patrol", label: "Patrol" },
  { value: "guard", label: "Guard" },
  { value: "wait", label: "Stay / Wait" },
  { value: "rest", label: "Rest" },
];

function toSnapshot(item: ParchmentItemState): ParchmentItemSnapshot {
  const snapshot: ParchmentItemSnapshot = {
    id: item.id,
    subject: item.subject,
    label: item.label,
    role: item.role,
    scaleLevel: item.scaleLevel,
    tier: item.tier,
    centerX: item.centerX,
    centerY: item.centerY,
    scale: item.scale,
    intrinsicWidth: item.sanitized.intrinsicWidth,
    intrinsicHeight: item.sanitized.intrinsicHeight,
    housingSlots: item.housingSlots,
    housingCost: item.housingCost,
    foodUpkeep: item.foodUpkeep,
    isHungry: item.isHungry,
    supportsRest: item.supportsRest,
    concealsInside: item.concealsInside,
    canWork: item.canWork,
    grantsWorkYield: item.grantsWorkYield,
  };
  if (item.npcRole !== undefined) {
    snapshot.npcRole = item.npcRole;
  }
  if (item.cacheKey !== undefined) {
    snapshot.cacheKey = item.cacheKey;
  }
  if (item.visitYield !== undefined) {
    snapshot.visitYield = { ...item.visitYield };
  }
  if (item.conversion !== undefined) {
    snapshot.conversion = {
      input: { ...item.conversion.input },
      output: { ...item.conversion.output },
      trigger: item.conversion.trigger,
      description: item.conversion.description,
    };
  }
  if (item.fitResult?.workIssue) {
    snapshot.workIssue = item.fitResult.workIssue;
  }
  if (item.fitResult?.restIssue) {
    snapshot.restIssue = item.fitResult.restIssue;
  }
  if (item.sizeCategory !== undefined) {
    snapshot.sizeCategory = item.sizeCategory;
  }
  if (item.recommendedScale !== undefined) {
    snapshot.recommendedScale = item.recommendedScale;
  }
  if (item.anchors !== undefined) {
    snapshot.anchors = item.anchors;
  }
  if (item.isMainBuilding) {
    snapshot.isMainBuilding = true;
  }
  if (item.isRuler) {
    snapshot.isRuler = true;
  }
  if (item.insideStructureId !== undefined) {
    snapshot.insideStructureId = item.insideStructureId;
  }
  if (item.economySummary !== undefined) {
    snapshot.economySummary = item.economySummary;
  }
  if (item.busyAction !== undefined) {
    snapshot.busyAction = item.busyAction;
  }
  if (item.npcRuntime !== undefined) {
    snapshot.hasLoop = true;
    snapshot.loopStatus = item.npcRuntime.status;
    snapshot.loopStepText = formatNpcStepSummary(item.npcRuntime);
  }
  return snapshot;
}

export function createParchmentLayer({
  stage,
  generateItem,
  compileLoop,
  evaluateStructure,
  evaluateStructureRedraw,
  evaluateNpcFit,
  draftNpc,
  normalizeStep,
  categorizeBlueprint,
  locateAnchors,
  initialScale = "town",
  onChange,
}: ParchmentLayerOptions): ParchmentLayerController {
  // Sibling layer right above #parchment-canvas without z-index/isolation so
  // mix-blend-mode: multiply blends directly onto the weathered parchment canvas.
  const artLayer = document.createElement("div");
  artLayer.id = "parchment-art-layer";
  artLayer.className = "parchment-art-layer";
  artLayer.setAttribute("aria-label", "Placed parchment maps, structures, and NPC illustrations");

  // Normal-blend overlay layer for crisp selection outline, handles, NPC trails/badges, region marquee, and action menus.
  const selectionLayer = document.createElement("div");
  selectionLayer.id = "parchment-selection-layer";
  selectionLayer.className = "parchment-selection-layer";

  const npcTrailSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  npcTrailSvg.setAttribute("class", "parchment-npc-trail-svg");
  npcTrailSvg.setAttribute("aria-hidden", "true");
  const npcTrailLine = document.createElementNS("http://www.w3.org/2000/svg", "line");
  npcTrailLine.setAttribute("class", "parchment-npc-trail-line");
  const npcTrailTarget = document.createElementNS("http://www.w3.org/2000/svg", "circle");
  npcTrailTarget.setAttribute("class", "parchment-npc-trail-target");
  npcTrailTarget.setAttribute("r", "5");
  npcTrailSvg.append(npcTrailLine, npcTrailTarget);
  npcTrailSvg.style.display = "none";

  const npcBadgesLayer = document.createElement("div");
  npcBadgesLayer.className = "parchment-npc-badges";

  const npcStatusLayer = document.createElement("div");
  npcStatusLayer.className = "parchment-npc-status-layer";

  const rewardPopupsLayer = document.createElement("div");
  rewardPopupsLayer.className = "parchment-reward-popups";

  const resourceFlyLayer = document.createElement("div");
  resourceFlyLayer.className = "parchment-resource-fly-layer";

  setInkIconSanitizer((rawSvg) =>
    prepareSvgForParchment(rawSvg, {
      monochromeInk: true,
      strokeScale: 1.25,
      iconMode: true,
    }),
  );

  // --- Top-Left Icon-Based Resource Counters (minimal text, hand-inked icons + compact numbers) ---
  const resourceHud = document.createElement("div");
  resourceHud.id = "parchment-ledger";
  resourceHud.className = "parchment-resource-hud";
  resourceHud.setAttribute("aria-label", "Town resources");

  const makeResourceCounter = (
    iconId: "res-ink" | "res-coins" | "res-supplies" | "res-housing",
    label: string,
  ): { root: HTMLDivElement; valueEl: HTMLSpanElement } => {
    const item = document.createElement("div");
    item.className = "parchment-res-counter";
    item.dataset["resource"] = iconId;
    item.tabIndex = 0;
    const icon = createInkIconElement(iconId, { size: 38, className: "parchment-res-icon" });
    const valueEl = document.createElement("span");
    valueEl.className = "parchment-res-value";
    valueEl.textContent = iconId === "res-housing" ? "0/0" : "0";
    item.append(icon, valueEl);
    item.setAttribute("aria-label", `${label}: ${valueEl.textContent}`);
    return { root: item, valueEl };
  };

  const inkCounter = makeResourceCounter("res-ink", "Ink");
  const coinsCounter = makeResourceCounter("res-coins", "Coins");
  const suppliesCounter = makeResourceCounter("res-supplies", "Supplies");
  const housingCounter = makeResourceCounter("res-housing", "Housing");

  const resourceCounterMap: Readonly<
    Record<
      "res-ink" | "res-coins" | "res-supplies" | "res-housing",
      { root: HTMLDivElement; valueEl: HTMLSpanElement }
    >
  > = {
    "res-ink": inkCounter,
    "res-coins": coinsCounter,
    "res-supplies": suppliesCounter,
    "res-housing": housingCounter,
  };

  const ledgerSandboxEl = document.createElement("span");
  ledgerSandboxEl.className = "parchment-ledger-sandbox";
  ledgerSandboxEl.textContent = "Sandbox";
  setInkTooltip(ledgerSandboxEl, "Dev Sandbox active — free builds & all scales unlocked", "bottom-left");
  ledgerSandboxEl.hidden = true;

  resourceHud.append(
    inkCounter.root,
    coinsCounter.root,
    suppliesCounter.root,
    housingCounter.root,
    ledgerSandboxEl,
  );

  // --- Bottom Icon Tool Dock & Compact Floating Slips (leaves top-right fullscreen untouched) ---
  const dockHost = document.createElement("div");
  dockHost.className = "parchment-dock-host";

  // Quiet transient toast above the dock (hidden when idle so parchment stays clean).
  const statusBanner = document.createElement("div");
  statusBanner.id = "parchment-status-toast";
  statusBanner.className = "parchment-status-toast";
  statusBanner.setAttribute("role", "status");
  statusBanner.setAttribute("aria-live", "polite");
  statusBanner.hidden = true;

  // --- Bottom Icon Tool Dock Bar (Select / Draw / Erase + optional NPC loop transport) ---
  // NPC management and Town -> City scale upgrades live inside the Main Castle Hub.
  const toolDock = document.createElement("div");
  toolDock.id = "parchment-tool-dock";
  toolDock.className = "parchment-tool-dock";
  toolDock.setAttribute("role", "toolbar");
  toolDock.setAttribute("aria-label", "Cartographer ink tools");

  const toolRadioGroup = document.createElement("div");
  toolRadioGroup.className = "parchment-dock-group";
  toolRadioGroup.setAttribute("role", "radiogroup");
  toolRadioGroup.setAttribute("aria-label", "Primary ink tools");

  const makeToolButton = (
    mode: ParchmentToolMode,
    iconId: "tool-select" | "tool-draw" | "tool-erase",
    ariaLabel: string,
    tooltipText: string,
  ): HTMLButtonElement => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "parchment-dock-btn";
    btn.dataset["tool"] = mode;
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", "false");
    btn.setAttribute("aria-label", ariaLabel);
    setInkTooltip(btn, tooltipText, "top");
    btn.appendChild(createInkIconElement(iconId, { size: 44, className: "parchment-dock-icon" }));
    return btn;
  };

  const selectToolBtn = makeToolButton(
    "select",
    "tool-select",
    "Select & Inspect (1)",
    "Select & Inspect (1) — click to inspect, drag to move or scale",
  );
  const drawToolBtn = makeToolButton(
    "draw",
    "tool-draw",
    "Draw Region (2)",
    "Draw Region (2) — drag on parchment to sketch ink structures",
  );
  const eraseToolBtn = makeToolButton(
    "erase",
    "tool-erase",
    "Erase Ink (3)",
    "Erase Ink (3) — click any placed structure or NPC to erase",
  );

  const toolButtons = new Map<ParchmentToolMode, HTMLButtonElement>([
    ["select", selectToolBtn],
    ["draw", drawToolBtn],
    ["erase", eraseToolBtn],
  ]);

  toolRadioGroup.append(selectToolBtn, drawToolBtn, eraseToolBtn);

  const globalLoopGroup = document.createElement("div");
  globalLoopGroup.className = "parchment-dock-group parchment-dock-loop-group";
  globalLoopGroup.hidden = true;

  const loopDivider = document.createElement("span");
  loopDivider.className = "parchment-dock-divider";
  loopDivider.setAttribute("aria-hidden", "true");

  const globalPlayBtn = document.createElement("button");
  globalPlayBtn.type = "button";
  globalPlayBtn.className = "parchment-dock-btn parchment-dock-glyph-btn";
  globalPlayBtn.textContent = "‖";
  globalPlayBtn.setAttribute("aria-label", "Pause NPC loops");
  setInkTooltip(globalPlayBtn, "Pause / Play all NPC behavior loops", "top");

  const globalStepBtn = document.createElement("button");
  globalStepBtn.type = "button";
  globalStepBtn.className = "parchment-dock-btn parchment-dock-glyph-btn";
  globalStepBtn.textContent = "→";
  globalStepBtn.setAttribute("aria-label", "Step NPC loops");
  setInkTooltip(globalStepBtn, "Step all NPC loops forward once", "top");

  globalLoopGroup.append(loopDivider, globalPlayBtn, globalStepBtn);

  toolDock.append(toolRadioGroup, globalLoopGroup);

  dockHost.append(statusBanner, toolDock);

  // --- Region Selection Marquee, Freehand Ink Sketch Pad & Circular Mode/Tool Controls ---
  const regionMarquee = document.createElement("div");
  regionMarquee.className = "parchment-region-marquee";
  regionMarquee.hidden = true;

  const marqueeFrameSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  marqueeFrameSvg.setAttribute("class", "ink-frame-svg");
  marqueeFrameSvg.setAttribute("aria-hidden", "true");

  const sketchCanvas = document.createElement("canvas");
  sketchCanvas.className = "parchment-sketch-canvas";
  sketchCanvas.setAttribute("aria-label", "Freehand ink sketch pad inside selected region");
  sketchCanvas.dataset["interactive"] = "false";
  sketchCanvas.dataset["sketchTool"] = "pen";

  const regionTag = document.createElement("div");
  regionTag.className = "parchment-region-tag";
  regionMarquee.append(marqueeFrameSvg, sketchCanvas, regionTag);

  // Persistent decoupled generation frame: stays visible on the parchment across
  // dock/selection/popover/fullscreen clicks until generation completes or errors.
  const activeGenFrame = document.createElement("div");
  activeGenFrame.id = "parchment-active-gen-frame";
  activeGenFrame.className = "parchment-region-marquee parchment-active-gen-frame";
  activeGenFrame.dataset["state"] = "generating";
  activeGenFrame.setAttribute("role", "status");
  activeGenFrame.setAttribute("aria-live", "polite");
  activeGenFrame.hidden = true;

  const activeGenFrameSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  activeGenFrameSvg.setAttribute("class", "ink-frame-svg");
  activeGenFrameSvg.setAttribute("aria-hidden", "true");

  const activeGenTag = document.createElement("div");
  activeGenTag.className = "parchment-region-tag";
  activeGenFrame.append(activeGenFrameSvg, activeGenTag);

  const regionWarning = document.createElement("div");
  regionWarning.className = "parchment-region-warning";
  regionWarning.setAttribute("role", "alert");
  regionWarning.hidden = true;

  // Two circular mode buttons above the selected region: Ink Pen (default) & Text.
  const regionModeRing = document.createElement("div");
  regionModeRing.id = "parchment-region-mode-ring";
  regionModeRing.className = "parchment-region-mode-ring";
  regionModeRing.hidden = true;
  regionModeRing.setAttribute("role", "radiogroup");
  regionModeRing.setAttribute("aria-label", "Region drawing input mode");

  const regionModeSketchBtn = createActionCircleButton(
    ACTION_GLYPHS.pen,
    "Ink Pen mode",
    "Ink Pen mode — sketch freehand directly inside the selected region",
  );
  regionModeSketchBtn.dataset["regionMode"] = "sketch";
  regionModeSketchBtn.setAttribute("role", "radio");
  regionModeSketchBtn.setAttribute("aria-checked", "true");

  const regionModeTextBtn = createActionCircleButton(
    ACTION_GLYPHS.textMode,
    "Text mode",
    "Text mode — describe the structure in words (optional with sketch, or text-only)",
  );
  regionModeTextBtn.dataset["regionMode"] = "text";
  regionModeTextBtn.setAttribute("role", "radio");
  regionModeTextBtn.setAttribute("aria-checked", "false");

  const regionTextAttachedPip = document.createElement("span");
  regionTextAttachedPip.className = "parchment-circle-pip";
  regionTextAttachedPip.hidden = true;
  regionModeTextBtn.appendChild(regionTextAttachedPip);

  regionModeRing.append(regionModeSketchBtn, regionModeTextBtn);

  // Floating box-free circular controls below the selected region (no rectangular prompt box).
  const regionControlsBar = document.createElement("div");
  regionControlsBar.id = "parchment-region-controls";
  regionControlsBar.className = "parchment-region-controls";
  regionControlsBar.hidden = true;
  regionControlsBar.setAttribute("role", "dialog");
  regionControlsBar.setAttribute("aria-label", "Sketch or describe structure in selected region");

  // Circular Ink Pen tools + Confirm / Cancel row (shown in Ink Pen mode).
  const regionSketchRing = document.createElement("div");
  regionSketchRing.className = "parchment-region-circle-row";
  regionSketchRing.setAttribute("role", "toolbar");
  regionSketchRing.setAttribute("aria-label", "Sketch pen, eraser, confirm, and cancel");

  const sketchPenBtn = createActionCircleButton(
    ACTION_GLYPHS.pen,
    "Ink Pen tool",
    "Ink Pen · Medium — click again to cycle nib size (Fine / Medium / Bold)",
  );
  sketchPenBtn.dataset["sketchTool"] = "pen";
  const sketchPenSizeDot = document.createElement("span");
  sketchPenSizeDot.className = "parchment-size-indicator parchment-size-indicator--pen";
  sketchPenBtn.appendChild(sketchPenSizeDot);

  const sketchEraserBtn = createActionCircleButton(
    ACTION_GLYPHS.sketchEraser,
    "Eraser tool",
    "Eraser · Medium — click to erase strokes, click again to cycle size",
  );
  sketchEraserBtn.dataset["sketchTool"] = "eraser";
  const sketchEraserSizeDot = document.createElement("span");
  sketchEraserSizeDot.className = "parchment-size-indicator parchment-size-indicator--eraser";
  sketchEraserBtn.appendChild(sketchEraserSizeDot);

  const sketchConfirmBtn = createActionCircleButton(
    ACTION_GLYPHS.confirm,
    "Confirm region drawing",
    "Confirm & generate ink drawing from sketch / text",
    "confirm",
  );
  sketchConfirmBtn.dataset["regionAction"] = "confirm";

  const sketchCancelBtn = createActionCircleButton(
    ACTION_GLYPHS.cancel,
    "Cancel region selection",
    "Cancel selection and discard sketch (Esc)",
    "danger",
  );
  sketchCancelBtn.dataset["regionAction"] = "cancel";

  regionSketchRing.append(
    sketchPenBtn,
    sketchEraserBtn,
    sketchConfirmBtn,
    sketchCancelBtn,
  );

  // Minimal underline-only text form (shown only when player clicks the circular Text mode button).
  const regionTextForm = document.createElement("form");
  regionTextForm.className = "parchment-region-text-form";
  regionTextForm.hidden = true;
  regionTextForm.setAttribute("aria-label", "Describe structure or map in text");

  const promptInputRow = document.createElement("div");
  promptInputRow.className = "parchment-region-text-row";
  const promptInput = document.createElement("input");
  promptInput.type = "text";
  promptInput.className = "parchment-region-text-input";
  promptInput.setAttribute("aria-label", "Structure or map prompt");

  const textConfirmBtn = createActionCircleButton(
    ACTION_GLYPHS.confirm,
    "Confirm text drawing",
    "Confirm & ink structure (Enter)",
    "confirm",
  );
  textConfirmBtn.type = "submit";
  textConfirmBtn.dataset["regionAction"] = "confirm-text";

  const textCancelBtn = createActionCircleButton(
    ACTION_GLYPHS.cancel,
    "Cancel region selection",
    "Cancel selection and discard sketch (Esc)",
    "danger",
  );
  textCancelBtn.dataset["regionAction"] = "cancel-text";

  promptInputRow.append(promptInput, textConfirmBtn, textCancelBtn);

  const suggestionRow = document.createElement("div");
  suggestionRow.className = "parchment-region-text-chips";
  for (const suggestion of TOWN_PROMPT_SUGGESTIONS) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "parchment-prompt-chip";
    chip.textContent = suggestion;
    chip.addEventListener("click", () => {
      promptInput.value = suggestion;
      promptInput.focus();
      clearPromptInlineError();
      syncRegionControlsUi();
    });
    suggestionRow.appendChild(chip);
  }

  const npcSuggestionRow = document.createElement("div");
  npcSuggestionRow.className = "parchment-region-text-chips";
  npcSuggestionRow.hidden = true;
  for (const preset of TOWN_NPC_PRESETS) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "parchment-prompt-chip";
    chip.textContent =
      preset.canWork === false ? `${preset.role} ♪` : preset.role;
    if (preset.canWork === false) {
      setInkTooltip(
        chip,
        "Playful non-working NPC — wanders, sings & jokes (never generates building yields)",
        "top",
      );
    }
    chip.addEventListener("click", () => {
      promptInput.value = preset.role;
      promptInput.focus();
      clearPromptInlineError();
      syncRegionControlsUi();
    });
    npcSuggestionRow.appendChild(chip);
  }

  const mainBuildingSuggestionRow = document.createElement("div");
  mainBuildingSuggestionRow.className = "parchment-region-text-chips";
  mainBuildingSuggestionRow.hidden = true;
  for (const suggestion of MAIN_BUILDING_SUGGESTIONS) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "parchment-prompt-chip";
    chip.textContent = `★ ${suggestion}`;
    chip.addEventListener("click", () => {
      promptInput.value = suggestion;
      promptInput.focus();
      clearPromptInlineError();
      syncRegionControlsUi();
    });
    mainBuildingSuggestionRow.appendChild(chip);
  }

  const rulerSuggestionRow = document.createElement("div");
  rulerSuggestionRow.className = "parchment-region-text-chips";
  rulerSuggestionRow.hidden = true;
  for (const suggestion of RULER_NPC_SUGGESTIONS) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "parchment-prompt-chip";
    chip.textContent = `♛ ${suggestion}`;
    chip.addEventListener("click", () => {
      promptInput.value = suggestion;
      promptInput.focus();
      clearPromptInlineError();
      syncRegionControlsUi();
    });
    rulerSuggestionRow.appendChild(chip);
  }

  regionTextForm.append(
    promptInputRow,
    suggestionRow,
    npcSuggestionRow,
    mainBuildingSuggestionRow,
    rulerSuggestionRow,
  );

  const promptErrorEl = document.createElement("div");
  promptErrorEl.className = "parchment-region-inline-error";
  promptErrorEl.hidden = true;

  regionControlsBar.append(regionSketchRing, regionTextForm, promptErrorEl);

  // --- Uncommitted Preview Confirm / Cancel Bar (resource icons + grants + circular confirm/cancel) ---
  const previewConfirmCard = document.createElement("div");
  previewConfirmCard.className = "parchment-confirm-card";
  previewConfirmCard.hidden = true;
  previewConfirmCard.setAttribute("role", "dialog");
  previewConfirmCard.setAttribute("aria-label", "Confirm ink placement");

  const previewCardHead = document.createElement("div");
  previewCardHead.className = "parchment-confirm-head";
  const previewTitleEl = document.createElement("span");
  previewTitleEl.className = "parchment-confirm-title";
  const previewMetaEl = document.createElement("span");
  previewMetaEl.className = "parchment-confirm-meta";
  previewCardHead.append(previewTitleEl, previewMetaEl);

  const previewEconomyRows = document.createElement("div");
  previewEconomyRows.className = "parchment-confirm-economy";

  const previewCostRow = document.createElement("div");
  previewCostRow.className = "parchment-confirm-chips";
  const previewYieldRow = document.createElement("div");
  previewYieldRow.className = "parchment-confirm-chips parchment-confirm-grants";
  previewEconomyRows.append(previewCostRow, previewYieldRow);

  const previewWarningEl = document.createElement("div");
  previewWarningEl.className = "parchment-prompt-error";
  previewWarningEl.hidden = true;

  const previewActionRow = document.createElement("div");
  previewActionRow.className = "parchment-confirm-actions";

  const previewConfirmBtn = createActionCircleButton(
    ACTION_GLYPHS.confirm,
    "Confirm and ink onto parchment",
    "Confirm & spend resources (Enter)",
    "confirm",
  );
  previewConfirmBtn.classList.add("parchment-confirm-btn");

  const previewBackToEditBtn = createActionCircleButton(
    ACTION_GLYPHS.backToEdit,
    "Back to edit sketch or text",
    "Back to Edit — return to your sketch or text and generate again",
    "default",
  );
  previewBackToEditBtn.classList.add("parchment-back-edit-btn");
  previewBackToEditBtn.dataset["previewAction"] = "back-to-edit";
  previewBackToEditBtn.hidden = true;

  const previewCancelBtn = createActionCircleButton(
    ACTION_GLYPHS.cancel,
    "Cancel and discard preview",
    "Cancel & discard uncommitted drawing (Esc)",
    "danger",
  );
  previewCancelBtn.classList.add("parchment-cancel-btn");

  previewActionRow.append(
    previewConfirmBtn,
    previewBackToEditBtn,
    previewCancelBtn,
  );
  previewConfirmCard.append(
    previewCardHead,
    previewEconomyRows,
    previewWarningEl,
    previewActionRow,
  );

  // --- Placed Object Selection Frame & Circular Ink Action Ring (no CAD rectangular toolbox) ---
  const selectionBox = document.createElement("div");
  selectionBox.className = "parchment-selection-box";
  selectionBox.hidden = true;

  const selectionFrameSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  selectionFrameSvg.setAttribute("class", "ink-frame-svg");
  selectionFrameSvg.setAttribute("aria-hidden", "true");

  const busyBadge = document.createElement("div");
  busyBadge.className = "parchment-busy-badge";
  busyBadge.hidden = true;
  selectionBox.append(selectionFrameSvg, busyBadge);

  const actionDock = document.createElement("div");
  actionDock.className = "parchment-action-dock";

  const actionCaption = document.createElement("div");
  actionCaption.className = "parchment-action-caption";

  const actionRing = document.createElement("div");
  actionRing.className = "parchment-action-ring";
  actionRing.setAttribute("role", "toolbar");
  actionRing.setAttribute("aria-label", "Object actions");

  const redrawBtn = createActionCircleButton(
    ACTION_GLYPHS.redraw,
    "Redraw ink artwork",
    "Redraw on sketch canvas",
    "default",
  );
  redrawBtn.dataset["action"] = "redraw";

  const adjustBtn = createActionCircleButton(
    ACTION_GLYPHS.adjust,
    "Adjust size",
    "Toggle corner adjust handles",
    "default",
  );
  adjustBtn.dataset["action"] = "adjust";

  const npcPlayPauseBtn = createActionCircleButton(
    ACTION_GLYPHS.pause,
    "Pause or play NPC loop",
    "Play / Pause NPC behavior loop",
    "primary",
  );
  npcPlayPauseBtn.dataset["action"] = "npc-play";

  const npcStepBtn = createActionCircleButton(
    ACTION_GLYPHS.step,
    "Step NPC loop",
    "Step NPC to next behavior action",
    "default",
  );
  npcStepBtn.dataset["action"] = "npc-step";

  const npcLoopPopoverBtn = createActionCircleButton(
    ACTION_GLYPHS.loop,
    "Inspect or edit NPC loop",
    "Inspect / recompile Gemini behavior loop",
    "default",
  );
  npcLoopPopoverBtn.dataset["action"] = "npc-loop";

  const castleHubBtn = createActionCircleButton(
    ACTION_GLYPHS.castleHub,
    "Open Main Castle hub",
    "Main Castle Hub — manage folk, locate NPCs & upgrade Town → City",
    "primary",
  );
  castleHubBtn.dataset["action"] = "castle-hub";
  castleHubBtn.hidden = true;

  const removeBtn = createActionCircleButton(
    ACTION_GLYPHS.erase,
    "Erase object",
    "Erase from parchment (Delete)",
    "danger",
  );
  removeBtn.dataset["action"] = "erase";

  actionRing.append(
    castleHubBtn,
    npcPlayPauseBtn,
    npcStepBtn,
    npcLoopPopoverBtn,
    redrawBtn,
    adjustBtn,
    removeBtn,
  );

  // --- Compact Head/Portrait Indicators for NPCs Inside a Selected Building ---
  const occupantsRow = document.createElement("div");
  occupantsRow.className = "parchment-occupants-row";
  occupantsRow.setAttribute("aria-label", "NPCs inside this building");
  occupantsRow.hidden = true;

  // --- Stationary Pinned Hand-Inked NPC Inspection Sheet (never chases moving NPCs) ---
  const npcInspector = document.createElement("aside");
  npcInspector.id = "parchment-npc-sheet";
  npcInspector.className = "parchment-npc-inspector parchment-npc-sheet";
  npcInspector.setAttribute("role", "dialog");
  npcInspector.setAttribute("aria-label", "NPC behavior inspection sheet");
  npcInspector.hidden = true;

  const npcLadderHead = document.createElement("div");
  npcLadderHead.className = "parchment-ladder-head";
  const npcSheetPortrait = document.createElement("img");
  npcSheetPortrait.className = "parchment-sheet-portrait";
  npcSheetPortrait.alt = "";
  npcSheetPortrait.draggable = false;

  const npcLadderTitleGroup = document.createElement("div");
  npcLadderTitleGroup.className = "parchment-ladder-title-group";
  const npcStepReadout = document.createElement("div");
  npcStepReadout.className = "parchment-npc-step-text";
  const npcRoleTraitBadge = document.createElement("span");
  npcRoleTraitBadge.className = "parchment-npc-trait-badge";
  npcLadderTitleGroup.append(npcStepReadout, npcRoleTraitBadge);

  const npcLadderCloseBtn = document.createElement("button");
  npcLadderCloseBtn.type = "button";
  npcLadderCloseBtn.className = "parchment-prompt-cancel";
  npcLadderCloseBtn.textContent = "×";
  npcLadderCloseBtn.setAttribute("aria-label", "Close behavior ladder");
  npcLadderHead.append(npcSheetPortrait, npcLadderTitleGroup, npcLadderCloseBtn);

  const npcSheetControlsBar = document.createElement("div");
  npcSheetControlsBar.className = "parchment-sheet-controls";

  const npcSheetPlayBtn = document.createElement("button");
  npcSheetPlayBtn.type = "button";
  npcSheetPlayBtn.className = "parchment-sheet-ctrl-btn";
  npcSheetPlayBtn.dataset["sheetAction"] = "play";
  setInkTooltip(npcSheetPlayBtn, "Play / Pause NPC loop", "bottom");

  const npcSheetStepBtn = document.createElement("button");
  npcSheetStepBtn.type = "button";
  npcSheetStepBtn.className = "parchment-sheet-ctrl-btn";
  npcSheetStepBtn.dataset["sheetAction"] = "step";
  npcSheetStepBtn.textContent = "→ Step";
  setInkTooltip(npcSheetStepBtn, "Advance NPC one step", "bottom");

  const npcLoopModeBtn = document.createElement("button");
  npcLoopModeBtn.type = "button";
  npcLoopModeBtn.className = "parchment-ladder-mode-btn";
  setInkTooltip(npcLoopModeBtn, "Cycle loop mode (Repeat / Ping-Pong / Once)", "bottom");

  npcSheetControlsBar.append(npcSheetPlayBtn, npcSheetStepBtn, npcLoopModeBtn);

  const npcStepDetail = document.createElement("div");
  npcStepDetail.className = "parchment-npc-step-detail";

  const npcLadderList = document.createElement("ol");
  npcLadderList.className = "parchment-loop-ladder";
  npcLadderList.setAttribute("aria-label", "NPC behavior to-do ladder");

  const npcPagerRow = document.createElement("div");
  npcPagerRow.className = "parchment-ladder-pager";
  npcPagerRow.hidden = true;
  const npcPagerPrevBtn = document.createElement("button");
  npcPagerPrevBtn.type = "button";
  npcPagerPrevBtn.className = "parchment-pager-btn";
  npcPagerPrevBtn.textContent = "‹";
  npcPagerPrevBtn.setAttribute("aria-label", "Previous steps");
  const npcPagerLabel = document.createElement("span");
  npcPagerLabel.className = "parchment-pager-label";
  const npcPagerNextBtn = document.createElement("button");
  npcPagerNextBtn.type = "button";
  npcPagerNextBtn.className = "parchment-pager-btn";
  npcPagerNextBtn.textContent = "›";
  npcPagerNextBtn.setAttribute("aria-label", "Next steps");
  npcPagerRow.append(npcPagerPrevBtn, npcPagerLabel, npcPagerNextBtn);

  const npcAddStepContainer = document.createElement("div");
  npcAddStepContainer.className = "parchment-ladder-add-host";

  const npcReactionsRow = document.createElement("div");
  npcReactionsRow.className = "parchment-prompt-chips parchment-npc-reactions";
  npcReactionsRow.hidden = true;

  const npcRedraftDetails = document.createElement("details");
  npcRedraftDetails.className = "parchment-loop-redraft";
  const npcRedraftSummary = document.createElement("summary");
  npcRedraftSummary.className = "parchment-loop-redraft-summary";
  npcRedraftSummary.textContent = "Re-draft full loop with Gemini";

  const npcCompileForm = document.createElement("form");
  npcCompileForm.className = "parchment-npc-compile-form";

  const npcCompileInput = document.createElement("textarea");
  npcCompileInput.className = "parchment-npc-textarea";
  npcCompileInput.rows = 2;
  npcCompileInput.placeholder =
    "Script this NPC's town loop (e.g. Tend tavern, fetch well water)...";
  npcCompileInput.setAttribute("aria-label", "Selected NPC behavior instruction");

  const npcCompileBtnRow = document.createElement("div");
  npcCompileBtnRow.className = "parchment-prompt-row";

  const npcCompileSubmitBtn = document.createElement("button");
  npcCompileSubmitBtn.type = "submit";
  npcCompileSubmitBtn.className = "parchment-prompt-submit";
  npcCompileSubmitBtn.textContent = "Compile & Run";

  npcCompileBtnRow.append(npcCompileSubmitBtn);
  npcCompileForm.append(npcCompileInput, npcCompileBtnRow);
  npcRedraftDetails.append(npcRedraftSummary, npcCompileForm);

  npcInspector.append(
    npcLadderHead,
    npcSheetControlsBar,
    npcStepDetail,
    npcLadderList,
    npcPagerRow,
    npcAddStepContainer,
    npcReactionsRow,
    npcRedraftDetails,
  );

  actionDock.append(actionCaption, actionRing, occupantsRow);
  selectionBox.appendChild(actionDock);

  const handles: Record<HandleCorner, HTMLButtonElement> = {
    nw: document.createElement("button"),
    ne: document.createElement("button"),
    sw: document.createElement("button"),
    se: document.createElement("button"),
  };

  for (const corner of ["nw", "ne", "sw", "se"] as const) {
    const handle = handles[corner];
    handle.type = "button";
    handle.className = `parchment-handle parchment-handle-${corner}`;
    handle.dataset["corner"] = corner;
    handle.setAttribute("aria-label", `Adjust from ${corner} corner`);
    handle.hidden = true;
    selectionBox.appendChild(handle);
  }

  // --- Hand-Inked Camera Reveal / Locate Spotlight Beacon ---
  const locateBeacon = document.createElement("div");
  locateBeacon.id = "parchment-locate-beacon";
  locateBeacon.className = "parchment-locate-beacon";
  locateBeacon.setAttribute("aria-hidden", "true");
  locateBeacon.hidden = true;
  const locateRingOuter = document.createElement("span");
  locateRingOuter.className = "parchment-locate-ring parchment-locate-ring--outer";
  const locateRingInner = document.createElement("span");
  locateRingInner.className = "parchment-locate-ring parchment-locate-ring--inner";
  const locateBeaconTag = document.createElement("div");
  locateBeaconTag.className = "parchment-locate-tag";
  locateBeacon.append(locateRingOuter, locateRingInner, locateBeaconTag);

  selectionLayer.append(
    npcTrailSvg,
    npcBadgesLayer,
    npcStatusLayer,
    locateBeacon,
    rewardPopupsLayer,
    resourceFlyLayer,
    regionMarquee,
    activeGenFrame,
    regionWarning,
    regionModeRing,
    regionControlsBar,
    previewConfirmCard,
    selectionBox,
  );

  // --- Stationary Hand-Inked Main Castle Management Hub (NPC Roster + Locate + Town -> City Upgrade) ---
  const castleSheet = document.createElement("aside");
  castleSheet.id = "parchment-castle-sheet";
  castleSheet.className = "parchment-npc-inspector parchment-npc-sheet parchment-castle-sheet";
  castleSheet.setAttribute("role", "dialog");
  castleSheet.setAttribute("aria-label", "Main Castle management hub");
  castleSheet.hidden = true;

  const castleHead = document.createElement("div");
  castleHead.className = "parchment-ladder-head";
  const castleThumb = document.createElement("img");
  castleThumb.className = "parchment-sheet-portrait";
  castleThumb.alt = "";
  castleThumb.draggable = false;

  const castleTitleGroup = document.createElement("div");
  castleTitleGroup.className = "parchment-ladder-title-group";
  const castleTitleEl = document.createElement("div");
  castleTitleEl.className = "parchment-npc-step-text";
  const castleSubtitleEl = document.createElement("span");
  castleSubtitleEl.className = "parchment-npc-trait-badge";
  castleTitleGroup.append(castleTitleEl, castleSubtitleEl);

  const castleCloseBtn = document.createElement("button");
  castleCloseBtn.type = "button";
  castleCloseBtn.className = "parchment-prompt-cancel";
  castleCloseBtn.textContent = "×";
  castleCloseBtn.setAttribute("aria-label", "Close Main Castle hub");
  castleHead.append(castleThumb, castleTitleGroup, castleCloseBtn);

  // Scale Upgrade Card (Town -> City)
  const castleScaleSection = document.createElement("section");
  castleScaleSection.className = "parchment-castle-section";
  castleScaleSection.setAttribute("aria-label", "Realm scale upgrade");

  const castleScaleHead = document.createElement("div");
  castleScaleHead.className = "parchment-castle-section-head";
  const castleScaleTitle = document.createElement("span");
  castleScaleTitle.className = "parchment-castle-section-title";
  castleScaleTitle.textContent = "Realm Scale";
  const castleScalePill = document.createElement("span");
  castleScalePill.className = "parchment-castle-scale-pill";
  castleScaleHead.append(castleScaleTitle, castleScalePill);

  const castleScaleMeta = document.createElement("div");
  castleScaleMeta.className = "parchment-castle-scale-meta";

  const castleScaleCostRow = document.createElement("div");
  castleScaleCostRow.className = "parchment-castle-cost-row";

  const castleUpgradeCityBtn = document.createElement("button");
  castleUpgradeCityBtn.type = "button";
  castleUpgradeCityBtn.className = "parchment-castle-upgrade-btn";
  castleUpgradeCityBtn.dataset["castleAction"] = "upgrade-city";
  castleUpgradeCityBtn.textContent = "Upgrade Town → City";

  castleScaleSection.append(
    castleScaleHead,
    castleScaleMeta,
    castleScaleCostRow,
    castleUpgradeCityBtn,
  );

  // NPC Management & Roster Section
  const castleNpcSection = document.createElement("section");
  castleNpcSection.className = "parchment-castle-section parchment-castle-npc-section";
  castleNpcSection.setAttribute("aria-label", "Settlement folk roster");

  const castleNpcHead = document.createElement("div");
  castleNpcHead.className = "parchment-castle-section-head";
  const castleNpcTitle = document.createElement("span");
  castleNpcTitle.className = "parchment-castle-section-title";
  castleNpcTitle.textContent = "Settlement Folk";
  const castleRecruitNpcBtn = document.createElement("button");
  castleRecruitNpcBtn.type = "button";
  castleRecruitNpcBtn.className = "parchment-castle-recruit-btn";
  castleRecruitNpcBtn.dataset["castleAction"] = "recruit-npc";
  castleRecruitNpcBtn.textContent = "+ Recruit Folk";
  castleNpcHead.append(castleNpcTitle, castleRecruitNpcBtn);

  const castleNpcList = document.createElement("div");
  castleNpcList.className = "parchment-castle-npc-list";

  castleNpcSection.append(castleNpcHead, castleNpcList);
  castleSheet.append(castleHead, castleScaleSection, castleNpcSection);

  // --- Stationary Pinned Hand-Inked Contextual Blueprint Catalog Folio (opens/closes automatically with creation flow) ---
  const catalogSheet = document.createElement("aside");
  catalogSheet.id = "parchment-catalog-sheet";
  catalogSheet.className = "parchment-catalog-sheet";
  catalogSheet.setAttribute("role", "dialog");
  catalogSheet.setAttribute("aria-label", "Remembered Buildings catalog");
  catalogSheet.hidden = true;

  const catalogHead = document.createElement("div");
  catalogHead.className = "parchment-catalog-head";
  const catalogTitleGroup = document.createElement("div");
  catalogTitleGroup.className = "parchment-ladder-title-group";
  const catalogTitleEl = document.createElement("div");
  catalogTitleEl.className = "parchment-npc-step-text";
  catalogTitleEl.textContent = "Remembered Buildings";
  const catalogSubtitleEl = document.createElement("span");
  catalogSubtitleEl.className = "parchment-catalog-subtitle";
  catalogSubtitleEl.textContent = "0 saved";
  catalogTitleGroup.append(catalogTitleEl, catalogSubtitleEl);
  catalogHead.append(catalogTitleGroup);

  const catalogSearchRow = document.createElement("div");
  catalogSearchRow.className = "parchment-catalog-search-row";
  const catalogSearchInput = document.createElement("input");
  catalogSearchInput.id = "parchment-catalog-search";
  catalogSearchInput.type = "text";
  catalogSearchInput.className = "parchment-catalog-search-input";
  catalogSearchInput.placeholder = "Search blueprints, stats, roles…";
  catalogSearchInput.setAttribute("aria-label", "Search saved blueprints");
  const catalogSearchClearBtn = document.createElement("button");
  catalogSearchClearBtn.type = "button";
  catalogSearchClearBtn.className = "parchment-prompt-cancel parchment-catalog-search-clear";
  catalogSearchClearBtn.textContent = "×";
  catalogSearchClearBtn.setAttribute("aria-label", "Clear blueprint search");
  catalogSearchClearBtn.hidden = true;
  catalogSearchRow.append(catalogSearchInput, catalogSearchClearBtn);

  const catalogCategoriesBar = document.createElement("div");
  catalogCategoriesBar.className = "parchment-catalog-categories";
  catalogCategoriesBar.setAttribute("role", "tablist");
  catalogCategoriesBar.setAttribute("aria-label", "Blueprint categories");

  const catalogListEl = document.createElement("div");
  catalogListEl.className = "parchment-catalog-list";

  const catalogPagerRow = document.createElement("div");
  catalogPagerRow.className = "parchment-ladder-pager parchment-catalog-pager";
  catalogPagerRow.hidden = true;
  const catalogPagerPrevBtn = document.createElement("button");
  catalogPagerPrevBtn.type = "button";
  catalogPagerPrevBtn.className = "parchment-pager-btn";
  catalogPagerPrevBtn.textContent = "‹";
  catalogPagerPrevBtn.setAttribute("aria-label", "Previous catalog page");
  const catalogPagerLabel = document.createElement("span");
  catalogPagerLabel.className = "parchment-pager-label";
  const catalogPagerNextBtn = document.createElement("button");
  catalogPagerNextBtn.type = "button";
  catalogPagerNextBtn.className = "parchment-pager-btn";
  catalogPagerNextBtn.textContent = "›";
  catalogPagerNextBtn.setAttribute("aria-label", "Next catalog page");
  catalogPagerRow.append(
    catalogPagerPrevBtn,
    catalogPagerLabel,
    catalogPagerNextBtn,
  );

  catalogSheet.append(
    catalogHead,
    catalogSearchRow,
    catalogCategoriesBar,
    catalogListEl,
    catalogPagerRow,
  );

  // --- Medieval Founding Charter Banner (guides placing Main Building + King/Ruler at map start) ---
  const foundingBanner = document.createElement("div");
  foundingBanner.id = "parchment-founding-banner";
  foundingBanner.className = "parchment-founding-banner";
  foundingBanner.setAttribute("role", "status");
  foundingBanner.setAttribute("aria-live", "polite");

  const foundingBadge = document.createElement("span");
  foundingBadge.className = "parchment-founding-step";
  const foundingCopy = document.createElement("span");
  foundingCopy.className = "parchment-founding-copy";
  const foundingActionBtn = document.createElement("button");
  foundingActionBtn.type = "button";
  foundingActionBtn.className = "parchment-founding-btn";
  foundingBanner.append(foundingBadge, foundingCopy, foundingActionBtn);
  foundingBanner.addEventListener("pointerdown", (ev) => ev.stopPropagation());

  // Insert directly after #parchment-canvas so DOM order is:
  // canvas -> artLayer (isolated multiply group for silhouette cutout) -> selectionLayer -> resourceHud -> foundingBanner -> dockHost -> stationary npcInspector -> stationary castleSheet -> stationary catalogSheet -> fullscreen HUD -> dev panel.
  const canvas = stage.querySelector("#parchment-canvas");
  if (canvas?.nextSibling) {
    stage.insertBefore(artLayer, canvas.nextSibling);
    stage.insertBefore(selectionLayer, artLayer.nextSibling);
    stage.insertBefore(resourceHud, selectionLayer.nextSibling);
    stage.insertBefore(foundingBanner, resourceHud.nextSibling);
    stage.insertBefore(dockHost, foundingBanner.nextSibling);
    stage.insertBefore(npcInspector, dockHost.nextSibling);
    stage.insertBefore(castleSheet, npcInspector.nextSibling);
    stage.insertBefore(catalogSheet, castleSheet.nextSibling);
  } else {
    stage.append(
      artLayer,
      selectionLayer,
      resourceHud,
      foundingBanner,
      dockHost,
      npcInspector,
      castleSheet,
      catalogSheet,
    );
  }

  const items = new Map<string, ParchmentItemState>();
  const listeners = new Set<ParchmentChangeListener>();
  const progressionListeners = new Set<ProgressionChangeListener>();
  if (onChange) {
    listeners.add(onChange);
  }

  const blueprintCatalog = createBlueprintCatalogStore();
  const catalogThumbUrlCache = new Map<string, string>();
  const catalogCategorizingIds = new Set<string>();
  let catalogOpen = false;
  let catalogKind: BlueprintKind = "structure";
  let catalogCategoryFilter: string = CATALOG_ALL_FILTER;
  let catalogSearchQuery = "";
  let catalogPage = 0;
  const CATALOG_ITEMS_PER_PAGE = 3;

  const getCatalogPreviewDataUrl = (rawSvg: string, cacheId?: string): string => {
    const key = cacheId ? `${cacheId}:${rawSvg.length}` : rawSvg;
    const cached = catalogThumbUrlCache.get(key);
    if (cached) {
      return cached;
    }
    try {
      const prepared = prepareSvgForParchment(rawSvg, {
        monochromeInk: true,
        silhouetteCutout: false,
      });
      if (catalogThumbUrlCache.size > 120) {
        const firstKey = catalogThumbUrlCache.keys().next().value;
        if (firstKey !== undefined) {
          catalogThumbUrlCache.delete(firstKey);
        }
      }
      catalogThumbUrlCache.set(key, prepared.dataUrl);
      return prepared.dataUrl;
    } catch {
      return "";
    }
  };

  const progression: ProgressionState = createInitialProgressionState({
    unlockedScales: [initialScale],
  });
  let activeScale: MapScale = initialScale;
  let activeTool: ParchmentToolMode = "draw";
  let selectedId: string | null = null;
  let adjustingItemId: string | null = null;
  let nextIdCounter = 1;
  let nextOrderCounter = 1;
  let statusResetTimer: number | undefined;
  let invalidMarqueeTimer: number | undefined;
  let locateResetTimer: number | undefined;
  let locateTargetNpcId: string | null = null;
  let locatePulseStructureId: string | null = null;
  let castleHubOpenItemId: string | null = null;
  let npcInspectorOpenItemId: string | null = null;
  let editingStepIndex: number | null = null;
  let addingStepOpen = false;
  let stepEditBusy = false;
  let ladderPage = 0;
  let lastLadderRenderKey = "";
  let animationFrameId: number | undefined;
  let lastFrameTimestamp: number | undefined;
  const RUNGS_PER_PAGE = 4;
  const svgRasterCache = createSvgRasterCache();
  let cachedStageWidth = 0;
  let cachedStageHeight = 0;
  let landmarksCache: ParchmentLandmark[] = [];
  let landmarksDirty = true;
  let lastNpcPlayGlyph: "play" | "pause" | undefined;
  let lastTrailViewBox = "";

  const invalidateLandmarksCache = (): void => {
    landmarksDirty = true;
  };

  interface ActiveGenerationState {
    id: number;
    kind: BlueprintKind;
    rect: RectBox;
    normRect: {
      leftRatio: number;
      topRatio: number;
      widthRatio: number;
      heightRatio: number;
    };
    statusLabel: string;
    redrawItemId?: string;
    regionDraft: RegionEditDraft;
    aborted: boolean;
  }

  let nextGenerationId = 1;
  let activeGeneration: ActiveGenerationState | undefined;

  let regionMode: "sketch" | "text" = "sketch";
  let pendingRegion:
    | {
        kind: BlueprintKind;
        rect: RectBox;
        generating: boolean;
        fromBackToEdit?: boolean;
        redrawItemId?: string;
        previousReferenceImage?: string;
      }
    | undefined;

  let syncPenBusyUi: () => void = () => {};

  const activeInkPen = createActiveInkPenController({
    hostLayer: selectionLayer,
    stageElement: stage,
    getHomeAnchorElement: () =>
      drawToolBtn.querySelector<HTMLElement>(".parchment-dock-icon") ?? drawToolBtn,
    createPenIcon: (size) =>
      createInkIconElement("tool-draw", {
        size,
        className: "parchment-active-pen-icon",
      }),
    onStateChange: (_busy: boolean, _phase: ActiveInkPenPhase) => {
      syncPenBusyUi();
    },
  });

  const isPenBusy = (): boolean =>
    activeGeneration !== undefined || activeInkPen.isBusy();

  const renderActiveGenerationFrame = (): void => {
    if (!activeGeneration) {
      activeGenFrame.hidden = true;
      return;
    }
    const rect = activeGeneration.rect;
    activeGenFrame.hidden = false;
    activeGenFrame.style.left = `${rect.left}px`;
    activeGenFrame.style.top = `${rect.top}px`;
    activeGenFrame.style.width = `${rect.width}px`;
    activeGenFrame.style.height = `${rect.height}px`;
    activeGenFrame.dataset["state"] = "generating";
    activeGenFrame.dataset["kind"] = activeGeneration.redrawItemId
      ? "redraw"
      : activeGeneration.kind;
    activeGenTag.textContent = activeGeneration.statusLabel;
    renderHandInkedFrame(activeGenFrameSvg, rect.width, rect.height, {
      variant: "generating",
      seed: 31 + (activeGeneration.id % 17),
    });
  };

  const syncActiveGenerationLayout = (stageW: number, stageH: number): void => {
    if (!activeGeneration) {
      return;
    }
    const safeW = Math.max(stageW, 1);
    const safeH = Math.max(stageH, 1);
    const nextW = clamp(
      activeGeneration.normRect.widthRatio * safeW,
      36,
      Math.max(36, safeW - 16),
    );
    const nextH = clamp(
      activeGeneration.normRect.heightRatio * safeH,
      36,
      Math.max(36, safeH - 16),
    );
    const nextLeft = clamp(
      activeGeneration.normRect.leftRatio * safeW,
      8,
      Math.max(8, safeW - nextW - 8),
    );
    const nextTop = clamp(
      activeGeneration.normRect.topRatio * safeH,
      8,
      Math.max(8, safeH - nextH - 8),
    );
    activeGeneration.rect = {
      left: nextLeft,
      top: nextTop,
      width: nextW,
      height: nextH,
    };
    renderActiveGenerationFrame();
    activeInkPen.updateTargetRect(activeGeneration.rect);
  };

  const updateActiveGenerationLabel = (
    gen: ActiveGenerationState,
    statusLabel: string,
  ): void => {
    if (gen.aborted || activeGeneration !== gen) {
      return;
    }
    gen.statusLabel = statusLabel;
    activeGenTag.textContent = statusLabel;
  };

  const finishActiveGeneration = (
    gen: ActiveGenerationState,
    options?: { immediateReturn?: boolean },
  ): boolean => {
    if (gen.aborted || activeGeneration !== gen) {
      return false;
    }
    activeGeneration = undefined;
    activeGenFrame.hidden = true;
    activeInkPen.finish({
      immediateReturn: Boolean(options?.immediateReturn),
    });
    syncPenBusyUi();
    return true;
  };

  const abortActiveGeneration = (): void => {
    if (activeGeneration) {
      if (activeGeneration.redrawItemId) {
        const redrawTarget = items.get(activeGeneration.redrawItemId);
        if (redrawTarget) {
          delete redrawTarget.element.dataset["redrawing"];
        }
      }
      activeGeneration.aborted = true;
      activeGeneration = undefined;
    }
    activeGenFrame.hidden = true;
    activeInkPen.resetImmediate();
    syncPenBusyUi();
  };

  let pendingPreview: PendingPreviewState | undefined;

  const refreshStageSize = (): { width: number; height: number } => {
    const rect = stage.getBoundingClientRect();
    cachedStageWidth = rect.width || window.innerWidth;
    cachedStageHeight = rect.height || window.innerHeight;
    return {
      width: cachedStageWidth,
      height: cachedStageHeight,
    };
  };

  const getStageSize = (): { width: number; height: number } => {
    if (cachedStageWidth > 0 && cachedStageHeight > 0) {
      return {
        width: cachedStageWidth,
        height: cachedStageHeight,
      };
    }
    return refreshStageSize();
  };

  const getItemDisplayUrl = (item: ParchmentItemState): string =>
    item.rasterUrl ?? item.sanitized.dataUrl;

  const scheduleItemRaster = (
    item: ParchmentItemState,
    displayW: number,
    displayH: number,
  ): void => {
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const target = computeRasterTargetDimensions(
      displayW,
      displayH,
      item.sanitized.aspectRatio,
      dpr,
    );
    if (
      item.rasterUrl &&
      !shouldReRasterize(item.rasterWidth, item.rasterHeight, target.width, target.height)
    ) {
      return;
    }

    const cached = svgRasterCache.getCached(
      item.sanitized.dataUrl,
      displayW,
      displayH,
      item.sanitized.aspectRatio,
      dpr,
    );
    if (cached) {
      item.rasterUrl = cached.url;
      item.rasterWidth = cached.width;
      item.rasterHeight = cached.height;
      if (item.imgElement.src !== cached.url) {
        item.imgElement.src = cached.url;
      }
      return;
    }

    const token = ++item.rasterToken;
    const sourceUrl = item.sanitized.dataUrl;
    void svgRasterCache
      .rasterize(sourceUrl, displayW, displayH, item.sanitized.aspectRatio, dpr)
      .then((tex) => {
        if (!tex) {
          return;
        }
        const live = items.get(item.id);
        if (!live || live.rasterToken !== token || live.sanitized.dataUrl !== sourceUrl) {
          return;
        }
        live.rasterUrl = tex.url;
        live.rasterWidth = tex.width;
        live.rasterHeight = tex.height;
        if (live.imgElement.src !== tex.url) {
          live.imgElement.src = tex.url;
        }
        if (
          selectedId === live.id &&
          live.role === "npc" &&
          npcInspectorOpenItemId === live.id &&
          npcSheetPortrait.src !== tex.url
        ) {
          npcSheetPortrait.src = tex.url;
        }
      });
  };

  const schedulePreviewRaster = (
    preview: PendingPreviewState,
    displayW: number,
    displayH: number,
  ): void => {
    const dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1;
    const target = computeRasterTargetDimensions(
      displayW,
      displayH,
      preview.sanitized.aspectRatio,
      dpr,
    );
    if (
      preview.rasterWidth > 0 &&
      !shouldReRasterize(preview.rasterWidth, preview.rasterHeight, target.width, target.height)
    ) {
      return;
    }
    const cached = svgRasterCache.getCached(
      preview.sanitized.dataUrl,
      displayW,
      displayH,
      preview.sanitized.aspectRatio,
      dpr,
    );
    if (cached) {
      preview.rasterWidth = cached.width;
      preview.rasterHeight = cached.height;
      if (preview.imgElement.src !== cached.url) {
        preview.imgElement.src = cached.url;
      }
      return;
    }
    const token = ++preview.rasterToken;
    const sourceUrl = preview.sanitized.dataUrl;
    void svgRasterCache
      .rasterize(sourceUrl, displayW, displayH, preview.sanitized.aspectRatio, dpr)
      .then((tex) => {
        if (!tex || pendingPreview !== preview || preview.rasterToken !== token) {
          return;
        }
        preview.rasterWidth = tex.width;
        preview.rasterHeight = tex.height;
        if (preview.imgElement.src !== tex.url) {
          preview.imgElement.src = tex.url;
        }
      });
  };

  const getSettlementCounts = (): SettlementCounts => {
    let structures = 0;
    let npcs = 0;
    let maps = 0;
    let housingUsed = 0;
    let housingCapacity = 0;
    for (const item of items.values()) {
      if (item.role === "structure") {
        structures += 1;
        housingCapacity += Math.max(0, item.housingSlots);
      } else if (item.role === "npc") {
        npcs += 1;
        housingUsed += Math.max(1, item.housingCost);
      } else {
        maps += 1;
      }
    }
    return {
      structures,
      npcs,
      maps,
      housingUsed,
      housingCapacity,
    };
  };

  const getProgression = (): ProgressionSnapshot => {
    const counts = getSettlementCounts();
    const limits = getActiveLimits(progression);
    return {
      resources: { ...progression.resources },
      housingUsed: counts.housingUsed ?? counts.npcs,
      housingCapacity: counts.housingCapacity ?? 0,
      unlockedScales: [...progression.unlockedScales],
      activeScale,
      highestScale: limits.highestScale,
      maxStructures: limits.maxStructures,
      maxNpcs: limits.maxNpcs,
      counts,
      renown: progression.renown,
      stepsCompleted: progression.stepsCompleted,
      sandboxMode: progression.sandboxMode,
    };
  };

  const triggerLedgerPulse = (
    iconId: "res-ink" | "res-coins" | "res-supplies" | "res-housing",
    mode: "spend" | "gain",
  ): void => {
    const counter = resourceCounterMap[iconId].root;
    delete counter.dataset["pulse"];
    // Force reflow so rapid consecutive pulses replay cleanly.
    void counter.offsetWidth;
    counter.dataset["pulse"] = mode;
    window.setTimeout(() => {
      if (counter.dataset["pulse"] === mode) {
        delete counter.dataset["pulse"];
      }
    }, 620);
  };

  const animateResourceTokenToLedger = (
    fromCenterX: number,
    fromCenterY: number,
    iconId: "res-ink" | "res-coins" | "res-supplies" | "res-housing",
    text: string,
    mode: "spend" | "gain",
    delayMs = 0,
  ): void => {
    const stageRect = stage.getBoundingClientRect();
    const targetRect = resourceCounterMap[iconId].root.getBoundingClientRect();
    const startX = fromCenterX * (stageRect.width || window.innerWidth);
    const startY = fromCenterY * (stageRect.height || window.innerHeight);
    const endX =
      targetRect.width > 0
        ? targetRect.left - stageRect.left + targetRect.width * 0.5
        : 48;
    const endY =
      targetRect.height > 0
        ? targetRect.top - stageRect.top + targetRect.height * 0.5
        : 24;

    const token = document.createElement("div");
    token.className = "parchment-fly-token";
    token.dataset["mode"] = mode;
    token.style.left = `${startX}px`;
    token.style.top = `${startY}px`;
    token.style.setProperty("--fly-dx", `${(endX - startX).toFixed(1)}px`);
    token.style.setProperty("--fly-dy", `${(endY - startY).toFixed(1)}px`);
    token.style.animationDelay = `${delayMs}ms`;

    const icon = createInkIconElement(iconId, { size: 20 });
    const label = document.createElement("span");
    label.textContent = text;
    token.append(icon, label);
    resourceFlyLayer.appendChild(token);

    window.setTimeout(() => {
      triggerLedgerPulse(iconId, mode);
    }, delayMs + 340);

    window.setTimeout(() => {
      token.remove();
    }, delayMs + 820);
  };

  const animateResourceBundleToLedger = (
    fromCenterX: number,
    fromCenterY: number,
    bundle: Readonly<ResourceBundle>,
    mode: "spend" | "gain",
    housingDelta = 0,
  ): void => {
    const sign = mode === "spend" ? "−" : "+";
    let step = 0;
    const entries: Array<{
      id: "res-ink" | "res-coins" | "res-supplies" | "res-housing";
      val: number;
    }> = [
      { id: "res-ink", val: bundle.ink },
      { id: "res-coins", val: bundle.coins },
      { id: "res-supplies", val: bundle.supplies },
    ];
    for (const entry of entries) {
      if (entry.val > 0) {
        animateResourceTokenToLedger(
          fromCenterX,
          fromCenterY,
          entry.id,
          `${sign}${entry.val}`,
          mode,
          step * 80,
        );
        step += 1;
      }
    }
    if (housingDelta !== 0) {
      const hMode = housingDelta > 0 ? "gain" : "spend";
      const hSign = housingDelta > 0 ? "+" : "−";
      animateResourceTokenToLedger(
        fromCenterX,
        fromCenterY,
        "res-housing",
        `${hSign}${Math.abs(housingDelta)}`,
        hMode,
        step * 80,
      );
    }
  };

  const triggerInkRevealOnElement = (element: HTMLElement): void => {
    delete element.dataset["revealing"];
    void element.offsetWidth;
    element.dataset["revealing"] = "true";
    window.setTimeout(() => {
      delete element.dataset["revealing"];
    }, 980);
  };

  const spawnFloatingReward = (
    centerX: number,
    centerY: number,
    text: string,
  ): void => {
    if (!text) {
      return;
    }
    const { width: stageW, height: stageH } = getStageSize();
    const el = document.createElement("div");
    el.className = "parchment-reward-popup";
    el.textContent = text;
    el.style.left = `${centerX * stageW}px`;
    el.style.top = `${Math.max(24, centerY * stageH - 28)}px`;
    rewardPopupsLayer.appendChild(el);
    window.setTimeout(() => {
      el.remove();
    }, 1500);
  };

  const emitProgressionChange = (): void => {
    const snapshot = getProgression();
    inkCounter.valueEl.textContent = String(snapshot.resources.ink);
    inkCounter.root.setAttribute("aria-label", `Ink: ${snapshot.resources.ink}`);
    setInkTooltip(
      inkCounter.root,
      `Ink (${snapshot.resources.ink}) — spent on drawing structures, maps, NPCs & redraws`,
      "bottom-left",
    );

    coinsCounter.valueEl.textContent = String(snapshot.resources.coins);
    coinsCounter.root.setAttribute("aria-label", `Coins: ${snapshot.resources.coins}`);
    setInkTooltip(
      coinsCounter.root,
      `Coins (${snapshot.resources.coins}) — earned from trade & conversions, spent on structures & redraw expansions`,
      "bottom",
    );

    suppliesCounter.valueEl.textContent = String(snapshot.resources.supplies);
    suppliesCounter.root.setAttribute("aria-label", `Food & Supplies: ${snapshot.resources.supplies}`);
    setInkTooltip(
      suppliesCounter.root,
      `Food & Supplies (${snapshot.resources.supplies}) — feeds NPC upkeep each cycle, fuels tavern/workshop conversions & builds larger structures`,
      "bottom",
    );

    const housingText = `${snapshot.housingUsed}/${snapshot.housingCapacity}`;
    const housingFull =
      !snapshot.sandboxMode &&
      (snapshot.housingCapacity === 0 ||
        snapshot.housingUsed >= snapshot.housingCapacity);
    housingCounter.valueEl.textContent = housingText;
    housingCounter.root.dataset["full"] = housingFull ? "true" : "false";
    housingCounter.root.setAttribute("aria-label", `Housing: ${housingText}`);
    setInkTooltip(
      housingCounter.root,
      snapshot.housingCapacity === 0
        ? "Housing (0/0) — draw a cottage, home, or inn to grant housing slots for NPCs"
        : `Housing (${housingText} slots) — dwellings grant housing & rest; each NPC needs a slot`,
      "bottom",
    );

    ledgerSandboxEl.hidden = !snapshot.sandboxMode;

    if (pendingRegion?.kind === "npc" && !pendingRegion.generating) {
      regionTag.textContent = formatPendingRegionTag(
        "npc",
        pendingRegion.rect,
        regionMode,
      );
    }

    if (pendingPreview) {
      updatePreviewConfirmCard();
    }
    if (catalogOpen) {
      renderCatalogSheet();
    }
    if (castleHubOpenItemId) {
      const openCastle = items.get(castleHubOpenItemId);
      if (openCastle?.isMainBuilding) {
        renderMainCastleHub(openCastle);
      }
    }

    for (const listener of progressionListeners) {
      listener(snapshot);
    }
  };

  const buildNpcFitRequest = (item: ParchmentItemState): EvaluateNpcFitRequest => {
    const structures: NpcFitStructureInput[] = [];
    for (const s of items.values()) {
      if (s.role !== "structure") {
        continue;
      }
      const hasWorkYield = Boolean(
        s.visitYield &&
          (s.visitYield.ink > 0 || s.visitYield.coins > 0 || s.visitYield.supplies > 0),
      );
      const hasPatronConversion = Boolean(
        s.conversion &&
          (s.conversion.trigger === "patron" || s.conversion.trigger === "any"),
      );
      const hasWorkerConversion = Boolean(
        s.conversion &&
          (s.conversion.trigger === "worker" || s.conversion.trigger === "any"),
      );
      structures.push({
        id: s.id,
        label: s.label,
        subject: s.subject,
        ...(s.economySummary ? { summary: s.economySummary } : {}),
        housingSlots: s.housingSlots,
        concealsInside: s.concealsInside,
        supportsRest: s.supportsRest,
        hasWorkYield,
        hasPatronConversion,
        hasWorkerConversion,
        ...(s.workRoles.length > 0 ? { workRoles: s.workRoles } : {}),
      });
    }

    const steps = item.npcRuntime
      ? item.npcRuntime.loop.steps.map((st) => ({
          order: st.order,
          action: st.action,
          target: st.target,
          summary: st.summary,
        }))
      : [];

    return {
      npcName: item.label,
      role: item.npcRole || item.subject,
      canWork: item.canWork,
      steps,
      structures,
    };
  };

  const evaluateFitForNpc = (item: ParchmentItemState): void => {
    if (item.role !== "npc") {
      return;
    }
    const request = buildNpcFitRequest(item);
    const key = JSON.stringify({
      role: request.role,
      canWork: request.canWork,
      steps: request.steps,
      structures: request.structures.map((s) => ({
        id: s.id,
        subject: s.subject,
        h: s.housingSlots,
        r: s.supportsRest,
        w: s.hasWorkYield,
        wc: s.hasWorkerConversion,
        roles: s.workRoles,
      })),
    });
    if (item.fitKey === key && item.fitResult) {
      return;
    }
    item.fitKey = key;
    // Apply immediate deterministic fit so circular status icons update without delay.
    item.fitResult = computeFallbackNpcFit(request);
    item.lastStatusKey = "";

    if (!evaluateNpcFit) {
      return;
    }
    const expectedKey = key;
    const targetId = item.id;
    void evaluateNpcFit(request)
      .then((res) => {
        if (!res.ok) {
          return;
        }
        const live = items.get(targetId);
        if (!live || live.fitKey !== expectedKey) {
          return;
        }
        live.fitResult = res.data;
        live.lastStatusKey = "";
        const { width: stageW, height: stageH } = getStageSize();
        layoutItem(live, stageW, stageH);
        if (selectedId === live.id) {
          updateSelectionOverlay();
        }
        emitChange();
      })
      .catch(() => {
        // Keep fallback fit cleanly if Gemini is offline.
      });
  };

  const evaluateAllNpcsFit = (): void => {
    for (const item of items.values()) {
      if (item.role === "npc") {
        evaluateFitForNpc(item);
      }
    }
  };

  const doesNpcFitStepWork = (
    item: ParchmentItemState,
    step: NpcLoopStep,
    matchedLandmarkId: string | undefined,
  ): boolean => {
    if (!item.canWork || !matchedLandmarkId) {
      return false;
    }
    if (item.fitResult) {
      const verdict = item.fitResult.stepVerdicts.find((v) => v.order === step.order);
      if (verdict) {
        if (verdict.structureId && verdict.structureId !== matchedLandmarkId) {
          return item.fitResult.workableStructureIds.includes(matchedLandmarkId);
        }
        return verdict.fitsWork;
      }
      return item.fitResult.workableStructureIds.includes(matchedLandmarkId);
    }
    return false;
  };

  const awardNpcCompletedStep = (
    item: ParchmentItemState,
    step: NpcLoopStep,
    matchedLandmarkId: string | undefined,
    loopCompleted = false,
  ): void => {
    let economyChanged = false;
    const prevHungry = item.isHungry;

    // Deduct balanced food upkeep once per completed behavior cycle (or feed a hungry NPC when food recovers).
    if (item.foodUpkeep > 0 && (loopCompleted || item.isHungry)) {
      const upkeepRes = applyNpcFoodUpkeep(progression, item.foodUpkeep);
      item.isHungry = !upkeepRes.paid;
      if (upkeepRes.consumed > 0) {
        economyChanged = true;
        spawnFloatingReward(item.centerX, item.centerY, `−${upkeepRes.consumed} Food`);
        animateResourceTokenToLedger(
          item.centerX,
          item.centerY,
          "res-supplies",
          `−${upkeepRes.consumed}`,
          "spend",
        );
      } else if (item.isHungry && !prevHungry) {
        spawnFloatingReward(item.centerX, item.centerY, `Hungry (−${item.foodUpkeep} Food)`);
      }
    }

    const matchedItem = matchedLandmarkId ? items.get(matchedLandmarkId) : undefined;
    const matchedStructure =
      matchedItem && matchedItem.role === "structure" ? matchedItem : undefined;
    const fitsWork = doesNpcFitStepWork(item, step, matchedStructure?.id);

    const outcome = resolveNpcStepEconomy({
      state: progression,
      action: step.action,
      canWork: item.canWork,
      grantsWorkYield: item.grantsWorkYield,
      isHungry: item.isHungry,
      fitsWork,
      ...(matchedStructure
        ? {
            structure: {
              ...(matchedStructure.visitYield !== undefined
                ? { visitYield: matchedStructure.visitYield }
                : {}),
              ...(matchedStructure.conversion !== undefined
                ? { conversion: matchedStructure.conversion }
                : {}),
            },
          }
        : {}),
    });

    progression.stepsCompleted += 1;

    const gainedText = formatRewardShort(outcome.resources);
    const consumedText =
      outcome.consumed &&
      (outcome.consumed.ink > 0 ||
        outcome.consumed.coins > 0 ||
        outcome.consumed.supplies > 0)
        ? formatCostShort(outcome.consumed)
        : "";

    if (gainedText) {
      economyChanged = true;
      const popupText = consumedText ? `−${consumedText} → ${gainedText}` : gainedText;
      spawnFloatingReward(item.centerX, item.centerY, popupText);
      if (outcome.consumed) {
        animateResourceBundleToLedger(
          item.centerX,
          item.centerY,
          outcome.consumed,
          "spend",
        );
      }
      animateResourceBundleToLedger(
        item.centerX,
        item.centerY,
        outcome.resources,
        "gain",
      );
    }

    if (item.isHungry !== prevHungry) {
      item.lastStatusKey = "";
      const { width: stageW, height: stageH } = getStageSize();
      layoutItem(item, stageW, stageH);
      if (selectedId === item.id) {
        updateSelectionOverlay();
      }
    }

    if (economyChanged || outcome.renown > 0) {
      syncScaleUi();
      emitProgressionChange();
    }
  };

  const getMainBuildingItem = (): ParchmentItemState | undefined => {
    for (const item of items.values()) {
      if (item.role === "structure" && item.isMainBuilding) {
        return item;
      }
    }
    return undefined;
  };

  const getActiveFoundingStage = (): FoundingStage => {
    if (progression.sandboxMode) {
      return "founded";
    }
    return getFoundingStage(Array.from(items.values()));
  };

  const syncFoundingBanner = (): void => {
    const stageState = getActiveFoundingStage();
    foundingBanner.dataset["stage"] = stageState;
    if (stageState === "founded") {
      foundingBanner.hidden = true;
      delete drawToolBtn.dataset["foundingHighlight"];
      return;
    }

    foundingBanner.hidden = false;
    if (stageState === "need_main_building") {
      foundingBadge.textContent = "Charter I · Main Castle";
      foundingCopy.textContent =
        "Drag on the parchment to draw your starting Main Castle (Keep, Royal Hall, or Stronghold — yields +Ink, +Coins & +Food).";
      foundingActionBtn.textContent =
        activeTool === "draw" ? "Drag on Parchment" : "Draw Main Castle";
      foundingActionBtn.dataset["foundingAction"] = "draw-main";
      drawToolBtn.dataset["foundingHighlight"] = "true";
    } else {
      const mainBldg = getMainBuildingItem();
      const bldgName = mainBldg?.label || "Main Castle";
      foundingBadge.textContent = "Charter II · King / Ruler";
      foundingCopy.textContent = `Crown a King, Queen, or Ruler via ${bldgName} (or click Inscribe Ruler) to begin generating resources.`;
      foundingActionBtn.textContent = "Inscribe Ruler";
      foundingActionBtn.dataset["foundingAction"] = "create-ruler";
      delete drawToolBtn.dataset["foundingHighlight"];
    }
  };

  const renderSvgUrlToWhitePng = async (
    svgDataUrl: string,
    maxDim = 384,
  ): Promise<string | undefined> => {
    if (typeof document === "undefined" || typeof Image === "undefined") {
      return undefined;
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        try {
          const natW = img.naturalWidth || maxDim;
          const natH = img.naturalHeight || maxDim;
          const scale = Math.min(1, maxDim / Math.max(natW, natH, 1));
          const w = Math.max(48, Math.round(natW * scale));
          const h = Math.max(48, Math.round(natH * scale));
          const canvasEl = document.createElement("canvas");
          canvasEl.width = w;
          canvasEl.height = h;
          const ctx = canvasEl.getContext("2d");
          if (!ctx) {
            resolve(undefined);
            return;
          }
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          resolve(canvasEl.toDataURL("image/png"));
        } catch {
          resolve(undefined);
        }
      };
      img.onerror = () => resolve(undefined);
      img.src = svgDataUrl;
    });
  };

  const anchorLocatingIds = new Set<string>();
  const requestAsyncAnchorRefinement = (
    item: ParchmentItemState,
    blueprintId?: string,
  ): void => {
    if (!locateAnchors || item.role !== "structure" || anchorLocatingIds.has(item.id)) {
      return;
    }
    anchorLocatingIds.add(item.id);
    const targetId = item.id;
    const rawSvgSnapshot = item.rawSvg;

    void (async () => {
      try {
        const cleanInk = prepareSvgForParchment(rawSvgSnapshot, {
          monochromeInk: true,
          silhouetteCutout: false,
        });
        const pngDataUrl = await renderSvgUrlToWhitePng(cleanInk.dataUrl, 384);
        if (!pngDataUrl) {
          return;
        }
        const timeoutPromise = new Promise<undefined>((resolve) => {
          window.setTimeout(() => resolve(undefined), 12_000);
        });
        const res = await Promise.race([
          locateAnchors({
            subject: item.subject,
            ...(item.economySummary !== undefined
              ? { summary: item.economySummary }
              : {}),
            concealsInside: item.concealsInside,
            imageDataUrl: pngDataUrl,
          }).catch(() => undefined),
          timeoutPromise,
        ]);
        if (!res || !res.ok || !res.data.anchors) {
          return;
        }
        const live = items.get(targetId);
        if (!live || live.rawSvg !== rawSvgSnapshot) {
          return;
        }
        live.anchors = res.data.anchors;
        if (blueprintId) {
          blueprintCatalog.updateAnchors(blueprintId, res.data.anchors);
        }
        invalidateLandmarksCache();
        retargetAllNpcRuntimes();
        emitChange();
      } finally {
        anchorLocatingIds.delete(targetId);
      }
    })();
  };

  const getLandmarks = (): ParchmentLandmark[] => {
    if (!landmarksDirty) {
      return landmarksCache;
    }
    const { width: stageW, height: stageH } = getStageSize();
    const safeW = Math.max(stageW, 1);
    const safeH = Math.max(stageH, 1);
    const landmarks: ParchmentLandmark[] = [];
    for (const item of items.values()) {
      if (item.role === "structure" || item.role === "map") {
        const box = computeItemBox(
          {
            role: item.role,
            centerX: item.centerX,
            centerY: item.centerY,
            scale: item.scale,
            aspectRatio: item.sanitized.aspectRatio,
            regionBounds: item.regionBounds,
          },
          safeW,
          safeH,
        );
        landmarks.push({
          id: item.id,
          subject: item.subject,
          label: item.label,
          role: item.role,
          centerX: item.centerX,
          centerY: item.centerY,
          widthRatio: box.width / safeW,
          heightRatio: box.height / safeH,
          ...(item.anchors !== undefined ? { anchors: item.anchors } : {}),
          ...(item.isMainBuilding ? { isMainBuilding: true } : {}),
          concealsInside: item.concealsInside,
          housingSlots: item.housingSlots,
          supportsRest: item.supportsRest,
          ...(item.conversion?.description
            ? { conversionDescription: item.conversion.description }
            : {}),
          ...(item.workRoles.length > 0 ? { workRoles: item.workRoles } : {}),
        });
      }
    }
    landmarksCache = landmarks;
    landmarksDirty = false;
    return landmarksCache;
  };

  /**
   * Synchronizes whether an NPC is currently concealed inside a roofed building.
   * Returns true if the NPC entered or exited an interior.
   */
  const syncNpcInteriorState = (item: ParchmentItemState): boolean => {
    if (item.role !== "npc" || !item.npcRuntime) {
      if (item.insideStructureId !== undefined) {
        item.insideStructureId = undefined;
        item.element.dataset["inside"] = "false";
        return true;
      }
      return false;
    }

    let nextInsideId: string | undefined;
    const rt = item.npcRuntime;
    if (dragState?.itemId !== item.id && rt.phase === "acting" && rt.matchedLandmarkId) {
      const target = items.get(rt.matchedLandmarkId);
      if (target && target.role === "structure" && target.concealsInside) {
        const step = getCurrentNpcStep(rt);
        if (shouldStepEnterInterior(step, target.concealsInside)) {
          nextInsideId = target.id;
        }
      }
    }

    if (item.insideStructureId !== nextInsideId) {
      item.insideStructureId = nextInsideId;
      item.element.dataset["inside"] = nextInsideId ? "true" : "false";
      if (item.badgeElement) {
        const nextHidden = Boolean(nextInsideId);
        item.badgeElement.hidden = nextHidden;
        item.lastBadgeHidden = nextHidden;
      }
      if (item.statusElement) {
        item.statusElement.hidden = Boolean(nextInsideId);
      }
      return true;
    }
    return false;
  };

  const getMapContext = (): string | undefined =>
    buildMapContextFromLandmarks(getLandmarks());

  const retargetAllNpcRuntimes = (): void => {
    const landmarks = getLandmarks();
    for (const item of items.values()) {
      if (item.npcRuntime) {
        retargetNpcRuntime(item.npcRuntime, item.centerX, item.centerY, landmarks);
      }
    }
    evaluateAllNpcsFit();
  };

  const formatPendingRegionTag = (
    kind: BlueprintKind,
    rect: RectBox,
    mode: "sketch" | "text",
  ): string => {
    const modeWord = mode === "sketch" ? "Sketch" : "Text";
    const foundingStage = getActiveFoundingStage();
    if (kind === "npc") {
      if (foundingStage === "need_ruler") {
        return `♛ King / Ruler · ${modeWord}`;
      }
      const counts = getSettlementCounts();
      const housingText = progression.sandboxMode
        ? "Sandbox"
        : `Housing ${counts.housingUsed ?? counts.npcs}/${counts.housingCapacity ?? 0}`;
      return `NPC · ${modeWord} · ${housingText}`;
    }
    if (foundingStage === "need_main_building") {
      return `★ Main Castle · ${modeWord}`;
    }
    return `${Math.round(rect.width)}×${Math.round(rect.height)}px · ${modeWord}`;
  };

  const clearLocateBeacon = (): void => {
    window.clearTimeout(locateResetTimer);
    locateResetTimer = undefined;
    locateTargetNpcId = null;
    if (locatePulseStructureId) {
      const pulsed = items.get(locatePulseStructureId);
      if (pulsed) {
        delete pulsed.element.dataset["locatePulse"];
      }
      locatePulseStructureId = null;
    }
    locateBeacon.hidden = true;
    delete locateBeacon.dataset["inside"];
  };

  const syncLocateBeaconPosition = (): void => {
    if (!locateTargetNpcId) {
      return;
    }
    const npc = items.get(locateTargetNpcId);
    if (!npc) {
      clearLocateBeacon();
      return;
    }
    const { width: stageW, height: stageH } = getStageSize();
    const insideBuilding = npc.insideStructureId
      ? items.get(npc.insideStructureId)
      : undefined;

    let targetX: number;
    let targetY: number;
    if (insideBuilding) {
      const bBox = computeItemBox(
        {
          role: insideBuilding.role,
          centerX: insideBuilding.centerX,
          centerY: insideBuilding.centerY,
          scale: insideBuilding.scale,
          aspectRatio: insideBuilding.sanitized.aspectRatio,
          regionBounds: insideBuilding.regionBounds,
        },
        stageW,
        stageH,
      );
      targetX = bBox.left + bBox.width * 0.5;
      targetY = bBox.top + bBox.height * 0.48;
      locateBeacon.dataset["inside"] = "true";
      locateBeaconTag.textContent = `${npc.isRuler ? "♛ " : ""}${npc.label} · Inside ${insideBuilding.label}`;
      if (locatePulseStructureId !== insideBuilding.id) {
        if (locatePulseStructureId) {
          const prev = items.get(locatePulseStructureId);
          if (prev) delete prev.element.dataset["locatePulse"];
        }
        insideBuilding.element.dataset["locatePulse"] = "true";
        locatePulseStructureId = insideBuilding.id;
      }
    } else {
      const nBox = computeItemBox(
        {
          role: npc.role,
          centerX: npc.centerX,
          centerY: npc.centerY,
          scale: npc.scale,
          aspectRatio: npc.sanitized.aspectRatio,
          regionBounds: npc.regionBounds,
        },
        stageW,
        stageH,
      );
      targetX = nBox.left + nBox.width * 0.5;
      targetY = nBox.top + nBox.height * 0.5;
      locateBeacon.dataset["inside"] = "false";
      const stepLabel = npc.npcRuntime?.resolvedTargetLabel;
      locateBeaconTag.textContent = stepLabel
        ? `${npc.isRuler ? "♛ " : ""}${npc.label} · ${stepLabel}`
        : `${npc.isRuler ? "♛ " : ""}${npc.label}`;
      if (locatePulseStructureId) {
        const prev = items.get(locatePulseStructureId);
        if (prev) delete prev.element.dataset["locatePulse"];
        locatePulseStructureId = null;
      }
    }

    locateBeacon.hidden = false;
    locateBeacon.style.transform = `translate3d(${targetX.toFixed(1)}px, ${targetY.toFixed(1)}px, 0)`;
  };

  const locateNpc = (id: string): boolean => {
    const npc = items.get(id);
    if (!npc || npc.role !== "npc") {
      return false;
    }
    clearLocateBeacon();
    locateTargetNpcId = npc.id;
    syncLocateBeaconPosition();
    // Restart ring animation cleanly.
    delete locateBeacon.dataset["active"];
    void locateBeacon.offsetWidth;
    locateBeacon.dataset["active"] = "true";

    const insideBuilding = npc.insideStructureId
      ? items.get(npc.insideStructureId)
      : undefined;
    showStatusMessage(
      insideBuilding
        ? `Located ${npc.label} inside ${insideBuilding.label} — click Inspect to view their routine.`
        : `Located ${npc.label}${npc.npcRuntime ? ` (${formatNpcStepSummary(npc.npcRuntime)})` : ""} on the parchment.`,
      "info",
      3400,
    );

    locateResetTimer = window.setTimeout(() => {
      clearLocateBeacon();
    }, 2800);
    return true;
  };

  const renderMainCastleHub = (castle: ParchmentItemState): void => {
    const thumbUrl = getItemDisplayUrl(castle);
    if (castleThumb.src !== thumbUrl) {
      castleThumb.src = thumbUrl;
    }
    castleThumb.alt = castle.label;

    const currentScaleRule = SCALE_RULES[activeScale];
    const counts = getSettlementCounts();
    const housingText = `${counts.housingUsed ?? counts.npcs}/${counts.housingCapacity ?? 0}`;
    castleTitleEl.textContent = `★ ${castle.label}`;
    castleSubtitleEl.textContent = `Main Castle · ${currentScaleRule.label} Scale · Housing ${housingText}`;
    castleSubtitleEl.dataset["working"] = "true";

    // --- Section I: Focused Town -> City Scale Upgrade ---
    const isCityOrHigher = SCALE_RULES[activeScale].order >= SCALE_RULES.city.order;
    castleScalePill.textContent = isCityOrHigher
      ? `✦ ${currentScaleRule.label}`
      : "Town";
    castleScalePill.dataset["upgraded"] = isCityOrHigher ? "true" : "false";

    castleScaleCostRow.replaceChildren();
    if (isCityOrHigher) {
      const limits = getActiveLimits(progression);
      castleScaleMeta.textContent = `${currentScaleRule.label} Charter active · ${counts.structures}/${limits.maxStructures} structures · ${counts.npcs}/${limits.maxNpcs} folk. Gemini now evaluates creations at ${currentScaleRule.label} scale.`;
      castleScaleCostRow.hidden = true;
      castleUpgradeCityBtn.hidden = true;
    } else {
      const cityRule = SCALE_RULES.city;
      const evalCity = evaluateScaleUnlock(progression, "city", counts);
      castleScaleMeta.textContent = evalCity.milestonesMet
        ? `Ready to elevate Town → City (${cityRule.maxStructures} structures · ${cityRule.maxNpcs} folk · City-scale Gemini appraisals).`
        : `Expand your town first (${counts.structures}/${cityRule.requiredStructures} structures · ${counts.npcs}/${cityRule.requiredNpcs} folk) to unlock City scale.`;

      castleScaleCostRow.hidden = false;
      if (progression.sandboxMode) {
        const freeTag = document.createElement("span");
        freeTag.className = "parchment-cost-free";
        freeTag.textContent = "Free (Sandbox)";
        castleScaleCostRow.appendChild(freeTag);
      } else {
        const costEntries: Array<{
          id: "res-ink" | "res-coins" | "res-supplies";
          val: number;
          have: number;
        }> = [
          { id: "res-ink", val: cityRule.unlockCost.ink, have: progression.resources.ink },
          { id: "res-coins", val: cityRule.unlockCost.coins, have: progression.resources.coins },
          {
            id: "res-supplies",
            val: cityRule.unlockCost.supplies,
            have: progression.resources.supplies,
          },
        ];
        for (const c of costEntries) {
          if (c.val <= 0) continue;
          castleScaleCostRow.appendChild(
            createResourceChip(c.id, `−${c.val}`, c.have < c.val ? "deficit" : "normal"),
          );
        }
      }

      castleUpgradeCityBtn.hidden = false;
      castleUpgradeCityBtn.disabled = !evalCity.canUnlockNow;
      castleUpgradeCityBtn.textContent = evalCity.canUnlockNow
        ? "✦ Upgrade Town → City"
        : "Upgrade Town → City";
      setInkTooltip(
        castleUpgradeCityBtn,
        evalCity.canUnlockNow
          ? `Elevate your realm to City scale (${progression.sandboxMode ? "Free in Sandbox" : formatCostShort(cityRule.unlockCost)})`
          : evalCity.missingReason ?? "Meet milestones and resources to upgrade to City scale",
        "top",
      );
    }

    // --- Section II: Settlement Folk Roster + Recruit + Camera Reveal ---
    const npcs = Array.from(items.values())
      .filter((i) => i.role === "npc")
      .sort((a, b) => Number(b.isRuler) - Number(a.isRuler) || a.order - b.order);

    const foundingStage = getActiveFoundingStage();
    castleNpcTitle.textContent = `Settlement Folk (${npcs.length})`;
    castleRecruitNpcBtn.textContent =
      foundingStage === "need_ruler" ? "♛ Inscribe Ruler" : "+ Recruit Folk";
    castleRecruitNpcBtn.disabled = isPenBusy();
    setInkTooltip(
      castleRecruitNpcBtn,
      isPenBusy()
        ? "Ink pen is currently drawing — wait for it to return"
        : foundingStage === "need_ruler"
          ? "Sketch or describe your founding King, Queen, or Ruler"
          : `Sketch or recruit a new medieval NPC (Housing ${housingText})`,
      "top",
    );

    castleNpcList.replaceChildren();
    if (npcs.length === 0) {
      const empty = document.createElement("div");
      empty.className = "parchment-castle-empty";
      empty.textContent =
        foundingStage === "need_ruler"
          ? "No ruler crowned yet. Click 'Inscribe Ruler' to crown your King or Queen."
          : "No townsfolk on the parchment yet. Click '+ Recruit Folk' to invite one.";
      castleNpcList.appendChild(empty);
      return;
    }

    for (const npc of npcs) {
      const card = document.createElement("div");
      card.className = "parchment-castle-npc-row";
      card.dataset["npcId"] = npc.id;

      const thumb = document.createElement("img");
      thumb.className = "parchment-castle-npc-thumb";
      thumb.src = getItemDisplayUrl(npc);
      thumb.alt = npc.label;
      thumb.draggable = false;

      const info = document.createElement("div");
      info.className = "parchment-castle-npc-info";

      const nameLine = document.createElement("div");
      nameLine.className = "parchment-castle-npc-name";
      nameLine.textContent = `${npc.isRuler ? "♛ " : ""}${npc.label}`;

      const roleLine = document.createElement("div");
      roleLine.className = "parchment-castle-npc-role";
      const upkeepText = npc.foodUpkeep > 0 ? ` · ${npc.foodUpkeep} Food/loop` : "";
      const traitText = !npc.canWork ? " · ♪ Playful" : "";
      roleLine.textContent = `${npc.npcRole || "Townsfolk"}${traitText}${upkeepText}`;

      const locLine = document.createElement("div");
      locLine.className = "parchment-castle-npc-loc";
      const insideBuilding = npc.insideStructureId
        ? items.get(npc.insideStructureId)
        : undefined;
      if (insideBuilding) {
        locLine.dataset["inside"] = "true";
        locLine.textContent = `Inside ${insideBuilding.label}`;
      } else if (npc.npcRuntime) {
        locLine.textContent = formatNpcStepSummary(npc.npcRuntime);
      } else {
        locLine.textContent = "On parchment";
      }

      info.append(nameLine, roleLine, locLine);

      const hasWorkWarn = Boolean(npc.fitResult && !npc.fitResult.canWorkNow);
      const hasRestWarn = Boolean(npc.fitResult && !npc.fitResult.canRestNow);
      if (npc.isHungry || hasWorkWarn || hasRestWarn) {
        const warnLine = document.createElement("div");
        warnLine.className = "parchment-castle-npc-warn";
        const warns: string[] = [];
        if (npc.isHungry) warns.push("Hungry");
        if (hasWorkWarn) warns.push("No work");
        if (hasRestWarn) warns.push("No rest");
        warnLine.textContent = `! ${warns.join(" · ")}`;
        info.appendChild(warnLine);
      }

      const actions = document.createElement("div");
      actions.className = "parchment-castle-npc-actions";

      const locateBtn = document.createElement("button");
      locateBtn.type = "button";
      locateBtn.className = "parchment-castle-mini-btn";
      locateBtn.dataset["castleAction"] = "locate-npc";
      locateBtn.dataset["npcId"] = npc.id;
      locateBtn.textContent = "◎ Locate";
      setInkTooltip(
        locateBtn,
        insideBuilding
          ? `Reveal ${npc.label} inside ${insideBuilding.label}`
          : `Spotlight ${npc.label} on the parchment`,
        "top",
      );
      locateBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        locateNpc(npc.id);
      });

      const inspectBtn = document.createElement("button");
      inspectBtn.type = "button";
      inspectBtn.className = "parchment-castle-mini-btn";
      inspectBtn.dataset["castleAction"] = "inspect-npc";
      inspectBtn.dataset["npcId"] = npc.id;
      inspectBtn.textContent = "Inspect";
      setInkTooltip(inspectBtn, `Inspect ${npc.label}'s behavior loop`, "top");
      inspectBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        castleHubOpenItemId = null;
        selectItem(npc.id);
        npcInspectorOpenItemId = npc.id;
        editingStepIndex = null;
        addingStepOpen = false;
        lastLadderRenderKey = "";
        updateSelectionOverlay();
      });

      actions.append(locateBtn, inspectBtn);
      card.append(thumb, info, actions);
      castleNpcList.appendChild(card);
    }
  };

  const renderCatalogSheet = (): void => {
    if (!catalogOpen) {
      return;
    }

    const kindEntries = blueprintCatalog.getByKind(catalogKind);
    // Hide the contextual catalog immediately whenever it has no remembered items.
    if (kindEntries.length === 0) {
      setCatalogOpen(false);
      return;
    }

    const isNpcCatalog = catalogKind === "npc";
    catalogSheet.dataset["catalogKind"] = catalogKind;
    catalogTitleEl.textContent = isNpcCatalog
      ? "Remembered NPCs"
      : "Remembered Buildings";
    catalogSheet.setAttribute(
      "aria-label",
      isNpcCatalog ? "Remembered NPCs catalog" : "Remembered Buildings catalog",
    );
    catalogSearchInput.placeholder = isNpcCatalog
      ? "Search NPCs, roles, loops…"
      : "Search buildings, stats, tags…";

    const favCount = kindEntries.reduce((acc, e) => acc + (e.favorite ? 1 : 0), 0);
    catalogSubtitleEl.textContent =
      favCount > 0
        ? `${kindEntries.length} saved · ${favCount} ★`
        : `${kindEntries.length} saved`;
    catalogSearchClearBtn.hidden = catalogSearchQuery.trim().length === 0;

    // Reset active category if it no longer exists (including when Favorites drops to 0).
    const summaries = buildCategorySummaries(kindEntries);
    if (
      catalogCategoryFilter !== CATALOG_ALL_FILTER &&
      !summaries.some((s) => s.id === catalogCategoryFilter)
    ) {
      catalogCategoryFilter = CATALOG_ALL_FILTER;
    }

    // Render category chips (reusing first item's ink artwork or existing ink icons; zero new icon generation).
    catalogCategoriesBar.replaceChildren();
    for (const cat of summaries) {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "parchment-catalog-cat-chip";
      chip.setAttribute("role", "tab");
      const isActive = cat.id === catalogCategoryFilter;
      chip.setAttribute("aria-selected", String(isActive));
      chip.dataset["active"] = isActive ? "true" : "false";
      chip.dataset["categoryId"] = cat.id;

      const iconBox = document.createElement("span");
      iconBox.className = "parchment-catalog-cat-icon";
      iconBox.setAttribute("aria-hidden", "true");
      if (cat.id === CATALOG_FAVORITES_FILTER) {
        iconBox.textContent = "★";
        iconBox.classList.add("parchment-catalog-cat-star");
      } else if (cat.iconPreviewSvg) {
        const previewUrl = getCatalogPreviewDataUrl(
          cat.iconPreviewSvg,
          `cat-${catalogKind}-${cat.id}`,
        );
        if (previewUrl) {
          const img = document.createElement("img");
          img.className = "parchment-catalog-cat-art";
          img.src = previewUrl;
          img.alt = "";
          img.draggable = false;
          iconBox.appendChild(img);
        } else {
          iconBox.appendChild(createInkIconElement(cat.fallbackIconId, { size: 15 }));
        }
      } else {
        iconBox.appendChild(createInkIconElement(cat.fallbackIconId, { size: 15 }));
      }

      const nameEl = document.createElement("span");
      nameEl.className = "parchment-catalog-cat-name";
      nameEl.textContent = cat.label;

      const countEl = document.createElement("span");
      countEl.className = "parchment-catalog-cat-count";
      countEl.textContent = String(cat.count);

      chip.append(iconBox, nameEl, countEl);
      chip.addEventListener("click", (ev) => {
        ev.stopPropagation();
        catalogCategoryFilter = cat.id;
        catalogPage = 0;
        renderCatalogSheet();
      });
      catalogCategoriesBar.appendChild(chip);
    }

    const filtered = filterBlueprints(kindEntries, {
      kind: catalogKind,
      category: catalogCategoryFilter,
      query: catalogSearchQuery,
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / CATALOG_ITEMS_PER_PAGE));
    catalogPage = clamp(catalogPage, 0, totalPages - 1);
    const pageStart = catalogPage * CATALOG_ITEMS_PER_PAGE;
    const pageEntries = filtered.slice(pageStart, pageStart + CATALOG_ITEMS_PER_PAGE);

    catalogListEl.replaceChildren();
    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "parchment-catalog-empty";
      const msg = document.createElement("div");
      msg.textContent =
        catalogCategoryFilter === CATALOG_FAVORITES_FILTER && !catalogSearchQuery.trim()
          ? isNpcCatalog
            ? "No favorite NPCs yet. Star any NPC to pin it here."
            : "No favorite buildings yet. Star any building to pin it here."
          : isNpcCatalog
            ? "No remembered NPCs match this filter."
            : "No remembered buildings match this filter.";
      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "parchment-prompt-chip";
      resetBtn.textContent = "Show all saved";
      resetBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        catalogCategoryFilter = CATALOG_ALL_FILTER;
        catalogSearchQuery = "";
        catalogSearchInput.value = "";
        catalogPage = 0;
        renderCatalogSheet();
      });
      empty.append(msg, resetBtn);
      catalogListEl.appendChild(empty);
      catalogPagerRow.hidden = true;
      return;
    }

    const counts = getSettlementCounts();

    for (const entry of pageEntries) {
      const card = document.createElement("article");
      card.className = "parchment-catalog-card";
      card.dataset["blueprintId"] = entry.id;
      card.dataset["kind"] = entry.kind;

      const topRow = document.createElement("div");
      topRow.className = "parchment-catalog-card-top";

      const thumbBtn = document.createElement("button");
      thumbBtn.type = "button";
      thumbBtn.className = "parchment-catalog-thumb";
      thumbBtn.setAttribute("aria-label", `Place copy of ${entry.label}`);
      setInkTooltip(thumbBtn, `Place exact copy of ${entry.label}`, "top");
      const thumbUrl = getCatalogPreviewDataUrl(entry.rawSvg, entry.id);
      if (thumbUrl) {
        const img = document.createElement("img");
        img.className = "parchment-catalog-thumb-img";
        img.src = thumbUrl;
        img.alt = entry.label;
        img.draggable = false;
        thumbBtn.appendChild(img);
      }
      thumbBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        placeBlueprintFromCatalog(entry.id);
      });

      const info = document.createElement("div");
      info.className = "parchment-catalog-card-info";

      const titleRow = document.createElement("div");
      titleRow.className = "parchment-catalog-card-title-row";
      const nameEl = document.createElement("span");
      nameEl.className = "parchment-catalog-card-name";
      nameEl.textContent = entry.label;
      if (entry.summary) {
        setInkTooltip(nameEl, entry.summary, "top");
      }

      const cardBtns = document.createElement("div");
      cardBtns.className = "parchment-catalog-card-icons";

      const favBtn = document.createElement("button");
      favBtn.type = "button";
      favBtn.className = "parchment-rung-btn parchment-catalog-fav-btn";
      favBtn.dataset["catalogAction"] = "favorite";
      favBtn.dataset["favorite"] = entry.favorite ? "true" : "false";
      favBtn.setAttribute("aria-pressed", String(entry.favorite));
      favBtn.setAttribute(
        "aria-label",
        entry.favorite
          ? `Remove ${entry.label} from favorites`
          : `Add ${entry.label} to favorites`,
      );
      setInkTooltip(
        favBtn,
        entry.favorite ? "Unstar favorite" : "Star as favorite",
        "top",
      );
      favBtn.textContent = entry.favorite ? "★" : "☆";
      favBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        blueprintCatalog.toggleFavorite(entry.id);
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "parchment-rung-btn parchment-rung-del parchment-catalog-del-btn";
      delBtn.dataset["catalogAction"] = "delete";
      delBtn.setAttribute("aria-label", `Delete ${entry.label} from memory`);
      setInkTooltip(delBtn, "Delete from memory", "top");
      delBtn.textContent = "×";
      delBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        blueprintCatalog.remove(entry.id);
        catalogThumbUrlCache.delete(`${entry.id}:${entry.rawSvg.length}`);
        showStatusMessage(
          `Removed "${entry.label}" from ${entry.kind === "npc" ? "Remembered NPCs" : "Remembered Buildings"}.`,
          "info",
          2400,
        );
      });

      cardBtns.append(favBtn, delBtn);
      titleRow.append(nameEl, cardBtns);

      // Meta tags row: Gemini category + scale/tier or NPC role + interior/work trait
      const metaRow = document.createElement("div");
      metaRow.className = "parchment-catalog-card-meta";
      const catBadge = document.createElement("span");
      catBadge.className = "parchment-catalog-pill";
      catBadge.textContent = entry.catalogCategory;
      metaRow.appendChild(catBadge);

      const typeBadge = document.createElement("span");
      typeBadge.className = "parchment-catalog-submeta";
      if (entry.kind === "npc") {
        const stepsN = entry.loop?.steps.length ?? 0;
        const trait =
          !entry.canWork || !entry.grantsWorkYield
            ? "♪ Playful · no yield"
            : stepsN > 0
              ? `Working · ${stepsN}-step loop`
              : "Working";
        typeBadge.textContent = `${entry.npcRole || "Townsfolk"} · ${trait}`;
      } else {
        const scaleLabel = SCALE_RULES[entry.scaleLevel].label;
        const insideTag = entry.concealsInside ? "Enclosed" : "Open-air";
        const sizeWord = entry.sizeCategory
          ? `${entry.sizeCategory.charAt(0).toUpperCase()}${entry.sizeCategory.slice(1)}`
          : "";
        typeBadge.textContent = [scaleLabel, sizeWord, insideTag]
          .filter(Boolean)
          .join(" · ");
      }
      metaRow.appendChild(typeBadge);

      // Sims-like compact icon stats row (cost, housing, food upkeep, yields, conversions)
      const statsRow = document.createElement("div");
      statsRow.className = "parchment-catalog-stats";

      if (progression.sandboxMode) {
        const freeSpan = document.createElement("span");
        freeSpan.className = "parchment-catalog-stat-tag parchment-catalog-stat-gain";
        freeSpan.textContent = "Free";
        statsRow.appendChild(freeSpan);
      } else {
        const costs: Array<{
          id: "res-ink" | "res-coins" | "res-supplies";
          val: number;
          have: number;
        }> = [
          { id: "res-ink", val: entry.cost.ink, have: progression.resources.ink },
          { id: "res-coins", val: entry.cost.coins, have: progression.resources.coins },
          {
            id: "res-supplies",
            val: entry.cost.supplies,
            have: progression.resources.supplies,
          },
        ];
        for (const c of costs) {
          if (c.val <= 0) continue;
          const chip = createResourceChip(
            c.id,
            `−${c.val}`,
            c.have < c.val ? "deficit" : "normal",
          );
          chip.classList.add("parchment-catalog-stat-chip");
          statsRow.appendChild(chip);
        }
      }

      if (entry.kind === "npc") {
        const housingCheck = checkHousingCapacity(
          progression,
          counts.housingUsed ?? counts.npcs,
          counts.housingCapacity ?? 0,
          entry.housingCost,
        );
        const hChip = createResourceChip(
          "res-housing",
          `−${entry.housingCost}`,
          housingCheck.allowed ? "normal" : "deficit",
        );
        hChip.classList.add("parchment-catalog-stat-chip");
        statsRow.appendChild(hChip);

        const upkeep = entry.foodUpkeep ?? (entry.canWork ? 2 : 1);
        if (upkeep > 0) {
          const uChip = createResourceChip("res-supplies", `${upkeep}/loop`, "normal");
          uChip.classList.add("parchment-catalog-stat-chip");
          setInkTooltip(uChip, `Consumes ${upkeep} Food/Supplies per loop cycle`, "top");
          statsRow.appendChild(uChip);
        }
      } else {
        if (entry.housingSlots > 0) {
          const hChip = createResourceChip(
            "res-housing",
            `+${entry.housingSlots}`,
            "gain",
          );
          hChip.classList.add("parchment-catalog-stat-chip");
          statsRow.appendChild(hChip);
        }
        if (entry.conversion) {
          const convTag = document.createElement("span");
          convTag.className = "parchment-catalog-stat-tag parchment-catalog-stat-conv";
          convTag.textContent = entry.conversion.description;
          statsRow.appendChild(convTag);
        } else if (entry.visitYield) {
          const yEntries: Array<{
            id: "res-ink" | "res-coins" | "res-supplies";
            val: number;
          }> = [
            { id: "res-ink", val: entry.visitYield.ink },
            { id: "res-coins", val: entry.visitYield.coins },
            { id: "res-supplies", val: entry.visitYield.supplies },
          ];
          for (const y of yEntries) {
            if (y.val <= 0) continue;
            const yChip = createResourceChip(y.id, `+${y.val}`, "gain");
            yChip.classList.add("parchment-catalog-stat-chip");
            statsRow.appendChild(yChip);
          }
        }
      }

      info.append(titleRow, metaRow, statsRow);
      topRow.append(thumbBtn, info);

      const footRow = document.createElement("div");
      footRow.className = "parchment-catalog-card-foot";
      const summaryEl = document.createElement("span");
      summaryEl.className = "parchment-catalog-card-summary";
      summaryEl.textContent =
        entry.kind === "npc"
          ? entry.loop?.summary || entry.summary || "Saved NPC blueprint"
          : entry.summary || `${entry.subject} blueprint`;

      const scaleLocked = !isScaleUnlocked(progression, entry.scaleLevel);
      const placeBtn = document.createElement("button");
      placeBtn.type = "button";
      placeBtn.className = "parchment-catalog-place-btn";
      placeBtn.dataset["catalogAction"] = "place";
      placeBtn.textContent = scaleLocked
        ? `${SCALE_RULES[entry.scaleLevel].label} locked`
        : "Place";
      placeBtn.disabled = scaleLocked;
      if (scaleLocked) {
        setInkTooltip(
          placeBtn,
          `Unlock ${SCALE_RULES[entry.scaleLevel].label} scale first (or enable Sandbox)`,
          "top",
        );
      } else {
        setInkTooltip(
          placeBtn,
          `Place an exact copy of "${entry.label}" without regenerating AI art`,
          "top",
        );
      }
      placeBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        placeBlueprintFromCatalog(entry.id);
      });

      footRow.append(summaryEl, placeBtn);
      card.append(topRow, footRow);
      catalogListEl.appendChild(card);
    }

    if (filtered.length > CATALOG_ITEMS_PER_PAGE) {
      catalogPagerRow.hidden = false;
      catalogPagerPrevBtn.disabled = catalogPage <= 0;
      catalogPagerNextBtn.disabled = catalogPage >= totalPages - 1;
      const pageEnd = Math.min(filtered.length, pageStart + CATALOG_ITEMS_PER_PAGE);
      catalogPagerLabel.textContent = `${pageStart + 1}–${pageEnd} of ${filtered.length}`;
    } else {
      catalogPagerRow.hidden = true;
    }
  };

  const setCatalogOpen = (open: boolean, kind?: BlueprintKind): void => {
    if (!open) {
      catalogOpen = false;
      catalogSheet.hidden = true;
      return;
    }

    const targetKind = kind ?? catalogKind;
    // Never open an empty contextual catalog.
    if (blueprintCatalog.getByKind(targetKind).length === 0) {
      catalogOpen = false;
      catalogSheet.hidden = true;
      return;
    }

    if (targetKind !== catalogKind) {
      catalogKind = targetKind;
      catalogCategoryFilter = CATALOG_ALL_FILTER;
      catalogSearchQuery = "";
      catalogSearchInput.value = "";
      catalogPage = 0;
    }

    catalogOpen = true;
    catalogSheet.hidden = false;
    // Keep stationary right-hand folio slot mutually exclusive with NPC & Castle sheets.
    if (npcInspectorOpenItemId || castleHubOpenItemId) {
      npcInspectorOpenItemId = null;
      castleHubOpenItemId = null;
      editingStepIndex = null;
      addingStepOpen = false;
      lastLadderRenderKey = "";
      npcInspector.hidden = true;
      castleSheet.hidden = true;
    }
    renderCatalogSheet();
  };

  const openContextualCatalog = (kind: BlueprintKind): boolean => {
    if (blueprintCatalog.getByKind(kind).length === 0) {
      setCatalogOpen(false);
      return false;
    }
    setCatalogOpen(true, kind);
    return true;
  };

  const requestAsyncGeminiCategory = (entry: BlueprintEntry): void => {
    if (
      !categorizeBlueprint ||
      entry.categorySource === "gemini" ||
      catalogCategorizingIds.has(entry.id)
    ) {
      return;
    }
    catalogCategorizingIds.add(entry.id);
    const existingCategories = blueprintCatalog.getDynamicCategories(entry.kind);
    const request: CategorizeBlueprintRequest = {
      kind: entry.kind,
      label: entry.label,
      subject: entry.subject,
      ...(entry.npcRole !== undefined ? { npcRole: entry.npcRole } : {}),
      ...(entry.summary !== undefined ? { summary: entry.summary } : {}),
      scale: entry.scaleLevel,
      ...(existingCategories.length > 0 ? { existingCategories } : {}),
    };

    const timeoutPromise = new Promise<undefined>((resolve) => {
      window.setTimeout(() => resolve(undefined), 12_000);
    });

    void Promise.race([
      categorizeBlueprint(request).catch(() => undefined),
      timeoutPromise,
    ])
      .then((res) => {
        if (res && res.ok && res.data.category) {
          blueprintCatalog.updateCategory(
            entry.id,
            res.data.category,
            res.data.source,
          );
        }
      })
      .finally(() => {
        catalogCategorizingIds.delete(entry.id);
      });
  };

  const rememberBlueprintWithCategory = (
    input: RememberBlueprintInput,
  ): BlueprintEntry | undefined => {
    // Never save unique starter entities (Main Castle / starting King/Ruler) into remembered catalogs.
    if (isStarterUniqueBlueprint(input)) {
      return undefined;
    }
    const saved = blueprintCatalog.remember(input);
    if (!saved) {
      return undefined;
    }
    if (
      saved.categorySource !== "gemini" ||
      saved.catalogCategory === FALLBACK_CATALOG_CATEGORY
    ) {
      requestAsyncGeminiCategory(saved);
    }
    return saved;
  };

  const pickOpenCatalogPreviewCenter = (
    role: ParchmentLayerRole,
  ): { centerX: number; centerY: number } => {
    const existingCount = Array.from(items.values()).filter(
      (i) => i.role === role,
    ).length;
    if (role === "map") {
      return defaultPlacementCenter("map", existingCount);
    }
    // Keep initial catalog preview clear of the right-hand stationary folio when open.
    const candidates: ReadonlyArray<{ x: number; y: number }> = catalogOpen
      ? [
          { x: 0.42, y: 0.5 },
          { x: 0.28, y: 0.42 },
          { x: 0.52, y: 0.36 },
          { x: 0.32, y: 0.64 },
          { x: 0.54, y: 0.64 },
          { x: 0.24, y: 0.28 },
          { x: 0.46, y: 0.26 },
        ]
      : [
          { x: 0.5, y: 0.5 },
          { x: 0.34, y: 0.54 },
          { x: 0.66, y: 0.46 },
          { x: 0.44, y: 0.34 },
          { x: 0.58, y: 0.66 },
          { x: 0.3, y: 0.36 },
          { x: 0.7, y: 0.64 },
        ];
    const picked = candidates[existingCount % candidates.length];
    return {
      centerX: picked ? picked.x : 0.44,
      centerY: picked ? picked.y : 0.5,
    };
  };

  const placeBlueprintFromCatalog = (id: string): boolean => {
    if (isPenBusy()) {
      showStatusMessage(
        "Ink pen is currently drawing — wait for it to return before placing another blueprint.",
        "info",
        3000,
      );
      return false;
    }
    const entry = blueprintCatalog.getById(id);
    if (!entry) {
      return false;
    }

    if (!isScaleUnlocked(progression, entry.scaleLevel)) {
      showStatusMessage(
        `Unlock ${SCALE_RULES[entry.scaleLevel].label} scale before placing "${entry.label}" (or enable Dev Sandbox).`,
        "warning",
        4600,
      );
      return false;
    }

    let prepared: SanitizedSvg;
    try {
      prepared = prepareSvgForParchment(entry.rawSvg, {
        monochromeInk: true,
        silhouetteCutout: entry.role !== "map",
      });
    } catch (error) {
      const msg =
        error instanceof Error
          ? error.message
          : "Saved blueprint SVG could not be prepared.";
      showStatusMessage(msg, "warning", 4600);
      return false;
    }

    const { width: stageW, height: stageH } = getStageSize();
    let savedDraft: RegionEditDraft | undefined;
    let placementRect: RectBox | undefined;

    if (
      pendingRegion &&
      !pendingRegion.generating &&
      pendingRegion.kind === entry.kind
    ) {
      savedDraft = {
        kind: pendingRegion.kind,
        rect: { ...pendingRegion.rect },
        mode: regionMode,
        text: promptInput.value.trim(),
        sketchSnapshot: sketchPad?.captureSnapshot(),
      };
      placementRect = { ...pendingRegion.rect };
    } else if (
      pendingPreview?.regionDraft &&
      pendingPreview.regionDraft.kind === entry.kind
    ) {
      savedDraft = pendingPreview.regionDraft;
      placementRect = { ...savedDraft.rect };
    }

    let centerX: number;
    let centerY: number;
    let regionBounds: { widthRatio: number; heightRatio: number } | undefined;
    let regionAreaRatio = entry.regionAreaRatio;

    if (placementRect) {
      centerX = clamp(
        (placementRect.left + placementRect.width * 0.5) / Math.max(stageW, 1),
        0.04,
        0.96,
      );
      centerY = clamp(
        (placementRect.top + placementRect.height * 0.5) / Math.max(stageH, 1),
        0.04,
        0.96,
      );
      regionBounds = {
        widthRatio: Math.max(36, placementRect.width) / Math.max(stageW, 1),
        heightRatio: Math.max(36, placementRect.height) / Math.max(stageH, 1),
      };
      regionAreaRatio =
        (placementRect.width * placementRect.height) /
        Math.max(1, stageW * stageH);
    } else {
      const center = pickOpenCatalogPreviewCenter(entry.role);
      centerX = center.centerX;
      centerY = center.centerY;
      regionBounds = entry.regionBounds ? { ...entry.regionBounds } : undefined;
    }

    openPreview({
      kind: entry.kind,
      subject: entry.subject,
      label: entry.label,
      npcRole: entry.npcRole,
      role: entry.role,
      scaleLevel: entry.scaleLevel,
      tier: entry.tier,
      cacheKey: entry.cacheKey,
      rawSvg: entry.rawSvg,
      sanitized: prepared,
      centerX,
      centerY,
      scale: 1,
      regionBounds,
      regionAreaRatio,
      cost: { ...entry.cost },
      housingSlots: entry.housingSlots,
      housingCost: entry.housingCost,
      foodUpkeep: entry.foodUpkeep ?? (entry.kind === "npc" ? (entry.canWork ? 2 : 1) : 0),
      visitYield: entry.visitYield ? { ...entry.visitYield } : undefined,
      ...(entry.conversion !== undefined
        ? {
            conversion: {
              input: { ...entry.conversion.input },
              output: { ...entry.conversion.output },
              trigger: entry.conversion.trigger,
              description: entry.conversion.description,
            },
          }
        : {}),
      ...(entry.workRoles !== undefined ? { workRoles: [...entry.workRoles] } : {}),
      ...(entry.supportsRest !== undefined
        ? { supportsRest: entry.supportsRest }
        : {}),
      sizeCategory: entry.sizeCategory,
      ...(entry.recommendedScale !== undefined
        ? { recommendedScale: entry.recommendedScale }
        : {}),
      ...(entry.anchors !== undefined ? { anchors: entry.anchors } : {}),
      ...(entry.kind === "structure" && getActiveFoundingStage() === "need_main_building"
        ? {
            isMainBuilding: true,
            housingSlots: Math.max(2, entry.housingSlots),
            supportsRest: true,
            visitYield: {
              ink: Math.max(1, entry.visitYield?.ink ?? 2),
              coins: Math.max(1, entry.visitYield?.coins ?? 3),
              supplies: Math.max(1, entry.visitYield?.supplies ?? 2),
            },
          }
        : entry.isMainBuilding
          ? { isMainBuilding: true }
          : {}),
      ...(entry.kind === "npc" && getActiveFoundingStage() === "need_ruler"
        ? {
            isRuler: true,
            canWork: true,
            grantsWorkYield: true,
            foodUpkeep: 1,
          }
        : entry.isRuler
          ? { isRuler: true }
          : {}),
      ...(entry.creationCategory !== undefined
        ? { creationCategory: entry.creationCategory }
        : {}),
      catalogCategory: entry.catalogCategory,
      ...(entry.drawingPrompt !== undefined
        ? { drawingPrompt: entry.drawingPrompt }
        : {}),
      ...(savedDraft !== undefined ? { regionDraft: savedDraft } : {}),
      sourceBlueprintId: entry.id,
      concealsInside: entry.concealsInside,
      canWork: entry.canWork,
      grantsWorkYield: entry.grantsWorkYield,
      summary: entry.summary,
      source: entry.categorySource,
      loop: entry.loop
        ? (JSON.parse(JSON.stringify(entry.loop)) as CompiledNpcLoop)
        : undefined,
      loopInstruction: entry.loopInstruction,
    });

    // Hide the right-hand folio if the fitted preview or confirm bar would overlap it.
    if (catalogOpen && pendingPreview) {
      const previewBox = getPreviewBox(pendingPreview, stageW, stageH);
      const previewRightEdge = Math.max(
        previewBox.left + previewBox.width,
        previewBox.left + previewBox.width * 0.5 + 150,
      );
      if (previewRightEdge > stageW - 352) {
        setCatalogOpen(false);
      }
    }

    showStatusMessage(
      savedDraft
        ? `Placed "${entry.label}" into your selected area — confirm to ink, Back to Edit for your draft, or cancel.`
        : `Ready to place "${entry.label}" — drag into position and confirm.`,
      "info",
      3800,
    );
    return true;
  };

  const unsubscribeCatalog = blueprintCatalog.subscribe(() => {
    renderCatalogSheet();
  });

  syncPenBusyUi = (): void => {
    const busy = isPenBusy();
    const phase = activeInkPen.getPhase();
    stage.dataset["penBusy"] = busy ? "true" : "false";
    stage.dataset["penPhase"] = phase;

    drawToolBtn.dataset["penBusy"] = busy ? "true" : "false";
    drawToolBtn.setAttribute("aria-disabled", String(busy));
    setInkTooltip(
      drawToolBtn,
      busy
        ? "Ink pen is actively drawing on the parchment — wait for it to return"
        : "Draw Region (2) — drag on parchment to sketch ink structures",
      "top",
    );

    castleRecruitNpcBtn.disabled = busy;

    redrawBtn.disabled =
      busy ||
      Boolean(selectedId && items.get(selectedId)?.busyAction !== undefined);
  };

  const syncToolUi = (): void => {
    stage.dataset["tool"] = activeTool;
    artLayer.dataset["tool"] = activeTool;
    for (const [mode, btn] of toolButtons.entries()) {
      const active = mode === activeTool;
      btn.dataset["active"] = active ? "true" : "false";
      btn.setAttribute("aria-checked", String(active));
    }
    syncPenBusyUi();
    syncFoundingBanner();
  };

  const setTool = (nextTool: ParchmentToolMode): void => {
    // Prevent re-entering pen drawing while the ink pen is actively traveling/drawing/returning.
    if (nextTool === "draw" && isPenBusy()) {
      showStatusMessage(
        "Ink pen is busy drawing on the parchment — you can inspect NPCs or HUD while it finishes.",
        "info",
        3000,
      );
      return;
    }

    activeTool = nextTool;
    syncToolUi();
    if (nextTool === "draw") {
      // Draw mode focuses purely on region selection & placement without editing placed objects.
      selectItem(null);
      if (!pendingRegion) {
        openContextualCatalog("structure");
      }
    } else if (nextTool === "erase") {
      selectItem(null);
      setCatalogOpen(false);
    } else if (nextTool === "select") {
      // Keep any active generation or pending creation area intact while inspecting placed objects.
      setCatalogOpen(false);
    }
  };

  const syncGlobalLoopHud = (): void => {
    let loopingCount = 0;
    let playingCount = 0;
    for (const item of items.values()) {
      if (item.npcRuntime) {
        loopingCount += 1;
        if (item.npcRuntime.status === "playing") {
          playingCount += 1;
        }
      }
    }
    globalLoopGroup.hidden = loopingCount === 0;
    const isPlaying = playingCount > 0;
    globalPlayBtn.textContent = isPlaying ? "‖" : "▸";
    globalPlayBtn.setAttribute(
      "aria-label",
      isPlaying ? "Pause NPC loops" : "Play NPC loops",
    );
    setInkTooltip(
      globalPlayBtn,
      isPlaying
        ? "Pause all NPC behavior loops"
        : "Play all NPC behavior loops",
      "top",
    );
  };

  const ensureNpcBadge = (item: ParchmentItemState): HTMLDivElement | undefined => {
    if (!item.npcRuntime) {
      if (item.badgeElement) {
        item.badgeElement.remove();
        item.badgeElement = undefined;
      }
      return undefined;
    }
    if (!item.badgeElement) {
      const badge = document.createElement("div");
      badge.className = "parchment-npc-badge";
      npcBadgesLayer.appendChild(badge);
      item.badgeElement = badge;
    }
    return item.badgeElement;
  };

  const updateNpcBadge = (
    item: ParchmentItemState,
    box: RectBox,
  ): void => {
    const badge = ensureNpcBadge(item);
    if (!badge || !item.npcRuntime) {
      return;
    }
    const isHidden = Boolean(item.insideStructureId);
    if (item.lastBadgeHidden !== isHidden) {
      badge.hidden = isHidden;
      item.lastBadgeHidden = isHidden;
    }
    if (isHidden) {
      return;
    }
    const rt = item.npcRuntime;
    const prefix = rt.activeReaction
      ? "!"
      : rt.status === "playing"
        ? "▸"
        : rt.status === "completed"
          ? "✓"
          : "‖";
    const nextText = `${prefix} ${formatNpcStepSummary(rt)}`;
    if (item.lastBadgeText !== nextText) {
      badge.textContent = nextText;
      item.lastBadgeText = nextText;
    }
    const nextStatus = rt.activeReaction ? "reaction" : rt.status;
    if (item.lastBadgeStatus !== nextStatus) {
      badge.dataset["status"] = nextStatus;
      item.lastBadgeStatus = nextStatus;
    }
    badge.style.transform = `translate3d(${(box.left + box.width * 0.5).toFixed(1)}px, ${(box.top + box.height + 4).toFixed(1)}px, 0) translateX(-50%)`;
  };

  const ensureNpcStatusElement = (item: ParchmentItemState): HTMLDivElement | undefined => {
    if (item.role !== "npc") {
      if (item.statusElement) {
        item.statusElement.remove();
        item.statusElement = undefined;
      }
      return undefined;
    }
    if (!item.statusElement) {
      const container = document.createElement("div");
      container.className = "parchment-npc-status-ring";
      container.dataset["npcId"] = item.id;
      container.addEventListener("pointerdown", (ev) => ev.stopPropagation());
      npcStatusLayer.appendChild(container);
      item.statusElement = container;
    }
    return item.statusElement;
  };

  const updateNpcStatusIcons = (
    item: ParchmentItemState,
    box: RectBox,
  ): void => {
    if (item.role !== "npc") {
      return;
    }
    const workTooltip = item.isHungry
      ? `Hungry: Need ${item.foodUpkeep} Food/Supplies for upkeep before ${item.label} can earn work yields.`
      : item.canWork && item.fitResult && !item.fitResult.canWorkNow
        ? item.fitResult.workIssue ||
          `Cannot work: No logical workplace or work step available for ${item.label}.`
        : "";
    const restTooltip =
      item.fitResult && !item.fitResult.canRestNow
        ? item.fitResult.restIssue ||
          `Cannot rest: Missing a Rest step or resting place for ${item.label}.`
        : "";

    const shouldShow =
      !item.insideStructureId && (workTooltip.length > 0 || restTooltip.length > 0);

    if (!shouldShow) {
      if (item.statusElement) {
        item.statusElement.hidden = true;
      }
      return;
    }

    const container = ensureNpcStatusElement(item);
    if (!container) {
      return;
    }
    container.hidden = false;

    const statusKey = `${workTooltip}|${restTooltip}`;
    if (item.lastStatusKey !== statusKey) {
      item.lastStatusKey = statusKey;
      container.replaceChildren();

      const makeStatusBadge = (
        kind: "no-work" | "no-rest",
        glyphSvg: string,
        ariaLabel: string,
        tooltipText: string,
      ): HTMLButtonElement => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "parchment-npc-status-icon";
        btn.dataset["statusKind"] = kind;
        btn.setAttribute("aria-label", ariaLabel);
        setInkTooltip(btn, tooltipText, "top");
        btn.appendChild(
          makeGlyphImg(glyphSvg, kind === "no-work" ? "#7c2210" : "#3a2410"),
        );
        btn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          selectItem(item.id);
          npcInspectorOpenItemId = item.id;
          editingStepIndex = null;
          addingStepOpen = false;
          lastLadderRenderKey = "";
          updateSelectionOverlay();
        });
        return btn;
      };

      if (workTooltip) {
        container.appendChild(
          makeStatusBadge(
            "no-work",
            ACTION_GLYPHS.statusNoWork,
            `Work issue for ${item.label}`,
            workTooltip,
          ),
        );
      }
      if (restTooltip) {
        container.appendChild(
          makeStatusBadge(
            "no-rest",
            ACTION_GLYPHS.statusNoRest,
            `Rest issue for ${item.label}`,
            restTooltip,
          ),
        );
      }
    }

    const x = box.left + box.width * 0.5;
    const y = Math.max(8, box.top - 30);
    container.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translateX(-50%)`;
  };

  const updateSelectedNpcTrail = (
    selected: ParchmentItemState | undefined,
    stageW: number,
    stageH: number,
  ): void => {
    if (!selected?.npcRuntime) {
      if (npcTrailSvg.style.display !== "none") {
        npcTrailSvg.style.display = "none";
      }
      return;
    }
    const x1 = (selected.centerX * stageW).toFixed(1);
    const y1 = (selected.centerY * stageH).toFixed(1);
    const x2 = (selected.npcRuntime.targetX * stageW).toFixed(1);
    const y2 = (selected.npcRuntime.targetY * stageH).toFixed(1);

    if (npcTrailSvg.style.display !== "block") {
      npcTrailSvg.style.display = "block";
    }
    const vb = `0 0 ${Math.max(1, Math.round(stageW))} ${Math.max(1, Math.round(stageH))}`;
    if (lastTrailViewBox !== vb) {
      npcTrailSvg.setAttribute("viewBox", vb);
      lastTrailViewBox = vb;
    }
    npcTrailLine.setAttribute("x1", x1);
    npcTrailLine.setAttribute("y1", y1);
    npcTrailLine.setAttribute("x2", x2);
    npcTrailLine.setAttribute("y2", y2);
    npcTrailTarget.setAttribute("cx", x2);
    npcTrailTarget.setAttribute("cy", y2);
  };

  const stopAnimationLoopIfIdle = (): void => {
    let anyPlaying = false;
    for (const item of items.values()) {
      if (item.npcRuntime?.status === "playing") {
        anyPlaying = true;
        break;
      }
    }
    if (!anyPlaying && animationFrameId !== undefined) {
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = undefined;
      lastFrameTimestamp = undefined;
    }
  };

  const runAnimationFrame = (timestamp: number): void => {
    animationFrameId = undefined;
    const dtMs =
      lastFrameTimestamp !== undefined ? Math.max(0, timestamp - lastFrameTimestamp) : 16;
    lastFrameTimestamp = timestamp;

    const { width: stageW, height: stageH } = getStageSize();
    const landmarks = getLandmarks();
    let anyPlaying = false;
    let shouldEmit = false;
    let anyInteriorChanged = false;
    let selectedStateChanged = false;

    for (const item of items.values()) {
      const rt = item.npcRuntime;
      if (!rt || rt.status !== "playing") {
        continue;
      }
      if (dragState?.itemId === item.id) {
        anyPlaying = true;
        continue;
      }

      const prevPhase = rt.phase;
      const advanced = advanceNpcRuntime(
        rt,
        dtMs,
        item.centerX,
        item.centerY,
        landmarks,
      );
      const moved =
        Math.abs(advanced.x - item.centerX) > 1e-5 ||
        Math.abs(advanced.y - item.centerY) > 1e-5;
      item.centerX = advanced.x;
      item.centerY = advanced.y;
      const interiorChanged = syncNpcInteriorState(item);
      if (interiorChanged) {
        anyInteriorChanged = true;
      }
      const phaseChanged = rt.phase !== prevPhase;
      if (
        moved ||
        phaseChanged ||
        advanced.stepChanged ||
        advanced.statusChanged ||
        advanced.reactionChanged ||
        interiorChanged
      ) {
        layoutItem(item, stageW, stageH);
      }

      if (advanced.completedStep) {
        awardNpcCompletedStep(
          item,
          advanced.completedStep.step,
          advanced.completedStep.matchedLandmarkId,
          Boolean(advanced.completedStep.loopCompleted),
        );
      }

      if (
        advanced.stepChanged ||
        advanced.statusChanged ||
        advanced.reactionChanged ||
        interiorChanged
      ) {
        shouldEmit = true;
        if (item.id === selectedId) {
          selectedStateChanged = true;
        }
      } else if (phaseChanged && item.id === selectedId) {
        selectedStateChanged = true;
      }
      if (rt.status === "playing") {
        anyPlaying = true;
      }
    }

    if (selectedId) {
      const selected = items.get(selectedId);
      if (selectedStateChanged || (anyInteriorChanged && selected?.role === "structure")) {
        updateSelectionOverlay();
      } else if (selected?.npcRuntime) {
        // Fast position-only sync during smooth movement frames (no sheet/frame/DOM rebuilds).
        syncSelectionPosition(selected, stageW, stageH);
      }
    }

    if (locateTargetNpcId) {
      syncLocateBeaconPosition();
    }

    if (shouldEmit) {
      if (castleHubOpenItemId) {
        const openCastle = items.get(castleHubOpenItemId);
        if (openCastle?.isMainBuilding) {
          renderMainCastleHub(openCastle);
        }
      }
      syncGlobalLoopHud();
      emitChange();
    }

    if (anyPlaying) {
      animationFrameId = window.requestAnimationFrame(runAnimationFrame);
    } else {
      lastFrameTimestamp = undefined;
    }
  };

  const ensureAnimationLoopRunning = (): void => {
    if (animationFrameId !== undefined) {
      return;
    }
    let anyPlaying = false;
    for (const item of items.values()) {
      if (item.npcRuntime?.status === "playing") {
        anyPlaying = true;
        break;
      }
    }
    if (anyPlaying) {
      lastFrameTimestamp = undefined;
      animationFrameId = window.requestAnimationFrame(runAnimationFrame);
    }
  };

  const getExistingBoxes = (excludeId?: string): ExistingPlacedBox[] => {
    const { width: stageW, height: stageH } = getStageSize();
    const boxes: ExistingPlacedBox[] = [];
    for (const item of items.values()) {
      if (item.id === excludeId) {
        continue;
      }
      boxes.push({
        id: item.id,
        label: item.label,
        role: item.role,
        rect: computeItemBox(
          {
            role: item.role,
            centerX: item.centerX,
            centerY: item.centerY,
            scale: item.scale,
            aspectRatio: item.sanitized.aspectRatio,
            regionBounds: item.regionBounds,
          },
          stageW,
          stageH,
        ),
      });
    }
    return boxes;
  };

  const showStatusMessage = (
    message: string,
    tone: "idle" | "info" | "warning" = "idle",
    autoResetMs?: number,
  ): void => {
    window.clearTimeout(statusResetTimer);
    if (!message.trim() || tone === "idle") {
      statusBanner.textContent = "";
      statusBanner.dataset["tone"] = "idle";
      statusBanner.hidden = true;
      return;
    }
    statusBanner.textContent = message;
    statusBanner.dataset["tone"] = tone;
    statusBanner.hidden = false;
    if (autoResetMs !== undefined) {
      statusResetTimer = window.setTimeout(() => {
        statusBanner.textContent = "";
        statusBanner.dataset["tone"] = "idle";
        statusBanner.hidden = true;
      }, autoResetMs);
    }
  };

  const clearPromptInlineError = (): void => {
    promptErrorEl.textContent = "";
    promptErrorEl.hidden = true;
  };

  let sketchPad: RegionSketchPadController | undefined;

  const syncRegionControlsUi = (): void => {
    const isSketch = regionMode === "sketch";
    const isNpc = pendingRegion?.kind === "npc";
    const isGenerating = Boolean(pendingRegion?.generating);
    const hasText = promptInput.value.trim().length > 0;
    const hasSketch = sketchPad?.hasInk() ?? false;

    regionModeSketchBtn.dataset["active"] = isSketch ? "true" : "false";
    regionModeSketchBtn.setAttribute("aria-checked", String(isSketch));
    regionModeSketchBtn.disabled = isGenerating;
    setInkTooltip(
      regionModeSketchBtn,
      isNpc
        ? "Ink Pen mode — sketch your NPC freehand inside the frame"
        : "Ink Pen mode — sketch freehand directly inside the selected region",
      "top",
    );

    regionModeTextBtn.dataset["active"] = !isSketch ? "true" : "false";
    regionModeTextBtn.setAttribute("aria-checked", String(!isSketch));
    regionModeTextBtn.disabled = isGenerating;
    regionTextAttachedPip.hidden = !hasText;
    setInkTooltip(
      regionModeTextBtn,
      isNpc
        ? "Text mode — describe your NPC & role (optional with sketch, or text-only)"
        : "Text mode — describe the structure in words (optional with sketch, or text-only)",
      "top",
    );

    regionSketchRing.hidden = !isSketch;
    regionTextForm.hidden = isSketch;
    const foundingStage = getActiveFoundingStage();
    const showMainChips = !isNpc && !pendingRegion?.redrawItemId && foundingStage === "need_main_building";
    const showRulerChips = isNpc && foundingStage === "need_ruler";
    mainBuildingSuggestionRow.hidden = !showMainChips;
    rulerSuggestionRow.hidden = !showRulerChips;
    suggestionRow.hidden = isNpc || showMainChips || activeScale !== "town";
    npcSuggestionRow.hidden = !isNpc || showRulerChips;

    const activeSketchTool = sketchPad?.getTool() ?? "pen";
    const penPreset = sketchPad?.getPenSize();
    const eraserPreset = sketchPad?.getEraserSize();

    sketchPenBtn.dataset["active"] = activeSketchTool === "pen" ? "true" : "false";
    sketchPenBtn.disabled = isGenerating;
    if (penPreset) {
      sketchPenSizeDot.style.width = `${penPreset.dotPx}px`;
      sketchPenSizeDot.style.height = `${penPreset.dotPx}px`;
      setInkTooltip(
        sketchPenBtn,
        activeSketchTool === "pen"
          ? `Ink Pen · ${penPreset.label} (click to cycle Fine / Medium / Bold)`
          : `Switch to Ink Pen (${penPreset.label})`,
        "bottom",
      );
    }

    sketchEraserBtn.dataset["active"] = activeSketchTool === "eraser" ? "true" : "false";
    sketchEraserBtn.disabled = isGenerating;
    if (eraserPreset) {
      sketchEraserSizeDot.style.width = `${eraserPreset.dotPx}px`;
      sketchEraserSizeDot.style.height = `${eraserPreset.dotPx}px`;
      setInkTooltip(
        sketchEraserBtn,
        activeSketchTool === "eraser"
          ? `Eraser · ${eraserPreset.label} (click to cycle Small / Medium / Large)`
          : `Switch to Eraser (${eraserPreset.label})`,
        "bottom",
      );
    }

    sketchConfirmBtn.disabled = isGenerating;
    sketchCancelBtn.disabled = isGenerating;
    textConfirmBtn.disabled = isGenerating;
    textCancelBtn.disabled = isGenerating;
    promptInput.disabled = isGenerating;

    const isRedraw = Boolean(pendingRegion?.redrawItemId);
    const confirmHint = isRedraw
      ? "Confirm & appraise redraw changes (delta cost ≥ 0)"
      : isNpc
        ? hasSketch && hasText
          ? `Confirm & draft NPC from sketch + "${promptInput.value.trim()}"`
          : hasSketch
            ? "Confirm & draft NPC from your sketch"
            : hasText
              ? `Confirm & draft NPC "${promptInput.value.trim()}"`
              : "Sketch your NPC inside the frame or switch to Text mode, then confirm"
        : hasSketch && hasText
          ? `Confirm & ink sketch + "${promptInput.value.trim()}"`
          : hasSketch
            ? "Confirm & ink structure from your sketch"
            : hasText
              ? `Confirm & ink "${promptInput.value.trim()}"`
              : "Sketch inside the frame or switch to Text mode, then confirm";
    setInkTooltip(sketchConfirmBtn, confirmHint, "bottom");
    setInkTooltip(textConfirmBtn, `${confirmHint} (Enter)`, "bottom");

    const meta = MAP_SCALES.find((entry) => entry.id === activeScale) ?? MAP_SCALES[0]!;
    if (isRedraw) {
      suggestionRow.hidden = true;
      npcSuggestionRow.hidden = true;
      mainBuildingSuggestionRow.hidden = true;
      rulerSuggestionRow.hidden = true;
      promptInput.placeholder =
        "Optional edit notes (e.g. add chimney, expand roof, turn into bakery)...";
    } else if (isNpc) {
      promptInput.placeholder =
        foundingStage === "need_ruler"
          ? hasSketch
            ? "Optional title for your King/Ruler (e.g. King Aldric, Queen Isolde)..."
            : "Crown your Ruler (e.g. Medieval King, Medieval Queen, Lord Steward)..."
          : hasSketch
            ? "Optional NPC notes or role (e.g. lantern keeper, baker, medieval fairy)..."
            : "Who joins your medieval town? (e.g. baker, guard, fairy, tinkerer...)";
    } else {
      promptInput.placeholder =
        foundingStage === "need_main_building"
          ? hasSketch
            ? "Optional name for your Main Building (e.g. Royal Keep, Town Hall)..."
            : "Name your Main Building (e.g. Royal Keep, Town Hall, Stone Stronghold)..."
          : hasSketch
            ? "Optional notes for your sketch (e.g. lantern tree, tavern, stone well)..."
            : meta.placeholder;
    }

    const canSketchNow = Boolean(pendingRegion && !isGenerating && isSketch);
    sketchPad?.setInteractive(canSketchNow);
    regionMarquee.dataset["sketchActive"] = canSketchNow ? "true" : "false";
  };

  sketchPad = createRegionSketchPad({
    canvas: sketchCanvas,
    onStrokeChange: () => {
      clearPromptInlineError();
      syncRegionControlsUi();
    },
  });

  const dismissPendingRegion = (preserveRedrawHidden = false): void => {
    window.clearTimeout(invalidMarqueeTimer);
    if (!preserveRedrawHidden && pendingRegion?.redrawItemId) {
      const target = items.get(pendingRegion.redrawItemId);
      if (target) {
        delete target.element.dataset["redrawing"];
      }
    }
    pendingRegion = undefined;
    regionMode = "sketch";
    sketchPad?.setInteractive(false);
    sketchPad?.clear();
    regionMarquee.hidden = true;
    delete regionMarquee.dataset["state"];
    delete regionMarquee.dataset["sketchActive"];
    delete regionMarquee.dataset["kind"];
    regionWarning.hidden = true;
    regionModeRing.hidden = true;
    regionControlsBar.hidden = true;
    promptInput.value = "";
    clearPromptInlineError();
  };

  const syncScaleUi = (): void => {
    const meta = MAP_SCALES.find((entry) => entry.id === activeScale) ?? MAP_SCALES[0]!;
    if (pendingRegion?.kind === "npc") {
      promptInput.placeholder = sketchPad?.hasInk()
        ? "Optional NPC notes or role (e.g. lantern keeper, baker, medieval fairy)..."
        : "Who joins your medieval realm? (e.g. baker, guard, fairy, tinkerer...)";
      suggestionRow.hidden = true;
      npcSuggestionRow.hidden = getActiveFoundingStage() === "need_ruler";
    } else {
      promptInput.placeholder = sketchPad?.hasInk()
        ? "Optional notes for your sketch (e.g. lantern tree, tavern, stone well)..."
        : meta.placeholder;
      suggestionRow.hidden =
        getActiveFoundingStage() === "need_main_building" ||
        (activeScale !== "town" && activeScale !== "city");
      npcSuggestionRow.hidden = true;
    }

    if (castleHubOpenItemId) {
      const openCastle = items.get(castleHubOpenItemId);
      if (openCastle?.isMainBuilding) {
        renderMainCastleHub(openCastle);
      }
    }
  };

  const unlockScale = (scale: MapScale): boolean => {
    const counts = getSettlementCounts();
    const prevCost = { ...SCALE_RULES[scale].unlockCost };
    const result = unlockMapScale(progression, scale, counts);
    if (!result.ok) {
      showStatusMessage(result.message, "warning", 5200);
      return false;
    }
    activeScale = scale;
    const mainCastle = getMainBuildingItem();
    if (!result.alreadyUnlocked && !progression.sandboxMode && mainCastle) {
      animateResourceBundleToLedger(
        mainCastle.centerX,
        mainCastle.centerY,
        prevCost,
        "spend",
      );
    }
    syncScaleUi();
    emitProgressionChange();
    updateSelectionOverlay();
    if (!result.alreadyUnlocked) {
      const rule = SCALE_RULES[scale];
      showStatusMessage(
        `Realm elevated to ${rule.label} scale! Unlocked ${rule.maxStructures} structures and ${rule.maxNpcs} folk slots — Gemini now appraises at ${rule.label} scale.`,
        "info",
        5200,
      );
    }
    return true;
  };

  const setScale = (scale: MapScale): void => {
    if (!isScaleUnlocked(progression, scale)) {
      unlockScale(scale);
      return;
    }
    activeScale = scale;
    syncScaleUi();
    emitProgressionChange();
    const meta = MAP_SCALES.find((entry) => entry.id === scale);
    if (meta) {
      showStatusMessage(meta.hint, "info", 3200);
    }
  };

  const setSandboxMode = (enabled: boolean): void => {
    progression.sandboxMode = enabled;
    syncScaleUi();
    syncFoundingBanner();
    updateSelectionOverlay();
    emitProgressionChange();
    showStatusMessage(
      enabled
        ? "Dev Sandbox enabled: free builds, founding bypass, and all map scales unlocked."
        : "Dev Sandbox disabled: town ledger costs and medieval charter progression active.",
      "info",
      3600,
    );
  };

  const grantDevResources = (delta?: Partial<ResourceBundle>): void => {
    const amount: ResourceBundle = {
      ink: delta?.ink ?? 100,
      coins: delta?.coins ?? 100,
      supplies: delta?.supplies ?? 100,
    };
    grantResources(progression, amount);
    syncScaleUi();
    updateSelectionOverlay();
    emitProgressionChange();
    showStatusMessage(
      `Treasury replenished (${formatRewardShort(amount)}).`,
      "info",
      2800,
    );
  };

  for (const [mode, btn] of toolButtons.entries()) {
    btn.addEventListener("click", (event) => {
      event.stopPropagation();
      setTool(mode);
    });
  }
  syncToolUi();
  syncScaleUi();
  emitProgressionChange();

  const positionFloatingNearRect = (
    floatingEl: HTMLElement,
    rect: RectBox,
    estimatedWidth: number,
    estimatedHeight: number,
  ): void => {
    const { width: stageW, height: stageH } = getStageSize();
    const margin = 12;
    const preferredLeft = rect.left + rect.width * 0.5 - estimatedWidth * 0.5;
    const clampedLeft = clamp(
      preferredLeft,
      margin,
      Math.max(margin, stageW - estimatedWidth - margin),
    );

    const spaceBelow = stageH - (rect.top + rect.height);
    const preferredTop =
      spaceBelow >= estimatedHeight + margin
        ? rect.top + rect.height + 10
        : Math.max(margin, rect.top - estimatedHeight - 10);

    floatingEl.style.left = `${clampedLeft}px`;
    floatingEl.style.top = `${clamp(preferredTop, margin, Math.max(margin, stageH - estimatedHeight - margin))}px`;
  };

  const emitChange = (): void => {
    if (listeners.size === 0) {
      return;
    }
    const ordered = sortItemsForRender(Array.from(items.values())).map(toSnapshot);
    for (const listener of listeners) {
      listener(ordered, selectedId);
    }
  };

  const syncDomOrder = (): void => {
    const ordered = sortItemsForRender(Array.from(items.values()));
    for (const item of ordered) {
      artLayer.appendChild(item.element);
    }
  };

  const setHandlesVisible = (visible: boolean): void => {
    for (const corner of ["nw", "ne", "sw", "se"] as const) {
      handles[corner].hidden = !visible;
    }
  };

  const getPreviewBox = (
    preview: PendingPreviewState,
    stageW: number,
    stageH: number,
  ): RectBox =>
    computeItemBox(
      {
        role: preview.role,
        centerX: preview.centerX,
        centerY: preview.centerY,
        scale: preview.scale,
        aspectRatio: preview.sanitized.aspectRatio,
        regionBounds: preview.regionBounds,
      },
      stageW,
      stageH,
    );

  const updatePreviewConfirmCard = (): void => {
    const preview = pendingPreview;
    if (!preview) {
      previewConfirmCard.hidden = true;
      return;
    }
    const { width: stageW, height: stageH } = getStageSize();
    const box = getPreviewBox(preview, stageW, stageH);

    previewTitleEl.textContent = preview.redrawTargetId
      ? `Redraw · ${preview.label}`
      : preview.isMainBuilding
        ? `★ ${preview.label}`
        : preview.isRuler
          ? `♛ ${preview.label}`
          : preview.label;
    if (preview.kind === "npc") {
      const stepCount = preview.loop?.steps.length ?? 0;
      previewMetaEl.textContent =
        stepCount > 0
          ? `${preview.npcRole ?? "Townsfolk"} · ${stepCount}-step loop`
          : preview.npcRole ?? "Townsfolk";
    } else if (preview.changeSummary) {
      previewMetaEl.textContent = preview.changeSummary;
    } else {
      const sizeWord = preview.sizeCategory
        ? `${preview.sizeCategory.charAt(0).toUpperCase()}${preview.sizeCategory.slice(1)}`
        : "Town";
      previewMetaEl.textContent = preview.summary || `${sizeWord} ${preview.scaleLevel}`;
    }

    previewCostRow.replaceChildren();
    let affordable = true;
    let housingBlockedReason: string | undefined;

    if (progression.sandboxMode) {
      const freeTag = document.createElement("span");
      freeTag.className = "parchment-cost-free";
      freeTag.textContent = "Free (Sandbox)";
      previewCostRow.appendChild(freeTag);
    } else {
      const costEntries: Array<{
        id: "res-ink" | "res-coins" | "res-supplies";
        cost: number;
        have: number;
      }> = [
        { id: "res-ink", cost: preview.cost.ink, have: progression.resources.ink },
        { id: "res-coins", cost: preview.cost.coins, have: progression.resources.coins },
        {
          id: "res-supplies",
          cost: preview.cost.supplies,
          have: progression.resources.supplies,
        },
      ];
      for (const entry of costEntries) {
        if (entry.cost <= 0) {
          continue;
        }
        const lacks = entry.have < entry.cost;
        if (lacks) {
          affordable = false;
        }
        previewCostRow.appendChild(
          createResourceChip(
            entry.id,
            `−${entry.cost}`,
            lacks ? "deficit" : "normal",
          ),
        );
      }
      if (previewCostRow.childElementCount === 0) {
        const freeTag = document.createElement("span");
        freeTag.className = "parchment-cost-free";
        freeTag.textContent = preview.redrawTargetId ? "No extra cost" : "Free";
        previewCostRow.appendChild(freeTag);
      }
    }

    if (preview.kind === "npc") {
      const counts = getSettlementCounts();
      const housingCheck = checkHousingCapacity(
        progression,
        counts.housingUsed ?? counts.npcs,
        counts.housingCapacity ?? 0,
        preview.housingCost,
      );
      if (!housingCheck.allowed) {
        housingBlockedReason = housingCheck.message;
      }
      previewCostRow.appendChild(
        createResourceChip(
          "res-housing",
          `−${preview.housingCost}`,
          housingBlockedReason ? "deficit" : "normal",
        ),
      );
      if (preview.foodUpkeep > 0) {
        const uChip = createResourceChip(
          "res-supplies",
          `${preview.foodUpkeep}/loop`,
          "normal",
        );
        setInkTooltip(
          uChip,
          `Food upkeep: consumes ${preview.foodUpkeep} Food/Supplies each completed loop cycle`,
          "top",
        );
        previewCostRow.appendChild(uChip);
      }
    }

    previewYieldRow.replaceChildren();
    if (preview.kind === "npc" && (!preview.canWork || !preview.grantsWorkYield)) {
      const playfulBadge = document.createElement("span");
      playfulBadge.className = "parchment-playful-tag";
      playfulBadge.textContent = "♪ Playful · no work yield";
      setInkTooltip(
        playfulBadge,
        "Whimsical NPC — wanders, jokes & entertains without earning work yields",
        "top",
      );
      previewYieldRow.appendChild(playfulBadge);
    } else if (preview.kind === "structure") {
      if (preview.housingSlots > 0) {
        const hChip = createResourceChip(
          "res-housing",
          `+${preview.housingSlots}`,
          "gain",
        );
        setInkTooltip(hChip, `Grants +${preview.housingSlots} housing slots for NPCs`, "top");
        previewYieldRow.appendChild(hChip);
      }
      if (preview.conversion) {
        const convTag = document.createElement("span");
        convTag.className = "parchment-playful-tag parchment-conv-tag";
        convTag.textContent = `⇄ ${preview.conversion.description}`;
        setInkTooltip(
          convTag,
          preview.conversion.trigger === "patron"
            ? "Resource converter — triggers when NPCs visit or rest here as patrons"
            : "Resource converter — triggers when a fitted worker works here",
          "top",
        );
        previewYieldRow.appendChild(convTag);
      }
      if (preview.visitYield) {
        const yieldEntries: Array<{
          id: "res-ink" | "res-coins" | "res-supplies";
          val: number;
        }> = [
          { id: "res-ink", val: preview.visitYield.ink },
          { id: "res-coins", val: preview.visitYield.coins },
          { id: "res-supplies", val: preview.visitYield.supplies },
        ];
        const hasAnyYield = yieldEntries.some((e) => e.val > 0);
        if (hasAnyYield) {
          const yieldLabel = document.createElement("span");
          yieldLabel.className = "parchment-yield-prefix";
          yieldLabel.textContent = "Work";
          previewYieldRow.appendChild(yieldLabel);
          for (const e of yieldEntries) {
            if (e.val > 0) {
              const chip = createResourceChip(e.id, `+${e.val}`, "gain");
              setInkTooltip(chip, "Generated when a logically fitted working NPC works here", "top");
              previewYieldRow.appendChild(chip);
            }
          }
        }
      }
    }
    previewYieldRow.hidden = previewYieldRow.childElementCount === 0;

    if (housingBlockedReason) {
      previewWarningEl.textContent = housingBlockedReason;
      previewWarningEl.hidden = false;
      previewConfirmBtn.disabled = true;
      setInkTooltip(previewConfirmBtn, housingBlockedReason, "top");
    } else if (!affordable) {
      const deficit = formatMissingResources(progression.resources, preview.cost);
      const msg = `Need ${deficit} more to confirm.`;
      previewWarningEl.textContent = msg;
      previewWarningEl.hidden = false;
      previewConfirmBtn.disabled = true;
      setInkTooltip(previewConfirmBtn, msg, "top");
    } else {
      previewWarningEl.hidden = true;
      previewConfirmBtn.disabled = false;
      setInkTooltip(previewConfirmBtn, "Confirm & ink onto parchment (Enter)", "top");
    }

    previewBackToEditBtn.hidden = !preview.regionDraft;
    previewConfirmCard.hidden = false;
    positionFloatingNearRect(
      previewConfirmCard,
      box,
      290,
      previewYieldRow.hidden ? 116 : 148,
    );
  };

  const layoutPendingPreview = (): void => {
    const preview = pendingPreview;
    if (!preview) {
      previewConfirmCard.hidden = true;
      return;
    }
    const { width: stageW, height: stageH } = getStageSize();
    const box = getPreviewBox(preview, stageW, stageH);

    preview.element.style.transform = `translate3d(${box.left.toFixed(1)}px, ${box.top.toFixed(1)}px, 0)`;
    preview.element.style.width = `${box.width}px`;
    preview.element.style.height = `${box.height}px`;
    if (!resizeState) {
      schedulePreviewRaster(preview, box.width, box.height);
    }

    // Use selectionBox for the hand-inked preview frame + placement adjust handles only.
    selectionBox.hidden = false;
    selectionBox.style.transform = `translate3d(${box.left.toFixed(1)}px, ${box.top.toFixed(1)}px, 0)`;
    selectionBox.style.width = `${box.width}px`;
    selectionBox.style.height = `${box.height}px`;
    selectionBox.dataset["role"] = preview.role;
    selectionBox.dataset["mode"] = "preview";
    renderHandInkedFrame(selectionFrameSvg, box.width, box.height, {
      variant: "marquee",
      seed: 47,
    });
    actionDock.hidden = true;
    busyBadge.hidden = true;
    setHandlesVisible(true);
    npcTrailSvg.style.display = "none";

    updatePreviewConfirmCard();
  };

  const discardPendingPreview = (
    quiet = true,
    keepRedrawHidden = false,
  ): void => {
    if (!pendingPreview) {
      return;
    }
    const redrawTargetId = pendingPreview.redrawTargetId;
    if (resizeState?.target === "preview") {
      resizeState = undefined;
    }
    pendingPreview.element.remove();
    pendingPreview = undefined;
    previewConfirmCard.hidden = true;
    delete selectionBox.dataset["mode"];
    if (!keepRedrawHidden && redrawTargetId) {
      const target = items.get(redrawTargetId);
      if (target) {
        delete target.element.dataset["redrawing"];
      }
    }
    updateSelectionOverlay();
    if (!quiet) {
      setCatalogOpen(false);
      showStatusMessage("Discarded uncommitted ink preview.", "info", 2000);
    }
  };

  const openPreview = (
    spec: Omit<
      PendingPreviewState,
      "element" | "imgElement" | "rasterWidth" | "rasterHeight" | "rasterToken"
    >,
  ): void => {
    const keepHidden = Boolean(spec.redrawTargetId);
    discardPendingPreview(true, keepHidden);
    dismissPendingRegion(keepHidden);
    selectItem(null);

    const element = document.createElement("div");
    element.className = "parchment-item parchment-preview-item";
    element.dataset["preview"] = "true";
    element.dataset["role"] = spec.role;
    element.setAttribute("role", "img");
    element.setAttribute("aria-label", `Preview: ${spec.label}`);

    const img = document.createElement("img");
    img.className = "parchment-item-img";
    img.src = spec.sanitized.dataUrl;
    img.alt = spec.label;
    img.draggable = false;
    element.appendChild(img);
    artLayer.appendChild(element);

    const state: PendingPreviewState = {
      ...spec,
      element,
      imgElement: img,
      rasterWidth: 0,
      rasterHeight: 0,
      rasterToken: 0,
    };
    pendingPreview = state;

    // Allow dragging the uncommitted preview gently into place before confirming.
    let previewDrag:
      | {
          pointerId: number;
          startClientX: number;
          startClientY: number;
          originCenterX: number;
          originCenterY: number;
        }
      | undefined;

    element.addEventListener("pointerdown", (event: PointerEvent) => {
      if (event.button !== 0 || pendingPreview !== state) {
        return;
      }
      event.stopPropagation();
      previewDrag = {
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        originCenterX: state.centerX,
        originCenterY: state.centerY,
      };
      element.dataset["dragging"] = "true";
      element.setPointerCapture(event.pointerId);
    });

    element.addEventListener("pointermove", (event: PointerEvent) => {
      if (!previewDrag || previewDrag.pointerId !== event.pointerId || pendingPreview !== state) {
        return;
      }
      const { width: stageW, height: stageH } = getStageSize();
      const dx = (event.clientX - previewDrag.startClientX) / Math.max(stageW, 1);
      const dy = (event.clientY - previewDrag.startClientY) / Math.max(stageH, 1);
      state.centerX = clamp(previewDrag.originCenterX + dx, 0.06, 0.94);
      state.centerY = clamp(previewDrag.originCenterY + dy, 0.08, 0.92);
      layoutPendingPreview();
    });

    const endPreviewDrag = (event: PointerEvent): void => {
      if (!previewDrag || previewDrag.pointerId !== event.pointerId) {
        return;
      }
      previewDrag = undefined;
      delete element.dataset["dragging"];
      if (element.hasPointerCapture(event.pointerId)) {
        element.releasePointerCapture(event.pointerId);
      }
    };
    element.addEventListener("pointerup", endPreviewDrag);
    element.addEventListener("pointercancel", endPreviewDrag);

    layoutPendingPreview();
    showStatusMessage(
      state.regionDraft
        ? `Previewing "${state.label}" — confirm to ink, go back to edit, or cancel.`
        : `Previewing "${state.label}" — confirm to ink or cancel to discard.`,
      "info",
      4200,
    );
  };

  const confirmPendingPreview = (): void => {
    const preview = pendingPreview;
    if (!preview) {
      return;
    }

    // --- In-place commit for Canvas-Based Structure Redraw (strictly >= 0 delta cost) ---
    if (preview.redrawTargetId) {
      const target = items.get(preview.redrawTargetId);
      if (!target) {
        discardPendingPreview(true);
        return;
      }
      const deltaCost = clampNonNegativeBundle(preview.cost);
      const spent = spendResources(progression, deltaCost);
      if (!spent.ok) {
        updatePreviewConfirmCard();
        showStatusMessage(spent.message, "warning", 5200);
        return;
      }

      preview.element.remove();
      pendingPreview = undefined;
      previewConfirmCard.hidden = true;
      delete selectionBox.dataset["mode"];
      setCatalogOpen(false);

      const prevHousing = target.housingSlots;
      const nextTotalCost = preview.revisedTotalCost
        ? clampNonNegativeBundle(preview.revisedTotalCost)
        : {
            ink: target.cost.ink + deltaCost.ink,
            coins: target.cost.coins + deltaCost.coins,
            supplies: target.cost.supplies + deltaCost.supplies,
          };

      target.rawSvg = preview.rawSvg;
      target.sanitized = preview.sanitized;
      target.subject = preview.subject;
      target.label = preview.label;
      target.cacheKey = preview.cacheKey;
      target.centerX = preview.centerX;
      target.centerY = preview.centerY;
      target.scale = preview.scale;
      target.regionBounds = preview.regionBounds
        ? { ...preview.regionBounds }
        : target.regionBounds;
      target.cost = nextTotalCost;
      target.housingSlots = preview.housingSlots;
      target.visitYield = preview.visitYield ? { ...preview.visitYield } : undefined;
      target.conversion = preview.conversion
        ? {
            input: { ...preview.conversion.input },
            output: { ...preview.conversion.output },
            trigger: preview.conversion.trigger,
            description: preview.conversion.description,
          }
        : undefined;
      target.workRoles = preview.workRoles ? [...preview.workRoles] : [];
      target.supportsRest = preview.supportsRest ?? target.housingSlots > 0;
      target.sizeCategory = preview.sizeCategory;
      target.recommendedScale = preview.recommendedScale ?? target.recommendedScale;
      target.anchors = preview.anchors ?? target.anchors;
      target.creationCategory =
        preview.creationCategory ?? classifyCreationCategory(preview.subject);
      target.drawingPrompt = preview.drawingPrompt;
      target.concealsInside = preview.concealsInside;
      target.economySummary = preview.summary;
      target.rasterUrl = undefined;
      target.rasterWidth = 0;
      target.rasterHeight = 0;
      target.rasterToken += 1;
      target.imgElement.src = preview.sanitized.dataUrl;
      target.imgElement.alt = target.label;
      target.element.setAttribute("aria-label", `${roleBadgeText(target)}: ${target.label}`);
      delete target.element.dataset["redrawing"];
      triggerInkRevealOnElement(target.element);

      invalidateLandmarksCache();
      retargetAllNpcRuntimes();

      const housingDelta = target.housingSlots - prevHousing;
      if (!progression.sandboxMode) {
        animateResourceBundleToLedger(
          target.centerX,
          target.centerY,
          deltaCost,
          "spend",
          housingDelta,
        );
      } else if (housingDelta !== 0) {
        animateResourceTokenToLedger(
          target.centerX,
          target.centerY,
          "res-housing",
          `${housingDelta > 0 ? "+" : "−"}${Math.abs(housingDelta)}`,
          housingDelta > 0 ? "gain" : "spend",
        );
      }

      const rememberedRedraw = rememberBlueprintWithCategory({
        kind: "structure",
        role: target.role,
        label: target.label,
        subject: target.subject,
        scaleLevel: target.scaleLevel,
        tier: MIN_STRUCTURE_TIER,
        rawSvg: target.rawSvg,
        ...(target.cacheKey !== undefined ? { cacheKey: target.cacheKey } : {}),
        aspectRatio: target.sanitized.aspectRatio,
        ...(target.regionBounds !== undefined
          ? { regionBounds: { ...target.regionBounds } }
          : {}),
        regionAreaRatio: target.regionAreaRatio,
        cost: { ...target.cost },
        housingSlots: target.housingSlots,
        housingCost: 0,
        ...(target.visitYield !== undefined
          ? { visitYield: { ...target.visitYield } }
          : {}),
        ...(target.conversion !== undefined ? { conversion: target.conversion } : {}),
        ...(target.workRoles.length > 0 ? { workRoles: [...target.workRoles] } : {}),
        supportsRest: target.supportsRest,
        ...(target.sizeCategory !== undefined ? { sizeCategory: target.sizeCategory } : {}),
        ...(target.recommendedScale !== undefined
          ? { recommendedScale: target.recommendedScale }
          : {}),
        ...(target.anchors !== undefined ? { anchors: target.anchors } : {}),
        ...(target.isMainBuilding ? { isMainBuilding: true } : {}),
        creationCategory: target.creationCategory,
        ...(target.drawingPrompt !== undefined
          ? { drawingPrompt: target.drawingPrompt }
          : {}),
        concealsInside: target.concealsInside,
        canWork: true,
        grantsWorkYield: true,
        ...(target.economySummary !== undefined
          ? { summary: target.economySummary }
          : {}),
        ...(preview.catalogCategory !== undefined
          ? { catalogCategory: preview.catalogCategory }
          : {}),
        categorySource:
          preview.source === "gemini" &&
          Boolean(preview.catalogCategory) &&
          preview.catalogCategory !== FALLBACK_CATALOG_CATEGORY
            ? "gemini"
            : "fallback",
      });
      requestAsyncAnchorRefinement(target, rememberedRedraw?.id);

      syncScaleUi();
      layout();
      emitProgressionChange();
      emitChange();
      showStatusMessage(
        `Redrew "${target.label}"${preview.changeSummary ? ` — ${preview.changeSummary}` : ""}.`,
        "info",
        3600,
      );
      return;
    }

    const counts = getSettlementCounts();

    if (preview.kind === "npc") {
      const capCheck = checkPlacementCapacity(
        progression,
        "npc",
        counts,
        preview.housingCost,
      );
      if (!capCheck.allowed) {
        updatePreviewConfirmCard();
        showStatusMessage(capCheck.message, "warning", 5200);
        return;
      }
    } else {
      const capCheck = checkPlacementCapacity(progression, preview.role, counts);
      if (!capCheck.allowed) {
        showStatusMessage(capCheck.message, "warning", 5200);
        return;
      }
    }

    const spent = spendResources(progression, preview.cost);
    if (!spent.ok) {
      updatePreviewConfirmCard();
      showStatusMessage(spent.message, "warning", 5200);
      return;
    }

    const { width: stageW, height: stageH } = getStageSize();
    const finalRegionRect: RectBox | undefined = preview.regionBounds
      ? {
          left:
            preview.centerX * stageW -
            preview.regionBounds.widthRatio * stageW * 0.5,
          top:
            preview.centerY * stageH -
            preview.regionBounds.heightRatio * stageH * 0.5,
          width: preview.regionBounds.widthRatio * stageW,
          height: preview.regionBounds.heightRatio * stageH,
        }
      : undefined;

    // Remove uncommitted preview before committing the real parchment item.
    preview.element.remove();
    pendingPreview = undefined;
    previewConfirmCard.hidden = true;
    delete selectionBox.dataset["mode"];
    setCatalogOpen(false);

    let placed: ParchmentItemSnapshot;
    const prevFoundingStage = getActiveFoundingStage();
    try {
      placed = placeSvg({
        svg: preview.rawSvg,
        subject: preview.subject,
        label: preview.label,
        ...(preview.npcRole !== undefined ? { npcRole: preview.npcRole } : {}),
        role: preview.role,
        scaleLevel: preview.scaleLevel,
        tier: MIN_STRUCTURE_TIER,
        ...(preview.cacheKey !== undefined ? { cacheKey: preview.cacheKey } : {}),
        monochromeInk: true,
        ...(finalRegionRect !== undefined
          ? { regionRect: finalRegionRect }
          : { centerX: preview.centerX, centerY: preview.centerY }),
        scale: preview.scale,
        cost: { ...preview.cost },
        housingSlots: preview.housingSlots,
        housingCost: preview.housingCost,
        foodUpkeep: preview.foodUpkeep,
        ...(preview.visitYield !== undefined ? { visitYield: preview.visitYield } : {}),
        ...(preview.conversion !== undefined ? { conversion: preview.conversion } : {}),
        ...(preview.workRoles !== undefined ? { workRoles: preview.workRoles } : {}),
        ...(preview.supportsRest !== undefined
          ? { supportsRest: preview.supportsRest }
          : {}),
        ...(preview.sizeCategory !== undefined ? { sizeCategory: preview.sizeCategory } : {}),
        ...(preview.recommendedScale !== undefined
          ? { recommendedScale: preview.recommendedScale }
          : {}),
        ...(preview.anchors !== undefined ? { anchors: preview.anchors } : {}),
        ...(preview.isMainBuilding ? { isMainBuilding: true } : {}),
        ...(preview.isRuler ? { isRuler: true } : {}),
        ...(preview.creationCategory !== undefined
          ? { creationCategory: preview.creationCategory }
          : {}),
        ...(preview.drawingPrompt !== undefined
          ? { drawingPrompt: preview.drawingPrompt }
          : {}),
        concealsInside: preview.concealsInside,
        canWork: preview.canWork,
        grantsWorkYield: preview.grantsWorkYield,
        ...(preview.summary !== undefined ? { economySummary: preview.summary } : {}),
        regionAreaRatio: preview.regionAreaRatio,
        ...(preview.loop !== undefined ? { loop: preview.loop } : {}),
        ...(preview.loopInstruction !== undefined
          ? { loopInstruction: preview.loopInstruction }
          : {}),
        autoPlayLoop: preview.kind === "npc",
        playInkReveal: true,
        selectAfterPlace: false,
      });
    } catch (error) {
      refundResources(progression, preview.cost);
      emitProgressionChange();
      updateSelectionOverlay();
      const msg =
        error instanceof Error
          ? error.message
          : "Failed to place ink drawing onto parchment.";
      showStatusMessage(msg, "warning", 5200);
      return;
    }

    // Animate deducted resource icons into the top-left ledger + housing delta.
    if (!progression.sandboxMode) {
      animateResourceBundleToLedger(
        placed.centerX,
        placed.centerY,
        preview.cost,
        "spend",
        preview.kind === "npc" ? -preview.housingCost : preview.housingSlots,
      );
    } else if (preview.housingSlots > 0) {
      animateResourceTokenToLedger(
        placed.centerX,
        placed.centerY,
        "res-housing",
        `+${preview.housingSlots}`,
        "gain",
      );
    }

    const reward = computePlacementReward(preview.role, preview.scaleLevel);
    grantResources(progression, { ink: 0, coins: 0, supplies: 0 }, reward.renown);
    if (preview.kind === "structure" && preview.housingSlots > 0) {
      spawnFloatingReward(
        placed.centerX,
        placed.centerY,
        `+${preview.housingSlots} Housing`,
      );
    }

    let rememberedEntryId = preview.sourceBlueprintId;
    if (preview.sourceBlueprintId) {
      blueprintCatalog.markUsed(preview.sourceBlueprintId);
    } else {
      const savedEntry = rememberBlueprintWithCategory({
        kind: preview.kind,
        role: preview.role,
        label: placed.label,
        subject: preview.subject,
        ...(preview.npcRole !== undefined ? { npcRole: preview.npcRole } : {}),
        scaleLevel: preview.scaleLevel,
        tier: MIN_STRUCTURE_TIER,
        rawSvg: preview.rawSvg,
        ...(preview.cacheKey !== undefined ? { cacheKey: preview.cacheKey } : {}),
        aspectRatio: preview.sanitized.aspectRatio,
        ...(preview.regionBounds !== undefined
          ? { regionBounds: { ...preview.regionBounds } }
          : {}),
        regionAreaRatio: preview.regionAreaRatio,
        cost: { ...preview.cost },
        housingSlots: preview.housingSlots,
        housingCost: preview.housingCost,
        foodUpkeep: preview.foodUpkeep,
        ...(preview.visitYield !== undefined
          ? { visitYield: { ...preview.visitYield } }
          : {}),
        ...(preview.conversion !== undefined ? { conversion: preview.conversion } : {}),
        ...(preview.workRoles !== undefined ? { workRoles: preview.workRoles } : {}),
        ...(preview.supportsRest !== undefined
          ? { supportsRest: preview.supportsRest }
          : {}),
        ...(preview.sizeCategory !== undefined
          ? { sizeCategory: preview.sizeCategory }
          : {}),
        ...(preview.recommendedScale !== undefined
          ? { recommendedScale: preview.recommendedScale }
          : {}),
        ...(preview.anchors !== undefined ? { anchors: preview.anchors } : {}),
        ...(preview.isMainBuilding ? { isMainBuilding: true } : {}),
        ...(preview.isRuler ? { isRuler: true } : {}),
        ...(preview.creationCategory !== undefined
          ? { creationCategory: preview.creationCategory }
          : {}),
        ...(preview.drawingPrompt !== undefined
          ? { drawingPrompt: preview.drawingPrompt }
          : {}),
        concealsInside: preview.concealsInside,
        canWork: preview.canWork,
        grantsWorkYield: preview.grantsWorkYield,
        ...(preview.summary !== undefined ? { summary: preview.summary } : {}),
        ...(preview.loop !== undefined ? { loop: preview.loop } : {}),
        ...(preview.loopInstruction !== undefined
          ? { loopInstruction: preview.loopInstruction }
          : {}),
        ...(preview.catalogCategory !== undefined
          ? { catalogCategory: preview.catalogCategory }
          : {}),
        categorySource:
          preview.source === "gemini" &&
          Boolean(preview.catalogCategory) &&
          preview.catalogCategory !== FALLBACK_CATALOG_CATEGORY
            ? "gemini"
            : "fallback",
      });
      rememberedEntryId = savedEntry?.id;
    }

    const placedLive = items.get(placed.id);
    if (
      placedLive &&
      placedLive.role === "structure" &&
      !preview.sourceBlueprintId
    ) {
      requestAsyncAnchorRefinement(placedLive, rememberedEntryId);
    }

    syncScaleUi();
    syncFoundingBanner();
    emitProgressionChange();
    const nextFoundingStage = getActiveFoundingStage();
    if (prevFoundingStage === "need_main_building" && nextFoundingStage === "need_ruler") {
      showStatusMessage(
        `Main Building "${placed.label}" founded (+${preview.housingSlots} housing · +Ink/+Coins/+Food)! Next: crown your King or Ruler.`,
        "info",
        4600,
      );
    } else if (prevFoundingStage === "need_ruler" && nextFoundingStage === "founded") {
      showStatusMessage(
        `Realm founded! Ruler "${placed.label}" now governs your Main Building. Expand your medieval town!`,
        "info",
        4600,
      );
    } else {
      showStatusMessage(
        preview.kind === "npc"
          ? `Inked "${placed.label}" onto parchment (${preview.loop?.steps.length ?? 0}-step loop · ${preview.foodUpkeep} Food/loop).`
          : `Inked "${placed.label}" onto parchment${preview.housingSlots > 0 ? ` (+${preview.housingSlots} housing)` : ""}.`,
        "info",
        3400,
      );
    }
  };

  const reopenRegionPromptWithDraft = (draft: RegionEditDraft): void => {
    window.clearTimeout(invalidMarqueeTimer);
    if (draft.kind === "structure" && !draft.redrawItemId && activeTool !== "draw") {
      activeTool = "draw";
      syncToolUi();
    }

    const { width: stageW, height: stageH } = getStageSize();
    const clampedW = Math.min(draft.rect.width, Math.max(36, stageW - 16));
    const clampedH = Math.min(draft.rect.height, Math.max(36, stageH - 16));
    const rect: RectBox = {
      left: clamp(draft.rect.left, 8, Math.max(8, stageW - clampedW - 8)),
      top: clamp(draft.rect.top, 8, Math.max(8, stageH - clampedH - 8)),
      width: clampedW,
      height: clampedH,
    };

    pendingRegion = {
      kind: draft.kind,
      rect,
      generating: false,
      fromBackToEdit: true,
      ...(draft.redrawItemId !== undefined
        ? { redrawItemId: draft.redrawItemId }
        : {}),
      ...(draft.previousReferenceImage !== undefined
        ? { previousReferenceImage: draft.previousReferenceImage }
        : {}),
    };
    if (draft.redrawItemId) {
      const redrawTarget = items.get(draft.redrawItemId);
      if (redrawTarget) {
        redrawTarget.element.dataset["redrawing"] = "true";
      }
    }
    regionMode = draft.mode;
    regionMarquee.dataset["kind"] = draft.redrawItemId ? "redraw" : draft.kind;
    regionWarning.hidden = true;
    const redrawLabel = draft.redrawItemId
      ? items.get(draft.redrawItemId)?.label
      : undefined;
    renderMarquee(
      rect,
      "valid",
      redrawLabel
        ? `Redraw · ${redrawLabel} · ${draft.mode === "sketch" ? "Sketch" : "Text"}`
        : formatPendingRegionTag(draft.kind, rect, draft.mode),
    );

    if (sketchPad) {
      if (draft.sketchSnapshot) {
        sketchPad.restoreSnapshot(
          draft.sketchSnapshot,
          rect.width,
          rect.height,
        );
      } else {
        sketchPad.resize(rect.width, rect.height);
        sketchPad.clear();
        sketchPad.setTool("pen");
      }
    }

    promptInput.value = draft.text;
    clearPromptInlineError();
    if (draft.kind === "npc") {
      const counts = getSettlementCounts();
      const housingCheck = checkHousingCapacity(
        progression,
        counts.housingUsed ?? counts.npcs,
        counts.housingCapacity ?? 0,
        1,
      );
      if (!housingCheck.allowed) {
        promptErrorEl.textContent = housingCheck.message;
        promptErrorEl.hidden = false;
      }
    }
    regionModeRing.hidden = false;
    regionControlsBar.hidden = false;
    syncRegionControlsUi();
    positionRegionControls(rect);
    if (draft.mode === "text") {
      promptInput.focus();
    } else {
      promptInput.blur();
    }
    if (draft.redrawItemId) {
      setCatalogOpen(false);
    } else {
      openContextualCatalog(draft.kind);
    }
  };

  const backToEditFromPreview = (): void => {
    const draft = pendingPreview?.regionDraft;
    if (!draft) {
      return;
    }
    // Cleanly remove uncommitted preview without touching resources before restoring draft.
    discardPendingPreview(true, Boolean(draft.redrawItemId));
    reopenRegionPromptWithDraft(draft);
    showStatusMessage(
      "Returned to edit — refine your sketch or text and confirm again.",
      "info",
      2800,
    );
  };

  previewConfirmBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    confirmPendingPreview();
  });
  previewBackToEditBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    backToEditFromPreview();
  });
  previewCancelBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    discardPendingPreview(false);
  });
  previewConfirmCard.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });

  const getStructuredTargetOptions = (): string[] => {
    const landmarks = getLandmarks();
    const numbered = getNumberedLandmarkNames(landmarks);
    const options: string[] = [];
    for (const lm of landmarks) {
      if (lm.role === "structure") {
        const displayName = numbered.get(lm.id)?.displayName ?? lm.label;
        options.push(displayName);
        if (lm.concealsInside) {
          options.push(`Garden of ${displayName}`);
        }
      } else if (lm.role === "map") {
        options.push(lm.label);
      }
    }
    if (options.length === 0) {
      options.push("Town Square", "Tavern", "Stone Well");
    }
    return Array.from(new Set(options));
  };

  const applySingleStepEdit = async (
    itemId: string,
    stepIndex: number,
    options: {
      editText?: string;
      presetAction?: NpcActionType;
      presetTarget?: string;
    },
  ): Promise<void> => {
    const item = items.get(itemId);
    if (!item?.npcRuntime || stepEditBusy) {
      return;
    }
    const existingStep = item.npcRuntime.loop.steps[stepIndex];
    if (!existingStep) {
      return;
    }

    stepEditBusy = true;
    lastLadderRenderKey = "";
    renderNpcLoopLadder(item);
    showStatusMessage(
      `Updating step ${stepIndex + 1} for ${item.label}…`,
      "info",
    );

    try {
      const mapContext = getMapContext();
      const request: NormalizeNpcStepRequest = {
        npcName: item.label,
        role: item.npcRole || item.subject,
        stepIndex,
        currentStep: existingStep,
        ...(options.editText?.trim() ? { editText: options.editText.trim() } : {}),
        ...(options.presetAction ? { presetAction: options.presetAction } : {}),
        ...(options.presetTarget?.trim()
          ? { presetTarget: options.presetTarget.trim() }
          : {}),
        ...(mapContext !== undefined ? { mapContext } : {}),
      };

      const res = normalizeStep
        ? await normalizeStep(request).catch(() => undefined)
        : undefined;
      const nextStep =
        res && res.ok ? res.data.step : buildFallbackNormalizedStep(request);

      const current = items.get(itemId);
      if (!current?.npcRuntime) {
        return;
      }

      updateNpcLoopStep(
        current.npcRuntime,
        stepIndex,
        nextStep,
        current.centerX,
        current.centerY,
        getLandmarks(),
      );
      syncNpcInteriorState(current);
      evaluateFitForNpc(current);
      editingStepIndex = null;
      lastLadderRenderKey = "";
      layout();
      emitChange();
      showStatusMessage(
        `${current.label} · Step ${stepIndex + 1} updated → ${nextStep.action} @ ${nextStep.target}`,
        "info",
        3200,
      );
    } finally {
      stepEditBusy = false;
      const current = items.get(itemId);
      if (current) {
        lastLadderRenderKey = "";
        updateSelectionOverlay();
      }
    }
  };

  const appendSingleStep = async (
    itemId: string,
    options: {
      editText?: string;
      presetAction?: NpcActionType;
      presetTarget?: string;
    },
  ): Promise<void> => {
    const item = items.get(itemId);
    if (!item?.npcRuntime || stepEditBusy) {
      return;
    }
    const nextIndex = item.npcRuntime.loop.steps.length;
    stepEditBusy = true;
    lastLadderRenderKey = "";
    renderNpcLoopLadder(item);
    showStatusMessage(`Adding step ${nextIndex + 1} for ${item.label}…`, "info");

    try {
      const mapContext = getMapContext();
      const request: NormalizeNpcStepRequest = {
        npcName: item.label,
        role: item.npcRole || item.subject,
        stepIndex: nextIndex,
        ...(options.editText?.trim() ? { editText: options.editText.trim() } : {}),
        ...(options.presetAction ? { presetAction: options.presetAction } : {}),
        ...(options.presetTarget?.trim()
          ? { presetTarget: options.presetTarget.trim() }
          : {}),
        ...(mapContext !== undefined ? { mapContext } : {}),
      };

      const res = normalizeStep
        ? await normalizeStep(request).catch(() => undefined)
        : undefined;
      const nextStep =
        res && res.ok ? res.data.step : buildFallbackNormalizedStep(request);

      const current = items.get(itemId);
      if (!current?.npcRuntime) {
        return;
      }

      addNpcLoopStep(current.npcRuntime, nextStep);
      evaluateFitForNpc(current);
      addingStepOpen = false;
      ladderPage = Math.floor(
        Math.max(0, current.npcRuntime.loop.steps.length - 1) / RUNGS_PER_PAGE,
      );
      lastLadderRenderKey = "";
      layout();
      emitChange();
      showStatusMessage(
        `Added step ${nextIndex + 1} → ${nextStep.action} @ ${nextStep.target}`,
        "info",
        3000,
      );
    } finally {
      stepEditBusy = false;
      const current = items.get(itemId);
      if (current) {
        lastLadderRenderKey = "";
        updateSelectionOverlay();
      }
    }
  };

  const buildInlineStepEditorForm = (
    item: ParchmentItemState,
    mode: "edit" | "add",
    stepIndex: number,
  ): HTMLFormElement => {
    const existing =
      mode === "edit" ? item.npcRuntime?.loop.steps[stepIndex] : undefined;
    const form = document.createElement("form");
    form.className = "parchment-step-editor";
    form.addEventListener("pointerdown", (ev) => ev.stopPropagation());

    const pickRow = document.createElement("div");
    pickRow.className = "parchment-step-pick-row";

    const actionSelect = document.createElement("select");
    actionSelect.className = "parchment-step-select";
    actionSelect.setAttribute("aria-label", "Prebuilt action");
    for (const opt of STRUCTURED_ACTION_OPTIONS) {
      const el = document.createElement("option");
      el.value = opt.value;
      el.textContent = opt.label;
      if (existing?.action === opt.value || (!existing && opt.value === "interact")) {
        el.selected = true;
      }
      actionSelect.appendChild(el);
    }

    const targetSelect = document.createElement("select");
    targetSelect.className = "parchment-step-select";
    targetSelect.setAttribute("aria-label", "Prebuilt target landmark");
    const keepOpt = document.createElement("option");
    keepOpt.value = "";
    keepOpt.textContent = existing ? `Keep (${existing.target})` : "Pick landmark…";
    targetSelect.appendChild(keepOpt);
    for (const targetName of getStructuredTargetOptions()) {
      const el = document.createElement("option");
      el.value = targetName;
      el.textContent = targetName;
      targetSelect.appendChild(el);
    }

    pickRow.append(actionSelect, targetSelect);

    const textRow = document.createElement("div");
    textRow.className = "parchment-prompt-row";
    const textInput = document.createElement("input");
    textInput.type = "text";
    textInput.className = "parchment-step-text-input";
    textInput.placeholder = 'Or write step (e.g. "stay at the garden of home 2")';
    textInput.setAttribute("aria-label", "Inline step instruction");
    if (existing) {
      textInput.value = existing.summary;
    }

    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "parchment-prompt-submit";
    saveBtn.textContent = stepEditBusy ? "…" : mode === "add" ? "Add" : "Save";
    saveBtn.disabled = stepEditBusy;

    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = "parchment-prompt-cancel";
    cancelBtn.textContent = "×";
    cancelBtn.setAttribute("aria-label", "Cancel step edit");
    cancelBtn.disabled = stepEditBusy;
    cancelBtn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (mode === "add") {
        addingStepOpen = false;
      } else {
        editingStepIndex = null;
      }
      lastLadderRenderKey = "";
      updateSelectionOverlay();
    });

    textRow.append(textInput, saveBtn, cancelBtn);
    form.append(pickRow, textRow);

    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const rawText = textInput.value.trim();
      const chosenAction = actionSelect.value as NpcActionType;
      const chosenTarget = targetSelect.value.trim();
      const textUnchanged = existing && rawText === existing.summary.trim();

      const payload: {
        editText?: string;
        presetAction?: NpcActionType;
        presetTarget?: string;
      } = {};
      if (rawText && (!textUnchanged || (!chosenTarget && chosenAction === existing?.action))) {
        payload.editText = rawText;
      }
      if (!rawText || textUnchanged || chosenAction !== existing?.action) {
        payload.presetAction = chosenAction;
      }
      if (chosenTarget) {
        payload.presetTarget = chosenTarget;
      } else if (!payload.editText && existing) {
        payload.presetTarget = existing.target;
      }

      if (mode === "add") {
        void appendSingleStep(item.id, payload);
      } else {
        void applySingleStepEdit(item.id, stepIndex, payload);
      }
    });

    return form;
  };

  const renderNpcLoopLadder = (item: ParchmentItemState): void => {
    const rt = item.npcRuntime;
    const isBusy = item.busyAction !== undefined || stepEditBusy;

    const portraitUrl = getItemDisplayUrl(item);
    if (npcSheetPortrait.src !== portraitUrl) {
      npcSheetPortrait.src = portraitUrl;
    }
    npcSheetPortrait.alt = item.label;

    const upkeepLabel =
      item.foodUpkeep > 0 ? ` · ${item.foodUpkeep} Food/loop` : "";
    const hungerLabel = item.isHungry ? " · Hungry!" : "";
    npcRoleTraitBadge.textContent = item.canWork
      ? `${item.npcRole || "Townsfolk"} · Working${upkeepLabel}${hungerLabel}`
      : `${item.npcRole || "Playful"} · ♪ No work yield${upkeepLabel}${hungerLabel}`;
    npcRoleTraitBadge.dataset["working"] = item.canWork ? "true" : "false";

    if (rt) {
      const currentStep = getCurrentNpcStep(rt);
      const stepPos = `${rt.stepIndex + 1}/${rt.loop.steps.length}`;
      if (rt.activeReaction) {
        npcStepReadout.textContent = `${item.label} · ! ${rt.activeReaction.trigger}`;
        npcStepDetail.textContent = formatCompactStepSummary(
          {
            action: currentStep.action,
            target: currentStep.target,
            summary: rt.activeReaction.response,
          },
          42,
        );
      } else {
        const insideBuilding = item.insideStructureId
          ? items.get(item.insideStructureId)
          : undefined;
        const stateWord = insideBuilding
          ? `inside ${insideBuilding.label}`
          : rt.status === "completed"
            ? "done"
            : rt.status === "paused"
              ? "paused"
              : rt.phase;
        npcStepReadout.textContent = `${item.label} · ${stepPos} (${stateWord})`;
        npcStepDetail.textContent = `${currentStep.action.replace("_", " ")} @ ${rt.resolvedTargetLabel}`;
      }

      npcSheetControlsBar.hidden = false;
      npcSheetPlayBtn.disabled = isBusy;
      npcSheetPlayBtn.textContent =
        rt.status === "playing"
          ? "‖ Pause"
          : rt.status === "completed"
            ? "↻ Replay"
            : "▸ Play";
      npcSheetStepBtn.disabled = isBusy;
      npcLoopModeBtn.hidden = false;
      npcLoopModeBtn.textContent =
        rt.loop.loopMode === "ping_pong"
          ? "⇄ Ping-Pong"
          : rt.loop.loopMode === "once"
            ? "→ Once"
            : "↻ Repeat";
      npcLoopModeBtn.disabled = isBusy;
    } else {
      npcStepReadout.textContent = `${item.label} · Idle`;
      npcStepDetail.textContent = "Re-draft below to build a loop";
      npcSheetControlsBar.hidden = true;
      npcLoopModeBtn.hidden = true;
    }

    const totalSteps = rt?.loop.steps.length ?? 0;
    const totalPages = Math.max(1, Math.ceil(totalSteps / RUNGS_PER_PAGE));
    if (editingStepIndex !== null) {
      ladderPage = Math.floor(editingStepIndex / RUNGS_PER_PAGE);
    }
    ladderPage = clamp(ladderPage, 0, totalPages - 1);
    const pageStart = ladderPage * RUNGS_PER_PAGE;
    const pageEnd = Math.min(totalSteps, pageStart + RUNGS_PER_PAGE);

    if (totalSteps > RUNGS_PER_PAGE) {
      npcPagerRow.hidden = false;
      npcPagerPrevBtn.disabled = isBusy || ladderPage <= 0;
      npcPagerNextBtn.disabled = isBusy || ladderPage >= totalPages - 1;
      npcPagerLabel.textContent = `Steps ${pageStart + 1}–${pageEnd} of ${totalSteps}`;
    } else {
      npcPagerRow.hidden = true;
    }

    // Preserve active inline input focus while NPC animates between steps!
    const structuralKey = rt
      ? `${item.id}|p${ladderPage}|${editingStepIndex ?? "none"}|${addingStepOpen ? "add" : "no"}|${stepEditBusy ? "busy" : "idle"}|${rt.loop.steps.map((s) => `${s.id}:${s.action}:${s.target}:${s.summary}:${s.entersInterior ?? ""}`).join(";")}`
      : `${item.id}|empty`;

    if (structuralKey === lastLadderRenderKey && rt) {
      // Lightweight in-place status update on visible rungs without disturbing open inputs.
      const rungEls = npcLadderList.querySelectorAll<HTMLLIElement>(".parchment-ladder-rung");
      rungEls.forEach((rungEl) => {
        const idx = Number.parseInt(rungEl.dataset["stepIndex"] ?? "-1", 10);
        if (idx < 0) return;
        const state =
          idx === rt.stepIndex
            ? "active"
            : idx < rt.stepIndex
              ? "done"
              : "upcoming";
        rungEl.dataset["state"] = state;
        const marker = rungEl.querySelector<HTMLSpanElement>(".parchment-rung-marker");
        if (marker) {
          marker.textContent =
            state === "active"
              ? rt.phase === "moving"
                ? "▸"
                : "●"
              : state === "done"
                ? "✓"
                : String(idx + 1);
        }
      });
      return;
    }

    lastLadderRenderKey = structuralKey;
    npcLadderList.replaceChildren();
    npcAddStepContainer.replaceChildren();

    if (rt) {
      for (let idx = pageStart; idx < pageEnd; idx += 1) {
        const step = rt.loop.steps[idx]!;
        const rung = document.createElement("li");
        rung.className = "parchment-ladder-rung";
        const state =
          idx === rt.stepIndex
            ? "active"
            : idx < rt.stepIndex
              ? "done"
              : "upcoming";
        rung.dataset["state"] = state;
        rung.dataset["stepIndex"] = String(idx);

        const row = document.createElement("div");
        row.className = "parchment-rung-row";

        const marker = document.createElement("span");
        marker.className = "parchment-rung-marker";
        marker.textContent =
          state === "active"
            ? rt.phase === "moving"
              ? "▸"
              : "●"
            : state === "done"
              ? "✓"
              : String(idx + 1);

        const body = document.createElement("div");
        body.className = "parchment-rung-body";

        const topLine = document.createElement("div");
        topLine.className = "parchment-rung-top";
        const actionTag = document.createElement("span");
        actionTag.className = "parchment-rung-action";
        actionTag.textContent = step.action.replace("_", " ");
        const targetTag = document.createElement("span");
        targetTag.className = "parchment-rung-target";
        targetTag.textContent = `@ ${step.target}`;
        topLine.append(actionTag, targetTag);

        const summaryLine = document.createElement("div");
        summaryLine.className = "parchment-rung-summary";
        const compactHint = formatCompactStepSummary(step, 34);
        summaryLine.textContent = compactHint;
        if (step.summary.trim().length > compactHint.length) {
          setInkTooltip(summaryLine, step.summary.trim(), "top");
        }
        body.append(topLine, summaryLine);

        const btns = document.createElement("div");
        btns.className = "parchment-rung-actions";

        const editBtn = document.createElement("button");
        editBtn.type = "button";
        editBtn.className = "parchment-rung-btn";
        editBtn.textContent = "✎";
        editBtn.setAttribute("aria-label", `Edit step ${idx + 1}`);
        setInkTooltip(editBtn, `Edit step ${idx + 1}`, "top");
        editBtn.disabled = isBusy;
        editBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          addingStepOpen = false;
          editingStepIndex = editingStepIndex === idx ? null : idx;
          lastLadderRenderKey = "";
          renderNpcLoopLadder(item);
          const input = npcLadderList.querySelector<HTMLInputElement>(
            ".parchment-step-text-input",
          );
          input?.focus();
        });

        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "parchment-rung-btn parchment-rung-del";
        delBtn.textContent = "×";
        delBtn.setAttribute("aria-label", `Remove step ${idx + 1}`);
        setInkTooltip(
          delBtn,
          rt.loop.steps.length <= 1
            ? "Keep at least 1 step"
            : `Remove step ${idx + 1}`,
          "top",
        );
        delBtn.disabled = isBusy || rt.loop.steps.length <= 1;
        delBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          if (
            removeNpcLoopStep(
              rt,
              idx,
              item.centerX,
              item.centerY,
              getLandmarks(),
            )
          ) {
            editingStepIndex = null;
            syncNpcInteriorState(item);
            evaluateFitForNpc(item);
            lastLadderRenderKey = "";
            layout();
            emitChange();
            showStatusMessage(`Removed step ${idx + 1} from ${item.label}'s loop.`, "info", 2200);
          }
        });

        btns.append(editBtn, delBtn);
        row.append(marker, body, btns);
        rung.appendChild(row);

        if (editingStepIndex === idx) {
          rung.appendChild(buildInlineStepEditorForm(item, "edit", idx));
        }

        npcLadderList.appendChild(rung);
      }

      if (addingStepOpen) {
        npcAddStepContainer.appendChild(
          buildInlineStepEditorForm(item, "add", rt.loop.steps.length),
        );
      } else {
        const addBtn = document.createElement("button");
        addBtn.type = "button";
        addBtn.className = "parchment-ladder-add-btn";
        addBtn.textContent = "+ Add to-do rung";
        addBtn.disabled = isBusy || rt.loop.steps.length >= 8;
        addBtn.addEventListener("click", (ev) => {
          ev.stopPropagation();
          editingStepIndex = null;
          addingStepOpen = true;
          lastLadderRenderKey = "";
          renderNpcLoopLadder(item);
          const input = npcAddStepContainer.querySelector<HTMLInputElement>(
            ".parchment-step-text-input",
          );
          input?.focus();
        });
        npcAddStepContainer.appendChild(addBtn);
      }

      npcReactionsRow.replaceChildren();
      if (rt.loop.reactions.length > 0) {
        npcReactionsRow.hidden = false;
        rt.loop.reactions.slice(0, 3).forEach((reaction, idx) => {
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "parchment-prompt-chip";
          const shortTrigger =
            reaction.trigger.length > 18
              ? `${reaction.trigger.slice(0, 17).trimEnd()}…`
              : reaction.trigger;
          chip.textContent = `› ${shortTrigger}`;
          setInkTooltip(chip, `${reaction.trigger}: ${reaction.response}`, "top");
          chip.disabled = isBusy;
          chip.addEventListener("click", (ev) => {
            ev.stopPropagation();
            triggerReactionForNpc(item.id, idx);
          });
          npcReactionsRow.appendChild(chip);
        });
      } else {
        npcReactionsRow.hidden = true;
      }
    } else {
      npcReactionsRow.hidden = true;
    }

    const canCompile = compileLoop !== undefined;
    npcRedraftDetails.hidden = !canCompile;
    npcCompileSubmitBtn.disabled = isBusy;
    npcCompileInput.disabled = isBusy;
  };

  const renderBuildingOccupants = (structure: ParchmentItemState): number => {
    const occupants: ParchmentItemState[] = [];
    for (const candidate of items.values()) {
      if (
        candidate.role === "npc" &&
        candidate.insideStructureId === structure.id
      ) {
        occupants.push(candidate);
      }
    }

    occupantsRow.replaceChildren();
    if (occupants.length === 0) {
      occupantsRow.hidden = true;
      return 0;
    }

    const labelEl = document.createElement("span");
    labelEl.className = "parchment-occupants-label";
    labelEl.textContent = "Inside";
    occupantsRow.appendChild(labelEl);

    for (const npc of occupants) {
      const headBtn = document.createElement("button");
      headBtn.type = "button";
      headBtn.className = "parchment-occupant-head";
      headBtn.dataset["npcId"] = npc.id;
      headBtn.setAttribute("aria-label", `Inspect ${npc.label} inside ${structure.label}`);
      const stepSummary = npc.npcRuntime
        ? formatNpcStepSummary(npc.npcRuntime)
        : npc.npcRole || "Inside";
      setInkTooltip(
        headBtn,
        `${npc.label}${npc.npcRole ? ` (${npc.npcRole})` : ""} · ${stepSummary} — click to inspect`,
        "top",
      );

      const portrait = document.createElement("img");
      portrait.className = "parchment-occupant-portrait";
      portrait.src = getItemDisplayUrl(npc);
      portrait.alt = npc.label;
      portrait.draggable = false;

      const namePip = document.createElement("span");
      namePip.className = "parchment-occupant-name";
      namePip.textContent = npc.label;

      headBtn.append(portrait, namePip);
      headBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        selectItem(npc.id);
        npcInspectorOpenItemId = npc.id;
        editingStepIndex = null;
        addingStepOpen = false;
        lastLadderRenderKey = "";
        updateSelectionOverlay();
      });
      occupantsRow.appendChild(headBtn);
    }

    occupantsRow.hidden = false;
    return occupants.length;
  };

  /**
   * Lightweight GPU-only position sync for selection box & NPC waypoint trail
   * during continuous walking frames and item dragging (zero DOM/SVG rebuilds).
   */
  const syncSelectionPosition = (
    selected: ParchmentItemState,
    stageW: number,
    stageH: number,
  ): void => {
    if (pendingPreview || selectionBox.hidden) {
      return;
    }
    const box = computeItemBox(
      {
        role: selected.role,
        centerX: selected.centerX,
        centerY: selected.centerY,
        scale: selected.scale,
        aspectRatio: selected.sanitized.aspectRatio,
        regionBounds: selected.regionBounds,
      },
      stageW,
      stageH,
    );
    selectionBox.style.transform = `translate3d(${box.left.toFixed(1)}px, ${box.top.toFixed(1)}px, 0)`;
    const dockClearance = !occupantsRow.hidden ? 156 : 96;
    const nextToolbarPos = box.top < dockClearance ? "bottom" : "top";
    if (selectionBox.dataset["toolbarPosition"] !== nextToolbarPos) {
      selectionBox.dataset["toolbarPosition"] = nextToolbarPos;
    }
    if (selected.role === "npc") {
      updateSelectedNpcTrail(selected, stageW, stageH);
    }
  };

  const updateSelectionOverlay = (): void => {
    if (pendingPreview) {
      layoutPendingPreview();
      return;
    }

    const selected = selectedId ? items.get(selectedId) : undefined;
    if (!selected) {
      selectionBox.hidden = true;
      actionDock.hidden = true;
      occupantsRow.hidden = true;
      npcInspector.hidden = true;
      castleSheet.hidden = true;
      castleHubBtn.hidden = true;
      setHandlesVisible(false);
      if (npcTrailSvg.style.display !== "none") {
        npcTrailSvg.style.display = "none";
      }
      return;
    }

    const { width: stageW, height: stageH } = getStageSize();
    const box = computeItemBox(
      {
        role: selected.role,
        centerX: selected.centerX,
        centerY: selected.centerY,
        scale: selected.scale,
        aspectRatio: selected.sanitized.aspectRatio,
        regionBounds: selected.regionBounds,
      },
      stageW,
      stageH,
    );

    const isNpc = selected.role === "npc";
    const occupantCount = !isNpc ? renderBuildingOccupants(selected) : 0;
    if (isNpc) {
      occupantsRow.hidden = true;
    }
    const showNpcPopover = isNpc && npcInspectorOpenItemId === selected.id;
    const dockClearance = occupantCount > 0 ? 156 : 96;

    selectionBox.hidden = false;
    selectionBox.style.transform = `translate3d(${box.left.toFixed(1)}px, ${box.top.toFixed(1)}px, 0)`;
    selectionBox.style.width = `${box.width}px`;
    selectionBox.style.height = `${box.height}px`;
    selectionBox.dataset["role"] = selected.role;
    selectionBox.dataset["mode"] =
      adjustingItemId === selected.id ? "adjust" : "select";
    selectionBox.dataset["toolbarPosition"] =
      box.top < dockClearance ? "bottom" : "top";
    renderHandInkedFrame(selectionFrameSvg, box.width, box.height, {
      variant: "selection",
      seed: hashSeedFromId(selected.id),
    });

    actionDock.hidden = false;
    // Only show 4-corner adjust handles when user explicitly toggles Adjust mode.
    setHandlesVisible(adjustingItemId === selected.id);
    adjustBtn.dataset["active"] = adjustingItemId === selected.id ? "true" : "false";

    // Subtle hand-inked caption above the circular buttons
    if (isNpc) {
      const rulerTag = selected.isRuler ? "♛ " : "";
      const traitText = !selected.canWork ? " · ♪ Playful" : "";
      actionCaption.textContent = selected.npcRole
        ? `${rulerTag}${selected.label} · ${selected.npcRole}${traitText}`
        : `${rulerTag}${selected.label}${traitText}`;
      setInkTooltip(
        actionCaption,
        selected.npcRuntime
          ? formatNpcStepSummary(selected.npcRuntime)
          : "Click the quill seal to open the behavior ladder",
        "top",
      );
    } else {
      const parts = [selected.isMainBuilding ? `★ ${selected.label}` : selected.label];
      if (selected.housingSlots > 0) {
        parts.push(`+${selected.housingSlots} housing`);
      }
      if (occupantCount > 0) {
        parts.push(`${occupantCount} inside`);
      }
      actionCaption.textContent = parts.join(" · ");
      const yieldStr = selected.visitYield
        ? formatRewardShort(selected.visitYield)
        : "";
      setInkTooltip(
        actionCaption,
        [
          selected.economySummary || selected.scaleLevel,
          selected.conversion ? `Converts: ${selected.conversion.description}` : "",
          yieldStr ? `Work yield: ${yieldStr}` : "",
          selected.supportsRest ? "Rest ok" : "",
          selected.concealsInside ? "Enclosed interior" : "Open-air landmark",
        ]
          .filter(Boolean)
          .join(" · "),
        "top",
      );
    }

    const isBusy = selected.busyAction !== undefined;
    const canGenerate = generateItem !== undefined;

    // Structure / Map / NPC circular buttons (upgrades removed; structures open canvas Redraw)
    const redrawCostLabel = progression.sandboxMode
      ? "Free"
      : formatCostShort(REDRAW_COST);
    redrawBtn.hidden = !canGenerate;
    redrawBtn.disabled = isBusy || isPenBusy();
    setInkTooltip(
      redrawBtn,
      selected.busyAction === "redraw"
        ? "Redrawing ink artwork…"
        : isPenBusy()
          ? "Ink pen is currently drawing — wait for it to return"
          : isNpc
          ? `Redraw NPC portrait (${redrawCostLabel})`
          : "Redraw on sketch canvas — edit ink/text with Gemini delta pricing (≥ 0)",
      "top",
    );

    adjustBtn.hidden = isNpc;
    adjustBtn.disabled = isBusy;
    setInkTooltip(
      adjustBtn,
      adjustingItemId === selected.id
        ? "Done adjusting size"
        : "Adjust placement size",
      "top",
    );

    removeBtn.disabled = isBusy;
    setInkTooltip(
      removeBtn,
      isNpc ? "Dismiss & erase NPC (frees housing)" : "Erase structure (Delete)",
      "top",
    );

    if (selected.busyAction) {
      busyBadge.hidden = false;
      busyBadge.textContent =
        selected.busyAction === "compile"
          ? "Compiling Gemini loop…"
          : "Re-inking drawing…";
    } else {
      busyBadge.hidden = true;
    }

    // NPC circular buttons & optional floating loop scroll popover
    if (isNpc) {
      const rt = selected.npcRuntime;
      if (rt) {
        npcPlayPauseBtn.hidden = false;
        npcPlayPauseBtn.disabled = isBusy;
        const desiredGlyph: "play" | "pause" = rt.status === "playing" ? "pause" : "play";
        if (lastNpcPlayGlyph !== desiredGlyph) {
          setCircleGlyph(
            npcPlayPauseBtn,
            desiredGlyph === "pause" ? ACTION_GLYPHS.pause : ACTION_GLYPHS.play,
            "#1f1208",
          );
          lastNpcPlayGlyph = desiredGlyph;
        }
        setInkTooltip(
          npcPlayPauseBtn,
          rt.status === "playing"
            ? "Pause behavior loop"
            : rt.status === "completed"
              ? "Replay behavior loop"
              : "Play behavior loop",
          "top",
        );

        npcStepBtn.hidden = false;
        npcStepBtn.disabled = isBusy;
        setInkTooltip(npcStepBtn, "Advance NPC one step", "top");
      } else {
        npcPlayPauseBtn.hidden = true;
        npcStepBtn.hidden = true;
      }

      const canCompile = compileLoop !== undefined;
      npcLoopPopoverBtn.hidden = !canCompile && !rt;
      npcLoopPopoverBtn.disabled = isBusy;
      npcLoopPopoverBtn.dataset["active"] = showNpcPopover ? "true" : "false";
      setInkTooltip(
        npcLoopPopoverBtn,
        showNpcPopover
          ? "Hide behavior scroll"
          : "Inspect or script Gemini behavior loop",
        "top",
      );

      npcInspector.hidden = !showNpcPopover;
      if (showNpcPopover) {
        renderNpcLoopLadder(selected);
      }
      castleHubBtn.hidden = true;
      castleSheet.hidden = true;
    } else {
      npcPlayPauseBtn.hidden = true;
      npcStepBtn.hidden = true;
      npcLoopPopoverBtn.hidden = true;
      npcInspector.hidden = true;

      const isMainCastle = selected.role === "structure" && selected.isMainBuilding;
      const showCastleHub = isMainCastle && castleHubOpenItemId === selected.id;
      castleHubBtn.hidden = !isMainCastle;
      castleHubBtn.disabled = isBusy;
      castleHubBtn.dataset["active"] = showCastleHub ? "true" : "false";
      setInkTooltip(
        castleHubBtn,
        showCastleHub
          ? "Hide Main Castle hub"
          : "Main Castle Hub — manage folk, locate NPCs & upgrade Town → City",
        "top",
      );
      castleSheet.hidden = !showCastleHub;
      if (showCastleHub) {
        renderMainCastleHub(selected);
      }
    }

    updateSelectedNpcTrail(selected, stageW, stageH);
  };

  const layoutItem = (item: ParchmentItemState, stageW: number, stageH: number): void => {
    const box = computeItemBox(
      {
        role: item.role,
        centerX: item.centerX,
        centerY: item.centerY,
        scale: item.scale,
        aspectRatio: item.sanitized.aspectRatio,
        regionBounds: item.regionBounds,
      },
      stageW,
      stageH,
    );
    item.element.style.transform = `translate3d(${box.left.toFixed(1)}px, ${box.top.toFixed(1)}px, 0)`;
    if (item.lastBoxW !== box.width || item.lastBoxH !== box.height) {
      item.element.style.width = `${box.width}px`;
      item.element.style.height = `${box.height}px`;
      item.lastBoxW = box.width;
      item.lastBoxH = box.height;
      if (!resizeState) {
        scheduleItemRaster(item, box.width, box.height);
      }
    } else if (!item.rasterUrl && !resizeState) {
      scheduleItemRaster(item, box.width, box.height);
    }

    const nextSelected = item.id === selectedId ? "true" : "false";
    if (item.element.dataset["selected"] !== nextSelected) {
      item.element.dataset["selected"] = nextSelected;
    }
    if (item.element.dataset["role"] !== item.role) {
      item.element.dataset["role"] = item.role;
    }
    const nextBusy = item.busyAction ? "true" : "false";
    if (item.element.dataset["busy"] !== nextBusy) {
      item.element.dataset["busy"] = nextBusy;
    }
    const nextInside = item.insideStructureId ? "true" : "false";
    if (item.element.dataset["inside"] !== nextInside) {
      item.element.dataset["inside"] = nextInside;
    }
    const nextMoving =
      item.npcRuntime?.status === "playing" && item.npcRuntime.phase === "moving"
        ? "true"
        : "false";
    if (item.element.dataset["moving"] !== nextMoving) {
      item.element.dataset["moving"] = nextMoving;
    }
    updateNpcBadge(item, box);
    updateNpcStatusIcons(item, box);
  };

  const layout = (): void => {
    const { width: stageW, height: stageH } = refreshStageSize();
    for (const item of items.values()) {
      layoutItem(item, stageW, stageH);
    }
    if (pendingRegion && !pendingRegion.generating) {
      const clampedLeft = clamp(
        pendingRegion.rect.left,
        8,
        Math.max(8, stageW - pendingRegion.rect.width - 8),
      );
      const clampedTop = clamp(
        pendingRegion.rect.top,
        8,
        Math.max(8, stageH - pendingRegion.rect.height - 8),
      );
      if (
        clampedLeft !== pendingRegion.rect.left ||
        clampedTop !== pendingRegion.rect.top
      ) {
        pendingRegion.rect = {
          ...pendingRegion.rect,
          left: clampedLeft,
          top: clampedTop,
        };
        regionMarquee.style.left = `${clampedLeft}px`;
        regionMarquee.style.top = `${clampedTop}px`;
      }
      positionRegionControls(pendingRegion.rect);
    }
    if (activeGeneration) {
      syncActiveGenerationLayout(stageW, stageH);
    }
    if (locateTargetNpcId) {
      syncLocateBeaconPosition();
    }
    updateSelectionOverlay();
    syncGlobalLoopHud();
  };

  const selectItem = (id: string | null): void => {
    const next = id && items.has(id) ? id : null;
    // Never dismiss an active generation or pending creation area when selecting/inspecting items.
    if (next !== selectedId) {
      const nextItem = next ? items.get(next) : undefined;
      // Automatically open the stationary inspection sheet for NPCs or the Main Castle hub for the Main Castle.
      npcInspectorOpenItemId = nextItem?.role === "npc" ? next : null;
      castleHubOpenItemId =
        nextItem?.role === "structure" && nextItem.isMainBuilding ? next : null;
      if (nextItem?.role === "npc" || castleHubOpenItemId !== null) {
        if (catalogOpen) {
          setCatalogOpen(false);
        }
      }
      if (nextItem?.role === "npc") {
        npcCompileInput.value =
          nextItem.npcRuntime?.instruction ||
          TOWN_NPC_PRESETS[0]!.defaultRoutine;
      }
      editingStepIndex = null;
      addingStepOpen = false;
      ladderPage = 0;
      lastLadderRenderKey = "";
      adjustingItemId = null;
    }
    if (selectedId === next) {
      updateSelectionOverlay();
      return;
    }
    selectedId = next;
    layout();
    emitChange();
  };

  const scaleItem = (id: string, nextScale: number): void => {
    const item = items.get(id);
    if (!item) {
      return;
    }
    item.scale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    const { width: stageW, height: stageH } = getStageSize();
    layoutItem(item, stageW, stageH);
    updateSelectionOverlay();
    emitChange();
  };

  const setItemRole = (id: string, role: ParchmentLayerRole): void => {
    const item = items.get(id);
    if (!item || item.role === role) {
      return;
    }
    item.role = role;
    item.order = nextOrderCounter++;
    invalidateLandmarksCache();
    syncDomOrder();
    layout();
    emitChange();
  };

  const bringForward = (id: string): void => {
    const item = items.get(id);
    if (!item) {
      return;
    }
    item.order = nextOrderCounter++;
    syncDomOrder();
    emitChange();
  };

  const sendBackward = (id: string): void => {
    const item = items.get(id);
    if (!item) {
      return;
    }
    let minOrder = item.order;
    for (const other of items.values()) {
      if (other.role === item.role && other.order < minOrder) {
        minOrder = other.order;
      }
    }
    item.order = minOrder - 1;
    syncDomOrder();
    emitChange();
  };

  const removeItem = (id: string): boolean => {
    if (activeGeneration?.redrawItemId === id) {
      showStatusMessage(
        "Cannot erase this structure while the ink pen is actively redrawing it.",
        "warning",
        3200,
      );
      return false;
    }
    const item = items.get(id);
    if (!item) {
      return false;
    }
    item.element.remove();
    item.badgeElement?.remove();
    item.statusElement?.remove();
    items.delete(id);
    invalidateLandmarksCache();
    for (const other of items.values()) {
      if (other.insideStructureId === id) {
        other.insideStructureId = undefined;
        other.element.dataset["inside"] = "false";
        if (other.badgeElement) {
          other.badgeElement.hidden = false;
          other.lastBadgeHidden = false;
        }
      }
    }
    if (selectedId === id) {
      selectedId = null;
      npcInspectorOpenItemId = null;
      castleHubOpenItemId = null;
      editingStepIndex = null;
      addingStepOpen = false;
      ladderPage = 0;
      lastLadderRenderKey = "";
      adjustingItemId = null;
    }
    if (locateTargetNpcId === id || locatePulseStructureId === id) {
      clearLocateBeacon();
    }
    retargetAllNpcRuntimes();
    stopAnimationLoopIfIdle();
    syncScaleUi();
    syncFoundingBanner();
    updateSelectionOverlay();
    syncGlobalLoopHud();
    emitProgressionChange();
    emitChange();
    return true;
  };

  const clear = (): void => {
    for (const item of items.values()) {
      item.element.remove();
      item.badgeElement?.remove();
      item.statusElement?.remove();
    }
    items.clear();
    invalidateLandmarksCache();
    selectedId = null;
    npcInspectorOpenItemId = null;
    castleHubOpenItemId = null;
    editingStepIndex = null;
    addingStepOpen = false;
    ladderPage = 0;
    lastLadderRenderKey = "";
    adjustingItemId = null;
    clearLocateBeacon();
    abortActiveGeneration();
    dismissPendingRegion();
    discardPendingPreview(true);
    stopAnimationLoopIfIdle();
    syncScaleUi();
    syncFoundingBanner();
    updateSelectionOverlay();
    syncGlobalLoopHud();
    emitProgressionChange();
    emitChange();
  };

  const attachNpcLoop = (
    id: string,
    loop: CompiledNpcLoop,
    instruction?: string,
    autoPlay = true,
  ): boolean => {
    const item = items.get(id);
    if (!item) {
      return false;
    }
    if (item.role !== "npc") {
      item.role = "npc";
      item.order = nextOrderCounter++;
      syncDomOrder();
    }
    item.npcRole = loop.role || item.npcRole;
    const roleSuggestsNonWorking = isNonWorkingNpcRole(
      `${item.npcRole ?? ""} ${loop.summary}`,
    );
    item.canWork =
      loop.canWork !== undefined
        ? loop.canWork && !roleSuggestsNonWorking
        : !roleSuggestsNonWorking;
    item.grantsWorkYield =
      loop.grantsWorkYield !== undefined
        ? loop.grantsWorkYield && item.canWork
        : item.canWork;

    if (loop.npcName.trim()) {
      item.label = loop.npcName.trim();
      item.imgElement.alt = item.label;
      item.element.setAttribute("aria-label", `${roleBadgeText(item)}: ${item.label}`);
    }
    item.npcRuntime = createNpcRuntime(
      loop,
      instruction?.trim() || loop.summary,
      item.centerX,
      item.centerY,
      getLandmarks(),
      autoPlay,
    );
    syncNpcInteriorState(item);
    evaluateFitForNpc(item);
    lastLadderRenderKey = "";
    layout();
    if (autoPlay) {
      ensureAnimationLoopRunning();
    } else {
      stopAnimationLoopIfIdle();
    }
    emitChange();
    showStatusMessage(
      `${item.label} loop ready (${loop.steps.length} steps · ${autoPlay ? "playing" : "paused"}).`,
      "info",
      3400,
    );
    return true;
  };

  const toggleNpcLoopPlayback = (id: string): void => {
    const item = items.get(id);
    if (!item?.npcRuntime) {
      return;
    }
    const rt = item.npcRuntime;
    if (rt.status === "playing") {
      rt.status = "paused";
      stopAnimationLoopIfIdle();
      showStatusMessage(`Paused ${item.label}'s behavior loop.`, "info", 2400);
    } else if (rt.status === "completed") {
      restartNpcRuntime(rt, item.centerX, item.centerY, getLandmarks());
      ensureAnimationLoopRunning();
      showStatusMessage(`Replaying ${item.label}'s behavior loop.`, "info", 2400);
    } else {
      rt.status = "playing";
      ensureAnimationLoopRunning();
      showStatusMessage(`Resumed ${item.label}'s behavior loop.`, "info", 2400);
    }
    layout();
    emitChange();
  };

  const stepNpcLoop = (id: string): void => {
    const item = items.get(id);
    if (!item?.npcRuntime) {
      return;
    }
    const rt = item.npcRuntime;
    const finishedStep = getCurrentNpcStep(rt);
    const finishedLandmarkId = rt.matchedLandmarkId;
    const landmarks = getLandmarks();
    const { completed, loopWrapped } = stepNpcToNext(
      rt,
      item.centerX,
      item.centerY,
      landmarks,
    );
    awardNpcCompletedStep(item, finishedStep, finishedLandmarkId, loopWrapped);
    if (!completed) {
      // Snap smoothly when paused, or animate when playing.
      if (rt.status !== "playing") {
        item.centerX = rt.targetX;
        item.centerY = rt.targetY;
        rt.phase = "acting";
        rt.moveElapsedMs = rt.moveDurationMs;
      }
      const step = getCurrentNpcStep(rt);
      showStatusMessage(
        `${item.label}: Step ${rt.stepIndex + 1}/${rt.loop.steps.length} · ${step.action} @ ${rt.resolvedTargetLabel}`,
        "info",
        2800,
      );
    } else {
      stopAnimationLoopIfIdle();
      showStatusMessage(`${item.label} finished its one-time loop.`, "info", 2800);
    }
    syncNpcInteriorState(item);
    layout();
    emitChange();
  };

  const triggerReactionForNpc = (id: string, reactionIndex: number): void => {
    const item = items.get(id);
    if (!item?.npcRuntime) {
      return;
    }
    const reaction = triggerNpcReaction(item.npcRuntime, reactionIndex, 3400);
    if (!reaction) {
      return;
    }
    showStatusMessage(
      `${item.label} reacts to "${reaction.trigger}": ${reaction.response}`,
      "info",
      3600,
    );
    layout();
    emitChange();
  };

  const setAllLoopsPlaying = (playing: boolean): void => {
    const landmarks = getLandmarks();
    for (const item of items.values()) {
      if (!item.npcRuntime) {
        continue;
      }
      if (playing) {
        if (item.npcRuntime.status === "completed") {
          restartNpcRuntime(item.npcRuntime, item.centerX, item.centerY, landmarks);
        } else {
          item.npcRuntime.status = "playing";
        }
      } else if (item.npcRuntime.status === "playing") {
        item.npcRuntime.status = "paused";
      }
    }
    if (playing) {
      ensureAnimationLoopRunning();
    } else {
      stopAnimationLoopIfIdle();
    }
    layout();
    emitChange();
  };

  const compileLoopForNpc = async (
    id: string,
    instruction: string,
    npcName?: string,
    npcRole?: string,
  ): Promise<boolean> => {
    if (!compileLoop) {
      showStatusMessage("Gemini NPC loop compiler is not connected.", "warning", 4000);
      return false;
    }
    const item = items.get(id);
    if (!item || item.busyAction) {
      return false;
    }
    const trimmed = instruction.trim();
    if (!trimmed) {
      showStatusMessage("Enter a behavior routine for Gemini to compile.", "warning", 3600);
      return false;
    }

    item.busyAction = "compile";
    layout();
    emitChange();
    showStatusMessage(`Compiling Gemini behavior loop for "${item.label}"…`, "info");

    try {
      const mapContext = getMapContext();
      const result = await compileLoop({
        instruction: trimmed,
        npcName: npcName?.trim() || item.label,
        role: npcRole?.trim() || item.npcRole || item.subject,
        ...(mapContext !== undefined ? { mapContext } : {}),
      });

      const current = items.get(id);
      if (!current) {
        return false;
      }

      if (!result.ok) {
        showStatusMessage(formatApiError(result.error), "warning", 5200);
        return false;
      }

      current.busyAction = undefined;
      npcInspectorOpenItemId = null;
      attachNpcLoop(current.id, result.data.loop, trimmed, true);
      return true;
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed to compile NPC loop.";
      showStatusMessage(msg, "warning", 5200);
      return false;
    } finally {
      const current = items.get(id);
      if (current && current.busyAction === "compile") {
        current.busyAction = undefined;
        layout();
        emitChange();
      }
    }
  };

  const spawnNpc = async (
    input: SpawnNpcInput,
  ): Promise<ParchmentItemSnapshot | undefined> => {
    if (!generateItem) {
      showStatusMessage("Drawing API is not connected.", "warning", 4000);
      return undefined;
    }

    const skipCost = Boolean(input.bypassEconomy) || progression.sandboxMode;
    if (!skipCost) {
      const capCheck = checkPlacementCapacity(
        progression,
        "npc",
        getSettlementCounts(),
      );
      if (!capCheck.allowed) {
        showStatusMessage(capCheck.message, "warning", 5200);
        return undefined;
      }
      const spend = spendResources(progression, NPC_SPAWN_COST);
      if (!spend.ok) {
        showStatusMessage(spend.message, "warning", 5200);
        return undefined;
      }
      emitProgressionChange();
    }

    const name = input.name.trim() || "Townsfolk";
    const npcRole = input.npcRole.trim() || "town villager";
    const appearance = input.appearance?.trim() || npcRole;
    const routine = input.instruction?.trim() || "";

    showStatusMessage(`Inking monochrome NPC "${name}" (${npcRole})…`, "info");

    try {
      const drawRes = await generateItem({
        subject: appearance,
        scale: "town",
        tier: MIN_STRUCTURE_TIER,
        role: "npc",
        bypassCache: false,
      });

      if (!drawRes.ok) {
        if (!skipCost) {
          refundResources(progression, NPC_SPAWN_COST);
          emitProgressionChange();
        }
        showStatusMessage(formatApiError(drawRes.error), "warning", 5200);
        return undefined;
      }

      const placed = placeSvg({
        svg: drawRes.data.svg,
        subject: appearance,
        label: name,
        npcRole,
        role: "npc",
        scaleLevel: "town",
        tier: MIN_STRUCTURE_TIER,
        cacheKey: drawRes.data.cacheKey,
        monochromeInk: true,
        ...(input.compiledLoop !== undefined ? { loop: input.compiledLoop } : {}),
        ...(routine ? { loopInstruction: routine } : {}),
        ...(input.autoPlayLoop !== undefined ? { autoPlayLoop: input.autoPlayLoop } : {}),
      });

      const reward = computePlacementReward("npc", activeScale);
      grantResources(progression, reward.resources, reward.renown);
      syncScaleUi();
      emitProgressionChange();

      let finalSnap = placed;
      if (!input.compiledLoop && routine && compileLoop) {
        await compileLoopForNpc(placed.id, routine, name, npcRole);
        const updated = items.get(placed.id);
        if (updated) {
          finalSnap = toSnapshot(updated);
        }
      }

      const liveNpc = items.get(placed.id);
      rememberBlueprintWithCategory({
        kind: "npc",
        role: "npc",
        label: finalSnap.label,
        subject: appearance,
        npcRole: finalSnap.npcRole ?? npcRole,
        scaleLevel: "town",
        tier: MIN_STRUCTURE_TIER,
        rawSvg: drawRes.data.svg,
        ...(drawRes.data.cacheKey !== undefined
          ? { cacheKey: drawRes.data.cacheKey }
          : {}),
        aspectRatio: liveNpc?.sanitized.aspectRatio ?? 1,
        regionAreaRatio: 0.025,
        cost: { ...NPC_SPAWN_COST },
        housingSlots: 0,
        housingCost: finalSnap.housingCost ?? 1,
        foodUpkeep: finalSnap.foodUpkeep ?? (finalSnap.canWork === false ? 1 : 2),
        concealsInside: false,
        canWork: finalSnap.canWork ?? true,
        grantsWorkYield: finalSnap.grantsWorkYield ?? true,
        ...(liveNpc?.npcRuntime?.loop.summary
          ? { summary: liveNpc.npcRuntime.loop.summary }
          : {}),
        ...(liveNpc?.npcRuntime?.loop
          ? { loop: liveNpc.npcRuntime.loop }
          : input.compiledLoop !== undefined
            ? { loop: input.compiledLoop }
            : {}),
        ...(routine ? { loopInstruction: routine } : {}),
        categorySource: "fallback",
      });

      if (!input.compiledLoop && routine && compileLoop) {
        return finalSnap;
      }

      showStatusMessage(`Placed ink NPC "${name}" onto parchment.`, "info", 3200);
      return finalSnap;
    } catch (error) {
      if (!skipCost) {
        refundResources(progression, NPC_SPAWN_COST);
        emitProgressionChange();
      }
      const msg = error instanceof Error ? error.message : "Failed to ink NPC.";
      showStatusMessage(msg, "warning", 5200);
      return undefined;
    }
  };

  const startStructureRedraw = async (id: string): Promise<void> => {
    if (isPenBusy()) {
      showStatusMessage(
        "Ink pen is currently drawing — wait for it to return before starting a redraw.",
        "info",
        3200,
      );
      return;
    }
    const item = items.get(id);
    if (!item || item.busyAction || item.role === "npc") {
      return;
    }
    if (pendingRegion?.generating) {
      return;
    }

    discardPendingPreview(true);
    dismissPendingRegion();
    selectItem(null);
    // Never open the remembered-buildings catalog during canvas-based Redraw.
    setCatalogOpen(false);

    const { width: stageW, height: stageH } = getStageSize();
    const rawBox = computeItemBox(
      {
        role: item.role,
        centerX: item.centerX,
        centerY: item.centerY,
        scale: item.scale,
        aspectRatio: item.sanitized.aspectRatio,
        regionBounds: item.regionBounds,
      },
      stageW,
      stageH,
    );
    const clampedW = clamp(Math.round(rawBox.width), 96, Math.max(96, stageW - 24));
    const clampedH = clamp(Math.round(rawBox.height), 96, Math.max(96, stageH - 160));
    const rect: RectBox = {
      left: Math.round(clamp(rawBox.left, 12, Math.max(12, stageW - clampedW - 12))),
      top: Math.round(clamp(rawBox.top, 74, Math.max(74, stageH - clampedH - 140))),
      width: clampedW,
      height: clampedH,
    };

    item.element.dataset["redrawing"] = "true";
    pendingRegion = {
      kind: "structure",
      rect,
      generating: false,
      redrawItemId: item.id,
    };
    const regionRef = pendingRegion;
    regionMode = "sketch";
    regionMarquee.dataset["kind"] = "redraw";
    regionWarning.hidden = true;
    renderMarquee(rect, "valid", `Redraw · ${item.label} · Sketch`);
    sketchPad?.resize(rect.width, rect.height);
    sketchPad?.clear();
    sketchPad?.setTool("pen");
    promptInput.value = "";
    clearPromptInlineError();

    regionModeRing.hidden = false;
    regionControlsBar.hidden = false;
    syncRegionControlsUi();
    positionRegionControls(rect);
    promptInput.blur();

    // Load the structure's clean transparent-background ink drawing directly into the sketch canvas.
    try {
      const cleanInk = prepareSvgForParchment(item.rawSvg, {
        monochromeInk: true,
        silhouetteCutout: false,
      });
      await sketchPad?.loadImageOntoCanvas(cleanInk.dataUrl);
      if (pendingRegion === regionRef) {
        const exportedPrev = sketchPad?.exportReferencePng();
        if (exportedPrev !== undefined) {
          regionRef.previousReferenceImage = exportedPrev;
        }
        syncRegionControlsUi();
      }
    } catch {
      // Allow the player to sketch fresh or add text notes even if image rasterization fails.
    }

    showStatusMessage(
      `Redrawing "${item.label}" — erase parts, sketch additions, or add text notes, then confirm.`,
      "info",
      4200,
    );
  };

  const redrawItem = async (id: string): Promise<void> => {
    if (!generateItem) {
      return;
    }
    if (isPenBusy()) {
      showStatusMessage(
        "Ink pen is currently drawing — wait for it to return before redrawing.",
        "info",
        3200,
      );
      return;
    }
    const item = items.get(id);
    if (!item || item.busyAction) {
      return;
    }

    // Structures & maps open the interactive sketch-canvas Redraw flow with Gemini delta cost.
    if (item.role !== "npc") {
      await startStructureRedraw(id);
      return;
    }

    const spend = spendResources(progression, REDRAW_COST);
    if (!spend.ok) {
      showStatusMessage(spend.message, "warning", 5200);
      return;
    }
    emitProgressionChange();

    item.busyAction = "redraw";
    const { width: stageW, height: stageH } = getStageSize();
    const npcBox = computeItemBox(
      {
        role: item.role,
        centerX: item.centerX,
        centerY: item.centerY,
        scale: item.scale,
        aspectRatio: item.sanitized.aspectRatio,
        regionBounds: item.regionBounds,
      },
      stageW,
      stageH,
    );
    activeInkPen.start(npcBox);
    syncPenBusyUi();
    layout();
    emitChange();
    showStatusMessage(`Redrawing "${item.label}" in monochrome ink…`, "info");

    try {
      const result = await generateItem({
        subject: item.drawingPrompt || item.subject,
        category: item.creationCategory,
        scale: item.scaleLevel,
        tier: MIN_STRUCTURE_TIER,
        role: item.role,
        bypassCache: true,
      });

      const current = items.get(id);
      if (!current) {
        activeInkPen.finish({ immediateReturn: true });
        return;
      }

      if (!result.ok) {
        refundResources(progression, REDRAW_COST);
        emitProgressionChange();
        activeInkPen.finish({ immediateReturn: true });
        showStatusMessage(formatApiError(result.error), "warning", 5200);
        return;
      }

      const prepared = prepareSvgForParchment(result.data.svg, {
        monochromeInk: current.monochromeInk,
        silhouetteCutout: true,
      });
      current.rawSvg = result.data.svg;
      current.sanitized = prepared;
      current.cacheKey = result.data.cacheKey;
      current.rasterUrl = undefined;
      current.rasterWidth = 0;
      current.rasterHeight = 0;
      current.rasterToken += 1;
      current.imgElement.src = prepared.dataUrl;
      triggerInkRevealOnElement(current.element);
      activeInkPen.finish();
      if (!progression.sandboxMode) {
        animateResourceBundleToLedger(current.centerX, current.centerY, REDRAW_COST, "spend");
      }
      showStatusMessage(`Redrew "${current.label}" cleanly onto parchment.`, "info", 3000);
    } catch (error) {
      refundResources(progression, REDRAW_COST);
      emitProgressionChange();
      activeInkPen.finish({ immediateReturn: true });
      const msg = error instanceof Error ? error.message : "Failed to redraw SVG.";
      showStatusMessage(msg, "warning", 5200);
    } finally {
      const current = items.get(id);
      if (current) {
        current.busyAction = undefined;
        layout();
        emitChange();
      }
      syncPenBusyUi();
    }
  };

  // --- Dragging state for existing items ---
  let dragState:
    | {
        itemId: string;
        pointerId: number;
        startClientX: number;
        startClientY: number;
        originCenterX: number;
        originCenterY: number;
      }
    | undefined;

  // --- Corner resize state (active only during placement preview or explicit Adjust mode) ---
  let resizeState:
    | {
        target: "preview" | "item";
        itemId: string | undefined;
        pointerId: number;
        corner: HandleCorner;
        startDist: number;
        originScale: number;
        centerClientX: number;
        centerClientY: number;
      }
    | undefined;

  // --- Drag-to-select region state on empty parchment ---
  let regionDragState:
    | {
        pointerId: number;
        startX: number;
        startY: number;
        currentX: number;
        currentY: number;
        moved: boolean;
      }
    | undefined;

  const getDraggedRect = (state: {
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  }): RectBox => ({
    left: Math.min(state.startX, state.currentX),
    top: Math.min(state.startY, state.currentY),
    width: Math.abs(state.currentX - state.startX),
    height: Math.abs(state.currentY - state.startY),
  });

  const renderMarquee = (
    rect: RectBox,
    visualState: "valid" | "invalid" | "generating",
    tagText: string,
  ): void => {
    regionMarquee.hidden = false;
    regionMarquee.style.left = `${rect.left}px`;
    regionMarquee.style.top = `${rect.top}px`;
    regionMarquee.style.width = `${rect.width}px`;
    regionMarquee.style.height = `${rect.height}px`;
    regionMarquee.dataset["state"] = visualState;
    regionTag.textContent = tagText;
    renderHandInkedFrame(marqueeFrameSvg, rect.width, rect.height, {
      variant: visualState === "valid" ? "marquee" : visualState,
      seed: 31,
    });
  };

  const showFitWarningAtRegion = (rect: RectBox, message: string): void => {
    window.clearTimeout(invalidMarqueeTimer);
    renderMarquee(rect, "invalid", "Cannot fit");
    regionModeRing.hidden = true;
    regionControlsBar.hidden = true;
    sketchPad?.setInteractive(false);
    regionWarning.textContent = message;
    regionWarning.hidden = false;
    positionFloatingNearRect(regionWarning, rect, 290, 56);
    showStatusMessage(message, "warning", 4600);

    invalidMarqueeTimer = window.setTimeout(() => {
      if (!pendingRegion) {
        regionMarquee.hidden = true;
        regionWarning.hidden = true;
      }
    }, 3600);
  };

  const positionRegionControls = (rect: RectBox): void => {
    const { width: stageW, height: stageH } = getStageSize();
    const centerX = rect.left + rect.width * 0.5;
    const margin = 14;

    // Position the two circular mode buttons (Ink Pen / Text) centered just above the region.
    const modeRingW = 92;
    const modeRingH = 40;
    const modeLeft = clamp(centerX - modeRingW * 0.5, margin, Math.max(margin, stageW - modeRingW - margin));
    const modeTop =
      rect.top >= modeRingH + 22
        ? rect.top - modeRingH - 12
        : Math.min(stageH - modeRingH - 124, rect.top + 8);
    regionModeRing.style.left = `${Math.round(modeLeft)}px`;
    regionModeRing.style.top = `${Math.round(Math.max(margin, modeTop))}px`;

    // Position circular sketch tools / minimal text line centered just below the region.
    const controlsW = regionMode === "text" ? Math.min(340, stageW - 28) : 196;
    const hasTextChips =
      pendingRegion?.kind === "npc" || activeScale === "town";
    const controlsH = regionMode === "text" ? (hasTextChips ? 96 : 64) : 56;
    const controlsLeft = clamp(
      centerX - controlsW * 0.5,
      margin,
      Math.max(margin, stageW - controlsW - margin),
    );
    const belowTop = rect.top + rect.height + 12;
    const bottomLimit = Math.max(margin, stageH - controlsH - 76);
    const controlsTop =
      belowTop <= bottomLimit
        ? belowTop
        : Math.max(margin, rect.top - controlsH - 60);
    regionControlsBar.style.left = `${Math.round(controlsLeft)}px`;
    regionControlsBar.style.top = `${Math.round(controlsTop)}px`;
  };

  const pickInitialNpcCreationRect = (catalogWillOpen: boolean): RectBox => {
    const { width: stageW, height: stageH } = getStageSize();
    const minDim = Math.min(stageW, stageH);
    const rectW = Math.round(clamp(minDim * 0.23, 148, 196));
    const rectH = Math.round(clamp(minDim * 0.27, 168, 224));
    const leftMin = 18;
    const rightLimit = catalogWillOpen
      ? Math.max(leftMin + rectW, stageW - 356)
      : Math.max(leftMin + rectW, stageW - 18);
    const topMin = 84;
    const bottomLimit = Math.max(topMin + rectH, stageH - 156);
    const bandW = Math.max(rectW, rightLimit - leftMin);
    const bandH = Math.max(rectH, bottomLimit - topMin);

    const existingBoxes = getExistingBoxes().filter((b) => b.role !== "map");
    const candidateFractions: ReadonlyArray<{ fx: number; fy: number }> = [
      { fx: 0.5, fy: 0.48 },
      { fx: 0.32, fy: 0.48 },
      { fx: 0.68, fy: 0.48 },
      { fx: 0.5, fy: 0.3 },
      { fx: 0.5, fy: 0.68 },
      { fx: 0.28, fy: 0.3 },
      { fx: 0.72, fy: 0.68 },
    ];

    for (const c of candidateFractions) {
      const candidate: RectBox = {
        left: Math.round(
          clamp(leftMin + bandW * c.fx - rectW * 0.5, leftMin, rightLimit - rectW),
        ),
        top: Math.round(
          clamp(topMin + bandH * c.fy - rectH * 0.5, topMin, bottomLimit - rectH),
        ),
        width: rectW,
        height: rectH,
      };
      const overlaps = existingBoxes.some((box) =>
        rectsOverlap(candidate, box.rect, 8),
      );
      if (!overlaps) {
        return candidate;
      }
    }

    return {
      left: Math.round(
        clamp(leftMin + (bandW - rectW) * 0.5, leftMin, rightLimit - rectW),
      ),
      top: Math.round(
        clamp(topMin + (bandH - rectH) * 0.5, topMin, bottomLimit - rectH),
      ),
      width: rectW,
      height: rectH,
    };
  };

  const openRegionPrompt = (
    rect: RectBox,
    kind: BlueprintKind = "structure",
  ): void => {
    window.clearTimeout(invalidMarqueeTimer);
    pendingRegion = { kind, rect, generating: false };
    regionMode = "sketch";
    regionMarquee.dataset["kind"] = kind;
    regionWarning.hidden = true;
    renderMarquee(rect, "valid", formatPendingRegionTag(kind, rect, "sketch"));
    sketchPad?.resize(rect.width, rect.height);
    sketchPad?.clear();
    sketchPad?.setTool("pen");
    promptInput.value = "";
    clearPromptInlineError();

    if (kind === "npc") {
      const counts = getSettlementCounts();
      const housingCheck = checkHousingCapacity(
        progression,
        counts.housingUsed ?? counts.npcs,
        counts.housingCapacity ?? 0,
        1,
      );
      if (!housingCheck.allowed) {
        promptErrorEl.textContent = housingCheck.message;
        promptErrorEl.hidden = false;
      }
    }

    regionModeRing.hidden = false;
    regionControlsBar.hidden = false;
    syncRegionControlsUi();
    positionRegionControls(rect);
    promptInput.blur();
    openContextualCatalog(kind);
  };

  const openNpcCreationRegion = (): void => {
    if (isPenBusy()) {
      showStatusMessage(
        "Ink pen is currently drawing — wait for it to return before starting another drawing.",
        "info",
        3200,
      );
      return;
    }
    if (pendingRegion?.generating) {
      return;
    }
    if (pendingRegion?.kind === "npc") {
      dismissPendingRegion();
      setCatalogOpen(false);
      return;
    }
    if (getActiveFoundingStage() === "need_main_building") {
      setTool("draw");
      showStatusMessage(
        "Charter I: First drag on the parchment to draw your Main Castle (Keep, Hall, or Stronghold) before crowning your Ruler.",
        "warning",
        4800,
      );
      return;
    }
    discardPendingPreview(true);
    selectItem(null);
    const hasRememberedNpcs = blueprintCatalog.getByKind("npc").length > 0;
    const rect = pickInitialNpcCreationRect(hasRememberedNpcs);
    openRegionPrompt(rect, "npc");
  };

  foundingActionBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    const action = foundingActionBtn.dataset["foundingAction"];
    if (action === "create-ruler") {
      openNpcCreationRegion();
    } else {
      setTool("draw");
      showStatusMessage(
        "Drag a region on the parchment to sketch or describe your Main Building (Keep, Royal Hall, or Stronghold).",
        "info",
        3800,
      );
    }
  });

  const setPendingRegionMode = (nextMode: "sketch" | "text"): void => {
    if (!pendingRegion || pendingRegion.generating) {
      return;
    }
    regionMode = nextMode;
    clearPromptInlineError();
    const rect = pendingRegion.rect;
    const redrawLabel = pendingRegion.redrawItemId
      ? items.get(pendingRegion.redrawItemId)?.label
      : undefined;
    regionTag.textContent = redrawLabel
      ? `Redraw · ${redrawLabel} · ${nextMode === "sketch" ? "Sketch" : "Text"}`
      : formatPendingRegionTag(pendingRegion.kind, rect, nextMode);
    syncRegionControlsUi();
    positionRegionControls(rect);
    if (nextMode === "text") {
      promptInput.focus();
    } else {
      promptInput.blur();
    }
  };

  const startActiveGeneration = (input: {
    kind: BlueprintKind;
    rect: RectBox;
    statusLabel: string;
    redrawItemId?: string;
    regionDraft: RegionEditDraft;
  }): ActiveGenerationState | undefined => {
    if (isPenBusy()) {
      return undefined;
    }
    const { width: stageW, height: stageH } = getStageSize();
    const safeW = Math.max(stageW, 1);
    const safeH = Math.max(stageH, 1);
    const gen: ActiveGenerationState = {
      id: nextGenerationId++,
      kind: input.kind,
      rect: { ...input.rect },
      normRect: {
        leftRatio: input.rect.left / safeW,
        topRatio: input.rect.top / safeH,
        widthRatio: input.rect.width / safeW,
        heightRatio: input.rect.height / safeH,
      },
      statusLabel: input.statusLabel,
      ...(input.redrawItemId !== undefined
        ? { redrawItemId: input.redrawItemId }
        : {}),
      regionDraft: input.regionDraft,
      aborted: false,
    };

    // Hand off seamlessly from transient editing draft to persistent generation frame.
    dismissPendingRegion(Boolean(input.redrawItemId));
    setCatalogOpen(false);
    activeGeneration = gen;
    renderActiveGenerationFrame();
    activeInkPen.start(gen.rect);
    syncPenBusyUi();
    return gen;
  };

  const restoreDraftAfterGenerationError = (
    gen: ActiveGenerationState,
    tagLabel: string,
    errorMessage: string,
  ): void => {
    if (!finishActiveGeneration(gen, { immediateReturn: true })) {
      return;
    }
    reopenRegionPromptWithDraft(gen.regionDraft);
    const currentRect = pendingRegion?.rect ?? gen.rect;
    renderMarquee(currentRect, "invalid", tagLabel);
    promptErrorEl.textContent = errorMessage;
    promptErrorEl.hidden = false;
    if (regionMode === "text") {
      promptInput.focus();
    }
    showStatusMessage(errorMessage, "warning", 5200);
  };

  const submitPendingRegion = async (): Promise<void> => {
    if (!pendingRegion || pendingRegion.generating || isPenBusy()) {
      if (isPenBusy()) {
        showStatusMessage(
          "Ink pen is currently drawing — wait for it to return before starting another drawing.",
          "info",
          3000,
        );
      }
      return;
    }

    const regionKind = pendingRegion.kind;
    const rawText = promptInput.value.trim();
    const hadSketchInk = sketchPad?.hasInk() ?? false;
    const referenceImage = hadSketchInk ? sketchPad?.exportReferencePng() : undefined;
    const hasReferenceImage = Boolean(referenceImage);

    if (hadSketchInk && !hasReferenceImage) {
      const exportErr =
        "Could not export your sketch image. Try sketching again or add a text description.";
      promptErrorEl.textContent = exportErr;
      promptErrorEl.hidden = false;
      showStatusMessage(exportErr, "warning", 4600);
      return;
    }

    if (!rawText && !hasReferenceImage) {
      const hint =
        regionKind === "npc"
          ? regionMode === "sketch"
            ? "Sketch your NPC inside the frame or switch to Text mode to describe them."
            : "Describe who you want to recruit or switch to Ink Pen mode to sketch them."
          : regionMode === "sketch"
            ? "Sketch inside the frame or switch to Text mode before confirming."
            : "Describe what to draw or switch to Ink Pen mode to sketch.";
      promptErrorEl.textContent = hint;
      promptErrorEl.hidden = false;
      showStatusMessage(hint, "warning", 3800);
      if (regionMode === "text") {
        promptInput.focus();
      }
      return;
    }

    if (!generateItem) {
      promptErrorEl.textContent = "Drawing API is not connected.";
      promptErrorEl.hidden = false;
      return;
    }

    const regionRef = pendingRegion;
    const targetRect = regionRef.rect;
    const isRegenFromBackToEdit = Boolean(regionRef.fromBackToEdit);
    const savedRegionDraft: RegionEditDraft = {
      kind: regionKind,
      rect: { ...targetRect },
      mode: regionMode,
      text: rawText,
      sketchSnapshot: sketchPad?.captureSnapshot(),
      ...(regionRef.redrawItemId !== undefined
        ? { redrawItemId: regionRef.redrawItemId }
        : {}),
      ...(regionRef.previousReferenceImage !== undefined
        ? { previousReferenceImage: regionRef.previousReferenceImage }
        : {}),
    };
    const { width: stageW, height: stageH } = getStageSize();
    const regionAreaRatio =
      (targetRect.width * targetRect.height) /
      Math.max(1, stageW * stageH);

    // --- Canvas-Based Structure Redraw Path (Gemini delta cost >= 0, no catalog) ---
    if (regionRef.redrawItemId) {
      const targetItem = items.get(regionRef.redrawItemId);
      if (!targetItem) {
        dismissPendingRegion();
        return;
      }

      const gen = startActiveGeneration({
        kind: "structure",
        rect: targetRect,
        statusLabel: `Appraising changes to "${targetItem.label}"…`,
        redrawItemId: targetItem.id,
        regionDraft: savedRegionDraft,
      });
      if (!gen) {
        return;
      }
      showStatusMessage(
        `Appraising redraw changes & delta cost for "${targetItem.label}"…`,
        "info",
      );

      try {
        const mapContext = getMapContext();
        const existingCatalogCategories = blueprintCatalog.getDynamicCategories("structure");
        const redrawReq: EvaluateStructureRedrawRequest = {
          previousSubject: targetItem.subject,
          ...(targetItem.economySummary !== undefined
            ? { previousSummary: targetItem.economySummary }
            : {}),
          previousCost: { ...targetItem.cost },
          previousHousingSlots: targetItem.housingSlots,
          ...(targetItem.visitYield !== undefined
            ? { previousVisitYield: { ...targetItem.visitYield } }
            : {}),
          ...(targetItem.conversion !== undefined
            ? { previousConversion: targetItem.conversion }
            : {}),
          ...(regionRef.previousReferenceImage !== undefined
            ? { previousReferenceImage: regionRef.previousReferenceImage }
            : {}),
          ...(rawText ? { editText: rawText } : {}),
          ...(referenceImage !== undefined
            ? { revisedReferenceImage: referenceImage }
            : {}),
          scale: targetItem.scaleLevel,
          regionAreaRatio,
          widthPx: Math.round(targetRect.width),
          heightPx: Math.round(targetRect.height),
          ...(mapContext !== undefined ? { existingLandmarks: mapContext } : {}),
          ...(existingCatalogCategories.length > 0
            ? { existingCategories: existingCatalogCategories }
            : {}),
        };

        const evalRes = evaluateStructureRedraw
          ? await evaluateStructureRedraw(redrawReq).catch(() => undefined)
          : undefined;

        if (gen.aborted || activeGeneration !== gen) {
          return;
        }

        const evaluated =
          evalRes && evalRes.ok
            ? evalRes.data
            : computeFallbackStructureRedraw({
                previousSubject: targetItem.subject,
                previousCost: targetItem.cost,
                ...(rawText ? { editText: rawText } : {}),
                scale: targetItem.scaleLevel,
                regionAreaRatio,
                role: targetItem.role === "map" ? "map" : "structure",
              });
        const source: "gemini" | "fallback" =
          evalRes && evalRes.ok ? "gemini" : "fallback";

        const evaluation = evaluated.evaluation;
        if (evaluation.themeAllowed === false) {
          const warnMsg =
            evaluation.themeWarning?.trim() ||
            "Outside the medieval realm: redraws must fit the medieval world (medieval architecture, fantasy, or medieval tinkerers).";
          restoreDraftAfterGenerationError(gen, "Off-theme", warnMsg);
          return;
        }
        const finalEval = targetItem.isMainBuilding
          ? enforceMainBuildingSpec(evaluation, evaluation.inferredSubject || targetItem.subject)
          : evaluation;
        // Double-clamp deltaCost >= 0 on the client as well so erasures never grant free refunds.
        const deltaCost = clampNonNegativeBundle(evaluated.deltaCost);
        const resolvedSubject =
          finalEval.inferredSubject?.trim() ||
          rawText ||
          targetItem.subject;
        const resolvedCategory: RegionCreationCategory =
          finalEval.category ?? classifyCreationCategory(resolvedSubject);
        const drawingSubject =
          finalEval.drawingPrompt?.trim() ||
          (rawText ? `${targetItem.subject}, ${rawText}` : targetItem.subject);

        updateActiveGenerationLabel(gen, `Re-inking "${resolvedSubject}"…`);
        showStatusMessage(`Re-inking "${resolvedSubject}"…`, "info");

        const drawRes = await generateItem({
          subject: drawingSubject,
          category: resolvedCategory,
          ...(referenceImage !== undefined ? { referenceImage } : {}),
          scale: targetItem.scaleLevel,
          tier: MIN_STRUCTURE_TIER,
          role: targetItem.role,
          bypassCache: true,
        });

        if (gen.aborted || activeGeneration !== gen) {
          return;
        }

        if (!drawRes.ok) {
          restoreDraftAfterGenerationError(gen, "Retry", formatApiError(drawRes.error));
          return;
        }

        const prepared = prepareSvgForParchment(drawRes.data.svg, {
          monochromeInk: true,
          silhouetteCutout: targetItem.role !== "map",
        });
        const liveSize = getStageSize();
        const latestRect = gen.rect;
        const centerX = clamp(
          (latestRect.left + latestRect.width * 0.5) / Math.max(liveSize.width, 1),
          0.04,
          0.96,
        );
        const centerY = clamp(
          (latestRect.top + latestRect.height * 0.5) / Math.max(liveSize.height, 1),
          0.04,
          0.96,
        );

        finishActiveGeneration(gen);
        openPreview({
          kind: "structure",
          subject: resolvedSubject,
          label: formatStructureLabel(resolvedSubject, MIN_STRUCTURE_TIER),
          npcRole: undefined,
          role: targetItem.role,
          scaleLevel: targetItem.scaleLevel,
          tier: MIN_STRUCTURE_TIER,
          cacheKey: drawRes.data.cacheKey,
          rawSvg: drawRes.data.svg,
          sanitized: prepared,
          centerX,
          centerY,
          scale: 1,
          regionBounds: {
            widthRatio: Math.max(36, latestRect.width) / Math.max(liveSize.width, 1),
            heightRatio: Math.max(36, latestRect.height) / Math.max(liveSize.height, 1),
          },
          regionAreaRatio,
          cost: deltaCost,
          revisedTotalCost: finalEval.cost,
          housingSlots: targetItem.role === "structure" ? finalEval.housingSlots : 0,
          housingCost: 0,
          foodUpkeep: 0,
          visitYield: finalEval.visitYield,
          ...(finalEval.conversion !== undefined
            ? { conversion: finalEval.conversion }
            : {}),
          ...(finalEval.workRoles !== undefined
            ? { workRoles: finalEval.workRoles }
            : {}),
          ...(finalEval.supportsRest !== undefined
            ? { supportsRest: finalEval.supportsRest }
            : {}),
          sizeCategory: finalEval.sizeCategory,
          ...(finalEval.recommendedScale !== undefined
            ? { recommendedScale: finalEval.recommendedScale }
            : {}),
          ...(finalEval.anchors !== undefined ? { anchors: finalEval.anchors } : {}),
          ...(targetItem.isMainBuilding ? { isMainBuilding: true } : {}),
          creationCategory: resolvedCategory,
          ...(finalEval.catalogCategory !== undefined
            ? { catalogCategory: finalEval.catalogCategory }
            : {}),
          ...(drawingSubject ? { drawingPrompt: drawingSubject } : {}),
          regionDraft: savedRegionDraft,
          redrawTargetId: targetItem.id,
          changeSummary: evaluated.changeSummary,
          concealsInside:
            targetItem.role === "structure" ? finalEval.concealsInside : false,
          canWork: true,
          grantsWorkYield: true,
          summary: finalEval.summary,
          source,
          loop: undefined,
          loopInstruction: undefined,
        });
      } catch (error) {
        const msg =
          error instanceof Error ? error.message : "Failed to redraw structure.";
        restoreDraftAfterGenerationError(gen, "Error", msg);
      }
      return;
    }

    // --- NPC Sketch-and-Text Creation Path ---
    if (regionKind === "npc") {
      const counts = getSettlementCounts();
      const capCheck = checkPlacementCapacity(progression, "npc", counts, 1);
      if (!capCheck.allowed) {
        promptErrorEl.textContent = capCheck.message;
        promptErrorEl.hidden = false;
        renderMarquee(targetRect, "invalid", "Housing full");
        showStatusMessage(capCheck.message, "warning", 5200);
        return;
      }

      const statusSubject = rawText || "your NPC sketch";
      const gen = startActiveGeneration({
        kind: "npc",
        rect: targetRect,
        statusLabel: draftNpc
          ? `Appraising ${rawText ? `"${rawText}"` : "NPC sketch"}…`
          : `Inking ${rawText ? `"${rawText}"` : "NPC sketch"}…`,
        regionDraft: savedRegionDraft,
      });
      if (!gen) {
        return;
      }
      showStatusMessage(
        `Interpreting ${statusSubject} & drafting Gemini NPC routine…`,
        "info",
      );

      try {
        const mapContext = getMapContext();
        const landmarkNames = getLandmarks().map((l) => l.label);
        const existingNpcCategories = blueprintCatalog.getDynamicCategories("npc");
        const isFoundingRuler = getActiveFoundingStage() === "need_ruler";
        const mainBuildingName = getMainBuildingItem()?.label;

        const draftRes = draftNpc
          ? await draftNpc({
              ...(rawText ? { prompt: rawText } : {}),
              ...(referenceImage !== undefined ? { referenceImage } : {}),
              scale: activeScale,
              ...(mapContext !== undefined ? { mapContext } : {}),
              ...(existingNpcCategories.length > 0
                ? { existingCategories: existingNpcCategories }
                : {}),
              ...(isFoundingRuler ? { isRuler: true } : {}),
              ...(mainBuildingName !== undefined ? { mainBuildingName } : {}),
            }).catch(() => undefined)
          : undefined;

        if (gen.aborted || activeGeneration !== gen) {
          return;
        }

        const rawDraft =
          draftRes && draftRes.ok
            ? draftRes.data.draft
            : computeFallbackNpcDraft({
                prompt: rawText,
                hasReferenceImage,
                landmarkNames,
                ...(isFoundingRuler ? { isRuler: true } : {}),
                ...(mainBuildingName !== undefined ? { mainBuildingName } : {}),
              });
        const source: "gemini" | "fallback" =
          draftRes && draftRes.ok ? "gemini" : "fallback";

        // Medieval era theme check (reject off-theme/absurd characters before drawing).
        const localThemeCheck = rawText
          ? evaluateMedievalThemeGuardrail(rawText)
          : { allowed: true };
        if (rawDraft.themeAllowed === false || !localThemeCheck.allowed) {
          const warnMsg =
            rawDraft.themeWarning?.trim() ||
            localThemeCheck.warning ||
            "Outside the medieval realm: try a medieval townsfolk, ruler, artisan, fairy, or medieval tinkerer.";
          restoreDraftAfterGenerationError(gen, "Off-theme", warnMsg);
          return;
        }

        const draft = isFoundingRuler
          ? enforceRulerNpcSpec(rawDraft, mainBuildingName)
          : rawDraft;

        const latestCounts = getSettlementCounts();
        const housingRecheck = checkHousingCapacity(
          progression,
          latestCounts.housingUsed ?? latestCounts.npcs,
          latestCounts.housingCapacity ?? 0,
          draft.housingCost,
        );
        if (!housingRecheck.allowed) {
          restoreDraftAfterGenerationError(gen, "Housing full", housingRecheck.message);
          return;
        }

        updateActiveGenerationLabel(gen, `Inking "${draft.npcName}"…`);
        showStatusMessage(
          `Inking full-body 2D portrait for "${draft.npcName}" (${draft.role})…`,
          "info",
        );

        const drawRes = await generateItem({
          subject: draft.appearance,
          ...(referenceImage !== undefined ? { referenceImage } : {}),
          scale: "town",
          tier: MIN_STRUCTURE_TIER,
          role: "npc",
          bypassCache: isRegenFromBackToEdit,
        });

        if (gen.aborted || activeGeneration !== gen) {
          return;
        }

        if (!drawRes.ok) {
          restoreDraftAfterGenerationError(gen, "Retry", formatApiError(drawRes.error));
          return;
        }

        const prepared = prepareSvgForParchment(drawRes.data.svg, {
          monochromeInk: true,
          silhouetteCutout: true,
        });
        const liveSize = getStageSize();
        const latestRect = gen.rect;
        const centerX = clamp(
          (latestRect.left + latestRect.width * 0.5) / Math.max(liveSize.width, 1),
          0.04,
          0.96,
        );
        const centerY = clamp(
          (latestRect.top + latestRect.height * 0.5) / Math.max(liveSize.height, 1),
          0.04,
          0.96,
        );
        const recommendedScale =
          draft.recommendedScale ??
          inferRecommendedScale(`${rawText} ${draft.role}`, "npc");
        const sized = computeCommonSensePreviewBounds({
          role: "npc",
          recommendedScale,
          aspectRatio: prepared.aspectRatio,
          stageWidth: liveSize.width,
          stageHeight: liveSize.height,
          promptText: rawText || draft.role,
        });

        finishActiveGeneration(gen);
        openPreview({
          kind: "npc",
          subject: draft.appearance,
          label: draft.npcName,
          npcRole: draft.role,
          role: "npc",
          scaleLevel: "town",
          tier: MIN_STRUCTURE_TIER,
          cacheKey: drawRes.data.cacheKey,
          rawSvg: drawRes.data.svg,
          sanitized: prepared,
          centerX,
          centerY,
          scale: sized.scale,
          regionBounds: sized.regionBounds,
          regionAreaRatio,
          cost: draft.cost,
          housingSlots: 0,
          housingCost: draft.housingCost,
          foodUpkeep: draft.foodUpkeep,
          visitYield: undefined,
          sizeCategory: undefined,
          recommendedScale,
          ...(draft.isRuler || isFoundingRuler ? { isRuler: true } : {}),
          ...(draft.catalogCategory !== undefined
            ? { catalogCategory: draft.catalogCategory }
            : {}),
          regionDraft: savedRegionDraft,
          concealsInside: false,
          canWork: draft.canWork,
          grantsWorkYield: draft.grantsWorkYield,
          summary: draft.loop.summary,
          source,
          loop: draft.loop,
          loopInstruction: draft.loop.summary,
        });
      } catch (error) {
        const msg = error instanceof Error ? error.message : "Failed to draft NPC.";
        restoreDraftAfterGenerationError(gen, "Error", msg);
      }
      return;
    }

    // --- Structure / Region Sketch-and-Text Creation Path ---
    const targetRole = defaultRoleForScale(activeScale);
    const fit = validateRegionFit({
      rect: targetRect,
      existingBoxes: getExistingBoxes(),
      prompt: rawText,
      hasReferenceImage,
      scale: activeScale,
      targetRole,
    });

    if (!fit.valid) {
      promptErrorEl.textContent = fit.message;
      promptErrorEl.hidden = false;
      renderMarquee(targetRect, "invalid", "Cannot fit");
      showStatusMessage(fit.message, "warning", 4800);
      if (regionMode === "text") {
        promptInput.focus();
      }
      return;
    }

    const capCheck = checkPlacementCapacity(
      progression,
      targetRole,
      getSettlementCounts(),
    );
    if (!capCheck.allowed) {
      promptErrorEl.textContent = capCheck.message;
      promptErrorEl.hidden = false;
      renderMarquee(targetRect, "invalid", "At capacity");
      showStatusMessage(capCheck.message, "warning", 5200);
      return;
    }

    // Do NOT deduct resources upfront — evaluate dynamically via Gemini and preview with Confirm/Cancel!
    const statusSubject = rawText || "your sketch";
    const gen = startActiveGeneration({
      kind: "structure",
      rect: targetRect,
      statusLabel: evaluateStructure
        ? `Interpreting ${rawText ? `"${rawText}"` : "sketch"}…`
        : `Inking ${rawText ? `"${rawText}"` : "sketch"}…`,
      regionDraft: savedRegionDraft,
    });
    if (!gen) {
      return;
    }
    showStatusMessage(
      `Interpreting ${statusSubject} & appraising map value (${activeScale} scale)…`,
      "info",
    );

    try {
      const mapContext = getMapContext();
      const existingCatalogCategories = blueprintCatalog.getDynamicCategories("structure");
      const isFoundingMainBuilding =
        targetRole === "structure" && getActiveFoundingStage() === "need_main_building";

      // Run Gemini first so it validates medieval theme, classifies the player's true intent,
      // decides common-sense sizing & door anchors, and shapes a strict 2D front-view prompt.
      const evalResult = evaluateStructure
        ? await evaluateStructure({
            ...(rawText ? { subject: rawText } : {}),
            ...(referenceImage !== undefined ? { referenceImage } : {}),
            scale: activeScale,
            tier: MIN_STRUCTURE_TIER,
            regionAreaRatio,
            widthPx: Math.round(targetRect.width),
            heightPx: Math.round(targetRect.height),
            ...(mapContext !== undefined ? { existingLandmarks: mapContext } : {}),
            ...(existingCatalogCategories.length > 0
              ? { existingCategories: existingCatalogCategories }
              : {}),
            ...(isFoundingMainBuilding ? { isMainBuilding: true } : {}),
          }).catch(() => undefined)
        : undefined;

      if (gen.aborted || activeGeneration !== gen) {
        return;
      }

      const fallbackSubject =
        rawText ||
        (isFoundingMainBuilding
          ? "Royal Keep"
          : targetRole === "map"
            ? "Sketched Map"
            : "Sketched Creation");
      const rawEvaluation =
        evalResult && evalResult.ok
          ? evalResult.data.evaluation
          : computeFallbackStructureEconomy({
              subject: fallbackSubject,
              scale: activeScale,
              tier: MIN_STRUCTURE_TIER,
              regionAreaRatio,
              role: targetRole === "map" ? "map" : "structure",
              ...(isFoundingMainBuilding ? { isMainBuilding: true } : {}),
            });
      const source: "gemini" | "fallback" =
        evalResult && evalResult.ok ? "gemini" : "fallback";

      // Medieval era theme check (reject off-theme/absurd requests cleanly before drawing).
      const localThemeCheck = rawText
        ? evaluateMedievalThemeGuardrail(rawText)
        : { allowed: true };
      if (rawEvaluation.themeAllowed === false || !localThemeCheck.allowed) {
        const warnMsg =
          rawEvaluation.themeWarning?.trim() ||
          localThemeCheck.warning ||
          "Outside the medieval realm: try a medieval structure, fantasy landmark, or medieval-era workshop.";
        restoreDraftAfterGenerationError(gen, "Off-theme", warnMsg);
        return;
      }

      const evaluation = isFoundingMainBuilding
        ? enforceMainBuildingSpec(
            rawEvaluation,
            rawText || rawEvaluation.inferredSubject || "Royal Keep",
          )
        : rawEvaluation;

      const resolvedSubject =
        rawText || evaluation.inferredSubject?.trim() || fallbackSubject;
      const resolvedCategory: RegionCreationCategory = isFoundingMainBuilding
        ? "structure"
        : evaluation.category ?? classifyCreationCategory(resolvedSubject);
      const drawingSubject =
        evaluation.drawingPrompt?.trim() || (rawText || evaluation.inferredSubject?.trim() || "");

      updateActiveGenerationLabel(gen, `Inking "${resolvedSubject}"…`);
      showStatusMessage(
        `Inking 2D front view of "${resolvedSubject}" (${resolvedCategory} · ${activeScale} scale)…`,
        "info",
      );

      const result = await generateItem({
        subject: drawingSubject,
        category: resolvedCategory,
        ...(referenceImage !== undefined ? { referenceImage } : {}),
        scale: activeScale,
        tier: MIN_STRUCTURE_TIER,
        role: targetRole,
        bypassCache: isRegenFromBackToEdit,
      });

      if (gen.aborted || activeGeneration !== gen) {
        return;
      }

      if (!result.ok) {
        restoreDraftAfterGenerationError(gen, "Retry", formatApiError(result.error));
        return;
      }

      const prepared = prepareSvgForParchment(result.data.svg, {
        monochromeInk: true,
        silhouetteCutout: targetRole !== "map",
      });
      const liveSize = getStageSize();
      const latestRect = gen.rect;
      const centerX = clamp(
        (latestRect.left + latestRect.width * 0.5) / Math.max(liveSize.width, 1),
        0.04,
        0.96,
      );
      const centerY = clamp(
        (latestRect.top + latestRect.height * 0.5) / Math.max(liveSize.height, 1),
        0.04,
        0.96,
      );

      const recommendedScale =
        evaluation.recommendedScale ??
        inferRecommendedScale(resolvedSubject, "structure", activeScale);
      const sized = computeCommonSensePreviewBounds({
        role: targetRole,
        recommendedScale,
        aspectRatio: prepared.aspectRatio,
        stageWidth: liveSize.width,
        stageHeight: liveSize.height,
        drawnRect: latestRect,
        promptText: rawText || resolvedSubject,
      });
      const resolvedAnchors =
        evaluation.anchors ??
        defaultStructureAnchors(
          resolvedSubject,
          targetRole === "structure" ? evaluation.concealsInside : false,
          resolvedCategory,
        );

      finishActiveGeneration(gen);
      openPreview({
        kind: "structure",
        subject: resolvedSubject,
        label: formatStructureLabel(resolvedSubject, MIN_STRUCTURE_TIER),
        npcRole: undefined,
        role: targetRole,
        scaleLevel: activeScale,
        tier: MIN_STRUCTURE_TIER,
        cacheKey: result.data.cacheKey,
        rawSvg: result.data.svg,
        sanitized: prepared,
        centerX,
        centerY,
        scale: sized.scale,
        regionBounds: sized.regionBounds,
        regionAreaRatio,
        cost: evaluation.cost,
        housingSlots: targetRole === "structure" ? evaluation.housingSlots : 0,
        housingCost: 0,
        foodUpkeep: 0,
        visitYield: evaluation.visitYield,
        ...(evaluation.conversion !== undefined
          ? { conversion: evaluation.conversion }
          : {}),
        ...(evaluation.workRoles !== undefined
          ? { workRoles: evaluation.workRoles }
          : {}),
        ...(evaluation.supportsRest !== undefined
          ? { supportsRest: evaluation.supportsRest }
          : {}),
        sizeCategory: evaluation.sizeCategory,
        recommendedScale,
        anchors: resolvedAnchors,
        ...(isFoundingMainBuilding || evaluation.isMainBuilding
          ? { isMainBuilding: true }
          : {}),
        creationCategory: resolvedCategory,
        ...(evaluation.catalogCategory !== undefined
          ? { catalogCategory: evaluation.catalogCategory }
          : {}),
        ...(drawingSubject ? { drawingPrompt: drawingSubject } : {}),
        regionDraft: savedRegionDraft,
        concealsInside:
          targetRole === "structure" ? evaluation.concealsInside : false,
        canWork: true,
        grantsWorkYield: true,
        summary: evaluation.summary,
        source,
        loop: undefined,
        loopInstruction: undefined,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : "Failed to generate drawing.";
      restoreDraftAfterGenerationError(gen, "Error", msg);
    }
  };

  regionModeRing.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });

  regionControlsBar.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });

  regionModeSketchBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    setPendingRegionMode("sketch");
  });

  regionModeTextBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    setPendingRegionMode("text");
  });

  sketchPenBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!pendingRegion || pendingRegion.generating || !sketchPad) {
      return;
    }
    if (sketchPad.getTool() === "pen") {
      const next = sketchPad.cyclePenSize();
      regionTag.textContent = `Ink Pen · ${next.label}`;
    } else {
      sketchPad.setTool("pen");
      regionTag.textContent = `Ink Pen · ${sketchPad.getPenSize().label}`;
    }
    syncRegionControlsUi();
  });

  sketchEraserBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!pendingRegion || pendingRegion.generating || !sketchPad) {
      return;
    }
    if (sketchPad.getTool() === "eraser") {
      const next = sketchPad.cycleEraserSize();
      regionTag.textContent = `Eraser · ${next.label}`;
    } else {
      sketchPad.setTool("eraser");
      regionTag.textContent = `Eraser · ${sketchPad.getEraserSize().label}`;
    }
    syncRegionControlsUi();
  });

  sketchConfirmBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    void submitPendingRegion();
  });

  sketchCancelBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    dismissPendingRegion();
    setCatalogOpen(false);
  });

  promptInput.addEventListener("input", () => {
    clearPromptInlineError();
    syncRegionControlsUi();
  });

  regionTextForm.addEventListener("submit", (event) => {
    event.preventDefault();
    void submitPendingRegion();
  });

  textCancelBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    dismissPendingRegion();
    setCatalogOpen(false);
  });

  const attachItemPointerHandlers = (
    element: HTMLDivElement,
    itemId: string,
  ): void => {
    element.addEventListener("pointerdown", (event: PointerEvent) => {
      if (event.button !== 0) {
        return;
      }
      // Keep Draw/Brush mode focused purely on region selection & placement;
      // do not accidentally grab or select placed objects mid-draw.
      if (activeTool === "draw" || pendingPreview) {
        return;
      }
      event.stopPropagation();
      const item = items.get(itemId);
      if (!item) {
        return;
      }

      if (activeTool === "erase") {
        const label = item.label;
        removeItem(itemId);
        showStatusMessage(`Erased "${label}".`, "info", 2200);
        return;
      }

      selectItem(itemId);

      dragState = {
        itemId,
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        originCenterX: item.centerX,
        originCenterY: item.centerY,
      };
      element.dataset["dragging"] = "true";
      element.setPointerCapture(event.pointerId);
    });

    element.addEventListener("pointermove", (event: PointerEvent) => {
      if (!dragState || dragState.itemId !== itemId || dragState.pointerId !== event.pointerId) {
        return;
      }
      const item = items.get(itemId);
      if (!item) {
        return;
      }
      const { width: stageW, height: stageH } = getStageSize();
      const dx = (event.clientX - dragState.startClientX) / Math.max(stageW, 1);
      const dy = (event.clientY - dragState.startClientY) / Math.max(stageH, 1);

      item.centerX = clamp(dragState.originCenterX + dx, 0.04, 0.96);
      item.centerY = clamp(dragState.originCenterY + dy, 0.04, 0.96);
      layoutItem(item, stageW, stageH);
      syncSelectionPosition(item, stageW, stageH);
    });

    const endDrag = (event: PointerEvent): void => {
      if (!dragState || dragState.itemId !== itemId || dragState.pointerId !== event.pointerId) {
        return;
      }
      dragState = undefined;
      delete element.dataset["dragging"];
      if (element.hasPointerCapture(event.pointerId)) {
        element.releasePointerCapture(event.pointerId);
      }
      const item = items.get(itemId);
      if (item) {
        if (item.role === "npc" && item.npcRuntime) {
          // Rebase home & origin so manually placed NPCs continue cleanly without snapping back.
          item.npcRuntime.homeX = item.centerX;
          item.npcRuntime.homeY = item.centerY;
          item.npcRuntime.fromX = item.centerX;
          item.npcRuntime.fromY = item.centerY;
          item.npcRuntime.moveElapsedMs = 0;
          retargetNpcRuntime(item.npcRuntime, item.centerX, item.centerY, getLandmarks());
          syncNpcInteriorState(item);
          updateSelectionOverlay();
        } else if (item.role === "structure" || item.role === "map") {
          invalidateLandmarksCache();
          retargetAllNpcRuntimes();
          updateSelectionOverlay();
        }
      }
      emitChange();
    };

    element.addEventListener("pointerup", endDrag);
    element.addEventListener("pointercancel", endDrag);

    element.addEventListener(
      "wheel",
      (event: WheelEvent) => {
        if (selectedId !== itemId) {
          return;
        }
        event.preventDefault();
        const item = items.get(itemId);
        if (!item) {
          return;
        }
        const factor = event.deltaY < 0 ? 1.08 : 1 / 1.08;
        scaleItem(itemId, item.scale * factor);
      },
      { passive: false },
    );
  };

  for (const corner of ["nw", "ne", "sw", "se"] as const) {
    const handle = handles[corner];
    handle.addEventListener("pointerdown", (event: PointerEvent) => {
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      event.preventDefault();

      const stageRect = stage.getBoundingClientRect();
      if (pendingPreview) {
        const centerClientX = stageRect.left + pendingPreview.centerX * stageRect.width;
        const centerClientY = stageRect.top + pendingPreview.centerY * stageRect.height;
        const startDist = Math.max(
          16,
          Math.hypot(event.clientX - centerClientX, event.clientY - centerClientY),
        );
        resizeState = {
          target: "preview",
          itemId: undefined,
          pointerId: event.pointerId,
          corner,
          startDist,
          originScale: pendingPreview.scale,
          centerClientX,
          centerClientY,
        };
        handle.setPointerCapture(event.pointerId);
        return;
      }

      if (!selectedId || adjustingItemId !== selectedId) {
        return;
      }
      const item = items.get(selectedId);
      if (!item) {
        return;
      }
      const centerClientX = stageRect.left + item.centerX * stageRect.width;
      const centerClientY = stageRect.top + item.centerY * stageRect.height;
      const startDist = Math.max(
        16,
        Math.hypot(event.clientX - centerClientX, event.clientY - centerClientY),
      );

      resizeState = {
        target: "item",
        itemId: item.id,
        pointerId: event.pointerId,
        corner,
        startDist,
        originScale: item.scale,
        centerClientX,
        centerClientY,
      };
      handle.setPointerCapture(event.pointerId);
    });

    handle.addEventListener("pointermove", (event: PointerEvent) => {
      if (!resizeState || resizeState.corner !== corner || resizeState.pointerId !== event.pointerId) {
        return;
      }
      const dist = Math.max(
        12,
        Math.hypot(
          event.clientX - resizeState.centerClientX,
          event.clientY - resizeState.centerClientY,
        ),
      );
      const ratio = dist / resizeState.startDist;

      if (resizeState.target === "preview" && pendingPreview) {
        pendingPreview.scale = clamp(resizeState.originScale * ratio, MIN_SCALE, MAX_SCALE);
        layoutPendingPreview();
        return;
      }

      const item = resizeState.itemId ? items.get(resizeState.itemId) : undefined;
      if (!item) {
        return;
      }
      item.scale = clamp(resizeState.originScale * ratio, MIN_SCALE, MAX_SCALE);
      const { width: stageW, height: stageH } = getStageSize();
      layoutItem(item, stageW, stageH);
      updateSelectionOverlay();
    });

    const endResize = (event: PointerEvent): void => {
      if (!resizeState || resizeState.corner !== corner || resizeState.pointerId !== event.pointerId) {
        return;
      }
      const finishedTarget = resizeState.target;
      const finishedItemId = resizeState.itemId;
      resizeState = undefined;
      if (handle.hasPointerCapture(event.pointerId)) {
        handle.releasePointerCapture(event.pointerId);
      }
      const { width: stageW, height: stageH } = getStageSize();
      if (finishedTarget === "preview" && pendingPreview) {
        const box = getPreviewBox(pendingPreview, stageW, stageH);
        schedulePreviewRaster(pendingPreview, box.width, box.height);
      } else if (finishedTarget === "item") {
        const resizedItem = finishedItemId ? items.get(finishedItemId) : undefined;
        if (resizedItem) {
          scheduleItemRaster(resizedItem, resizedItem.lastBoxW, resizedItem.lastBoxH);
        }
        emitChange();
      }
    };

    handle.addEventListener("pointerup", endResize);
    handle.addEventListener("pointercancel", endResize);
  }

  // Circular Ink Action Ring button handlers
  redrawBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      void redrawItem(selectedId);
    }
  });

  adjustBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!selectedId) {
      return;
    }
    adjustingItemId = adjustingItemId === selectedId ? null : selectedId;
    updateSelectionOverlay();
  });

  removeBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      const target = items.get(selectedId);
      const label = target?.label ?? "object";
      removeItem(selectedId);
      showStatusMessage(`Erased "${label}".`, "info", 2200);
    }
  });

  // --- NPC Circular Action Ring & Simplified Creator Event Handlers ---
  npcPlayPauseBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      toggleNpcLoopPlayback(selectedId);
    }
  });

  npcStepBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      stepNpcLoop(selectedId);
    }
  });

  npcLoopPopoverBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!selectedId) {
      return;
    }
    const item = items.get(selectedId);
    if (!item) {
      return;
    }
    if (npcInspectorOpenItemId === selectedId) {
      npcInspectorOpenItemId = null;
      editingStepIndex = null;
      addingStepOpen = false;
    } else {
      if (catalogOpen) {
        setCatalogOpen(false);
      }
      npcInspectorOpenItemId = selectedId;
      editingStepIndex = null;
      addingStepOpen = false;
      npcCompileInput.value =
        item.npcRuntime?.instruction ||
        TOWN_NPC_PRESETS[0]!.defaultRoutine;
    }
    lastLadderRenderKey = "";
    updateSelectionOverlay();
  });

  npcLadderCloseBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    npcInspectorOpenItemId = null;
    editingStepIndex = null;
    addingStepOpen = false;
    lastLadderRenderKey = "";
    updateSelectionOverlay();
  });

  npcSheetPlayBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      toggleNpcLoopPlayback(selectedId);
    }
  });

  npcSheetStepBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      stepNpcLoop(selectedId);
    }
  });

  npcPagerPrevBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (ladderPage > 0) {
      ladderPage -= 1;
      editingStepIndex = null;
      lastLadderRenderKey = "";
      updateSelectionOverlay();
    }
  });

  npcPagerNextBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    const item = selectedId ? items.get(selectedId) : undefined;
    const totalPages = Math.max(
      1,
      Math.ceil((item?.npcRuntime?.loop.steps.length ?? 0) / RUNGS_PER_PAGE),
    );
    if (ladderPage < totalPages - 1) {
      ladderPage += 1;
      editingStepIndex = null;
      lastLadderRenderKey = "";
      updateSelectionOverlay();
    }
  });

  npcLoopModeBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!selectedId) {
      return;
    }
    const item = items.get(selectedId);
    if (!item?.npcRuntime) {
      return;
    }
    const order: ReadonlyArray<"repeat" | "ping_pong" | "once"> = [
      "repeat",
      "ping_pong",
      "once",
    ];
    const currentIdx = order.indexOf(item.npcRuntime.loop.loopMode);
    const nextMode = order[(currentIdx + 1) % order.length] ?? "repeat";
    item.npcRuntime.loop = {
      ...item.npcRuntime.loop,
      loopMode: nextMode,
    };
    if (nextMode !== "once" && item.npcRuntime.status === "completed") {
      item.npcRuntime.status = "playing";
      ensureAnimationLoopRunning();
    }
    lastLadderRenderKey = "";
    updateSelectionOverlay();
    emitChange();
  });

  npcCompileForm.addEventListener("submit", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!selectedId) {
      return;
    }
    void compileLoopForNpc(selectedId, npcCompileInput.value);
  });

  actionDock.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });
  npcInspector.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });
  castleSheet.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });
  catalogSheet.addEventListener("pointerdown", (event) => {
    event.stopPropagation();
  });

  castleHubBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!selectedId) {
      return;
    }
    const item = items.get(selectedId);
    if (!item?.isMainBuilding) {
      return;
    }
    if (castleHubOpenItemId === selectedId) {
      castleHubOpenItemId = null;
    } else {
      if (catalogOpen) {
        setCatalogOpen(false);
      }
      npcInspectorOpenItemId = null;
      castleHubOpenItemId = selectedId;
    }
    updateSelectionOverlay();
  });

  castleCloseBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    castleHubOpenItemId = null;
    updateSelectionOverlay();
  });

  castleUpgradeCityBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    unlockScale("city");
  });

  castleRecruitNpcBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    openNpcCreationRegion();
  });

  catalogSearchInput.addEventListener("input", () => {
    catalogSearchQuery = catalogSearchInput.value;
    catalogPage = 0;
    renderCatalogSheet();
  });

  catalogSearchClearBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    catalogSearchQuery = "";
    catalogSearchInput.value = "";
    catalogPage = 0;
    renderCatalogSheet();
    catalogSearchInput.focus();
  });

  catalogPagerPrevBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (catalogPage > 0) {
      catalogPage -= 1;
      renderCatalogSheet();
    }
  });

  catalogPagerNextBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    const filtered = filterBlueprints(blueprintCatalog.getByKind(catalogKind), {
      kind: catalogKind,
      category: catalogCategoryFilter,
      query: catalogSearchQuery,
    });
    const totalPages = Math.max(
      1,
      Math.ceil(filtered.length / CATALOG_ITEMS_PER_PAGE),
    );
    if (catalogPage < totalPages - 1) {
      catalogPage += 1;
      renderCatalogSheet();
    }
  });

  globalPlayBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    let anyPlaying = false;
    for (const item of items.values()) {
      if (item.npcRuntime?.status === "playing") {
        anyPlaying = true;
        break;
      }
    }
    setAllLoopsPlaying(!anyPlaying);
  });

  globalStepBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    for (const item of items.values()) {
      if (item.npcRuntime) {
        stepNpcLoop(item.id);
      }
    }
  });

  // --- Empty parchment pointer handlers: click to deselect, drag in Draw mode to select region ---
  const onArtLayerPointerDown = (event: PointerEvent): void => {
    if (event.target !== artLayer || event.button !== 0) {
      return;
    }
    if (pendingRegion?.generating) {
      return;
    }
    if (pendingPreview) {
      // Keep uncommitted preview visible until user explicitly clicks Confirm or Cancel.
      return;
    }

    if (activeTool !== "draw") {
      // Clicking empty parchment in Select/Erase deselects placed objects without wiping
      // any active generation or pending creation area.
      selectItem(null);
      setCatalogOpen(false);
      return;
    }

    if (isPenBusy()) {
      showStatusMessage(
        "Ink pen is currently drawing — wait for it to return before selecting a new area.",
        "info",
        3000,
      );
      return;
    }

    const stageRect = stage.getBoundingClientRect();
    const x = clamp(event.clientX - stageRect.left, 0, stageRect.width);
    const y = clamp(event.clientY - stageRect.top, 0, stageRect.height);

    regionDragState = {
      pointerId: event.pointerId,
      startX: x,
      startY: y,
      currentX: x,
      currentY: y,
      moved: false,
    };
    artLayer.setPointerCapture(event.pointerId);
  };

  const onArtLayerPointerMove = (event: PointerEvent): void => {
    if (!regionDragState || regionDragState.pointerId !== event.pointerId) {
      return;
    }
    const stageRect = stage.getBoundingClientRect();
    regionDragState.currentX = clamp(event.clientX - stageRect.left, 0, stageRect.width);
    regionDragState.currentY = clamp(event.clientY - stageRect.top, 0, stageRect.height);

    const dist = Math.hypot(
      regionDragState.currentX - regionDragState.startX,
      regionDragState.currentY - regionDragState.startY,
    );
    if (!regionDragState.moved && dist >= DRAG_SELECT_THRESHOLD_PX) {
      regionDragState.moved = true;
      selectItem(null);
      dismissPendingRegion();
    }

    if (!regionDragState.moved) {
      return;
    }

    const rect = getDraggedRect(regionDragState);
    const liveFit = validateRegionFit({
      rect,
      existingBoxes: getExistingBoxes(),
      scale: activeScale,
      targetRole: defaultRoleForScale(activeScale),
    });

    const dimLabel = `${Math.round(rect.width)}×${Math.round(rect.height)}px`;
    if (liveFit.valid) {
      renderMarquee(rect, "valid", dimLabel);
      regionWarning.hidden = true;
    } else {
      const shortReason =
        liveFit.code === "overlap"
          ? "Overlaps object"
          : liveFit.code === "bad_aspect_ratio"
            ? "Too squished"
            : "Too small";
      renderMarquee(rect, "invalid", `${dimLabel} · ${shortReason}`);
    }
  };

  const endRegionDrag = (event: PointerEvent): void => {
    if (!regionDragState || regionDragState.pointerId !== event.pointerId) {
      return;
    }
    const finished = regionDragState;
    regionDragState = undefined;
    if (artLayer.hasPointerCapture(event.pointerId)) {
      artLayer.releasePointerCapture(event.pointerId);
    }

    if (!finished.moved) {
      // A stray click without dragging must not wipe an active pending area.
      selectItem(null);
      return;
    }

    if (isPenBusy()) {
      return;
    }

    const rect = getDraggedRect(finished);
    if (getActiveFoundingStage() === "need_ruler") {
      showFitWarningAtRegion(
        rect,
        "Charter II: Crown your King/Ruler first (click 'Inscribe Ruler' or Folk) so your Main Building begins producing resources.",
      );
      return;
    }

    const fit = validateRegionFit({
      rect,
      existingBoxes: getExistingBoxes(),
      scale: activeScale,
      targetRole: defaultRoleForScale(activeScale),
    });

    if (!fit.valid) {
      showFitWarningAtRegion(rect, fit.message);
      return;
    }

    openRegionPrompt(rect, "structure");
  };

  artLayer.addEventListener("pointerdown", onArtLayerPointerDown);
  artLayer.addEventListener("pointermove", onArtLayerPointerMove);
  artLayer.addEventListener("pointerup", endRegionDrag);
  artLayer.addEventListener("pointercancel", endRegionDrag);

  // Keyboard shortcuts for tools, preview confirm/cancel, selection & dismiss (strictly preserving F fullscreen & inputs).
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      const devPanel = document.getElementById("dev-api-panel");
      if (devPanel && devPanel.hidden !== true) {
        return;
      }
      if (pendingPreview) {
        event.preventDefault();
        discardPendingPreview(false);
        return;
      }
      if (pendingRegion && !pendingRegion.generating) {
        event.preventDefault();
        dismissPendingRegion();
        setCatalogOpen(false);
        return;
      }
      if (catalogOpen) {
        event.preventDefault();
        setCatalogOpen(false);
        return;
      }
      if (castleHubOpenItemId) {
        event.preventDefault();
        castleHubOpenItemId = null;
        updateSelectionOverlay();
        return;
      }
      if (editingStepIndex !== null || addingStepOpen) {
        event.preventDefault();
        editingStepIndex = null;
        addingStepOpen = false;
        lastLadderRenderKey = "";
        updateSelectionOverlay();
        return;
      }
      if (npcInspectorOpenItemId) {
        event.preventDefault();
        npcInspectorOpenItemId = null;
        lastLadderRenderKey = "";
        updateSelectionOverlay();
        return;
      }
      if (adjustingItemId) {
        event.preventDefault();
        adjustingItemId = null;
        updateSelectionOverlay();
        return;
      }
      if (selectedId) {
        event.preventDefault();
        selectItem(null);
      }
      return;
    }

    if (
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      isEditableTarget(event.target)
    ) {
      return;
    }

    if (event.key === "Enter" && pendingPreview && !previewConfirmBtn.disabled) {
      event.preventDefault();
      confirmPendingPreview();
      return;
    }

    const lowerKey = event.key.toLowerCase();
    if (lowerKey === "1" || lowerKey === "v") {
      event.preventDefault();
      setTool("select");
      return;
    }
    if (lowerKey === "2" || lowerKey === "b") {
      event.preventDefault();
      setTool("draw");
      return;
    }
    if (lowerKey === "3" || lowerKey === "e") {
      event.preventDefault();
      setTool("erase");
      return;
    }
    if (lowerKey === "4" || lowerKey === "n") {
      event.preventDefault();
      openNpcCreationRegion();
      return;
    }

    if (!selectedId) {
      return;
    }

    const item = items.get(selectedId);
    if (!item) {
      return;
    }

    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      removeItem(item.id);
      return;
    }

    if (event.key === "+" || event.key === "=" || event.key === "]") {
      event.preventDefault();
      scaleItem(item.id, item.scale * 1.1);
      return;
    }

    if (event.key === "-" || event.key === "_" || event.key === "[") {
      event.preventDefault();
      scaleItem(item.id, item.scale / 1.1);
      return;
    }

    const nudgeStep = event.shiftKey ? 0.03 : 0.01;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      item.centerX = clamp(item.centerX - nudgeStep, 0.04, 0.96);
      layout();
      emitChange();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      item.centerX = clamp(item.centerX + nudgeStep, 0.04, 0.96);
      layout();
      emitChange();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      item.centerY = clamp(item.centerY - nudgeStep, 0.04, 0.96);
      layout();
      emitChange();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      item.centerY = clamp(item.centerY + nudgeStep, 0.04, 0.96);
      layout();
      emitChange();
    }
  };
  window.addEventListener("keydown", onKeyDown);

  const placeSvg = (input: PlaceSvgInput): ParchmentItemSnapshot => {
    const monochromeInk = input.monochromeInk ?? true;
    const sanitized = prepareSvgForParchment(input.svg, {
      monochromeInk,
      silhouetteCutout: input.role !== "map",
    });
    const id = `parchment-item-${nextIdCounter++}`;
    const tier = MIN_STRUCTURE_TIER;
    const scaleLevel: MapScale = input.scaleLevel ?? activeScale;
    const subject = (input.subject ?? input.label).trim() || "Structure";
    const label = input.label.trim() || formatStructureLabel(subject, tier);

    const { width: stageW, height: stageH } = getStageSize();
    let centerX: number;
    let centerY: number;
    let regionBounds: { widthRatio: number; heightRatio: number } | undefined;
    let regionAreaRatio = input.regionAreaRatio ?? 0.06;

    if (input.regionRect) {
      centerX = clamp(
        (input.regionRect.left + input.regionRect.width * 0.5) / Math.max(stageW, 1),
        0.04,
        0.96,
      );
      centerY = clamp(
        (input.regionRect.top + input.regionRect.height * 0.5) / Math.max(stageH, 1),
        0.04,
        0.96,
      );
      const widthRatio = Math.max(36, input.regionRect.width) / Math.max(stageW, 1);
      const heightRatio = Math.max(36, input.regionRect.height) / Math.max(stageH, 1);
      regionBounds = { widthRatio, heightRatio };
      if (input.regionAreaRatio === undefined) {
        regionAreaRatio = widthRatio * heightRatio;
      }
    } else if (input.centerX !== undefined && input.centerY !== undefined) {
      centerX = clamp(input.centerX, 0.06, 0.94);
      centerY = clamp(input.centerY, 0.1, 0.9);
    } else {
      const sameRoleCount = Array.from(items.values()).filter(
        (existing) => existing.role === input.role,
      ).length;
      const defaults = defaultPlacementCenter(input.role, sameRoleCount);
      centerX = defaults.centerX;
      centerY = defaults.centerY;
    }

    const fallbackEcon =
      input.role === "structure" &&
      (input.housingSlots === undefined || input.visitYield === undefined)
        ? computeFallbackStructureEconomy({
            subject,
            scale: scaleLevel,
            tier,
            regionAreaRatio,
            role: "structure",
          })
        : undefined;

    const housingSlots =
      input.role === "structure"
        ? (input.housingSlots ?? fallbackEcon?.housingSlots ?? 0)
        : 0;
    const housingCost =
      input.role === "npc" ? (input.housingCost ?? 1) : 0;
    const visitYield =
      input.role === "structure"
        ? (input.visitYield ?? fallbackEcon?.visitYield)
        : undefined;
    const conversion =
      input.role === "structure"
        ? (input.conversion ?? fallbackEcon?.conversion)
        : undefined;
    const workRoles =
      input.role === "structure"
        ? (input.workRoles ?? fallbackEcon?.workRoles ?? [])
        : [];
    const supportsRest =
      input.role === "structure"
        ? (input.supportsRest ?? fallbackEcon?.supportsRest ?? housingSlots > 0)
        : false;
    const itemCost: ResourceBundle = input.cost
      ? clampNonNegativeBundle(input.cost)
      : fallbackEcon?.cost
        ? { ...fallbackEcon.cost }
        : input.role === "npc"
          ? { ...NPC_SPAWN_COST }
          : { ...SCALE_RULES[scaleLevel].drawCost };
    const sizeCategory = input.sizeCategory ?? fallbackEcon?.sizeCategory;
    const recommendedScale =
      input.recommendedScale ??
      fallbackEcon?.recommendedScale ??
      (input.role === "npc"
        ? inferRecommendedScale(`${input.npcRole ?? ""} ${subject}`, "npc")
        : input.role === "structure"
          ? inferRecommendedScale(subject, "structure", scaleLevel)
          : undefined);
    const concealsInside =
      input.role === "structure"
        ? (input.concealsInside ??
          fallbackEcon?.concealsInside ??
          doesStructureConcealInside(subject, "structure"))
        : false;
    const creationCategory =
      input.creationCategory ?? classifyCreationCategory(subject);
    const anchors =
      input.role === "structure"
        ? (input.anchors ??
          fallbackEcon?.anchors ??
          defaultStructureAnchors(subject, concealsInside, creationCategory))
        : undefined;
    const isMainBuilding =
      input.role === "structure" && Boolean(input.isMainBuilding);
    const isRuler = input.role === "npc" && Boolean(input.isRuler);
    const nonWorkingRole =
      input.role === "npc" &&
      isNonWorkingNpcRole(
        `${input.npcRole ?? ""} ${subject} ${input.loop?.summary ?? ""}`,
      );
    const canWork =
      input.role === "npc"
        ? (input.canWork ?? input.loop?.canWork ?? !nonWorkingRole) &&
          !nonWorkingRole
        : true;
    const grantsWorkYield =
      input.role === "npc"
        ? (input.grantsWorkYield ?? input.loop?.grantsWorkYield ?? canWork) &&
          canWork
        : true;
    const foodUpkeep =
      input.role === "npc"
        ? Math.max(1, Math.min(6, Math.round(input.foodUpkeep ?? (canWork ? 2 : 1))))
        : 0;
    const economySummary = input.economySummary ?? fallbackEcon?.summary;

    const element = document.createElement("div");
    element.className = "parchment-item";
    element.dataset["itemId"] = id;
    element.dataset["role"] = input.role;
    element.setAttribute("role", "button");

    const img = document.createElement("img");
    img.className = "parchment-item-img";
    img.src = sanitized.dataUrl;
    img.alt = label;
    img.draggable = false;
    element.appendChild(img);

    const npcRuntime =
      input.loop !== undefined
        ? createNpcRuntime(
            input.loop,
            input.loopInstruction?.trim() || input.loop.summary,
            centerX,
            centerY,
            getLandmarks(),
            input.autoPlayLoop ?? true,
          )
        : undefined;

    const state: ParchmentItemState = {
      id,
      subject,
      label,
      npcRole: input.npcRole,
      role: input.role,
      scaleLevel,
      tier,
      cacheKey: input.cacheKey,
      monochromeInk,
      rawSvg: input.svg,
      sanitized,
      centerX,
      centerY,
      scale: clamp(input.scale ?? 1, MIN_SCALE, MAX_SCALE),
      regionBounds,
      order: nextOrderCounter++,
      cost: itemCost,
      housingSlots,
      housingCost,
      foodUpkeep,
      isHungry: false,
      visitYield,
      conversion,
      workRoles: [...workRoles],
      supportsRest,
      sizeCategory,
      recommendedScale,
      anchors,
      isMainBuilding,
      isRuler,
      creationCategory,
      drawingPrompt: input.drawingPrompt,
      concealsInside,
      canWork,
      grantsWorkYield,
      insideStructureId: undefined,
      economySummary,
      regionAreaRatio,
      busyAction: undefined,
      npcRuntime,
      fitResult: undefined,
      fitKey: "",
      badgeElement: undefined,
      statusElement: undefined,
      element,
      imgElement: img,
      rasterUrl: undefined,
      rasterWidth: 0,
      rasterHeight: 0,
      rasterToken: 0,
      lastBoxW: 0,
      lastBoxH: 0,
      lastBadgeText: "",
      lastBadgeStatus: "",
      lastBadgeHidden: undefined,
      lastStatusKey: "",
    };
    element.setAttribute("aria-label", `${roleBadgeText(state)}: ${label}`);

    items.set(id, state);
    invalidateLandmarksCache();
    attachItemPointerHandlers(element, id);
    syncDomOrder();
    if (state.role === "structure" || state.role === "map") {
      retargetAllNpcRuntimes();
    } else if (state.role === "npc") {
      syncNpcInteriorState(state);
      evaluateFitForNpc(state);
    }
    if (input.playInkReveal) {
      triggerInkRevealOnElement(element);
    }
    const shouldSelect = input.selectAfterPlace ?? activeTool === "select";
    selectedId = shouldSelect ? id : null;
    adjustingItemId = null;
    npcInspectorOpenItemId = shouldSelect && state.role === "npc" ? id : null;
    editingStepIndex = null;
    addingStepOpen = false;
    ladderPage = 0;
    lastLadderRenderKey = "";
    syncScaleUi();
    syncFoundingBanner();
    layout();
    if (npcRuntime?.status === "playing") {
      ensureAnimationLoopRunning();
    }
    emitProgressionChange();
    emitChange();

    return toSnapshot(state);
  };

  const getItems = (): ReadonlyArray<ParchmentItemSnapshot> =>
    sortItemsForRender(Array.from(items.values())).map(toSnapshot);

  const subscribe = (listener: ParchmentChangeListener): (() => void) => {
    listeners.add(listener);
    listener(getItems(), selectedId);
    return () => {
      listeners.delete(listener);
    };
  };

  const subscribeProgression = (
    listener: ProgressionChangeListener,
  ): (() => void) => {
    progressionListeners.add(listener);
    listener(getProgression());
    return () => {
      progressionListeners.delete(listener);
    };
  };

  const destroy = (): void => {
    if (animationFrameId !== undefined) {
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = undefined;
    }
    window.clearTimeout(statusResetTimer);
    window.clearTimeout(invalidMarqueeTimer);
    clearLocateBeacon();
    abortActiveGeneration();
    activeInkPen.destroy();
    discardPendingPreview(true);
    unsubscribeCatalog();
    catalogThumbUrlCache.clear();
    sketchPad?.destroy();
    svgRasterCache.dispose();
    listeners.clear();
    progressionListeners.clear();
    artLayer.removeEventListener("pointerdown", onArtLayerPointerDown);
    artLayer.removeEventListener("pointermove", onArtLayerPointerMove);
    artLayer.removeEventListener("pointerup", endRegionDrag);
    artLayer.removeEventListener("pointercancel", endRegionDrag);
    window.removeEventListener("keydown", onKeyDown);
    artLayer.remove();
    selectionLayer.remove();
    resourceHud.remove();
    foundingBanner.remove();
    dockHost.remove();
    npcInspector.remove();
    castleSheet.remove();
    catalogSheet.remove();
  };

  return {
    placeSvg,
    spawnNpc,
    getBlueprints: (kind?: BlueprintKind) =>
      kind !== undefined ? blueprintCatalog.getByKind(kind) : blueprintCatalog.getAll(),
    toggleCatalog: (open?: boolean, kind?: BlueprintKind) => {
      const targetKind = kind ?? pendingRegion?.kind ?? catalogKind;
      setCatalogOpen(open ?? !catalogOpen, targetKind);
    },
    placeBlueprint: placeBlueprintFromCatalog,
    attachNpcLoop,
    compileLoopForNpc,
    toggleNpcLoopPlayback,
    stepNpcLoop,
    locateNpc,
    triggerReactionForNpc,
    setAllLoopsPlaying,
    getMapContext,
    getProgression,
    setSandboxMode,
    grantDevResources,
    unlockScale,
    subscribeProgression,
    selectItem,
    getSelectedId: () => selectedId,
    getTool: () => activeTool,
    setTool,
    isPenBusy,
    getItems,
    getScale: () => activeScale,
    setScale,
    redrawItem,
    removeItem,
    setItemRole,
    scaleItem,
    bringForward,
    sendBackward,
    clear,
    layout,
    subscribe,
    destroy,
  };
}
