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
  GradiumTtsRequest,
  GradiumTtsResult,
  GradiumVoiceOption,
  GradiumVoicesResult,
  LocateStructureAnchorsRequest,
  LocateStructureAnchorsResult,
  NormalizeNpcStepRequest,
  NormalizeNpcStepResult,
  NpcActionType,
  NpcFitStructureInput,
  NpcLoopStep,
  NpcVoicePackLines,
  RegionCreationCategory,
  ScriptNpcVoicesRequest,
  ScriptNpcVoicesResult,
  StructureAnchors,
  StructureConversionSpec,
  StructureEconomySpec,
  StructureSizeCategory,
} from "./apiTypes";
import {
  createActiveInkPenController,
  type ActiveInkPenPhase,
} from "./activeInkPen";
import {
  createInkPaintingProgress,
  createInkTimingCalibrator,
  recordInkPaintingCompletion,
  stepInkPaintingProgress,
  type InkPaintingKind,
  type InkPaintingProgressState,
} from "./inkProgress";
import {
  computeSpatialVoiceMix,
  createSpatialVoiceEngine,
  DEFAULT_MEDIEVAL_VOICES_FALLBACK,
  type SpatialVoiceMix,
} from "./voiceEngine";
import {
  buildCategorySummaries,
  CATALOG_ALL_FILTER,
  CATALOG_FAVORITES_FILTER,
  createBlueprintCatalogStore,
  FALLBACK_CATALOG_CATEGORY,
  filterBlueprints,
  isRememberedCatalogBlockedForFounding,
  isStarterUniqueBlueprint,
  type BlueprintEntry,
  type BlueprintKind,
  type RememberBlueprintInput,
} from "./blueprintCatalog";
import {
  GAME_SAVE_VERSION,
  type GameModeSaveSnapshot,
  type SerializedParchmentItem,
} from "./gameSaveStore";
import {
  EXIT_MENU_ICON_SVG,
  SOUND_OFF_ICON_SVG,
  SOUND_ON_ICON_SVG,
} from "./mainMenuData";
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
  triggerNpcReaction,
  updateNpcLoopStep,
  type NpcLoopStatus,
  type NpcPathResolver,
  type NpcRuntimeState,
  type ParchmentLandmark,
} from "./npcLoopEngine";
import {
  applyNpcFoodUpkeep,
  checkHousingCapacity,
  checkPlacementCapacity,
  clampNonNegativeBundle,
  computeDeltaCost,
  computeFallbackNpcDraft,
  computeFallbackNpcFit,
  computeFallbackStructureEconomy,
  computeFallbackStructureRedraw,
  computeMainCastlePassiveYield,
  computePlacementReward,
  createInitialProgressionState,
  defaultStructureAnchors,
  doesStructureConcealInside,
  enforceMainBuildingSpec,
  enforceRulerNpcSpec,
  evaluateMedievalThemeGuardrail,
  formatCostShort,
  formatMissingResources,
  formatRewardShort,
  getActiveLimits,
  getFoundingStage,
  grantResources,
  inferRecommendedScale,
  isNonWorkingNpcRole,
  isScaleUnlocked,
  MAIN_CASTLE_PASSIVE_INTERVAL_MS,
  NPC_SPAWN_COST,
  QUEST_CASTLE_REWARD,
  QUEST_PAN_REWARD,
  QUEST_RULER_REWARD,
  QUEST_ZOOM_REWARD,
  QUICK_DEMO_NPC_SPAWN_COST,
  QUICK_DEMO_PASSIVE_INTERVAL_MS,
  QUICK_DEMO_REDRAW_COST,
  QUICK_DEMO_STARTING_RESOURCES,
  REDRAW_COST,
  refundResources,
  resolveNpcStepEconomy,
  SCALE_RULES,
  scaleCostForQuickDemo,
  scaleYieldForQuickDemo,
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
import {
  clampBoxCenterToLevelBoundary,
  clampCameraToBoundary,
  clampPointToLevelBoundary,
  computeWorldPlaneTransform,
  createInitialCameraState,
  getCameraOuterMarginForSurface,
  getCameraZoomBounds,
  getLevelBoundary,
  interpolateBoundary,
  isPointInsideLevelBoundary,
  panCameraByScreenDelta,
  renderLevelBoundaryCorners,
  screenToWorldNorm,
  worldNormToScreen,
  worldRectToScreenRect,
  zoomCameraAtScreenPoint,
  type LevelBoundary,
  type MapCameraState,
} from "./mapCamera";
import { renderParchment } from "./parchment";
import {
  buildRoadInkDetails,
  buildSmoothRoadPathD,
  computePolylineLength,
  computeRoadCost,
  findRoadFollowingPath,
  findRoadSnapTarget,
  inferRoadStyleKind,
  isClosedRoadLoop,
  isRoadEndpointConnected,
  ROAD_PROMPT_SUGGESTIONS,
  samplePolylineAtFraction,
  sampleRoadPointAndTangent,
  simplifyAndResampleRoadPath,
  snapAndCurveRoadEndpointsToNetwork,
  type ParchmentRoad,
  type RoadPoint,
} from "./roadNetwork";
import { renderHandInkedFrame } from "./handInkedFrame";
import {
  applyCapitalOrWorldUpgrade,
  applyTownSizeUpgrade,
  areContinentsUnlocked,
  buildContinentCoastlineSvgPaths,
  buildTownBorderSvgPaths,
  CHART_CONTINENT_COST,
  checkPenModeForZoomTier,
  computeRealmCapacityBonus,
  computeTownHousingStats,
  computeViewportNormalizedAreaRatio,
  createInitialRealmState,
  createSandboxRealmState,
  DELETE_CONFIRM_SUPPRESS_DURATION_MS,
  deleteContinentFromState,
  deleteTownFromState,
  evaluateSeaPlacementFallback,
  evaluateWildernessNatureFallback,
  findContinentAtPoint,
  findNearestTownToPoint,
  findTownContainingPoint,
  FOUND_TOWN_COST,
  QUICK_DEMO_CHART_CONTINENT_COST,
  QUICK_DEMO_FOUND_TOWN_COST,
  getActiveFocusedTownForCamera,
  getCapitalTown,
  getEffectivePaintScale,
  getMapScaleForWorldStage,
  getMapZoomTier,
  getNextCapitalOrWorldUpgrade,
  getNextTownSizeUpgrade,
  getParchmentSurfaceMode,
  getTownBounds,
  getVisiblePenModesForZoomTier,
  getWorldStageBoundary,
  getWorldStageLabel,
  hashTownSeed,
  isPointInsideContinent,
  isPointInsideRect,
  isPointInOpenSea,
  isPointInWilderness,
  isRectFullyInsideAnyTown,
  isTownOverviewLod,
  isWildernessUnlocked,
  isWorldSizeMaxed,
  pickFocusedCatalogCenter,
  resolveFocusedTownForPlacement,
  shouldShowHousingRecruitButton,
  suggestNextContinentName,
  suggestNextTownName,
  TOWN_TIER_DIMENSIONS,
  translateContinentRecord,
  validateClosedContinentLoop,
  validateContinentMovePlacement,
  validateNewTownPlacement,
  validateTownMovePlacement,
  type ContinentRecord,
  type MapZoomTier,
  type NewTownPlacementCheck,
  type RealmProgressionState,
  type RealmUpgradeAction,
  type TownRecord,
  type WorldMapStage,
} from "./realmProgression";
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
export type InkPenMode =
  | "structure"
  | "road"
  | "nature"
  | "landmark"
  | "town"
  | "continent";

export interface PlaceSvgInput {
  svg: string;
  label: string;
  subject?: string;
  npcRole?: string;
  role: ParchmentLayerRole;
  scaleLevel?: MapScale;
  /** Zoom scale tier at which this item was created ("detail" town, "overview" region, "world" continent). */
  scaleTier?: MapZoomTier;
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
  placementZone?: "town" | "wilderness" | "sea";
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
  scaleTier: MapZoomTier;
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
  voiceId?: string;
  voiceName?: string;
  voiceLines?: NpcVoicePackLines;
  voiceDisabled?: boolean;
  voiceHydrating?: boolean;
  lastSpokeAtMs?: number;
  lastChatAtMs?: number;
  speechBubbleEl?: HTMLDivElement | undefined;
  speechBubbleTimer?: number | undefined;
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
  scaleTier?: MapZoomTier;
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
  ownerTown?: TownRecord;
  rasterWidth: number;
  rasterHeight: number;
  rasterToken: number;
}

export type ParchmentChangeListener = (
  items: ReadonlyArray<ParchmentItemSnapshot>,
  selectedId: string | null,
) => void;

export type ParchmentSpeechSynthesizer = (
  request: GradiumTtsRequest,
) => Promise<ApiResult<GradiumTtsResult>>;

export type ParchmentVoiceScripter = (
  request: ScriptNpcVoicesRequest,
) => Promise<ApiResult<ScriptNpcVoicesResult>>;

export type ParchmentVoicesFetcher = () => Promise<ApiResult<GradiumVoicesResult>>;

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
  synthesizeSpeech?: ParchmentSpeechSynthesizer;
  scriptNpcVoices?: ParchmentVoiceScripter;
  getGradiumVoices?: ParchmentVoicesFetcher;
  initialScale?: MapScale;
  gameMode?: "campaign" | "sandbox" | "quick-demo";
  initialSave?: GameModeSaveSnapshot;
  onSaveStateChange?: (snapshot: GameModeSaveSnapshot) => void;
  onExitToMainMenu?: () => void;
  initialVoiceMuted?: boolean;
  onVoiceMutedChange?: (muted: boolean) => void;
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
  getPenMode(): InkPenMode;
  setPenMode(mode: InkPenMode): void;
  getRoads(): ReadonlyArray<ParchmentRoad>;
  removeRoad(id: string): boolean;
  getCamera(): Readonly<MapCameraState>;
  setCamera(next: Partial<MapCameraState>): MapCameraState;
  getLevelBoundary(): Readonly<LevelBoundary>;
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
  exportSaveSnapshot(): GameModeSaveSnapshot;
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
  /** Active camera zoom when painting; when < 1, scales canvas sizing natively to that zoom tier. */
  canvasZoom?: number;
}): {
  regionBounds?: { widthRatio: number; heightRatio: number };
  scale: number;
} {
  const safeW = Math.max(input.stageWidth, 1);
  const safeH = Math.max(input.stageHeight, 1);
  const ratio = Math.max(0.15, Math.min(8, input.aspectRatio || 1));
  const zoomScaleFactor =
    input.canvasZoom !== undefined && input.canvasZoom < 0.98
      ? 1 / Math.max(0.07, input.canvasZoom)
      : 1;

  if (input.role === "npc") {
    const scale = clamp(input.recommendedScale ?? 0.72, 0.35, 2.0);
    return { scale };
  }

  if (input.role === "map") {
    if (input.drawnRect) {
      return {
        regionBounds: {
          widthRatio: Math.max(36 * zoomScaleFactor, input.drawnRect.width) / safeW,
          heightRatio: Math.max(36 * zoomScaleFactor, input.drawnRect.height) / safeH,
        },
        scale: 1,
      };
    }
    return { scale: 1 };
  }

  // Structure / landmark / nature: combine Gemini's common-sense map scale with
  // the drawn footprint, scaled natively to the active zoom tier so Regional/World
  // painting behaves like a fresh canvas rather than tiny town pixels.
  const recScale = clamp(input.recommendedScale ?? 1.0, 0.45, 2.2);
  const baseSpan =
    Math.min(safeW, safeH) * STRUCTURE_BASE_STAGE_FRACTION * zoomScaleFactor;
  const recommendedSpan = baseSpan * recScale;
  const hasExplicitSize = EXPLICIT_SIZE_MODIFIER_RE.test(input.promptText ?? "");

  let targetSpan = recommendedSpan;
  if (input.drawnRect) {
    const drawnSpan = Math.max(input.drawnRect.width, input.drawnRect.height);
    // At Regional/World zoom, honor the player's drawn footprint more strongly so grand features fit where drawn.
    const weight =
      zoomScaleFactor > 1.2
        ? hasExplicitSize
          ? 0.55
          : 0.3
        : hasExplicitSize
          ? 0.88
          : 0.65;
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

  const maxW = safeW * 0.64 * zoomScaleFactor;
  const maxH = safeH * 0.68 * zoomScaleFactor;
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
  const minSpan = 48 * zoomScaleFactor;
  width = Math.max(minSpan, width);
  height = Math.max(minSpan, height);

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

function createInkIconCircleButton(
  iconId: InkIconId,
  ariaLabel: string,
  tooltipText: string,
  variant: "default" | "primary" | "confirm" | "danger" = "default",
  iconSize = 24,
): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "parchment-circle-btn parchment-circle-btn--f13";
  btn.dataset["variant"] = variant;
  btn.setAttribute("aria-label", ariaLabel);
  setInkTooltip(btn, tooltipText, "top");
  btn.appendChild(
    createInkIconElement(iconId, {
      size: iconSize,
      className: "parchment-circle-f13-icon",
    }),
  );
  return btn;
}

function setElementWithInkIcon(
  el: HTMLElement,
  iconId: InkIconId | undefined,
  text: string,
  iconSize = 15,
): void {
  el.replaceChildren();
  if (iconId) {
    el.appendChild(
      createInkIconElement(iconId, {
        size: iconSize,
        className: "parchment-inline-ink-icon",
      }),
    );
  }
  const span = document.createElement("span");
  span.textContent = text;
  el.appendChild(span);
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
  synthesizeSpeech,
  scriptNpcVoices,
  getGradiumVoices,
  initialScale = "town",
  gameMode = "campaign",
  initialSave,
  onSaveStateChange,
  onExitToMainMenu,
  initialVoiceMuted = false,
  onVoiceMutedChange,
  onChange,
}: ParchmentLayerOptions): ParchmentLayerController {
  const isSandboxModeStart = gameMode === "sandbox";
  const isQuickDemo = gameMode === "quick-demo";
  stage.dataset["gameMode"] = gameMode;

  const effectiveNpcSpawnCost: Readonly<ResourceBundle> = isQuickDemo
    ? QUICK_DEMO_NPC_SPAWN_COST
    : NPC_SPAWN_COST;
  const effectiveRedrawCost: Readonly<ResourceBundle> = isQuickDemo
    ? QUICK_DEMO_REDRAW_COST
    : REDRAW_COST;
  const effectiveFoundTownCost: Readonly<ResourceBundle> = isQuickDemo
    ? QUICK_DEMO_FOUND_TOWN_COST
    : FOUND_TOWN_COST;
  const effectiveChartContinentCost: Readonly<ResourceBundle> = isQuickDemo
    ? QUICK_DEMO_CHART_CONTINENT_COST
    : CHART_CONTINENT_COST;
  const effectivePassiveIntervalMs = isQuickDemo
    ? QUICK_DEMO_PASSIVE_INTERVAL_MS
    : MAIN_CASTLE_PASSIVE_INTERVAL_MS;
  // Sibling layer right above #parchment-canvas without z-index/isolation so
  // mix-blend-mode: multiply blends directly onto the weathered parchment canvas.
  const artLayer = document.createElement("div");
  artLayer.id = "parchment-art-layer";
  artLayer.className = "parchment-art-layer";
  artLayer.setAttribute("aria-label", "Placed parchment maps, structures, and NPC illustrations");

  // Camera-transformed world plane inside artLayer so multiply blending & silhouette cutouts
  // remain unified while allowing smooth pan/zoom across expanded Town -> City -> Continent bounds.
  const worldPlane = document.createElement("div");
  worldPlane.id = "parchment-world-plane";
  worldPlane.className = "parchment-world-plane";
  artLayer.appendChild(worldPlane);

  // Custom hand-inked four-corner `- - -` level boundary SVG (blends into parchment via multiply).
  const boundarySvgLayer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  boundarySvgLayer.id = "parchment-level-boundary";
  boundarySvgLayer.setAttribute("class", "parchment-level-boundary");
  boundarySvgLayer.setAttribute("aria-hidden", "true");
  worldPlane.appendChild(boundarySvgLayer);

  // Hand-inked continents coastline layer inside worldPlane (below roads & towns).
  const continentsSvgLayer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  continentsSvgLayer.id = "parchment-continents-layer";
  continentsSvgLayer.setAttribute("class", "parchment-continents-layer");
  continentsSvgLayer.setAttribute("aria-label", "Charted continents");
  worldPlane.appendChild(continentsSvgLayer);

  // Hand-inked towns perimeter borders & founding preview layer inside worldPlane.
  const townsSvgLayer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  townsSvgLayer.id = "parchment-towns-layer";
  townsSvgLayer.setAttribute("class", "parchment-towns-layer");
  townsSvgLayer.setAttribute("aria-label", "Town borders and territories");
  worldPlane.appendChild(townsSvgLayer);

  // Hand-inked roads layer inside worldPlane (below structures & NPCs so buildings sit cleanly above road ends).
  const roadsSvgLayer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  roadsSvgLayer.id = "parchment-roads-layer";
  roadsSvgLayer.setAttribute("class", "parchment-roads-layer");
  roadsSvgLayer.setAttribute("aria-label", "Drawn medieval roads");
  worldPlane.appendChild(roadsSvgLayer);

  // Normal-blend overlay layer: holds screen-space fly tokens & active ink pen,
  // plus `worldOverlayPlane` which moves & scales 1:1 with the parchment world plane.
  const selectionLayer = document.createElement("div");
  selectionLayer.id = "parchment-selection-layer";
  selectionLayer.className = "parchment-selection-layer";

  const worldOverlayPlane = document.createElement("div");
  worldOverlayPlane.id = "parchment-world-overlay";
  worldOverlayPlane.className = "parchment-world-plane parchment-world-overlay";

  // Live traced road preview SVG (only visible while tracing/confirming a Road path — zero tactical NPC trails).
  const roadPreviewSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  roadPreviewSvg.id = "parchment-road-preview-svg";
  roadPreviewSvg.setAttribute("class", "parchment-road-preview-svg");
  roadPreviewSvg.setAttribute("aria-hidden", "true");
  roadPreviewSvg.style.display = "none";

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
    const icon = createInkIconElement(iconId, { size: 42, className: "parchment-res-icon" });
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
    btn.appendChild(createInkIconElement(iconId, { size: 46, className: "parchment-dock-icon" }));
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
    "Ink Pen (2)",
    "Ink Pen (2) — click to choose Structure, Road, Nature, or Landmark",
  );
  const drawToolModePip = document.createElement("span");
  drawToolModePip.className = "parchment-dock-pen-mode-pip";
  drawToolModePip.setAttribute("aria-hidden", "true");
  drawToolModePip.appendChild(
    createInkIconElement("pen-structure", {
      size: 16,
      className: "parchment-dock-pen-mode-icon",
    }),
  );
  drawToolBtn.appendChild(drawToolModePip);

  const eraseToolBtn = makeToolButton(
    "erase",
    "tool-erase",
    "Erase Ink (3)",
    "Erase Ink (3) — click any placed structure, road, or NPC to erase",
  );

  // Circular Ink Pen Sub-Menu floating above the Ink Pen button (Structure default, Road, Nature, Landmark)
  const drawToolSlot = document.createElement("div");
  drawToolSlot.className = "parchment-dock-pen-slot";

  const penSubmenu = document.createElement("div");
  penSubmenu.id = "parchment-pen-submenu";
  penSubmenu.className = "parchment-pen-submenu";
  penSubmenu.setAttribute("role", "radiogroup");
  penSubmenu.setAttribute("aria-label", "Ink pen creation modes");
  penSubmenu.hidden = true;

  const PEN_MODE_SPECS: ReadonlyArray<{
    mode: InkPenMode;
    iconId: InkIconId;
    label: string;
    tooltip: string;
  }> = [
    {
      mode: "structure",
      iconId: "pen-structure",
      label: "Structure",
      tooltip: "Structure (default) — drag an area to sketch or describe buildings",
    },
    {
      mode: "road",
      iconId: "pen-road",
      label: "Road",
      tooltip: "Road — trace a path across parchment to lay dirt, cobblestone, or custom roads",
    },
    {
      mode: "nature",
      iconId: "pen-nature",
      label: "Nature",
      tooltip: "Nature — drag an area to sketch trees, groves, ponds, or natural scenery",
    },
    {
      mode: "landmark",
      iconId: "pen-landmark",
      label: "Landmark",
      tooltip: "Landmark — drag an area to sketch wells, gates, arches, or outdoor props",
    },
    {
      mode: "town",
      iconId: "pen-town",
      label: "Found Town",
      tooltip: "Found Town — settle a new Level-1 town in the wilderness with max level-2 clearance",
    },
    {
      mode: "continent",
      iconId: "pen-continent",
      label: "Continent",
      tooltip: "Continent — trace a closed coastline loop from start to end to chart a continent",
    },
  ];

  const penModeButtons = new Map<InkPenMode, HTMLButtonElement>();
  for (const spec of PEN_MODE_SPECS) {
    const subBtn = createInkIconCircleButton(
      spec.iconId,
      spec.label,
      spec.tooltip,
      "default",
      28,
    );
    subBtn.classList.add("parchment-pen-sub-btn");
    subBtn.dataset["penMode"] = spec.mode;
    subBtn.setAttribute("role", "radio");
    subBtn.setAttribute("aria-checked", spec.mode === "structure" ? "true" : "false");
    if (spec.mode === "town" || spec.mode === "continent") {
      subBtn.hidden = true;
    }
    penModeButtons.set(spec.mode, subBtn);
    penSubmenu.appendChild(subBtn);
  }
  penSubmenu.addEventListener("pointerdown", (ev) => ev.stopPropagation());

  drawToolBtn.dataset["tooltipClearAbove"] = "parchment-pen-submenu";
  drawToolBtn.dataset["tooltipClearMin"] = "70";
  drawToolSlot.append(penSubmenu, drawToolBtn);

  const toolButtons = new Map<ParchmentToolMode, HTMLButtonElement>([
    ["select", selectToolBtn],
    ["draw", drawToolBtn],
    ["erase", eraseToolBtn],
  ]);

  toolRadioGroup.append(selectToolBtn, drawToolSlot, eraseToolBtn);

  const globalLoopGroup = document.createElement("div");
  globalLoopGroup.className = "parchment-dock-group parchment-dock-loop-group";
  globalLoopGroup.hidden = true;

  const loopDivider = document.createElement("span");
  loopDivider.className = "parchment-dock-divider";
  loopDivider.setAttribute("aria-hidden", "true");

  const globalPlayBtn = document.createElement("button");
  globalPlayBtn.type = "button";
  globalPlayBtn.className = "parchment-dock-btn parchment-dock-glyph-btn";
  globalPlayBtn.setAttribute("aria-label", "Pause NPC loops (Space)");
  setInkTooltip(globalPlayBtn, "Pause / Play all NPC behavior loops (Space)", "top");
  setCircleGlyph(globalPlayBtn, ACTION_GLYPHS.pause, "#1f1208");

  const createStaticIconSvgNode = (svgMarkup: string): SVGSVGElement => {
    const doc = new DOMParser().parseFromString(svgMarkup, "image/svg+xml");
    return document.importNode(doc.documentElement, true) as unknown as SVGSVGElement;
  };

  const globalVoiceMuteBtn = document.createElement("button");
  globalVoiceMuteBtn.type = "button";
  globalVoiceMuteBtn.className = "parchment-dock-btn parchment-dock-glyph-btn parchment-voice-mute-btn";
  globalVoiceMuteBtn.dataset["muted"] = initialVoiceMuted ? "true" : "false";
  globalVoiceMuteBtn.replaceChildren(
    createStaticIconSvgNode(initialVoiceMuted ? SOUND_OFF_ICON_SVG : SOUND_ON_ICON_SVG),
  );
  globalVoiceMuteBtn.setAttribute(
    "aria-label",
    initialVoiceMuted ? "Unmute NPC voices" : "Mute NPC voices",
  );
  setInkTooltip(
    globalVoiceMuteBtn,
    initialVoiceMuted
      ? "NPC Voices MUTED — click to unmute Gradium spatial voices"
      : "NPC Voices ON (Gradium spatial audio) — click to mute",
    "top",
  );

  globalLoopGroup.append(loopDivider, globalPlayBtn, globalVoiceMuteBtn);

  toolDock.append(toolRadioGroup, globalLoopGroup);

  // Bottom-right hand-inked game controls (Exit to Main Menu + Voice Mute toggle matching Main Menu)
  const cornerActions = document.createElement("div");
  cornerActions.className = "parchment-corner-actions";
  cornerActions.setAttribute("aria-label", "Game menu and audio controls");

  const exitMenuBtn = document.createElement("button");
  exitMenuBtn.type = "button";
  exitMenuBtn.className = "parchment-corner-btn parchment-exit-menu-btn";
  const exitMenuLabel = document.createElement("span");
  exitMenuLabel.className = "parchment-corner-btn-label";
  exitMenuLabel.textContent = "Menu";
  exitMenuBtn.replaceChildren(createStaticIconSvgNode(EXIT_MENU_ICON_SVG), exitMenuLabel);
  exitMenuBtn.setAttribute("aria-label", "Exit to Main Menu");
  setInkTooltip(
    exitMenuBtn,
    "Exit to Main Menu — saves your progress for this game mode",
    "top",
  );

  const cornerVoiceMuteBtn = document.createElement("button");
  cornerVoiceMuteBtn.type = "button";
  cornerVoiceMuteBtn.className = "parchment-corner-btn parchment-corner-sound-btn";
  cornerVoiceMuteBtn.dataset["muted"] = initialVoiceMuted ? "true" : "false";
  cornerVoiceMuteBtn.replaceChildren(
    createStaticIconSvgNode(initialVoiceMuted ? SOUND_OFF_ICON_SVG : SOUND_ON_ICON_SVG),
  );
  cornerVoiceMuteBtn.setAttribute(
    "aria-label",
    initialVoiceMuted ? "Unmute town voices" : "Mute town voices",
  );
  setInkTooltip(
    cornerVoiceMuteBtn,
    initialVoiceMuted
      ? "Town voices muted — click to unmute"
      : "Town voices — click to mute",
    "top",
  );

  cornerActions.append(exitMenuBtn, cornerVoiceMuteBtn);

  // Quiet background-free scale caption above the dock when zoomed into Regional or World-Map scale.
  const zoomTierCaption = document.createElement("div");
  zoomTierCaption.className = "parchment-zoom-tier-caption";
  zoomTierCaption.setAttribute("aria-live", "polite");
  zoomTierCaption.hidden = true;

  dockHost.append(statusBanner, zoomTierCaption, toolDock);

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
  activeGenTag.hidden = true;
  activeGenFrame.append(activeGenFrameSvg, activeGenTag);

  // --- Screen-Space Gamified Painting Progress Bar ([Ink Pen icon] [Bar] + timer & mishap notes) ---
  const inkProgressHud = document.createElement("div");
  inkProgressHud.id = "parchment-ink-progress-hud";
  inkProgressHud.className = "parchment-ink-progress";
  inkProgressHud.setAttribute("role", "status");
  inkProgressHud.setAttribute("aria-live", "polite");
  inkProgressHud.hidden = true;

  const inkProgressMain = document.createElement("div");
  inkProgressMain.className = "parchment-ink-progress-main";

  const inkProgressIcon = createInkIconElement("tool-draw", {
    size: 22,
    className: "parchment-ink-progress-icon",
  });

  const inkProgressTrack = document.createElement("div");
  inkProgressTrack.className = "parchment-ink-progress-track";
  const inkProgressFill = document.createElement("div");
  inkProgressFill.className = "parchment-ink-progress-fill";
  inkProgressTrack.appendChild(inkProgressFill);

  const inkProgressTime = document.createElement("span");
  inkProgressTime.className = "parchment-ink-progress-time";
  inkProgressTime.textContent = "15s";

  inkProgressMain.append(inkProgressIcon, inkProgressTrack, inkProgressTime);

  const inkProgressNote = document.createElement("div");
  inkProgressNote.className = "parchment-ink-progress-note";
  inkProgressNote.textContent = "Inking parchment…";

  inkProgressHud.append(inkProgressMain, inkProgressNote);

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
    chip.className = "parchment-prompt-chip parchment-prompt-chip--icon";
    setElementWithInkIcon(
      chip,
      preset.canWork === false ? "badge-playful" : undefined,
      preset.role,
      13,
    );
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
    chip.className = "parchment-prompt-chip parchment-prompt-chip--icon";
    setElementWithInkIcon(chip, "badge-star", suggestion, 13);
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
    chip.className = "parchment-prompt-chip parchment-prompt-chip--icon";
    setElementWithInkIcon(chip, "badge-crown", suggestion, 13);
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

  // --- Floating Path-Drawn Road Controls (supports custom road art/sketch, text, or both — no box required) ---
  const roadControlsBar = document.createElement("form");
  roadControlsBar.id = "parchment-road-controls";
  roadControlsBar.className = "parchment-road-controls";
  roadControlsBar.hidden = true;
  roadControlsBar.setAttribute("role", "dialog");
  roadControlsBar.setAttribute("aria-label", "Describe or sketch road style along traced path");

  const roadSketchWrap = document.createElement("div");
  roadSketchWrap.className = "parchment-road-sketch-wrap";
  roadSketchWrap.hidden = true;

  const roadSketchCanvas = document.createElement("canvas");
  roadSketchCanvas.className = "parchment-road-sketch-canvas";
  roadSketchCanvas.setAttribute("aria-label", "Custom road art sketch pad");
  roadSketchCanvas.dataset["interactive"] = "false";
  roadSketchCanvas.dataset["sketchTool"] = "pen";

  const roadSketchMiniTools = document.createElement("div");
  roadSketchMiniTools.className = "parchment-road-sketch-tools";

  const roadSketchPenBtn = createActionCircleButton(
    ACTION_GLYPHS.pen,
    "Road sketch pen",
    "Sketch road stones, tiles, or carpet motif",
  );
  roadSketchPenBtn.classList.add("parchment-circle-btn--sm");
  roadSketchPenBtn.dataset["active"] = "true";

  const roadSketchEraserBtn = createActionCircleButton(
    ACTION_GLYPHS.sketchEraser,
    "Road sketch eraser",
    "Erase road sketch strokes",
  );
  roadSketchEraserBtn.classList.add("parchment-circle-btn--sm");

  roadSketchMiniTools.append(roadSketchPenBtn, roadSketchEraserBtn);
  roadSketchWrap.append(roadSketchCanvas, roadSketchMiniTools);

  const roadInputRow = document.createElement("div");
  roadInputRow.className = "parchment-region-text-row";

  const roadSketchToggleBtn = createActionCircleButton(
    ACTION_GLYPHS.pen,
    "Toggle custom road art sketch pad",
    "Sketch custom road art/pattern (optional — submit text, sketch, or both)",
  );
  roadSketchToggleBtn.dataset["roadAction"] = "toggle-sketch";
  const roadSketchAttachedPip = document.createElement("span");
  roadSketchAttachedPip.className = "parchment-circle-pip";
  roadSketchAttachedPip.hidden = true;
  roadSketchToggleBtn.appendChild(roadSketchAttachedPip);

  const roadPromptInput = document.createElement("input");
  roadPromptInput.type = "text";
  roadPromptInput.className = "parchment-region-text-input";
  roadPromptInput.placeholder = "dirty road, cobblestone road, red carpet road…";
  roadPromptInput.setAttribute("aria-label", "Road style prompt");

  const roadConfirmBtn = createActionCircleButton(
    ACTION_GLYPHS.confirm,
    "Confirm and lay road",
    "Generate and lay road along traced path (Enter)",
    "confirm",
  );
  roadConfirmBtn.type = "submit";
  roadConfirmBtn.dataset["roadAction"] = "confirm";

  const roadCancelBtn = createActionCircleButton(
    ACTION_GLYPHS.cancel,
    "Cancel traced road",
    "Cancel traced road (Esc)",
    "danger",
  );
  roadCancelBtn.dataset["roadAction"] = "cancel";

  roadInputRow.append(roadSketchToggleBtn, roadPromptInput, roadConfirmBtn, roadCancelBtn);

  const roadSuggestionRow = document.createElement("div");
  roadSuggestionRow.className = "parchment-region-text-chips";
  for (const suggestion of ROAD_PROMPT_SUGGESTIONS) {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "parchment-prompt-chip";
    chip.textContent = suggestion;
    chip.addEventListener("click", () => {
      roadPromptInput.value = suggestion;
      roadPromptInput.focus();
      syncPendingRoadUi();
    });
    roadSuggestionRow.appendChild(chip);
  }

  const roadCostRow = document.createElement("div");
  roadCostRow.className = "parchment-road-cost-row";

  const roadErrorEl = document.createElement("div");
  roadErrorEl.className = "parchment-region-inline-error";
  roadErrorEl.hidden = true;

  roadControlsBar.append(
    roadSketchWrap,
    roadInputRow,
    roadSuggestionRow,
    roadCostRow,
    roadErrorEl,
  );
  roadControlsBar.addEventListener("pointerdown", (ev) => ev.stopPropagation());

  // --- World-Anchored Selected Road Action Ring (Edit/Re-generate, Drag to Move, Delete) ---
  const roadSelectionDock = document.createElement("div");
  roadSelectionDock.id = "parchment-road-selection-dock";
  roadSelectionDock.className = "parchment-road-selection-dock";
  roadSelectionDock.hidden = true;

  const roadSelectionCaption = document.createElement("div");
  roadSelectionCaption.className = "parchment-action-caption";

  const roadSelectionRing = document.createElement("div");
  roadSelectionRing.className = "parchment-action-ring";
  roadSelectionRing.setAttribute("role", "toolbar");
  roadSelectionRing.setAttribute("aria-label", "Selected road actions");

  const roadEditBtn = createActionCircleButton(
    ACTION_GLYPHS.redraw,
    "Edit or re-generate road style",
    "Edit road prompt / sketch & re-generate",
    "primary",
  );
  roadEditBtn.dataset["roadAction"] = "edit";

  const roadDeleteBtn = createActionCircleButton(
    ACTION_GLYPHS.erase,
    "Delete road",
    "Delete road from parchment (Delete)",
    "danger",
  );
  roadDeleteBtn.dataset["roadAction"] = "delete";

  roadSelectionRing.append(roadEditBtn, roadDeleteBtn);
  roadSelectionDock.append(roadSelectionCaption, roadSelectionRing);
  roadSelectionDock.addEventListener("pointerdown", (ev) => ev.stopPropagation());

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
    "Adjust placement",
    "Adjust placement — drag to move or resize",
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

  const npcLoopPopoverBtn = createActionCircleButton(
    ACTION_GLYPHS.loop,
    "Inspect or edit NPC loop",
    "Inspect / recompile Gemini behavior loop",
    "default",
  );
  npcLoopPopoverBtn.dataset["action"] = "npc-loop";

  // Dedicated Circular Ink Buttons on Main Castle (Upgrade Town -> City & Open Folk Roster)
  const castleUpgradeBtn = createInkIconCircleButton(
    "action-city-upgrade",
    "Upgrade Town to City",
    "Upgrade Town → City scale",
    "primary",
    24,
  );
  castleUpgradeBtn.dataset["action"] = "castle-upgrade";
  castleUpgradeBtn.hidden = true;

  const castleRosterBtn = createInkIconCircleButton(
    "tool-npc",
    "Open Settlement Folk Roster",
    "Settlement Folk — locate, inspect & recruit NPCs",
    "primary",
    24,
  );
  castleRosterBtn.dataset["action"] = "castle-roster";
  castleRosterBtn.hidden = true;

  // Recruit NPC button shown on every housing-providing building in new towns without a Main Building
  const buildingRecruitNpcBtn = createInkIconCircleButton(
    "tool-npc",
    "Create NPC for this town",
    "Create NPC for this town",
    "primary",
    24,
  );
  buildingRecruitNpcBtn.dataset["action"] = "building-recruit-npc";
  buildingRecruitNpcBtn.hidden = true;

  // Compact Building Inspection toggle button on structures (minimal & game-like)
  const buildingInspectBtn = createInkIconCircleButton(
    "action-inspect",
    "Inspect building",
    "Inspect building purpose & folk who live/work/use it",
    "default",
    22,
  );
  buildingInspectBtn.dataset["action"] = "building-inspect";
  buildingInspectBtn.hidden = true;

  const itemRenameBtn = createInkIconCircleButton(
    "action-rename",
    "Rename",
    "Rename this structure or NPC",
    "default",
    22,
  );
  itemRenameBtn.dataset["action"] = "rename";

  const removeBtn = createActionCircleButton(
    ACTION_GLYPHS.erase,
    "Erase object",
    "Erase from parchment (Delete)",
    "danger",
  );
  removeBtn.dataset["action"] = "erase";

  actionRing.append(
    castleUpgradeBtn,
    castleRosterBtn,
    buildingRecruitNpcBtn,
    buildingInspectBtn,
    npcPlayPauseBtn,
    npcLoopPopoverBtn,
    itemRenameBtn,
    redrawBtn,
    adjustBtn,
    removeBtn,
  );

  const createInlineRenameForm = (
    placeholder: string,
    ariaLabel: string,
    options?: { secondaryPlaceholder?: string; secondaryAriaLabel?: string },
  ): {
    form: HTMLFormElement;
    input: HTMLInputElement;
    primaryLabel: HTMLSpanElement;
    secondaryRow: HTMLDivElement | null;
    secondaryInput: HTMLInputElement | null;
    cancelBtn: HTMLButtonElement;
  } => {
    const form = document.createElement("form");
    form.className = "parchment-inline-rename-form";
    form.hidden = true;
    form.addEventListener("pointerdown", (ev) => ev.stopPropagation());
    form.addEventListener("click", (ev) => ev.stopPropagation());

    const fields = document.createElement("div");
    fields.className = "parchment-inline-rename-fields";

    const primaryRow = document.createElement("div");
    primaryRow.className = "parchment-inline-rename-row";
    const primaryLabel = document.createElement("span");
    primaryLabel.className = "parchment-inline-rename-label";
    primaryLabel.hidden = true;

    const input = document.createElement("input");
    input.type = "text";
    input.className = "parchment-inline-rename-input";
    input.placeholder = placeholder;
    input.maxLength = 34;
    input.setAttribute("aria-label", ariaLabel);
    input.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape") {
        ev.preventDefault();
        ev.stopPropagation();
        form.hidden = true;
      }
    });
    primaryRow.append(primaryLabel, input);
    fields.appendChild(primaryRow);

    let secondaryRow: HTMLDivElement | null = null;
    let secondaryInput: HTMLInputElement | null = null;
    if (options?.secondaryPlaceholder) {
      secondaryRow = document.createElement("div");
      secondaryRow.className = "parchment-inline-rename-row";
      secondaryRow.hidden = true;

      const secLabel = document.createElement("span");
      secLabel.className = "parchment-inline-rename-label";
      secLabel.textContent = "Town";

      secondaryInput = document.createElement("input");
      secondaryInput.type = "text";
      secondaryInput.className = "parchment-inline-rename-input";
      secondaryInput.placeholder = options.secondaryPlaceholder;
      secondaryInput.maxLength = 32;
      secondaryInput.setAttribute(
        "aria-label",
        options.secondaryAriaLabel ?? "Rename town",
      );
      secondaryInput.addEventListener("keydown", (ev) => {
        if (ev.key === "Escape") {
          ev.preventDefault();
          ev.stopPropagation();
          form.hidden = true;
        }
      });
      secondaryRow.append(secLabel, secondaryInput);
      fields.appendChild(secondaryRow);
    }

    const actions = document.createElement("div");
    actions.className = "parchment-inline-rename-actions";

    const saveBtn = createActionCircleButton(
      ACTION_GLYPHS.confirm,
      "Save name",
      "Save new name (Enter)",
      "confirm",
    );
    saveBtn.type = "submit";
    saveBtn.classList.add("parchment-circle-btn--sm");

    const cancelBtn = createActionCircleButton(
      ACTION_GLYPHS.cancel,
      "Cancel rename",
      "Cancel",
      "danger",
    );
    cancelBtn.classList.add("parchment-circle-btn--sm");

    actions.append(saveBtn, cancelBtn);
    form.append(fields, actions);
    return { form, input, primaryLabel, secondaryRow, secondaryInput, cancelBtn };
  };

  const itemRenameUi = createInlineRenameForm(
    "Enter new name…",
    "Rename selected object",
    {
      secondaryPlaceholder: "Town name…",
      secondaryAriaLabel: "Rename town",
    },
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

  const npcLoopModeBtn = document.createElement("button");
  npcLoopModeBtn.type = "button";
  npcLoopModeBtn.className = "parchment-ladder-mode-btn";
  setInkTooltip(npcLoopModeBtn, "Cycle loop mode (Repeat / Ping-Pong / Once)", "bottom");

  npcSheetControlsBar.append(npcSheetPlayBtn, npcLoopModeBtn);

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

  // --- Gradium NPC Voice & Text-to-Speech Controls ---
  const npcVoiceBox = document.createElement("div");
  npcVoiceBox.className = "parchment-npc-voice-box";
  npcVoiceBox.addEventListener("pointerdown", (ev) => ev.stopPropagation());

  const NPC_VOICE_NONE_VALUE = "__none__";

  const populateNpcVoiceSelectOptions = (
    voices: ReadonlyArray<GradiumVoiceOption>,
  ): void => {
    npcVoiceSelect.replaceChildren();
    const noneOpt = document.createElement("option");
    noneOpt.value = NPC_VOICE_NONE_VALUE;
    noneOpt.textContent = "No Voice (Gradium Off)";
    npcVoiceSelect.appendChild(noneOpt);
    for (const v of voices) {
      const opt = document.createElement("option");
      opt.value = v.id;
      opt.textContent = `${v.name} · ${v.archetype}`;
      npcVoiceSelect.appendChild(opt);
    }
  };

  const npcVoiceHeaderRow = document.createElement("div");
  npcVoiceHeaderRow.className = "parchment-npc-voice-row";
  const npcVoiceLabel = document.createElement("span");
  npcVoiceLabel.className = "parchment-npc-voice-label";
  npcVoiceLabel.textContent = "Voice";
  const npcVoiceSelect = document.createElement("select");
  npcVoiceSelect.className = "parchment-npc-voice-select";
  npcVoiceSelect.setAttribute("aria-label", "Select NPC Gradium voice");
  populateNpcVoiceSelectOptions(DEFAULT_MEDIEVAL_VOICES_FALLBACK);
  const npcVoiceSampleBtn = document.createElement("button");
  npcVoiceSampleBtn.type = "button";
  npcVoiceSampleBtn.className = "parchment-rung-btn parchment-voice-sample-btn";
  npcVoiceSampleBtn.textContent = "♪";
  npcVoiceSampleBtn.setAttribute("aria-label", "Preview NPC voice");
  setInkTooltip(npcVoiceSampleBtn, "Hear this NPC's voice greeting (Gradium TTS)", "top");
  const npcVoiceClearBtn = document.createElement("button");
  npcVoiceClearBtn.type = "button";
  npcVoiceClearBtn.className = "parchment-rung-btn parchment-voice-clear-btn";
  npcVoiceClearBtn.textContent = "×";
  npcVoiceClearBtn.setAttribute("aria-label", "Remove Gradium voice from this NPC");
  setInkTooltip(npcVoiceClearBtn, "Remove Gradium voice from this NPC (silent)", "top");
  npcVoiceHeaderRow.append(
    npcVoiceLabel,
    npcVoiceSelect,
    npcVoiceSampleBtn,
    npcVoiceClearBtn,
  );

  const npcTtsForm = document.createElement("form");
  npcTtsForm.className = "parchment-npc-tts-row";
  npcTtsForm.addEventListener("pointerdown", (ev) => ev.stopPropagation());
  const npcTtsInput = document.createElement("input");
  npcTtsInput.type = "text";
  npcTtsInput.className = "parchment-step-text-input parchment-npc-tts-input";
  npcTtsInput.placeholder = "Type line for NPC to speak (Gradium)…";
  npcTtsInput.maxLength = 160;
  npcTtsInput.setAttribute("aria-label", "Custom text-to-speech line for this NPC");
  const npcTtsSubmitBtn = document.createElement("button");
  npcTtsSubmitBtn.type = "submit";
  npcTtsSubmitBtn.className = "parchment-prompt-submit parchment-npc-tts-btn";
  npcTtsSubmitBtn.textContent = "Speak";
  setInkTooltip(npcTtsSubmitBtn, "Generate & speak this text aloud with Gradium TTS", "top");
  npcTtsForm.append(npcTtsInput, npcTtsSubmitBtn);

  npcVoiceBox.append(npcVoiceHeaderRow, npcTtsForm);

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
    npcVoiceBox,
    npcRedraftDetails,
  );

  actionDock.append(actionCaption, actionRing, itemRenameUi.form, occupantsRow);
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

  // --- Whole-Town Selection Dock (shown when clicking a town at zoom-out overview LOD) ---
  const townActionDock = document.createElement("div");
  townActionDock.id = "parchment-town-selection-dock";
  townActionDock.className = "parchment-realm-dock parchment-town-dock";
  townActionDock.hidden = true;
  townActionDock.addEventListener("pointerdown", (ev) => ev.stopPropagation());

  const townDockTitle = document.createElement("div");
  townDockTitle.className = "parchment-realm-dock-title";
  const townDockMeta = document.createElement("div");
  townDockMeta.className = "parchment-realm-dock-meta";
  const townDockRing = document.createElement("div");
  townDockRing.className = "parchment-action-ring parchment-realm-dock-ring";

  const townDockUpgradeBtn = createInkIconCircleButton(
    "action-city-upgrade",
    "Upgrade Town / Realm",
    "Upgrade town size or realm stage",
    "primary",
    22,
  );
  townDockUpgradeBtn.dataset["realmAction"] = "town-upgrade";

  const townDockZoomBtn = createInkIconCircleButton(
    "action-locate",
    "Zoom into Town",
    "Zoom into this town to inspect buildings & folk",
    "default",
    20,
  );
  townDockZoomBtn.dataset["realmAction"] = "town-zoom-in";

  const townDockMoveBtn = createActionCircleButton(
    ACTION_GLYPHS.adjust,
    "Adjust Town Position",
    "Adjust town position — drag to move town & everything inside",
    "default",
  );
  townDockMoveBtn.classList.add("parchment-circle-btn--sm");
  townDockMoveBtn.dataset["realmAction"] = "town-move";

  const townDockRenameBtn = createInkIconCircleButton(
    "action-rename",
    "Rename Town",
    "Rename this town",
    "default",
    20,
  );
  townDockRenameBtn.dataset["realmAction"] = "town-rename";

  const townDockDeleteBtn = createActionCircleButton(
    ACTION_GLYPHS.erase,
    "Delete Town",
    "Delete this town and everything inside it",
    "danger",
  );
  townDockDeleteBtn.classList.add("parchment-circle-btn--sm");
  townDockDeleteBtn.dataset["realmAction"] = "town-delete";

  const townDockCloseBtn = createActionCircleButton(
    ACTION_GLYPHS.cancel,
    "Close town selection",
    "Close",
    "default",
  );
  townDockCloseBtn.classList.add("parchment-circle-btn--sm");
  townDockCloseBtn.dataset["realmAction"] = "town-close";

  const townRenameUi = createInlineRenameForm("Rename town…", "Rename selected town");

  townDockRing.append(
    townDockUpgradeBtn,
    townDockMoveBtn,
    townDockRenameBtn,
    townDockZoomBtn,
    townDockDeleteBtn,
    townDockCloseBtn,
  );
  townActionDock.append(townDockTitle, townDockMeta, townDockRing, townRenameUi.form);

  // --- Clickable Continent Selection Dock (active main continent for continent/world upgrades) ---
  const continentActionDock = document.createElement("div");
  continentActionDock.id = "parchment-continent-selection-dock";
  continentActionDock.className = "parchment-realm-dock parchment-continent-dock";
  continentActionDock.hidden = true;
  continentActionDock.addEventListener("pointerdown", (ev) => ev.stopPropagation());

  const continentDockTitle = document.createElement("div");
  continentDockTitle.className = "parchment-realm-dock-title";
  const continentDockMeta = document.createElement("div");
  continentDockMeta.className = "parchment-realm-dock-meta";
  const continentDockRing = document.createElement("div");
  continentDockRing.className = "parchment-action-ring parchment-realm-dock-ring";

  const continentDockUpgradeBtn = createInkIconCircleButton(
    "action-city-upgrade",
    "Upgrade Realm Atlas",
    "Expand the Grand Atlas or Master's Oak Table cap",
    "primary",
    22,
  );
  continentDockUpgradeBtn.dataset["realmAction"] = "continent-upgrade";

  const continentDockRenameBtn = createInkIconCircleButton(
    "action-rename",
    "Rename Continent",
    "Rename this continent",
    "default",
    20,
  );
  continentDockRenameBtn.dataset["realmAction"] = "continent-rename";

  const continentDockMoveBtn = createActionCircleButton(
    ACTION_GLYPHS.adjust,
    "Adjust Continent Position",
    "Adjust continent position — drag to move continent & everything inside",
    "default",
  );
  continentDockMoveBtn.classList.add("parchment-circle-btn--sm");
  continentDockMoveBtn.dataset["realmAction"] = "continent-move";

  const continentDockZoomBtn = createInkIconCircleButton(
    "action-locate",
    "Focus Continent",
    "Center camera on this continent",
    "default",
    20,
  );
  continentDockZoomBtn.dataset["realmAction"] = "continent-zoom";

  const continentDockDeleteBtn = createActionCircleButton(
    ACTION_GLYPHS.erase,
    "Delete Continent",
    "Delete this continent and everything inside it",
    "danger",
  );
  continentDockDeleteBtn.classList.add("parchment-circle-btn--sm");
  continentDockDeleteBtn.dataset["realmAction"] = "continent-delete";

  const continentDockCloseBtn = createActionCircleButton(
    ACTION_GLYPHS.cancel,
    "Close continent selection",
    "Close",
    "default",
  );
  continentDockCloseBtn.classList.add("parchment-circle-btn--sm");
  continentDockCloseBtn.dataset["realmAction"] = "continent-close";

  const continentRenameUi = createInlineRenameForm("Rename continent…", "Rename selected continent");

  continentDockRing.append(
    continentDockUpgradeBtn,
    continentDockMoveBtn,
    continentDockRenameBtn,
    continentDockZoomBtn,
    continentDockDeleteBtn,
    continentDockCloseBtn,
  );
  continentActionDock.append(
    continentDockTitle,
    continentDockMeta,
    continentDockRing,
    continentRenameUi.form,
  );

  // --- Unified Screen-Space Delete / Erase Confirmation Dialog (with optional 5-minute skip) ---
  const deleteConfirmOverlay = document.createElement("div");
  deleteConfirmOverlay.id = "parchment-delete-confirm-overlay";
  deleteConfirmOverlay.className = "parchment-delete-confirm-backdrop";
  deleteConfirmOverlay.hidden = true;

  const deleteConfirmCard = document.createElement("div");
  deleteConfirmCard.id = "parchment-delete-confirm-card";
  deleteConfirmCard.className = "parchment-delete-confirm-card";
  deleteConfirmCard.setAttribute("role", "alertdialog");
  deleteConfirmCard.setAttribute("aria-modal", "true");
  deleteConfirmCard.setAttribute("aria-label", "Confirm deletion");
  deleteConfirmCard.addEventListener("pointerdown", (ev) => ev.stopPropagation());
  deleteConfirmCard.addEventListener("click", (ev) => ev.stopPropagation());

  const deleteConfirmTitle = document.createElement("div");
  deleteConfirmTitle.className = "parchment-delete-confirm-title";

  const deleteConfirmMessage = document.createElement("div");
  deleteConfirmMessage.className = "parchment-delete-confirm-message";

  const deleteConfirmSkipLabel = document.createElement("label");
  deleteConfirmSkipLabel.className = "parchment-delete-confirm-skip";
  const deleteConfirmSkipCheck = document.createElement("input");
  deleteConfirmSkipCheck.type = "checkbox";
  deleteConfirmSkipCheck.className = "parchment-delete-confirm-checkbox";
  const deleteConfirmSkipText = document.createElement("span");
  deleteConfirmSkipText.textContent = "Don't ask again for 5 minutes";
  deleteConfirmSkipLabel.append(deleteConfirmSkipCheck, deleteConfirmSkipText);

  const deleteConfirmBtns = document.createElement("div");
  deleteConfirmBtns.className = "parchment-delete-confirm-actions";

  const deleteConfirmOkBtn = document.createElement("button");
  deleteConfirmOkBtn.type = "button";
  deleteConfirmOkBtn.className = "parchment-continent-delete-confirm-btn";
  deleteConfirmOkBtn.dataset["deleteAction"] = "confirm";
  deleteConfirmOkBtn.textContent = "Delete";

  const deleteConfirmCancelBtn = document.createElement("button");
  deleteConfirmCancelBtn.type = "button";
  deleteConfirmCancelBtn.className = "parchment-continent-delete-cancel-btn";
  deleteConfirmCancelBtn.dataset["deleteAction"] = "cancel";
  deleteConfirmCancelBtn.textContent = "Cancel";

  deleteConfirmBtns.append(deleteConfirmOkBtn, deleteConfirmCancelBtn);
  deleteConfirmCard.append(
    deleteConfirmTitle,
    deleteConfirmMessage,
    deleteConfirmSkipLabel,
    deleteConfirmBtns,
  );
  deleteConfirmOverlay.appendChild(deleteConfirmCard);

  // --- Inline Confirm Card for Founding a New Level-1 Town in Wilderness ---
  const townFoundCard = document.createElement("form");
  townFoundCard.id = "parchment-town-found-card";
  townFoundCard.className = "parchment-realm-confirm-card";
  townFoundCard.hidden = true;
  townFoundCard.addEventListener("pointerdown", (ev) => ev.stopPropagation());

  const townFoundHeading = document.createElement("div");
  townFoundHeading.className = "parchment-realm-confirm-title";
  townFoundHeading.textContent = "Found New Level-1 Town";

  const townFoundInput = document.createElement("input");
  townFoundInput.type = "text";
  townFoundInput.className = "parchment-region-text-input";
  townFoundInput.placeholder = "Town name (e.g. Eastbrook)...";
  townFoundInput.setAttribute("aria-label", "New town name");

  const townFoundCostRow = document.createElement("div");
  townFoundCostRow.className = "parchment-realm-confirm-costs";

  const townFoundBtns = document.createElement("div");
  townFoundBtns.className = "parchment-realm-confirm-btns";
  const townFoundConfirmBtn = createActionCircleButton(
    ACTION_GLYPHS.confirm,
    "Confirm founding town",
    "Found Town here (Enter)",
    "confirm",
  );
  townFoundConfirmBtn.type = "submit";
  const townFoundCancelBtn = createActionCircleButton(
    ACTION_GLYPHS.cancel,
    "Cancel founding town",
    "Cancel (Esc)",
    "danger",
  );
  townFoundBtns.append(townFoundConfirmBtn, townFoundCancelBtn);
  townFoundCard.append(townFoundHeading, townFoundInput, townFoundCostRow, townFoundBtns);

  // --- Inline Confirm Card for Charting a Closed-Loop Continent ---
  const continentConfirmCard = document.createElement("form");
  continentConfirmCard.id = "parchment-continent-confirm-card";
  continentConfirmCard.className = "parchment-realm-confirm-card";
  continentConfirmCard.hidden = true;
  continentConfirmCard.addEventListener("pointerdown", (ev) => ev.stopPropagation());

  const continentConfirmHeading = document.createElement("div");
  continentConfirmHeading.className = "parchment-realm-confirm-title";
  continentConfirmHeading.textContent = "Chart New Continent";

  const continentConfirmInput = document.createElement("input");
  continentConfirmInput.type = "text";
  continentConfirmInput.className = "parchment-region-text-input";
  continentConfirmInput.placeholder = "Continent name (e.g. Valoria)...";
  continentConfirmInput.setAttribute("aria-label", "New continent name");

  const continentConfirmCostRow = document.createElement("div");
  continentConfirmCostRow.className = "parchment-realm-confirm-costs";

  const continentConfirmBtns = document.createElement("div");
  continentConfirmBtns.className = "parchment-realm-confirm-btns";
  const continentConfirmSubmitBtn = createActionCircleButton(
    ACTION_GLYPHS.confirm,
    "Confirm continent",
    "Chart Continent (Enter)",
    "confirm",
  );
  continentConfirmSubmitBtn.type = "submit";
  const continentConfirmCancelBtn = createActionCircleButton(
    ACTION_GLYPHS.cancel,
    "Cancel continent",
    "Cancel (Esc)",
    "danger",
  );
  continentConfirmBtns.append(continentConfirmSubmitBtn, continentConfirmCancelBtn);
  continentConfirmCard.append(
    continentConfirmHeading,
    continentConfirmInput,
    continentConfirmCostRow,
    continentConfirmBtns,
  );

  // All map-bound overlays live inside `worldOverlayPlane` so they stay anchored to parchment coordinates
  // and pan/scale naturally with the map; only flying ledger tokens & the active ink pen stay in screen space.
  const npcSpeechLayer = document.createElement("div");
  npcSpeechLayer.id = "parchment-npc-speech-layer";
  npcSpeechLayer.className = "parchment-npc-speech-layer";
  npcSpeechLayer.setAttribute("aria-hidden", "true");

  worldOverlayPlane.append(
    roadPreviewSvg,
    npcBadgesLayer,
    npcStatusLayer,
    npcSpeechLayer,
    locateBeacon,
    rewardPopupsLayer,
    regionMarquee,
    activeGenFrame,
    regionWarning,
    regionModeRing,
    regionControlsBar,
    roadControlsBar,
    roadSelectionDock,
    previewConfirmCard,
    selectionBox,
  );
  // Mount whole-town, continent, and founding confirm overlays in screen space (`selectionLayer`)
  // so they always stay crisp, 1:1 readable, and effortless to click even at full World-Map zoom-out!
  selectionLayer.append(
    worldOverlayPlane,
    townActionDock,
    continentActionDock,
    townFoundCard,
    continentConfirmCard,
    inkProgressHud,
    deleteConfirmOverlay,
    resourceFlyLayer,
  );

  // --- Stationary Compact Settlement Folk Roster Sheet (opened via Main Castle's circular Folk button) ---
  const castleSheet = document.createElement("aside");
  castleSheet.id = "parchment-castle-sheet";
  castleSheet.className = "parchment-npc-inspector parchment-npc-sheet parchment-castle-sheet";
  castleSheet.setAttribute("role", "dialog");
  castleSheet.setAttribute("aria-label", "Settlement Folk roster");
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
  castleTitleEl.className = "parchment-npc-step-text parchment-title-with-icon";
  const castleSubtitleEl = document.createElement("span");
  castleSubtitleEl.className = "parchment-npc-trait-badge";
  castleTitleGroup.append(castleTitleEl, castleSubtitleEl);

  const castleRecruitNpcBtn = createInkIconCircleButton(
    "tool-npc",
    "Recruit new townsfolk",
    "Recruit new townsfolk or crown your Ruler",
    "primary",
    20,
  );
  castleRecruitNpcBtn.classList.add("parchment-circle-btn--sm");
  castleRecruitNpcBtn.dataset["castleAction"] = "recruit-npc";

  const castleCloseBtn = document.createElement("button");
  castleCloseBtn.type = "button";
  castleCloseBtn.className = "parchment-prompt-cancel";
  castleCloseBtn.textContent = "×";
  castleCloseBtn.setAttribute("aria-label", "Close Settlement Folk roster");
  castleHead.append(castleThumb, castleTitleGroup, castleRecruitNpcBtn, castleCloseBtn);

  const castleNpcList = document.createElement("div");
  castleNpcList.className = "parchment-castle-npc-list";
  castleSheet.append(castleHead, castleNpcList);

  // --- Compact Lightweight Building Inspection Slip (used minimally when clicking Inspect circle) ---
  const buildingInspector = document.createElement("aside");
  buildingInspector.id = "parchment-building-sheet";
  buildingInspector.className = "parchment-npc-inspector parchment-npc-sheet parchment-building-sheet";
  buildingInspector.setAttribute("role", "dialog");
  buildingInspector.setAttribute("aria-label", "Building inspection slip");
  buildingInspector.hidden = true;

  const buildingHead = document.createElement("div");
  buildingHead.className = "parchment-ladder-head";
  const buildingThumb = document.createElement("img");
  buildingThumb.className = "parchment-sheet-portrait";
  buildingThumb.alt = "";
  buildingThumb.draggable = false;

  const buildingTitleGroup = document.createElement("div");
  buildingTitleGroup.className = "parchment-ladder-title-group";
  const buildingTitleEl = document.createElement("div");
  buildingTitleEl.className = "parchment-npc-step-text parchment-title-with-icon";
  const buildingSubtitleEl = document.createElement("span");
  buildingSubtitleEl.className = "parchment-npc-trait-badge";
  buildingTitleGroup.append(buildingTitleEl, buildingSubtitleEl);

  const buildingInspectorRecruitBtn = createInkIconCircleButton(
    "tool-npc",
    "Create NPC for this town",
    "Create NPC for this town",
    "primary",
    20,
  );
  buildingInspectorRecruitBtn.classList.add("parchment-circle-btn--sm");
  buildingInspectorRecruitBtn.dataset["buildingAction"] = "recruit-npc";
  buildingInspectorRecruitBtn.hidden = true;

  const buildingCloseBtn = document.createElement("button");
  buildingCloseBtn.type = "button";
  buildingCloseBtn.className = "parchment-prompt-cancel";
  buildingCloseBtn.textContent = "×";
  buildingCloseBtn.setAttribute("aria-label", "Close building inspection");
  buildingHead.append(
    buildingThumb,
    buildingTitleGroup,
    buildingInspectorRecruitBtn,
    buildingCloseBtn,
  );

  const buildingEconomyEl = document.createElement("div");
  buildingEconomyEl.className = "parchment-building-economy";

  const buildingSummaryEl = document.createElement("div");
  buildingSummaryEl.className = "parchment-building-summary";

  const buildingFolkSection = document.createElement("div");
  buildingFolkSection.className = "parchment-building-folk-section";
  const buildingFolkHeading = document.createElement("div");
  buildingFolkHeading.className = "parchment-castle-section-title";
  buildingFolkHeading.textContent = "Living & Working Here";
  const buildingFolkList = document.createElement("div");
  buildingFolkList.className = "parchment-building-folk-list";
  buildingFolkSection.append(buildingFolkHeading, buildingFolkList);

  buildingInspector.append(
    buildingHead,
    buildingEconomyEl,
    buildingSummaryEl,
    buildingFolkSection,
  );
  buildingInspector.addEventListener("pointerdown", (ev) => ev.stopPropagation());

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

  // --- Top-Left Background-Free Royal Quest List directly beneath the Resource Bar ---
  const questPanel = document.createElement("aside");
  questPanel.id = "parchment-quest-list";
  questPanel.className = "parchment-quest-list";
  questPanel.setAttribute("role", "region");
  questPanel.setAttribute("aria-label", "Royal Quests");

  const questHeader = document.createElement("div");
  questHeader.className = "parchment-quest-header parchment-title-with-icon";
  setElementWithInkIcon(questHeader, "badge-star", "Royal Quests", 14);

  const questItemsList = document.createElement("ol");
  questItemsList.className = "parchment-quest-items";

  const makeQuestItemRow = (
    questId: string,
    title: string,
    hint: string,
    iconId?: InkIconId,
  ): {
    item: HTMLLIElement;
    check: HTMLSpanElement;
    titleEl: HTMLDivElement;
    hintEl: HTMLDivElement;
    body: HTMLDivElement;
  } => {
    const item = document.createElement("li");
    item.className = "parchment-quest-item";
    item.dataset["questId"] = questId;
    const row = document.createElement("div");
    row.className = "parchment-quest-row";
    const check = document.createElement("span");
    check.className = "parchment-quest-check";
    check.setAttribute("aria-hidden", "true");
    const body = document.createElement("div");
    body.className = "parchment-quest-body";
    const titleEl = document.createElement("div");
    titleEl.className = iconId
      ? "parchment-quest-title parchment-title-with-icon"
      : "parchment-quest-title";
    if (iconId) {
      setElementWithInkIcon(titleEl, iconId, title, 13);
    } else {
      titleEl.textContent = title;
    }
    const hintEl = document.createElement("div");
    hintEl.className = "parchment-quest-hint";
    hintEl.textContent = hint;
    body.append(titleEl, hintEl);
    row.append(check, body);
    item.appendChild(row);
    return { item, check, titleEl, hintEl, body };
  };

  const appendQuestRewardChips = (
    body: HTMLElement,
    reward: Readonly<ResourceBundle>,
  ): void => {
    const row = document.createElement("div");
    row.className = "parchment-quest-rewards";
    const label = document.createElement("span");
    label.className = "parchment-quest-reward-label";
    label.textContent = "Reward";
    row.appendChild(label);
    if (reward.ink > 0) {
      row.appendChild(createResourceChip("res-ink", `+${reward.ink}`, "gain"));
    }
    if (reward.coins > 0) {
      row.appendChild(createResourceChip("res-coins", `+${reward.coins}`, "gain"));
    }
    if (reward.supplies > 0) {
      row.appendChild(createResourceChip("res-supplies", `+${reward.supplies}`, "gain"));
    }
    body.appendChild(row);
  };

  // Chapter I: Camera & Map Navigation Controls
  const questPanRow = makeQuestItemRow(
    "pan-map",
    "Pan the Map",
    "Hold right-click and drag to explore",
  );
  appendQuestRewardChips(questPanRow.body, QUEST_PAN_REWARD);

  const questZoomRow = makeQuestItemRow(
    "zoom-map",
    "Zoom In & Out",
    "Scroll the mouse wheel to discover the borders",
  );
  appendQuestRewardChips(questZoomRow.body, QUEST_ZOOM_REWARD);

  // Chapter II: Founding Quests (Main Castle -> Name Your Town -> Ruler with rewards)
  const questCastleRow = makeQuestItemRow(
    "build-castle",
    "Build the Main Castle",
    "Drag on the parchment with the ink pen",
    "badge-star",
  );
  appendQuestRewardChips(questCastleRow.body, QUEST_CASTLE_REWARD);

  const QUEST_TOWN_NAME_REWARD: Readonly<ResourceBundle> = {
    ink: 4,
    coins: 8,
    supplies: 4,
  };
  const questTownNameRow = makeQuestItemRow(
    "name-town",
    "Name Your Town",
    "Select your Main Castle and click the Rename quill",
    "action-rename",
  );
  appendQuestRewardChips(questTownNameRow.body, QUEST_TOWN_NAME_REWARD);
  const questTownNameActionBtn = document.createElement("button");
  questTownNameActionBtn.type = "button";
  questTownNameActionBtn.className = "parchment-quest-action-btn";
  questTownNameActionBtn.dataset["questAction"] = "name-town";
  questTownNameActionBtn.textContent = "Name Town";
  questTownNameActionBtn.hidden = true;
  questTownNameRow.body.append(questTownNameActionBtn);

  const questRulerRow = makeQuestItemRow(
    "create-ruler",
    "Create a Ruler (King / Queen)",
    "Click Crown Ruler or select your Castle",
    "badge-crown",
  );
  appendQuestRewardChips(questRulerRow.body, QUEST_RULER_REWARD);
  const quest2ActionBtn = document.createElement("button");
  quest2ActionBtn.type = "button";
  quest2ActionBtn.className = "parchment-quest-action-btn";
  quest2ActionBtn.dataset["questAction"] = "create-ruler";
  quest2ActionBtn.textContent = "Crown Ruler";
  quest2ActionBtn.hidden = true;
  questRulerRow.body.append(quest2ActionBtn);

  // Chapter III: Must-Know Post-Object Controls
  const questInspectRow = makeQuestItemRow(
    "inspect-object",
    "Inspect Castle or Ruler",
    "Select an object with the pointer tool",
    "action-inspect",
  );
  const questPenModesRow = makeQuestItemRow(
    "pen-modes",
    "Switch Ink Pen Modes",
    "Click the ink pen for Structure, Road & Nature",
    "pen-road",
  );
  const questCraftRow = makeQuestItemRow(
    "road-or-redraw",
    "Lay a Road or Redraw",
    "Trace a Road path or click Redraw on a building",
  );
  const QUEST_MASTERY_REWARD: Readonly<ResourceBundle> = {
    ink: 10,
    coins: 15,
    supplies: 8,
  };
  const quest3RewardRow = document.createElement("div");
  quest3RewardRow.className = "parchment-quest-rewards";
  const quest3RewardLabel = document.createElement("span");
  quest3RewardLabel.className = "parchment-quest-reward-label";
  quest3RewardLabel.textContent = "Reward";
  quest3RewardRow.append(
    quest3RewardLabel,
    createResourceChip("res-ink", `+${QUEST_MASTERY_REWARD.ink}`, "gain"),
    createResourceChip("res-coins", `+${QUEST_MASTERY_REWARD.coins}`, "gain"),
    createResourceChip("res-supplies", `+${QUEST_MASTERY_REWARD.supplies}`, "gain"),
  );
  questCraftRow.body.appendChild(quest3RewardRow);

  // Chapter IV: Wilderness Expansion Quests (unlocked after the 5x map expansion)
  const questWildNatureRow = makeQuestItemRow(
    "wild-nature",
    "Shape the Wilderness",
    "Use the Nature pen to place a forest, lake, or mountain outside town",
    "pen-nature",
  );
  const questWildRoadRow = makeQuestItemRow(
    "wild-road",
    "Connect the Wilds",
    "Trace a Road extending beyond town borders into wilderness",
    "pen-road",
  );
  const questWildTownRow = makeQuestItemRow(
    "wild-town",
    "Found a New Town",
    "Use the Town pen in open wilderness with level-2 clearance",
    "pen-town",
  );
  const QUEST_WILDERNESS_REWARD: Readonly<ResourceBundle> = {
    ink: 35,
    coins: 60,
    supplies: 25,
  };
  appendQuestRewardChips(questWildTownRow.body, QUEST_WILDERNESS_REWARD);

  // Chapter V: Capital Ascendance, Continents & Grand Atlas Quests
  const questChartContinentRow = makeQuestItemRow(
    "chart-continent",
    "Ascend Capital & Chart Continent",
    "Upgrade your Capital 4× and trace a closed-loop Continent",
    "pen-continent",
  );
  const questWoodenTableRow = makeQuestItemRow(
    "wooden-table",
    "Unfold Atlas to Oak Table",
    "Reveal folded parchment edges, then unlock the Wooden Table cap",
    "action-city-upgrade",
  );
  const QUEST_EMPIRE_REWARD: Readonly<ResourceBundle> = {
    ink: 80,
    coins: 140,
    supplies: 60,
  };
  appendQuestRewardChips(questWoodenTableRow.body, QUEST_EMPIRE_REWARD);

  // Quick Demo streamlined wilderness milestone row
  const questDemoWildernessRow = makeQuestItemRow(
    "demo-wilderness",
    "Expand to 5× Wilderness",
    "Select your Main Castle and click Upgrade",
    "pen-town",
  );
  const QUEST_DEMO_WILDERNESS_REWARD: Readonly<ResourceBundle> = {
    ink: 25,
    coins: 35,
    supplies: 15,
  };
  appendQuestRewardChips(questDemoWildernessRow.body, QUEST_DEMO_WILDERNESS_REWARD);

  questItemsList.append(
    questPanRow.item,
    questZoomRow.item,
    questCastleRow.item,
    questTownNameRow.item,
    questRulerRow.item,
    questInspectRow.item,
    questPenModesRow.item,
    questCraftRow.item,
    questDemoWildernessRow.item,
    questWildNatureRow.item,
    questWildRoadRow.item,
    questWildTownRow.item,
    questChartContinentRow.item,
    questWoodenTableRow.item,
  );
  questPanel.append(questHeader, questItemsList);
  questPanel.addEventListener("pointerdown", (ev) => ev.stopPropagation());

  // Insert directly after #parchment-canvas so DOM order is:
  // canvas -> artLayer (isolated multiply group for silhouette cutout) -> selectionLayer -> resourceHud -> questPanel -> dockHost -> stationary npcInspector -> stationary castleSheet -> buildingInspector -> stationary catalogSheet -> fullscreen HUD -> dev panel.
  const canvas = stage.querySelector("#parchment-canvas");
  if (canvas?.nextSibling) {
    stage.insertBefore(artLayer, canvas.nextSibling);
    stage.insertBefore(selectionLayer, artLayer.nextSibling);
    stage.insertBefore(resourceHud, selectionLayer.nextSibling);
    stage.insertBefore(questPanel, resourceHud.nextSibling);
    stage.insertBefore(dockHost, questPanel.nextSibling);
    stage.insertBefore(npcInspector, dockHost.nextSibling);
    stage.insertBefore(castleSheet, npcInspector.nextSibling);
    stage.insertBefore(buildingInspector, castleSheet.nextSibling);
    stage.insertBefore(catalogSheet, buildingInspector.nextSibling);
    stage.insertBefore(cornerActions, catalogSheet.nextSibling);
  } else {
    stage.append(
      artLayer,
      selectionLayer,
      resourceHud,
      questPanel,
      dockHost,
      npcInspector,
      castleSheet,
      buildingInspector,
      catalogSheet,
      cornerActions,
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

  // Start with zero resources in Campaign (opening quests grant starting treasury),
  // boosted starter resources in Quick Demo, or full unlimited Sandbox mode.
  const progression: ProgressionState = createInitialProgressionState({
    resources: isQuickDemo
      ? { ...QUICK_DEMO_STARTING_RESOURCES }
      : { ink: 0, coins: 0, supplies: 0 },
    unlockedScales: isSandboxModeStart
      ? ["town", "city", "district", "region", "continent"]
      : [initialScale],
    sandboxMode: isSandboxModeStart,
  });
  const roads = new Map<string, ParchmentRoad>();
  let nextRoadIdCounter = 1;
  let activeScale: MapScale = isSandboxModeStart ? "continent" : initialScale;
  let activeTool: ParchmentToolMode = "draw";
  let activePenMode: InkPenMode = "structure";
  let penSubmenuOpen = false;
  let selectedId: string | null = null;
  let adjustingItemId: string | null = null;
  let deleteConfirmSkipUntilMs = 0;
  let pendingDeleteAction: (() => void) | undefined;
  let nextIdCounter = 1;
  let nextOrderCounter = 1;
  let statusResetTimer: number | undefined;
  let invalidMarqueeTimer: number | undefined;
  let locateResetTimer: number | undefined;
  let questDismissTimer: number | undefined;
  let questFadeSwapTimer: number | undefined;
  let castlePassiveTimerId: number | undefined;
  type QuestChapterId =
    | "camera"
    | "founding"
    | "mastery"
    | "wilderness"
    | "empire"
    | "hidden";
  let displayedQuestChapter: QuestChapterId = isSandboxModeStart
    ? "hidden"
    : isQuickDemo
      ? "founding"
      : "camera";
  let pendingQuestChapter: QuestChapterId | null = null;
  let questPanDone = isSandboxModeStart || isQuickDemo;
  let questPanRewardClaimed = isSandboxModeStart || isQuickDemo;
  let questZoomDone = isSandboxModeStart || isQuickDemo;
  let questZoomRewardClaimed = isSandboxModeStart || isQuickDemo;
  let questCastleRewardClaimed = isSandboxModeStart;
  let questTownNameDone = isSandboxModeStart || isQuickDemo;
  let questTownNameRewardClaimed = isSandboxModeStart || isQuickDemo;
  let quest2RewardClaimed = isSandboxModeStart;
  let activeRedrawItemId: string | undefined;
  let questInspectDone = isSandboxModeStart || isQuickDemo;
  let questPenModesDone = isSandboxModeStart || isQuickDemo;
  let questCraftDone = isSandboxModeStart;
  let quest3RewardClaimed = isSandboxModeStart;
  let questWildNatureDone = isSandboxModeStart;
  let questWildRoadDone = isSandboxModeStart;
  let questWildTownDone = isSandboxModeStart;
  let questWildRewardClaimed = isSandboxModeStart;
  let questContinentDone = isSandboxModeStart;
  let questTableDone = isSandboxModeStart;
  let questEmpireRewardClaimed = isSandboxModeStart;
  let lastQuestStage: FoundingStage = isSandboxModeStart ? "founded" : "need_main_building";

  // Multi-stage realm progression state (town size tiers -> 5x wilderness -> capital/continents -> folded -> wooden table).
  let realmState: RealmProgressionState = isSandboxModeStart
    ? createSandboxRealmState()
    : createInitialRealmState();
  let selectedTownId: string | null = null;
  let selectedContinentId: string | null = null;
  let adjustingTownId: string | null = null;
  let adjustingContinentId: string | null = null;
  let realmMoveDragState:
    | {
        kind: "town" | "continent";
        targetId: string;
        pointerId: number;
        lastClientX: number;
        lastClientY: number;
        townIds: string[];
        itemIds: string[];
        roadIds: string[];
        outsideTownIds: string[];
        moved: boolean;
      }
    | undefined;
  let townHoverPreview:
    | { centerX: number; centerY: number; check: NewTownPlacementCheck }
    | undefined;
  let pendingTownFound:
    | { centerX: number; centerY: number; check: NewTownPlacementCheck }
    | undefined;
  let pendingContinent:
    | { points: RoadPoint[]; centroid: { x: number; y: number } }
    | undefined;
  let continentTraceState:
    | {
        pointerId: number;
        points: RoadPoint[];
        nearClose: boolean;
      }
    | undefined;
  let locateTargetNpcId: string | null = null;
  let locatePulseStructureId: string | null = null;
  let castleHubOpenItemId: string | null = null;
  let buildingInspectOpenItemId: string | null = null;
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
  let cachedStageLeft = 0;
  let cachedStageTop = 0;
  let cachedStageWidth = 0;
  let cachedStageHeight = 0;
  let lastSelectionBoxW = -1;
  let lastSelectionBoxH = -1;
  let panSyncRafId: number | undefined;
  let landmarksCache: ParchmentLandmark[] = [];
  let landmarksDirty = true;
  let lastNpcPlayGlyph: "play" | "pause" | undefined;
  let lastGlobalPlayGlyph: "play" | "pause" | undefined;

  let roadTraceState:
    | {
        pointerId: number;
        points: RoadPoint[];
        snapTarget?:
          | {
              point: RoadPoint;
              kind: "existing-road" | "self-start" | "self-road";
            }
          | undefined;
        pauseTimer?: number | undefined;
      }
    | undefined;
  let pendingRoad:
    | {
        points: RoadPoint[];
        closed: boolean;
        generating: boolean;
        sketchOpen: boolean;
        editingRoadId?: string;
      }
    | undefined;
  let selectedRoadId: string | null = null;
  let roadDragState:
    | {
        roadId: string;
        pointerId: number;
        startClientX: number;
        startClientY: number;
        originPoints: RoadPoint[];
        moved: boolean;
      }
    | undefined;
  let roadSketchPad: RegionSketchPadController | undefined;

  // World camera & active scale boundary state (strictly clamped inside the current level boundary)
  let targetBoundary: LevelBoundary = isSandboxModeStart
    ? getWorldStageBoundary(realmState.worldStage)
    : getLevelBoundary(initialScale);
  let renderedBoundary: LevelBoundary = { ...targetBoundary };
  let boundaryAnim:
    | {
        from: LevelBoundary;
        to: LevelBoundary;
        startTs: number;
        durationMs: number;
      }
    | undefined;
  // In Sandbox mode, start zoomed comfortably into the Capital town while allowing instant full zoom-out to the oak table.
  let camera: MapCameraState = isSandboxModeStart
    ? { centerX: 0.5, centerY: 0.5, zoom: 1.05 }
    : createInitialCameraState(initialScale);
  let targetCamera: MapCameraState = { ...camera };
  let cameraRafId: number | undefined;
  let lastCameraTs: number | undefined;
  let zoomRasterTimer: number | undefined;
  let cameraPanState:
    | {
        pointerId: number;
        startClientX: number;
        startClientY: number;
        originCamera: MapCameraState;
        moved: boolean;
      }
    | undefined;
  let suppressNextContextMenu = false;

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
        zoomTier: MapZoomTier;
        captureZoom: number;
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

  const inkTimingCalibrator = createInkTimingCalibrator(20);
  let inkProgressState: InkPaintingProgressState | undefined;
  let inkProgressRafId: number | undefined;

  const positionInkProgressHud = (screenRect: RectBox): void => {
    // Stay strictly anchored to the drawing's exact position on the parchment (never clamp to viewport or chase camera!).
    const cx = screenRect.left + screenRect.width * 0.5;
    const cy = screenRect.top - 12;
    inkProgressHud.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -100%)`;
  };

  const renderInkProgressFrame = (): void => {
    inkProgressRafId = undefined;
    if (!inkProgressState) {
      inkProgressHud.hidden = true;
      return;
    }
    const snap = stepInkPaintingProgress(inkProgressState, performance.now());
    inkProgressFill.style.width = `${(snap.progress * 100).toFixed(1)}%`;
    inkProgressTime.textContent = `${snap.remainingSeconds}s`;
    inkProgressNote.textContent = snap.noteText;
    inkProgressHud.dataset["mishap"] = snap.isMishapActive ? "true" : "false";
    if (snap.mishapTriggered) {
      delete inkProgressHud.dataset["mishapPulse"];
      void inkProgressHud.offsetWidth;
      inkProgressHud.dataset["mishapPulse"] = "true";
    }
    inkProgressRafId = window.requestAnimationFrame(renderInkProgressFrame);
  };

  const waitForInkProgressCompletion = async (options: {
    cached?: boolean;
    isAborted: () => boolean;
  }): Promise<void> => {
    const state = inkProgressState;
    if (!state) {
      return;
    }
    // Always record the real Espresso API completion time right when AI finishes so calibration stays accurate!
    if (!state.latencyRecorded) {
      const actualMs = Math.max(0, performance.now() - state.startedAtMs);
      recordInkPaintingCompletion(inkTimingCalibrator, actualMs, {
        ...(options.cached !== undefined ? { cached: options.cached } : {}),
      });
      state.latencyRecorded = true;
    }
    // Never cut the painting animation short early when AI beats the counter — let the bar finish naturally!
    state.readyToFinish = true;
    while (!options.isAborted() && inkProgressState === state) {
      const remainingMs =
        state.startedAtMs + state.targetDurationMs - performance.now();
      if (remainingMs <= 0) {
        break;
      }
      await new Promise<void>((resolve) => {
        window.setTimeout(resolve, Math.min(80, Math.ceil(remainingMs)));
      });
    }
  };

  const startInkProgress = (input: {
    screenRect: RectBox;
    sizeRatio: number;
    kind: InkPaintingKind;
    label: string;
    isMainBuilding?: boolean;
  }): void => {
    if (inkProgressRafId !== undefined) {
      window.cancelAnimationFrame(inkProgressRafId);
      inkProgressRafId = undefined;
    }
    inkProgressState = createInkPaintingProgress({
      nowMs: performance.now(),
      sizeRatio: input.sizeRatio,
      kind: input.kind,
      baseLabel: input.label,
      calibrator: inkTimingCalibrator,
      ...(input.isMainBuilding ? { isMainBuilding: true } : {}),
    });
    inkProgressHud.hidden = false;
    delete inkProgressHud.dataset["mishap"];
    delete inkProgressHud.dataset["mishapPulse"];
    positionInkProgressHud(input.screenRect);
    renderInkProgressFrame();
  };

  const updateInkProgressLabel = (label: string): void => {
    if (!inkProgressState) {
      return;
    }
    inkProgressState.baseLabel = label;
  };

  const updateInkProgressRect = (screenRect: RectBox): void => {
    if (!inkProgressState || inkProgressHud.hidden) {
      return;
    }
    positionInkProgressHud(screenRect);
  };

  const stopInkProgress = (options?: {
    completed?: boolean;
    cached?: boolean;
  }): void => {
    if (options?.completed && inkProgressState && !inkProgressState.latencyRecorded) {
      const actualMs = Math.max(0, performance.now() - inkProgressState.startedAtMs);
      recordInkPaintingCompletion(inkTimingCalibrator, actualMs, {
        ...(options.cached !== undefined ? { cached: options.cached } : {}),
      });
      inkProgressState.latencyRecorded = true;
    }
    inkProgressState = undefined;
    if (inkProgressRafId !== undefined) {
      window.cancelAnimationFrame(inkProgressRafId);
      inkProgressRafId = undefined;
    }
    inkProgressHud.hidden = true;
    delete inkProgressHud.dataset["mishap"];
    delete inkProgressHud.dataset["mishapPulse"];
  };

  const spatialVoiceEngine = createSpatialVoiceEngine({ maxConcurrentVoices: 3 });
  spatialVoiceEngine.setMuted(Boolean(initialVoiceMuted));
  const sharedVoiceAudioCache = new Map<
    string,
    { audioDataUrl: string; cacheKey: string }
  >();
  let gradiumVoicesCatalog: ReadonlyArray<GradiumVoiceOption> =
    DEFAULT_MEDIEVAL_VOICES_FALLBACK;
  let gradiumConfigured = Boolean(synthesizeSpeech);
  let lastRoadChatCheckMs = 0;

  if (getGradiumVoices) {
    void getGradiumVoices()
      .then((res) => {
        if (!res.ok) return;
        gradiumConfigured = res.data.configured;
        if (res.data.voices.length > 0) {
          gradiumVoicesCatalog = res.data.voices;
          populateNpcVoiceSelectOptions(gradiumVoicesCatalog);
        }
      })
      .catch(() => {});
  }

  const pickLocalDefaultVoiceForNpc = (
    item: Pick<ParchmentItemState, "label" | "npcRole" | "subject" | "isRuler">,
  ): GradiumVoiceOption => {
    const combined = `${item.label} ${item.npcRole ?? ""} ${item.subject}`.toLowerCase();
    if (/\b(queen|lady|duchess|empress|princess|matron|nun|priestess)\b/.test(combined)) {
      return gradiumVoicesCatalog[1] ?? DEFAULT_MEDIEVAL_VOICES_FALLBACK[1]!;
    }
    if (item.isRuler || /\b(king|lord|duke|knight|blacksmith|smithy|forge)\b/.test(combined)) {
      return gradiumVoicesCatalog[0] ?? DEFAULT_MEDIEVAL_VOICES_FALLBACK[0]!;
    }
    if (/\b(wizard|mage|scribe|scholar|alchemist|sage|monk|librarian)\b/.test(combined)) {
      return gradiumVoicesCatalog[3] ?? DEFAULT_MEDIEVAL_VOICES_FALLBACK[3]!;
    }
    if (/\b(bard|jester|joker|clown|minstrel|herald|crier)\b/.test(combined)) {
      return gradiumVoicesCatalog[5] ?? DEFAULT_MEDIEVAL_VOICES_FALLBACK[5]!;
    }
    if (/\b(fairy|pixie|sprite|apprentice|maiden)\b/.test(combined)) {
      return gradiumVoicesCatalog[6] ?? DEFAULT_MEDIEVAL_VOICES_FALLBACK[6]!;
    }
    if (/\b(herbalist|weaver|healer|barmaid|witch|tavern\s*keeper|innkeeper)\b/.test(combined)) {
      return gradiumVoicesCatalog[4] ?? DEFAULT_MEDIEVAL_VOICES_FALLBACK[4]!;
    }
    if (/\b(guard|watchman|watch|captain|soldier|archer|farmer|woodcutter|mason)\b/.test(combined)) {
      return gradiumVoicesCatalog[7] ?? DEFAULT_MEDIEVAL_VOICES_FALLBACK[7]!;
    }
    return gradiumVoicesCatalog[2] ?? DEFAULT_MEDIEVAL_VOICES_FALLBACK[2]!;
  };

  const resolveNpcSpatialMix = (item: ParchmentItemState): SpatialVoiceMix => {
    const { width: stageW, height: stageH } = getStageSize();
    const isVisible =
      item.element.dataset["culled"] !== "true" &&
      !isTownOverviewLod(camera.zoom, realmState.worldStage);
    const sc = worldNormToScreen(item.centerX, item.centerY, camera, stageW, stageH);
    return computeSpatialVoiceMix({
      npcScreenX: sc.x,
      npcScreenY: sc.y,
      stageWidth: stageW,
      stageHeight: stageH,
      cameraZoom: camera.zoom,
      isVisible,
      isInsideBuilding: Boolean(item.insideStructureId),
    });
  };

  const syncNpcSpeechBubblePosition = (
    item: ParchmentItemState,
    stageW: number,
    stageH: number,
  ): void => {
    const bubble = item.speechBubbleEl;
    if (!bubble || bubble.hidden) {
      return;
    }
    const bx = item.centerX * stageW;
    const by = item.centerY * stageH - Math.max(38, item.lastBoxH * 0.56);
    bubble.style.transform = `translate3d(${bx.toFixed(1)}px, ${by.toFixed(1)}px, 0) translate(-50%, -100%)`;
  };

  const clearNpcSpeechBubble = (item: ParchmentItemState): void => {
    if (item.speechBubbleTimer !== undefined) {
      window.clearTimeout(item.speechBubbleTimer);
      item.speechBubbleTimer = undefined;
    }
    if (item.speechBubbleEl) {
      item.speechBubbleEl.hidden = true;
    }
  };

  const showNpcSpeechBubble = (
    item: ParchmentItemState,
    text: string,
    durationMs = 3400,
  ): void => {
    if (!item.speechBubbleEl) {
      const bubble = document.createElement("div");
      bubble.className = "parchment-npc-speech-bubble";
      bubble.hidden = true;
      npcSpeechLayer.appendChild(bubble);
      item.speechBubbleEl = bubble;
    }
    item.speechBubbleEl.textContent = text;
    item.speechBubbleEl.hidden = false;
    const { width: stageW, height: stageH } = getStageSize();
    syncNpcSpeechBubblePosition(item, stageW, stageH);
    if (item.speechBubbleTimer !== undefined) {
      window.clearTimeout(item.speechBubbleTimer);
    }
    item.speechBubbleTimer = window.setTimeout(() => {
      item.speechBubbleTimer = undefined;
      if (item.speechBubbleEl) {
        item.speechBubbleEl.hidden = true;
      }
    }, durationMs);
  };

  const fetchOrSynthesizeVoiceAudio = async (
    voiceId: string,
    text: string,
  ): Promise<{ audioDataUrl: string; cacheKey: string } | undefined> => {
    const clean = text.trim().replace(/\s+/g, " ").slice(0, 160);
    if (!clean || !synthesizeSpeech || !gradiumConfigured) {
      return undefined;
    }
    const localKey = `${voiceId}::${clean.toLowerCase()}`;
    const memHit = sharedVoiceAudioCache.get(localKey);
    if (memHit) {
      return memHit;
    }
    const res = await synthesizeSpeech({ text: clean, voiceId }).catch(() => undefined);
    if (!res || !res.ok) {
      if (res && !res.ok && res.error.code === "gradium_not_configured") {
        gradiumConfigured = false;
      }
      return undefined;
    }
    const entry = { audioDataUrl: res.data.audioDataUrl, cacheKey: res.data.cacheKey };
    sharedVoiceAudioCache.set(localKey, entry);
    return entry;
  };

  const speakLineForNpc = async (
    item: ParchmentItemState,
    rawText: string,
    options?: {
      forceAudiblePreview?: boolean;
      onEnded?: () => void;
    },
  ): Promise<boolean> => {
    const text = rawText.trim().replace(/\s+/g, " ").slice(0, 160);
    if (!text || !items.has(item.id) || item.voiceDisabled) {
      options?.onEnded?.();
      return false;
    }
    const mix = resolveNpcSpatialMix(item);
    const effectiveMix: SpatialVoiceMix =
      options?.forceAudiblePreview && !mix.audible
        ? { audible: true, gain: 0.72, pan: 0, lowpassHz: 16000 }
        : mix;

    // Never waste TTS synthesis or play audio for invisible/out-of-range ambient chatter!
    if (!effectiveMix.audible && !options?.forceAudiblePreview) {
      return false;
    }

    const fallbackVoice = pickLocalDefaultVoiceForNpc(item);
    const voiceId = item.voiceId || fallbackVoice.id;
    item.voiceId = voiceId;
    item.voiceName = item.voiceName || fallbackVoice.name;
    item.lastSpokeAtMs = performance.now();

    if (mix.audible || options?.forceAudiblePreview) {
      showNpcSpeechBubble(item, text, Math.max(2800, Math.min(5400, text.length * 75)));
    }

    if (spatialVoiceEngine.isMuted()) {
      options?.onEnded?.();
      return true;
    }

    const audio = await fetchOrSynthesizeVoiceAudio(voiceId, text);
    if (!audio || !items.has(item.id)) {
      options?.onEnded?.();
      return false;
    }
    const liveMix = resolveNpcSpatialMix(item);
    const playMix =
      options?.forceAudiblePreview && !liveMix.audible
        ? { audible: true, gain: 0.72, pan: 0, lowpassHz: 16000 }
        : liveMix;
    if (!playMix.audible) {
      options?.onEnded?.();
      return false;
    }
    return spatialVoiceEngine.playVoice({
      npcId: item.id,
      cacheKey: audio.cacheKey,
      audioDataUrl: audio.audioDataUrl,
      initialMix: playMix,
      ...(options?.onEnded ? { onEnded: options.onEnded } : {}),
    });
  };

  /**
   * Non-blocking background voice pack generator invoked when an NPC spawns:
   * 1. Gemini picks the matching Gradium voice & 4 ultra-short reusable lines (greet/reply/work/idle).
   * 2. Pre-warms only the short `greet` and `reply` clips through Gradium's shared cache (conserving credits!).
   */
  const hydrateNpcVoicePack = async (item: ParchmentItemState): Promise<void> => {
    if (item.role !== "npc" || item.voiceHydrating || item.voiceDisabled) {
      return;
    }
    item.voiceHydrating = true;
    const defaultVoice = pickLocalDefaultVoiceForNpc(item);
    item.voiceId = item.voiceId || defaultVoice.id;
    item.voiceName = item.voiceName || defaultVoice.name;
    item.voiceLines = item.voiceLines ?? (item.isRuler
      ? {
          greet: "Good morrow, citizen!",
          reply: "May the realm prosper!",
          work: "Let us inspect the realm.",
          idle: "A fine day for our town.",
        }
      : {
          greet: "Oh, hi there!",
          reply: "Hi back! Safe travels!",
          work: "Back to work!",
          idle: "Lovely weather today.",
        });

    try {
      if (scriptNpcVoices) {
        const steps = item.npcRuntime?.loop.steps.map((s) => ({
          order: s.order,
          action: s.action,
          target: s.target,
          summary: s.summary,
        }));
        const res = await scriptNpcVoices({
          npcName: item.label,
          role: item.npcRole || item.subject,
          ...(item.npcRuntime?.loop.summary ? { summary: item.npcRuntime.loop.summary } : {}),
          isRuler: item.isRuler,
          ...(steps && steps.length > 0 ? { steps } : {}),
        }).catch(() => undefined);

        if (res && res.ok && items.has(item.id)) {
          item.voiceId = res.data.voiceId;
          item.voiceName = res.data.voiceName;
          item.voiceLines = { ...res.data.lines };
          if (res.data.stepLines && item.npcRuntime) {
            for (const sl of res.data.stepLines) {
              const step = item.npcRuntime.loop.steps.find((st) => st.order === sl.order);
              if (step && !step.voiceLine && sl.text.trim()) {
                step.voiceLine = sl.text.trim();
              }
            }
          }
          if (selectedId === item.id && npcInspectorOpenItemId === item.id) {
            lastLadderRenderKey = "";
            renderNpcLoopLadder(item);
          }
        }
      }

      // Pre-warm only the 2 short road-conversation lines (reused via disk/memory cache across NPCs!)
      if (items.has(item.id) && item.voiceId && item.voiceLines && gradiumConfigured) {
        await fetchOrSynthesizeVoiceAudio(item.voiceId, item.voiceLines.greet);
        if (items.has(item.id) && item.voiceId && item.voiceLines) {
          await fetchOrSynthesizeVoiceAudio(item.voiceId, item.voiceLines.reply);
        }
      }
    } finally {
      item.voiceHydrating = false;
    }
  };

  /**
   * Detects two visible outdoor NPCs passing near each other on the road and triggers a
   * brief natural two-way Gradium conversation ("Oh, hi there!" -> "Hi back! Safe travels!").
   */
  const checkNpcRoadConversations = (nowMs: number): void => {
    if (nowMs - lastRoadChatCheckMs < 750) {
      return;
    }
    lastRoadChatCheckMs = nowMs;
    if (
      isTownOverviewLod(camera.zoom, realmState.worldStage) ||
      spatialVoiceEngine.getActiveVoiceCount() >= 2
    ) {
      return;
    }

    const candidates: ParchmentItemState[] = [];
    for (const item of items.values()) {
      if (
        item.role !== "npc" ||
        item.voiceDisabled ||
        !item.npcRuntime ||
        item.npcRuntime.status !== "playing" ||
        item.insideStructureId ||
        item.isHungry ||
        spatialVoiceEngine.isNpcSpeaking(item.id) ||
        nowMs - (item.lastChatAtMs ?? 0) < 15_000
      ) {
        continue;
      }
      if (resolveNpcSpatialMix(item).audible) {
        candidates.push(item);
      }
    }

    for (let i = 0; i < candidates.length; i += 1) {
      const a = candidates[i]!;
      for (let j = i + 1; j < candidates.length; j += 1) {
        const b = candidates[j]!;
        const dist = Math.hypot(a.centerX - b.centerX, a.centerY - b.centerY);
        if (dist <= 0.092) {
          a.lastChatAtMs = nowMs;
          b.lastChatAtMs = nowMs;
          const greetText = a.voiceLines?.greet || "Oh, hi there!";
          const replyText = b.voiceLines?.reply || "Hi back! Safe travels!";
          let replyScheduled = false;
          const triggerReply = (): void => {
            if (replyScheduled || !items.has(b.id) || b.insideStructureId) {
              return;
            }
            replyScheduled = true;
            window.setTimeout(() => {
              if (items.has(b.id) && !b.insideStructureId) {
                void speakLineForNpc(b, replyText);
              }
            }, 220);
          };
          void speakLineForNpc(a, greetText, { onEnded: triggerReply }).then((started) => {
            if (!started) {
              window.setTimeout(triggerReply, 950);
            }
          });
          return;
        }
      }
    }
  };

  const applyVoicesMutedUi = (nextMuted: boolean): void => {
    spatialVoiceEngine.setMuted(nextMuted);
    const iconSvg = nextMuted ? SOUND_OFF_ICON_SVG : SOUND_ON_ICON_SVG;

    globalVoiceMuteBtn.dataset["muted"] = nextMuted ? "true" : "false";
    globalVoiceMuteBtn.replaceChildren(createStaticIconSvgNode(iconSvg));
    globalVoiceMuteBtn.setAttribute(
      "aria-label",
      nextMuted ? "Unmute NPC voices" : "Mute NPC voices",
    );
    setInkTooltip(
      globalVoiceMuteBtn,
      nextMuted
        ? "NPC Voices MUTED — click to unmute Gradium spatial voices"
        : "NPC Voices ON (Gradium spatial audio) — click to mute",
      "top",
    );

    cornerVoiceMuteBtn.dataset["muted"] = nextMuted ? "true" : "false";
    cornerVoiceMuteBtn.replaceChildren(createStaticIconSvgNode(iconSvg));
    cornerVoiceMuteBtn.setAttribute(
      "aria-label",
      nextMuted ? "Unmute town voices" : "Mute town voices",
    );
    setInkTooltip(
      cornerVoiceMuteBtn,
      nextMuted
        ? "Town voices muted — click to unmute"
        : "Town voices — click to mute",
      "top",
    );

    onVoiceMutedChange?.(nextMuted);
  };

  const onToggleVoicesMute = (ev: MouseEvent): void => {
    ev.stopPropagation();
    spatialVoiceEngine.unlock();
    applyVoicesMutedUi(!spatialVoiceEngine.isMuted());
  };

  globalVoiceMuteBtn.addEventListener("click", onToggleVoicesMute);
  cornerVoiceMuteBtn.addEventListener("click", onToggleVoicesMute);

  const removeVoiceFromNpc = (npc: ParchmentItemState): void => {
    npc.voiceDisabled = true;
    delete npc.voiceId;
    delete npc.voiceName;
    spatialVoiceEngine.stopNpc(npc.id);
    if (npc.speechBubbleTimer !== undefined) {
      window.clearTimeout(npc.speechBubbleTimer);
      npc.speechBubbleTimer = undefined;
    }
    if (npc.speechBubbleEl) {
      npc.speechBubbleEl.hidden = true;
    }
    renderNpcLoopLadder(npc);
    emitChange();
    showStatusMessage(
      `Removed Gradium voice from ${npc.label} — this NPC is now silent.`,
      "info",
      2600,
    );
  };

  npcVoiceSelect.addEventListener("change", (ev) => {
    ev.stopPropagation();
    if (!selectedId) return;
    const npc = items.get(selectedId);
    if (!npc || npc.role !== "npc") return;
    if (npcVoiceSelect.value === NPC_VOICE_NONE_VALUE) {
      removeVoiceFromNpc(npc);
      return;
    }
    const chosen = gradiumVoicesCatalog.find((v) => v.id === npcVoiceSelect.value);
    if (!chosen) return;
    npc.voiceDisabled = false;
    npc.voiceId = chosen.id;
    npc.voiceName = chosen.name;
    spatialVoiceEngine.unlock();
    renderNpcLoopLadder(npc);
    emitChange();
    showStatusMessage(
      `${npc.label}'s Gradium voice set to ${chosen.name} (${chosen.archetype}).`,
      "info",
      2400,
    );
    const sampleLine = npc.voiceLines?.greet || "Oh, hi there!";
    void speakLineForNpc(npc, sampleLine, { forceAudiblePreview: true });
  });

  npcVoiceClearBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (!selectedId) return;
    const npc = items.get(selectedId);
    if (!npc || npc.role !== "npc") return;
    removeVoiceFromNpc(npc);
  });

  npcVoiceSampleBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (!selectedId) return;
    const npc = items.get(selectedId);
    if (!npc || npc.role !== "npc" || npc.voiceDisabled) return;
    spatialVoiceEngine.unlock();
    const line = npc.voiceLines?.greet || "Oh, hi there!";
    void speakLineForNpc(npc, line, { forceAudiblePreview: true });
  });

  npcTtsForm.addEventListener("submit", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    if (!selectedId) return;
    const npc = items.get(selectedId);
    if (!npc || npc.role !== "npc" || npc.voiceDisabled) return;
    const text = npcTtsInput.value.trim().slice(0, 160);
    if (!text) return;
    spatialVoiceEngine.unlock();
    npcTtsSubmitBtn.disabled = true;
    npcTtsSubmitBtn.textContent = "…";
    void speakLineForNpc(npc, text, { forceAudiblePreview: true }).finally(() => {
      npcTtsSubmitBtn.disabled = false;
      npcTtsSubmitBtn.textContent = "Speak";
      npcTtsInput.value = "";
    });
  });

  const onFirstGestureUnlockAudio = (): void => {
    spatialVoiceEngine.unlock();
  };
  window.addEventListener("pointerdown", onFirstGestureUnlockAudio, { passive: true });
  window.addEventListener("keydown", onFirstGestureUnlockAudio, { passive: true });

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
    const worldRect: RectBox = {
      left: activeGeneration.normRect.leftRatio * safeW,
      top: activeGeneration.normRect.topRatio * safeH,
      width: Math.max(24, activeGeneration.normRect.widthRatio * safeW),
      height: Math.max(24, activeGeneration.normRect.heightRatio * safeH),
    };
    activeGeneration.rect = worldRect;
    renderActiveGenerationFrame();
    const screenRect = worldRectToScreenRect(worldRect, camera, safeW, safeH);
    activeInkPen.updateTargetRect(screenRect);
    updateInkProgressRect(screenRect);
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
    updateInkProgressLabel(statusLabel);
  };

  const finishActiveGeneration = (
    gen: ActiveGenerationState,
    options?: { immediateReturn?: boolean; completed?: boolean; cached?: boolean },
  ): boolean => {
    if (gen.aborted || activeGeneration !== gen) {
      return false;
    }
    activeGeneration = undefined;
    activeGenFrame.hidden = true;
    stopInkProgress({
      ...(options?.completed !== undefined ? { completed: options.completed } : {}),
      ...(options?.cached !== undefined ? { cached: options.cached } : {}),
    });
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
    stopInkProgress();
    activeInkPen.resetImmediate();
    syncPenBusyUi();
  };

  let pendingPreview: PendingPreviewState | undefined;

  const refreshStageSize = (): { width: number; height: number } => {
    const rect = stage.getBoundingClientRect();
    cachedStageLeft = rect.left;
    cachedStageTop = rect.top;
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

  const getRealmLimits = (): {
    highestScale: MapScale;
    maxStructures: number;
    maxNpcs: number;
  } => {
    const base = getActiveLimits(progression);
    const bonus = computeRealmCapacityBonus(realmState);
    return {
      highestScale: base.highestScale,
      maxStructures: base.maxStructures + bonus.bonusStructures,
      maxNpcs: base.maxNpcs + bonus.bonusNpcs,
    };
  };

  const getTownHousingCounts = (town: Readonly<TownRecord>) =>
    computeTownHousingStats(town, Array.from(items.values()));

  const getFocusedTownForHousing = (): TownRecord | undefined =>
    getActiveFocusedTownForCamera(
      camera.centerX,
      camera.centerY,
      camera.zoom,
      realmState,
    );

  const getHousingForPoint = (
    x?: number,
    y?: number,
  ): {
    town: TownRecord | undefined;
    housingUsed: number;
    housingCapacity: number;
  } => {
    const resolvedTown =
      (x !== undefined && y !== undefined
        ? findTownContainingPoint(x, y, realmState.towns)
        : undefined) ??
      getFocusedTownForHousing() ??
      (realmState.towns.length > 0 ? getCapitalTown(realmState) : undefined);
    if (!resolvedTown) {
      const globalCounts = getSettlementCounts();
      return {
        town: undefined,
        housingUsed: globalCounts.housingUsed ?? globalCounts.npcs,
        housingCapacity: globalCounts.housingCapacity ?? 0,
      };
    }
    const stats = getTownHousingCounts(resolvedTown);
    return {
      town: resolvedTown,
      housingUsed: stats.housingUsed,
      housingCapacity: stats.housingCapacity,
    };
  };

  let lastHudHousingKey = "";
  const syncHousingCounterHud = (): void => {
    const focusedTown = getFocusedTownForHousing();
    if (!focusedTown) {
      if (!housingCounter.root.hidden) {
        housingCounter.root.hidden = true;
      }
      lastHudHousingKey = "hidden";
      return;
    }
    const stats = getTownHousingCounts(focusedTown);
    const housingText = progression.sandboxMode
      ? "∞"
      : `${stats.housingUsed}/${stats.housingCapacity}`;
    const housingFull =
      !progression.sandboxMode &&
      (stats.housingCapacity === 0 || stats.housingUsed >= stats.housingCapacity);
    const nextKey = `${focusedTown.id}|${focusedTown.name}|${housingText}|${housingFull ? 1 : 0}|${progression.sandboxMode ? 1 : 0}`;
    if (housingCounter.root.hidden) {
      housingCounter.root.hidden = false;
    }
    if (nextKey === lastHudHousingKey) {
      return;
    }
    lastHudHousingKey = nextKey;
    housingCounter.valueEl.textContent = housingText;
    housingCounter.root.dataset["full"] = housingFull ? "true" : "false";
    housingCounter.root.dataset["unlimited"] = progression.sandboxMode ? "true" : "false";
    housingCounter.root.dataset["townId"] = focusedTown.id;
    housingCounter.root.setAttribute(
      "aria-label",
      progression.sandboxMode
        ? `${focusedTown.name} Housing: Unlimited`
        : `${focusedTown.name} Housing: ${housingText}`,
    );
    setInkTooltip(
      housingCounter.root,
      progression.sandboxMode
        ? `${focusedTown.name} Housing (∞) — Unlimited housing in Sandbox mode`
        : stats.housingCapacity === 0
          ? `${focusedTown.name} Housing (0/0) — draw a cottage, home, or inn inside ${focusedTown.name} to grant housing slots for NPCs`
          : `${focusedTown.name} Housing (${housingText} slots) — dwellings inside ${focusedTown.name} grant housing & rest; each NPC here needs a slot`,
      "bottom",
    );
  };

  const getProgression = (): ProgressionSnapshot => {
    const counts = getSettlementCounts();
    const limits = getRealmLimits();
    const focused = getFocusedTownForHousing();
    const focusedStats = focused ? getTownHousingCounts(focused) : undefined;
    return {
      resources: { ...progression.resources },
      housingUsed: focusedStats ? focusedStats.housingUsed : (counts.housingUsed ?? counts.npcs),
      housingCapacity: focusedStats ? focusedStats.housingCapacity : (counts.housingCapacity ?? 0),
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
    const stageW = stageRect.width || window.innerWidth;
    const stageH = stageRect.height || window.innerHeight;
    const screenStart = worldNormToScreen(fromCenterX, fromCenterY, camera, stageW, stageH);
    const startX = screenStart.x;
    const startY = screenStart.y;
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
    el.style.top = `${centerY * stageH - 28}px`;
    rewardPopupsLayer.appendChild(el);
    window.setTimeout(() => {
      el.remove();
    }, 1500);
  };

  let isInitializingLayer = true;
  let saveDebounceTimer: number | undefined;
  let flushSaveStateRef: (() => void) | undefined;

  const scheduleAutoSave = (): void => {
    if (isInitializingLayer || !onSaveStateChange) {
      return;
    }
    if (saveDebounceTimer !== undefined) {
      window.clearTimeout(saveDebounceTimer);
    }
    saveDebounceTimer = window.setTimeout(() => {
      saveDebounceTimer = undefined;
      flushSaveStateRef?.();
    }, 450);
  };

  exitMenuBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (saveDebounceTimer !== undefined) {
      window.clearTimeout(saveDebounceTimer);
      saveDebounceTimer = undefined;
    }
    flushSaveStateRef?.();
    onExitToMainMenu?.();
  });

  const emitProgressionChange = (): void => {
    const snapshot = getProgression();
    const unlimited = snapshot.sandboxMode;

    inkCounter.valueEl.textContent = unlimited ? "∞" : String(snapshot.resources.ink);
    inkCounter.root.dataset["unlimited"] = unlimited ? "true" : "false";
    inkCounter.root.setAttribute(
      "aria-label",
      unlimited ? "Ink: Unlimited" : `Ink: ${snapshot.resources.ink}`,
    );
    setInkTooltip(
      inkCounter.root,
      unlimited
        ? "Ink (∞) — Unlimited ink in Sandbox mode"
        : `Ink (${snapshot.resources.ink}) — spent on drawing structures, maps, NPCs & redraws`,
      "bottom-left",
    );

    coinsCounter.valueEl.textContent = unlimited ? "∞" : String(snapshot.resources.coins);
    coinsCounter.root.dataset["unlimited"] = unlimited ? "true" : "false";
    coinsCounter.root.setAttribute(
      "aria-label",
      unlimited ? "Coins: Unlimited" : `Coins: ${snapshot.resources.coins}`,
    );
    setInkTooltip(
      coinsCounter.root,
      unlimited
        ? "Coins (∞) — Unlimited coins in Sandbox mode"
        : `Coins (${snapshot.resources.coins}) — earned from trade & conversions, spent on structures & redraw expansions`,
      "bottom",
    );

    suppliesCounter.valueEl.textContent = unlimited
      ? "∞"
      : String(snapshot.resources.supplies);
    suppliesCounter.root.dataset["unlimited"] = unlimited ? "true" : "false";
    suppliesCounter.root.setAttribute(
      "aria-label",
      unlimited
        ? "Food & Supplies: Unlimited"
        : `Food & Supplies: ${snapshot.resources.supplies}`,
    );
    setInkTooltip(
      suppliesCounter.root,
      unlimited
        ? "Food & Supplies (∞) — Unlimited supplies in Sandbox mode"
        : `Food & Supplies (${snapshot.resources.supplies}) — feeds NPC upkeep each cycle, fuels tavern/workshop conversions & builds larger structures`,
      "bottom",
    );

    syncHousingCounterHud();

    if (unlimited) {
      ledgerSandboxEl.hidden = false;
      ledgerSandboxEl.textContent = "Sandbox";
      setInkTooltip(
        ledgerSandboxEl,
        "Sandbox Mode — unlimited resources, no quests, full map & all tools unlocked",
        "bottom-left",
      );
    } else if (isQuickDemo) {
      ledgerSandboxEl.hidden = false;
      ledgerSandboxEl.textContent = "Quick Demo";
      setInkTooltip(
        ledgerSandboxEl,
        "Quick Demo — fast ~2-minute Campaign with 3 streamlined realm upgrades & lower costs",
        "bottom-left",
      );
    } else {
      ledgerSandboxEl.hidden = true;
    }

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
    scheduleAutoSave();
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

    const displayedResources: ResourceBundle = isQuickDemo
      ? scaleYieldForQuickDemo(outcome.resources, 2)
      : outcome.resources;
    if (isQuickDemo) {
      grantResources(progression, outcome.resources, 0);
    }

    const gainedText = formatRewardShort(displayedResources);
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
        displayedResources,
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
      syncNpcHungerStates();
      syncScaleUi();
      emitProgressionChange();
    }
  };

  /**
   * Keeps every NPC's hunger state synchronized with the realm's Food/Supplies ledger.
   * When food runs out (<= 0), NPCs become hungry and stand still / remain at their current
   * place instead of continuing productive loop progression. When food recovers, hungry NPCs
   * automatically eat their upkeep and resume cleanly.
   */
  const syncNpcHungerStates = (): boolean => {
    let anyChanged = false;
    const { width: stageW, height: stageH } = getStageSize();
    for (const item of items.values()) {
      if (item.role !== "npc" || item.foodUpkeep <= 0) {
        continue;
      }
      const prev = item.isHungry;
      if (progression.sandboxMode) {
        item.isHungry = false;
      } else if (progression.resources.supplies <= 0) {
        item.isHungry = true;
      } else if (item.isHungry && progression.resources.supplies >= item.foodUpkeep) {
        const fed = applyNpcFoodUpkeep(progression, item.foodUpkeep);
        if (fed.paid) {
          item.isHungry = false;
        }
      }
      if (item.isHungry !== prev) {
        anyChanged = true;
        item.lastStatusKey = "";
        item.lastBadgeText = "";
        layoutItem(item, stageW, stageH);
      }
    }
    return anyChanged;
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

  const grantMainCastlePassiveTick = (): void => {
    const castle = getMainBuildingItem();
    if (!castle || progression.sandboxMode) {
      return;
    }
    const capitalTier = realmState.towns.length > 0 ? getCapitalTown(realmState).capitalTier : 0;
    const basePassiveYield = computeMainCastlePassiveYield(activeScale, capitalTier);
    const passiveYield = isQuickDemo
      ? scaleYieldForQuickDemo(basePassiveYield, 2.5)
      : basePassiveYield;
    grantResources(progression, passiveYield, 0);
    const rewardText = formatRewardShort(passiveYield);
    if (rewardText) {
      spawnFloatingReward(castle.centerX, castle.centerY, rewardText);
      animateResourceBundleToLedger(castle.centerX, castle.centerY, passiveYield, "gain");
    }
    const hungerChanged = syncNpcHungerStates();
    syncScaleUi();
    emitProgressionChange();
    if (hungerChanged || selectedId === castle.id) {
      updateSelectionOverlay();
    }
  };

  const syncMainCastlePassiveTimer = (): void => {
    const hasCastle = getMainBuildingItem() !== undefined;
    if (hasCastle && !progression.sandboxMode && castlePassiveTimerId === undefined) {
      castlePassiveTimerId = window.setInterval(
        grantMainCastlePassiveTick,
        effectivePassiveIntervalMs,
      );
    } else if ((!hasCastle || progression.sandboxMode) && castlePassiveTimerId !== undefined) {
      window.clearInterval(castlePassiveTimerId);
      castlePassiveTimerId = undefined;
    }
  };

  const grantQuestRewardBundle = (
    reward: Readonly<ResourceBundle>,
    label: string,
    renownBonus = 4,
  ): void => {
    if (progression.sandboxMode) {
      return;
    }
    grantResources(progression, reward, renownBonus);
    const castle = getMainBuildingItem();
    const originX = castle?.centerX ?? camera.centerX;
    const originY = castle?.centerY ?? camera.centerY;
    spawnFloatingReward(originX, originY, `${label}: ${formatRewardShort(reward)}`);
    animateResourceBundleToLedger(originX, originY, reward, "gain");
    syncNpcHungerStates();
    emitProgressionChange();
  };

  const claimQuestPanReward = (): void => {
    if (questPanRewardClaimed || progression.sandboxMode) return;
    questPanRewardClaimed = true;
    grantQuestRewardBundle(QUEST_PAN_REWARD, "Map Panned", 2);
  };

  const claimQuestZoomReward = (): void => {
    if (questZoomRewardClaimed || progression.sandboxMode) return;
    questZoomRewardClaimed = true;
    grantQuestRewardBundle(QUEST_ZOOM_REWARD, "Borders Surveyed", 2);
  };

  const claimQuestCastleReward = (): void => {
    if (questCastleRewardClaimed || progression.sandboxMode) return;
    questCastleRewardClaimed = true;
    grantQuestRewardBundle(QUEST_CASTLE_REWARD, "Castle Founded", 6);
  };

  const claimQuestTownNameReward = (): void => {
    if (questTownNameRewardClaimed || progression.sandboxMode) return;
    questTownNameRewardClaimed = true;
    grantQuestRewardBundle(QUEST_TOWN_NAME_REWARD, "Town Named", 4);
  };

  const claimQuest2RulerReward = (): void => {
    if (quest2RewardClaimed || progression.sandboxMode) {
      return;
    }
    quest2RewardClaimed = true;
    grantQuestRewardBundle(QUEST_RULER_REWARD, "Ruler Crowned", 10);
  };

  const isCameraTutorialActive = (): boolean => {
    if (progression.sandboxMode) {
      return false;
    }
    // If a Main Castle is already placed (e.g. via dev tools), skip straight past Chapter I.
    if (getMainBuildingItem() !== undefined) {
      questPanDone = true;
      questZoomDone = true;
      return false;
    }
    return !questPanDone || !questZoomDone;
  };

  const claimQuest3MasteryReward = (): void => {
    if (quest3RewardClaimed || progression.sandboxMode) {
      return;
    }
    quest3RewardClaimed = true;
    grantResources(progression, QUEST_MASTERY_REWARD, 12);
    const castle = getMainBuildingItem();
    const originX = castle?.centerX ?? 0.5;
    const originY = castle?.centerY ?? 0.5;
    spawnFloatingReward(
      originX,
      originY,
      `Controls Mastered: ${formatRewardShort(QUEST_MASTERY_REWARD)}`,
    );
    animateResourceBundleToLedger(originX, originY, QUEST_MASTERY_REWARD, "gain");
    syncNpcHungerStates();
    emitProgressionChange();
  };

  const syncFoundingBanner = (): void => {
    const stageState = getActiveFoundingStage();
    const cameraIntro = isCameraTutorialActive();
    const prevStage = lastQuestStage;
    lastQuestStage = stageState;

    stage.dataset["questGate"] = cameraIntro ? "camera_controls" : stageState;
    questPanel.dataset["stage"] = cameraIntro ? "camera_controls" : stageState;

    // Ensure Main Castle passive resource generation runs whenever the Main Castle is placed.
    syncMainCastlePassiveTimer();

    // Guided UI gating:
    // - Chapter I (Camera Controls): gate bottom dock tools until Pan & Zoom are learned.
    // - Chapter II Quest 1 (Build Main Castle): reveal only the Structure Ink Pen.
    // - Chapter II Quest 2 (Create Ruler): reveal Select + Main Castle Folk/Crown button.
    // - Chapter III (Post-Object Controls & beyond): fade in ALL remaining UI icons.
    const gateSelect = cameraIntro || stageState === "need_main_building";
    const gateDraw = cameraIntro || stageState === "need_ruler";
    const gateErase = cameraIntro || stageState !== "founded";
    const gatePenModes = cameraIntro || stageState !== "founded";

    selectToolBtn.dataset["questGated"] = gateSelect ? "true" : "false";
    selectToolBtn.disabled = gateSelect;
    drawToolSlot.dataset["questGated"] = gateDraw ? "true" : "false";
    drawToolBtn.disabled = gateDraw;
    eraseToolBtn.dataset["questGated"] = gateErase ? "true" : "false";
    eraseToolBtn.disabled = gateErase;
    drawToolModePip.dataset["questGated"] = gatePenModes ? "true" : "false";
    globalLoopGroup.dataset["questGated"] =
      cameraIntro || stageState !== "founded" ? "true" : "false";

    if (gatePenModes && penSubmenuOpen) {
      penSubmenuOpen = false;
      penSubmenu.hidden = true;
      drawToolBtn.setAttribute("aria-expanded", "false");
    }

    // Guide tool transition smoothly across chapters.
    if (!cameraIntro && stageState === "need_main_building") {
      if (activePenMode !== "structure") {
        activePenMode = "structure";
      }
      if (activeTool !== "draw") {
        activeTool = "draw";
        stage.dataset["tool"] = "draw";
        artLayer.dataset["tool"] = "draw";
        for (const [m, b] of toolButtons.entries()) {
          const isAct = m === "draw";
          b.dataset["active"] = isAct ? "true" : "false";
          b.setAttribute("aria-checked", String(isAct));
        }
      }
    } else if (prevStage === "need_main_building" && stageState === "need_ruler") {
      activeTool = "select";
      stage.dataset["tool"] = "select";
      artLayer.dataset["tool"] = "select";
      for (const [m, b] of toolButtons.entries()) {
        const isAct = m === "select";
        b.dataset["active"] = isAct ? "true" : "false";
        b.setAttribute("aria-checked", String(isAct));
      }
    }

    // Grant per-quest opening rewards cleanly as each milestone finishes.
    if (questPanDone && !questPanRewardClaimed) {
      claimQuestPanReward();
    }
    if (questZoomDone && !questZoomRewardClaimed) {
      claimQuestZoomReward();
    }
    if (getMainBuildingItem() !== undefined && !questCastleRewardClaimed) {
      claimQuestCastleReward();
    }
    if (stageState === "founded" && !questTownNameDone) {
      questTownNameDone = true;
    }
    if (questTownNameDone && !questTownNameRewardClaimed) {
      claimQuestTownNameReward();
    }

    // Grant Quest 4 resource reward & trigger smooth UI fade-in once the Ruler is created.
    if (prevStage === "need_ruler" && stageState === "founded") {
      claimQuest2RulerReward();
      stage.dataset["uiRevealed"] = "true";
    } else if (stageState === "founded" && !stage.dataset["uiRevealed"]) {
      stage.dataset["uiRevealed"] = "true";
    } else if (stageState !== "founded") {
      delete stage.dataset["uiRevealed"];
    }

    const masteryAllDone = isQuickDemo
      ? questCraftDone && isWildernessUnlocked(realmState.worldStage)
      : questInspectDone && questPenModesDone && questCraftDone;
    if (stageState === "founded" && masteryAllDone && !quest3RewardClaimed) {
      claimQuest3MasteryReward();
    }

    const wildernessUnlocked = isWildernessUnlocked(realmState.worldStage);
    const wildernessAllDone = isQuickDemo
      ? wildernessUnlocked
      : questWildNatureDone && questWildRoadDone && questWildTownDone;
    if (wildernessUnlocked && wildernessAllDone && !questWildRewardClaimed) {
      questWildRewardClaimed = true;
      grantQuestRewardBundle(
        isQuickDemo ? QUEST_DEMO_WILDERNESS_REWARD : QUEST_WILDERNESS_REWARD,
        "Wilderness Chartered",
        18,
      );
    }

    const empireAllDone = questContinentDone && questTableDone;
    if (wildernessUnlocked && empireAllDone && !questEmpireRewardClaimed) {
      questEmpireRewardClaimed = true;
      grantQuestRewardBundle(QUEST_EMPIRE_REWARD, "Grand Atlas Complete", 35);
      if (isQuickDemo) {
        showStatusMessage(
          "Quick Demo Complete! You charted your entire realm from village keep to Master's Oak Table!",
          "info",
          6500,
        );
      }
    }

    const QUEST_TRANSITION_DELAY_MS = 1900;
    const QUEST_FADE_MS = 440;

    const renderQuestChapterDom = (chapter: QuestChapterId): void => {
      questPanRow.item.hidden = true;
      questZoomRow.item.hidden = true;
      questCastleRow.item.hidden = true;
      questTownNameRow.item.hidden = true;
      questRulerRow.item.hidden = true;
      questInspectRow.item.hidden = true;
      questPenModesRow.item.hidden = true;
      questCraftRow.item.hidden = true;
      questDemoWildernessRow.item.hidden = true;
      questWildNatureRow.item.hidden = true;
      questWildRoadRow.item.hidden = true;
      questWildTownRow.item.hidden = true;
      questChartContinentRow.item.hidden = true;
      questWoodenTableRow.item.hidden = true;

      if (chapter === "hidden") {
        delete drawToolBtn.dataset["foundingHighlight"];
        questPanel.hidden = true;
        return;
      }

      questPanel.hidden = false;

      if (chapter === "camera") {
        delete drawToolBtn.dataset["foundingHighlight"];
        setElementWithInkIcon(questHeader, "badge-star", "Map Controls", 14);
        questPanRow.item.hidden = false;
        questPanRow.item.dataset["state"] = questPanDone ? "done" : "active";
        questPanRow.check.textContent = questPanDone ? "✓" : "1";
        questPanRow.hintEl.hidden = false;

        questZoomRow.item.hidden = false;
        questZoomRow.item.dataset["state"] = questZoomDone ? "done" : "active";
        questZoomRow.check.textContent = questZoomDone ? "✓" : "2";
        questZoomRow.hintEl.hidden = false;
        return;
      }

      if (chapter === "founding") {
        setElementWithInkIcon(
          questHeader,
          "badge-star",
          isQuickDemo ? "Quick Demo · 1/3" : "Royal Quests",
          14,
        );
        const hasCastle = getMainBuildingItem() !== undefined;
        const hasNamedTown = questTownNameDone || stageState === "founded";
        const hasRuler = stageState === "founded";

        questCastleRow.item.hidden = false;
        questCastleRow.item.dataset["state"] = hasCastle ? "done" : "active";
        questCastleRow.check.textContent = hasCastle ? "✓" : "1";
        questCastleRow.hintEl.hidden = false;

        if (!isQuickDemo) {
          questTownNameRow.item.hidden = false;
          questTownNameRow.item.dataset["state"] = hasNamedTown
            ? "done"
            : hasCastle
              ? "active"
              : "locked";
          questTownNameRow.check.textContent = hasNamedTown ? "✓" : "2";
          questTownNameRow.hintEl.hidden = !hasCastle;
          questTownNameActionBtn.hidden = !hasCastle || hasNamedTown;
        }

        questRulerRow.item.hidden = false;
        questRulerRow.item.dataset["state"] = hasRuler
          ? "done"
          : hasCastle && hasNamedTown
            ? "active"
            : "locked";
        questRulerRow.check.textContent = hasRuler ? "✓" : isQuickDemo ? "2" : "3";
        questRulerRow.hintEl.hidden = !(hasCastle && hasNamedTown);
        quest2ActionBtn.hidden = !(hasCastle && hasNamedTown) || hasRuler;

        if (!hasCastle) {
          drawToolBtn.dataset["foundingHighlight"] = "true";
        } else {
          delete drawToolBtn.dataset["foundingHighlight"];
        }
        return;
      }

      if (chapter === "wilderness") {
        delete drawToolBtn.dataset["foundingHighlight"];
        setElementWithInkIcon(questHeader, "pen-town", "Wilderness Charter", 14);

        questWildNatureRow.item.hidden = false;
        questWildNatureRow.item.dataset["state"] = questWildNatureDone ? "done" : "active";
        questWildNatureRow.check.textContent = questWildNatureDone ? "✓" : "1";
        questWildNatureRow.hintEl.hidden = false;

        questWildRoadRow.item.hidden = false;
        questWildRoadRow.item.dataset["state"] = questWildRoadDone ? "done" : "active";
        questWildRoadRow.check.textContent = questWildRoadDone ? "✓" : "2";
        questWildRoadRow.hintEl.hidden = false;

        questWildTownRow.item.hidden = false;
        questWildTownRow.item.dataset["state"] = questWildTownDone ? "done" : "active";
        questWildTownRow.check.textContent = questWildTownDone ? "✓" : "3";
        questWildTownRow.hintEl.hidden = false;
        return;
      }

      if (chapter === "empire") {
        delete drawToolBtn.dataset["foundingHighlight"];
        setElementWithInkIcon(
          questHeader,
          "pen-continent",
          isQuickDemo ? "Quick Demo · 3/3" : "Grand Cartography",
          14,
        );

        questChartContinentRow.item.hidden = false;
        questChartContinentRow.item.dataset["state"] = questContinentDone ? "done" : "active";
        questChartContinentRow.check.textContent = questContinentDone ? "✓" : "1";
        questChartContinentRow.hintEl.hidden = false;
        if (isQuickDemo) {
          questChartContinentRow.hintEl.textContent =
            "Unlock Continent Charter at your Castle & trace a closed loop";
        }

        questWoodenTableRow.item.hidden = false;
        questWoodenTableRow.item.dataset["state"] = questTableDone
          ? "done"
          : questContinentDone
            ? "active"
            : "locked";
        questWoodenTableRow.check.textContent = questTableDone ? "✓" : "2";
        questWoodenTableRow.hintEl.hidden = false;
        if (isQuickDemo) {
          questWoodenTableRow.hintEl.textContent =
            "Select your Continent & trigger the final Oak Table upgrade";
        }
        return;
      }

      // chapter === "mastery"
      delete drawToolBtn.dataset["foundingHighlight"];
      if (isQuickDemo) {
        setElementWithInkIcon(questHeader, "pen-town", "Quick Demo · 2/3", 14);
        questCraftRow.item.hidden = false;
        questCraftRow.item.dataset["state"] = questCraftDone ? "done" : "active";
        questCraftRow.check.textContent = questCraftDone ? "✓" : "1";
        questCraftRow.hintEl.textContent = "Draw any building, nature feature, or road";
        questCraftRow.hintEl.hidden = false;

        questDemoWildernessRow.item.hidden = false;
        questDemoWildernessRow.item.dataset["state"] = wildernessUnlocked ? "done" : "active";
        questDemoWildernessRow.check.textContent = wildernessUnlocked ? "✓" : "2";
        questDemoWildernessRow.hintEl.hidden = false;
        return;
      }

      setElementWithInkIcon(questHeader, "badge-star", "Cartographer Controls", 14);

      questInspectRow.item.hidden = false;
      questInspectRow.item.dataset["state"] = questInspectDone ? "done" : "active";
      questInspectRow.check.textContent = questInspectDone ? "✓" : "1";
      questInspectRow.hintEl.hidden = false;

      questPenModesRow.item.hidden = false;
      questPenModesRow.item.dataset["state"] = questPenModesDone ? "done" : "active";
      questPenModesRow.check.textContent = questPenModesDone ? "✓" : "2";
      questPenModesRow.hintEl.hidden = false;

      questCraftRow.item.hidden = false;
      questCraftRow.item.dataset["state"] = questCraftDone ? "done" : "active";
      questCraftRow.check.textContent = questCraftDone ? "✓" : "3";
      questCraftRow.hintEl.hidden = false;
    };

    const desiredChapter: QuestChapterId = progression.sandboxMode
      ? "hidden"
      : cameraIntro
        ? "camera"
        : stageState !== "founded"
          ? "founding"
          : isQuickDemo
            ? !masteryAllDone
              ? "mastery"
              : !empireAllDone
                ? "empire"
                : "hidden"
            : !masteryAllDone && !wildernessUnlocked
              ? "mastery"
              : wildernessUnlocked && !wildernessAllDone
                ? "wilderness"
                : wildernessUnlocked && !empireAllDone
                  ? "empire"
                  : "hidden";

    // Sandbox immediately hides quests without waiting on tutorial timers.
    if (progression.sandboxMode) {
      window.clearTimeout(questDismissTimer);
      window.clearTimeout(questFadeSwapTimer);
      pendingQuestChapter = null;
      displayedQuestChapter = "hidden";
      delete questPanel.dataset["transition"];
      renderQuestChapterDom("hidden");
      return;
    }

    // Update the currently displayed chapter live (so checkmarks appear right away on completion!).
    renderQuestChapterDom(displayedQuestChapter);

    if (desiredChapter === displayedQuestChapter) {
      if (pendingQuestChapter !== null) {
        window.clearTimeout(questDismissTimer);
        window.clearTimeout(questFadeSwapTimer);
        pendingQuestChapter = null;
        delete questPanel.dataset["transition"];
      }
      return;
    }

    // If panel was hidden and a chapter becomes active (e.g. after clear() or leaving Sandbox), fade in smoothly.
    if (displayedQuestChapter === "hidden") {
      window.clearTimeout(questDismissTimer);
      window.clearTimeout(questFadeSwapTimer);
      pendingQuestChapter = null;
      displayedQuestChapter = desiredChapter;
      questPanel.dataset["transition"] = "in-prep";
      renderQuestChapterDom(displayedQuestChapter);
      window.requestAnimationFrame(() => {
        if (displayedQuestChapter === desiredChapter) {
          delete questPanel.dataset["transition"];
        }
      });
      return;
    }

    // Chapter completed -> hold checkmarks for a 1.9s beat, then smoothly fade out & fade in next chapter!
    if (pendingQuestChapter === desiredChapter) {
      return;
    }
    window.clearTimeout(questDismissTimer);
    window.clearTimeout(questFadeSwapTimer);
    pendingQuestChapter = desiredChapter;

    questDismissTimer = window.setTimeout(() => {
      if (pendingQuestChapter !== desiredChapter) {
        return;
      }
      questPanel.dataset["transition"] = "out";
      questFadeSwapTimer = window.setTimeout(() => {
        if (pendingQuestChapter !== desiredChapter) {
          return;
        }
        pendingQuestChapter = null;
        displayedQuestChapter = desiredChapter;
        if (desiredChapter === "hidden") {
          renderQuestChapterDom("hidden");
          delete questPanel.dataset["transition"];
          return;
        }
        questPanel.dataset["transition"] = "in-prep";
        renderQuestChapterDom(desiredChapter);
        window.requestAnimationFrame(() => {
          if (displayedQuestChapter === desiredChapter) {
            delete questPanel.dataset["transition"];
          }
        });
      }, QUEST_FADE_MS);
    }, QUEST_TRANSITION_DELAY_MS);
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
        // NPCs stay inside towns and never travel out to wilderness/open-sea features.
        if (
          item.role === "structure" &&
          !item.isMainBuilding &&
          realmState.towns.length > 0 &&
          findTownContainingPoint(item.centerX, item.centerY, realmState.towns) === undefined
        ) {
          continue;
        }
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

  const resolveNpcRoadPath: NpcPathResolver = (from, target) => {
    if (roads.size === 0) {
      return [from, target];
    }
    const res = findRoadFollowingPath(from, target, Array.from(roads.values()));
    return res.waypoints;
  };

  const translateRoadPointsClamped = (
    originPoints: ReadonlyArray<RoadPoint>,
    deltaX: number,
    deltaY: number,
  ): RoadPoint[] => {
    const pad = 0.012;
    let minX = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const p of originPoints) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const minDx = targetBoundary.minX + pad - minX;
    const maxDx = targetBoundary.maxX - pad - maxX;
    const minDy = targetBoundary.minY + pad - minY;
    const maxDy = targetBoundary.maxY - pad - maxY;
    const clampedDx = minDx <= maxDx ? clamp(deltaX, minDx, maxDx) : 0;
    const clampedDy = minDy <= maxDy ? clamp(deltaY, minDy, maxDy) : 0;
    return originPoints.map((p) => ({
      x: p.x + clampedDx,
      y: p.y + clampedDy,
    }));
  };

  const updateSelectedRoadOverlay = (): void => {
    if (!selectedRoadId || pendingRoad || pendingPreview) {
      roadSelectionDock.hidden = true;
      return;
    }
    const road = roads.get(selectedRoadId);
    if (!road || road.points.length < 2) {
      selectedRoadId = null;
      roadSelectionDock.hidden = true;
      return;
    }
    const { width: stageW, height: stageH } = getStageSize();
    const mid = samplePolylineAtFraction(road.points, 0.5);
    roadSelectionCaption.textContent = `${road.label} · drag to move`;
    roadSelectionDock.hidden = false;
    const dockX = clamp(
      mid.x * stageW,
      targetBoundary.minX * stageW + 64,
      targetBoundary.maxX * stageW - 64,
    );
    const dockY = clamp(
      mid.y * stageH - 28,
      targetBoundary.minY * stageH + 42,
      targetBoundary.maxY * stageH - 12,
    );
    roadSelectionDock.style.transform = `translate3d(${dockX.toFixed(1)}px, ${dockY.toFixed(1)}px, 0) translate(-50%, -100%)`;
  };

  const selectRoad = (id: string | null): void => {
    const next = id && roads.has(id) ? id : null;
    if (next) {
      selectItem(null);
    }
    if (selectedRoadId === next) {
      updateSelectedRoadOverlay();
      return;
    }
    selectedRoadId = next;
    renderRoadsLayer();
    updateSelectedRoadOverlay();
  };

  const renderRoadsLayer = (): void => {
    const { width: stageW, height: stageH } = getStageSize();
    const safeW = Math.max(1, Math.round(stageW));
    const safeH = Math.max(1, Math.round(stageH));
    roadsSvgLayer.setAttribute("viewBox", `0 0 ${safeW} ${safeH}`);
    roadsSvgLayer.replaceChildren();

    const allRoads = Array.from(roads.values());
    if (allRoads.length === 0) {
      return;
    }

    const SVG_NS = "http://www.w3.org/2000/svg";
    const structureAnchors: RoadPoint[] = [];
    for (const lm of getLandmarks()) {
      if (lm.role === "structure") {
        structureAnchors.push({ x: lm.centerX, y: lm.centerY });
        if (lm.anchors?.door && lm.widthRatio && lm.heightRatio) {
          structureAnchors.push({
            x: lm.centerX + (lm.anchors.door.x - 0.5) * lm.widthRatio,
            y: lm.centerY + (lm.anchors.door.y - 0.5) * lm.heightRatio,
          });
        }
      }
    }

    // Precompute road details + endpoint connectivity once (includes self-connections like P-loops!).
    const prepared = allRoads
      .map((road) => {
        const details = buildRoadInkDetails(road, safeW, safeH);
        if (!details.centerD) {
          return undefined;
        }
        const otherRoads = allRoads.filter((r) => r.id !== road.id);
        const startConnected =
          details.closed ||
          isRoadEndpointConnected(road.points[0]!, otherRoads, structureAnchors, {
            points: road.points,
            isStart: true,
          });
        const endConnected =
          details.closed ||
          isRoadEndpointConnected(
            road.points[road.points.length - 1]!,
            otherRoads,
            structureAnchors,
            { points: road.points, isStart: false },
          );
        return { road, details, startConnected, endConnected };
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== undefined);

    // --- Fast 3-Pass Painter Pipeline (zero SVG <mask> buffers, ~5 DOM nodes per road -> locked 60fps!) ---
    // Pass 1: Outer dark-sepia ink contours for ALL roads (rounded joins seamlessly curve bends & junctions).
    const outerLayer = document.createElementNS(SVG_NS, "g");
    outerLayer.setAttribute("class", "parchment-roads-outer");
    for (const { details } of prepared) {
      const outer = document.createElementNS(SVG_NS, "path");
      outer.setAttribute("d", details.centerD);
      outer.setAttribute("fill", "none");
      outer.setAttribute("stroke", details.accentStroke);
      outer.setAttribute("stroke-width", (details.widthPx + 3.4).toFixed(1));
      outer.setAttribute("stroke-opacity", "0.92");
      outer.setAttribute("stroke-linecap", "round");
      outer.setAttribute("stroke-linejoin", "round");
      outerLayer.appendChild(outer);
    }

    // Pass 2: Pure #ffffff road core cutout (vanishes into weathered parchment via multiply,
    // automatically fusing ALL X-crossings, T-junctions, P-loops, and circles with zero inner crossing lines!).
    const coreLayer = document.createElementNS(SVG_NS, "g");
    coreLayer.setAttribute("class", "parchment-roads-core");
    for (const { road, details, startConnected, endConnected } of prepared) {
      const core = document.createElementNS(SVG_NS, "path");
      core.setAttribute("d", details.centerD);
      core.setAttribute("fill", "none");
      core.setAttribute("stroke", "#ffffff");
      core.setAttribute("stroke-width", Math.max(8, details.widthPx - 0.6).toFixed(1));
      core.setAttribute("stroke-linecap", "round");
      core.setAttribute("stroke-linejoin", "round");
      coreLayer.appendChild(core);

      // For genuinely unconnected dead-end tips (NOT loops or self-connections!), open the blunt pill cap
      // cleanly with a tiny #ffffff tip-cut and draw lightweight drying-ink tapering nib strokes.
      const addDryingEnd = (isStart: boolean): void => {
        const sample = sampleRoadPointAndTangent(
          road.points,
          isStart ? 0 : 1,
          safeW,
          safeH,
          false,
        );
        const outX = isStart ? -sample.ux : sample.ux;
        const outY = isStart ? -sample.uy : sample.uy;
        const nx = -outY;
        const ny = outX;
        const halfW = details.widthPx * 0.5;
        const cutW = halfW + 4.5;

        // Open the rounded end cap so the road tapers open instead of terminating in a blunt pill cap.
        const c0x = sample.x - outX * 2.5 - nx * cutW;
        const c0y = sample.y - outY * 2.5 - ny * cutW;
        const c1x = sample.x - outX * 2.5 + nx * cutW;
        const c1y = sample.y - outY * 2.5 + ny * cutW;
        const c2x = sample.x + outX * (halfW + 6) + nx * cutW;
        const c2y = sample.y + outY * (halfW + 6) + ny * cutW;
        const c3x = sample.x + outX * (halfW + 6) - nx * cutW;
        const c3y = sample.y + outY * (halfW + 6) - ny * cutW;
        const capCut = document.createElementNS(SVG_NS, "polygon");
        capCut.setAttribute(
          "points",
          `${c0x.toFixed(1)},${c0y.toFixed(1)} ${c1x.toFixed(1)},${c1y.toFixed(1)} ${c2x.toFixed(1)},${c2y.toFixed(1)} ${c3x.toFixed(1)},${c3y.toFixed(1)}`,
        );
        capCut.setAttribute("fill", "#ffffff");
        coreLayer.appendChild(capCut);

        // Lightweight drying-ink tapered nib flicks (3 short segments per rail: 0.68 -> 0.36 -> 0.14 opacity).
        const stages: ReadonlyArray<{
          t0: number;
          t1: number;
          inward: number;
          w: number;
          op: number;
        }> = [
          { t0: -2.2, t1: 7.5, inward: 0.5, w: 1.6, op: 0.68 },
          { t0: 10.5, t1: 18.5, inward: 1.8, w: 1.15, op: 0.38 },
          { t0: 21.5, t1: 27.0, inward: 3.1, w: 0.8, op: 0.16 },
        ];
        for (const st of stages) {
          const dParts: string[] = [];
          for (const side of [-1, 1]) {
            const r0 = halfW + 0.6 - st.inward * 0.4;
            const r1 = halfW + 0.6 - st.inward;
            const x0 = sample.x + outX * st.t0 + nx * (side * r0);
            const y0 = sample.y + outY * st.t0 + ny * (side * r0);
            const x1 = sample.x + outX * st.t1 + nx * (side * r1);
            const y1 = sample.y + outY * st.t1 + ny * (side * r1);
            dParts.push(`M ${x0.toFixed(1)} ${y0.toFixed(1)} L ${x1.toFixed(1)} ${y1.toFixed(1)}`);
          }
          const taper = document.createElementNS(SVG_NS, "path");
          taper.setAttribute("d", dParts.join(" "));
          taper.setAttribute("fill", "none");
          taper.setAttribute("stroke", details.accentStroke);
          taper.setAttribute("stroke-width", String(st.w));
          taper.setAttribute("stroke-opacity", String(st.op));
          taper.setAttribute("stroke-linecap", "round");
          coreLayer.appendChild(taper);
        }
      };

      if (!startConnected) addDryingEnd(true);
      if (!endConnected) addDryingEnd(false);
    }

    // Pass 3: Combined rich hand-inked surface textures, inner borders, selection outline & hit targets.
    const detailLayer = document.createElementNS(SVG_NS, "g");
    detailLayer.setAttribute("class", "parchment-roads-details");
    for (const { road, details } of prepared) {
      const isSelected = selectedRoadId === road.id;
      const group = document.createElementNS(SVG_NS, "g");
      group.setAttribute("class", "parchment-road-group");
      group.dataset["roadId"] = road.id;
      group.dataset["styleKind"] = road.styleKind;
      group.dataset["selected"] = isSelected ? "true" : "false";

      if (details.innerLeftD && details.innerRightD) {
        const inner = document.createElementNS(SVG_NS, "path");
        inner.setAttribute("d", `${details.innerLeftD} ${details.innerRightD}`);
        inner.setAttribute("fill", "none");
        inner.setAttribute("stroke", details.accentStroke);
        inner.setAttribute("stroke-width", "1.1");
        inner.setAttribute("stroke-opacity", "0.72");
        inner.setAttribute("stroke-linecap", "round");
        inner.setAttribute("stroke-linejoin", "round");
        group.appendChild(inner);
      }

      if (details.primaryTextureD) {
        const primaryTex = document.createElementNS(SVG_NS, "path");
        primaryTex.setAttribute("class", "parchment-road-tex");
        primaryTex.setAttribute("d", details.primaryTextureD);
        primaryTex.setAttribute("fill", "none");
        primaryTex.setAttribute("stroke", details.accentStroke);
        primaryTex.setAttribute("stroke-width", "1.25");
        primaryTex.setAttribute("stroke-opacity", "0.78");
        primaryTex.setAttribute("stroke-linecap", "round");
        primaryTex.setAttribute("stroke-linejoin", "round");
        group.appendChild(primaryTex);
      }

      if (details.fineHatchD) {
        const fineHatch = document.createElementNS(SVG_NS, "path");
        fineHatch.setAttribute("class", "parchment-road-tex");
        fineHatch.setAttribute("d", details.fineHatchD);
        fineHatch.setAttribute("fill", "none");
        fineHatch.setAttribute("stroke", details.accentStroke);
        fineHatch.setAttribute("stroke-width", "0.85");
        fineHatch.setAttribute("stroke-opacity", "0.52");
        fineHatch.setAttribute("stroke-linecap", "round");
        fineHatch.setAttribute("stroke-linejoin", "round");
        group.appendChild(fineHatch);
      }

      // Optional pre-rasterized PNG bitmap swatch for custom sketched/novel road motifs (fast GPU blit).
      if (road.swatchSvg && !road.swatchSvg.startsWith("data:image/svg+xml")) {
        const totalPx = computePolylineLength(
          road.points.map((p) => ({ x: p.x * safeW, y: p.y * safeH })),
          details.closed,
        );
        const stampSize = Math.max(14, Math.min(24, details.widthPx * 0.82));
        const stampCount = Math.max(
          2,
          Math.min(18, Math.floor(totalPx / (stampSize * 1.45))),
        );
        const startI = details.closed ? 0 : 1;
        const endI = details.closed ? stampCount : stampCount - 1;
        for (let i = startI; i < endI; i += 1) {
          const sample = sampleRoadPointAndTangent(
            road.points,
            i / stampCount,
            safeW,
            safeH,
            details.closed,
          );
          const img = document.createElementNS(SVG_NS, "image");
          img.setAttribute("class", "parchment-road-tex");
          img.setAttribute("href", road.swatchSvg);
          img.setAttribute("x", (sample.x - stampSize * 0.5).toFixed(1));
          img.setAttribute("y", (sample.y - stampSize * 0.5).toFixed(1));
          img.setAttribute("width", stampSize.toFixed(1));
          img.setAttribute("height", stampSize.toFixed(1));
          img.setAttribute(
            "transform",
            `rotate(${sample.angleDeg.toFixed(1)} ${sample.x.toFixed(1)} ${sample.y.toFixed(1)})`,
          );
          img.setAttribute("opacity", "0.78");
          img.setAttribute("preserveAspectRatio", "xMidYMid meet");
          group.appendChild(img);
        }
      }

      if (isSelected) {
        const selHighlight = document.createElementNS(SVG_NS, "path");
        selHighlight.setAttribute("class", "parchment-road-selected-outline");
        selHighlight.setAttribute("d", details.centerD);
        selHighlight.setAttribute("fill", "none");
        selHighlight.setAttribute("stroke", "#4f2508");
        selHighlight.setAttribute("stroke-width", (details.widthPx + 6).toFixed(1));
        selHighlight.setAttribute("stroke-opacity", "0.28");
        selHighlight.setAttribute("stroke-linecap", "round");
        selHighlight.setAttribute("stroke-linejoin", "round");
        group.appendChild(selHighlight);
      }

      const hit = document.createElementNS(SVG_NS, "path");
      hit.setAttribute("class", "parchment-road-hit");
      hit.setAttribute("d", details.centerD);
      hit.setAttribute("fill", "none");
      hit.setAttribute("stroke", "transparent");
      hit.setAttribute("stroke-width", (details.widthPx + 14).toFixed(1));
      hit.setAttribute("stroke-linecap", "round");
      hit.setAttribute("stroke-linejoin", "round");
      hit.addEventListener("pointerdown", (ev) => {
        if (ev.button !== 0) {
          return;
        }
        if (activeTool === "erase") {
          ev.stopPropagation();
          confirmEraseRoad(road.id);
          return;
        }
        if (activeTool === "select" && !pendingPreview && !pendingRoad) {
          ev.stopPropagation();
          selectRoad(road.id);
          roadDragState = {
            roadId: road.id,
            pointerId: ev.pointerId,
            startClientX: ev.clientX,
            startClientY: ev.clientY,
            originPoints: road.points.map((p) => ({ x: p.x, y: p.y })),
            moved: false,
          };
          stage.dataset["draggingRoad"] = "true";
        }
      });
      group.appendChild(hit);
      detailLayer.appendChild(group);
    }

    roadsSvgLayer.append(outerLayer, coreLayer, detailLayer);
  };

  const removeRoad = (id: string): boolean => {
    if (!roads.has(id)) {
      return false;
    }
    roads.delete(id);
    if (selectedRoadId === id) {
      selectedRoadId = null;
      roadSelectionDock.hidden = true;
    }
    renderRoadsLayer();
    retargetAllNpcRuntimes();
    emitChange();
    return true;
  };

  const getItemsInTown = (town: Readonly<TownRecord>): ParchmentItemState[] => {
    const b = getTownBounds(town);
    const list: ParchmentItemState[] = [];
    for (const item of items.values()) {
      if (isPointInsideRect(item.centerX, item.centerY, b)) {
        list.push(item);
      }
    }
    return list;
  };

  const getMapContextForPoint = (
    x?: number,
    y?: number,
  ): string | undefined => {
    if (x !== undefined && y !== undefined && realmState.towns.length > 0) {
      const ownerTown = findTownContainingPoint(x, y, realmState.towns);
      if (ownerTown) {
        const tb = getTownBounds(ownerTown);
        const townLandmarks = getLandmarks().filter((lm) =>
          isPointInsideRect(lm.centerX, lm.centerY, tb),
        );
        if (townLandmarks.length > 0) {
          return buildMapContextFromLandmarks(townLandmarks);
        }
      }
    }
    return buildMapContextFromLandmarks(getLandmarks());
  };

  const getMapContext = (): string | undefined =>
    buildMapContextFromLandmarks(getLandmarks());

  const retargetAllNpcRuntimes = (): void => {
    const landmarks = getLandmarks();
    for (const item of items.values()) {
      if (item.npcRuntime) {
        retargetNpcRuntime(
          item.npcRuntime,
          item.centerX,
          item.centerY,
          landmarks,
          resolveNpcRoadPath,
        );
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
        return `King / Ruler · ${modeWord}`;
      }
      const { width: stageW, height: stageH } = getStageSize();
      const rx = (rect.left + rect.width * 0.5) / Math.max(1, stageW);
      const ry = (rect.top + rect.height * 0.5) / Math.max(1, stageH);
      const townHousing = getHousingForPoint(rx, ry);
      const housingText = progression.sandboxMode
        ? "Sandbox"
        : `${townHousing.town ? `${townHousing.town.name} ` : ""}Housing ${townHousing.housingUsed}/${townHousing.housingCapacity}`;
      return `NPC · ${modeWord} · ${housingText}`;
    }
    if (foundingStage === "need_main_building") {
      return `Main Castle · ${modeWord}`;
    }
    const modePrefix =
      activePenMode === "nature"
        ? "Nature · "
        : activePenMode === "landmark"
          ? "Landmark · "
          : "";
    return `${modePrefix}${Math.round(rect.width)}×${Math.round(rect.height)}px · ${modeWord}`;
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
      setElementWithInkIcon(
        locateBeaconTag,
        npc.isRuler ? "badge-crown" : undefined,
        `${npc.label} · Inside ${insideBuilding.label}`,
        14,
      );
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
      setElementWithInkIcon(
        locateBeaconTag,
        npc.isRuler ? "badge-crown" : undefined,
        stepLabel ? `${npc.label} · ${stepLabel}` : npc.label,
        14,
      );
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
    const insideBuilding = npc.insideStructureId
      ? items.get(npc.insideStructureId)
      : undefined;
    const focusX = insideBuilding ? insideBuilding.centerX : npc.centerX;
    const focusY = insideBuilding ? insideBuilding.centerY : npc.centerY;
    targetCamera = clampCameraToBoundary(
      { centerX: focusX, centerY: focusY, zoom: targetCamera.zoom },
      targetBoundary,
    );
    ensureCameraLoopRunning();
    syncLocateBeaconPosition();
    // Restart ring animation cleanly.
    delete locateBeacon.dataset["active"];
    void locateBeacon.offsetWidth;
    locateBeacon.dataset["active"] = "true";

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
    const castleHousing = getHousingForPoint(castle.centerX, castle.centerY);
    const castleTown = castleHousing.town;
    const housingText = `${castleHousing.housingUsed}/${castleHousing.housingCapacity}`;
    setElementWithInkIcon(castleTitleEl, "badge-star", castle.label, 15);

    const castleTownBounds = castleTown ? getTownBounds(castleTown) : undefined;
    const npcs = Array.from(items.values())
      .filter(
        (i) =>
          i.role === "npc" &&
          (!castleTownBounds || isPointInsideRect(i.centerX, i.centerY, castleTownBounds)),
      )
      .sort((a, b) => Number(b.isRuler) - Number(a.isRuler) || a.order - b.order);

    const foundingStage = getActiveFoundingStage();
    castleSubtitleEl.textContent = `${castleTown ? castleTown.name : currentScaleRule.label} · ${npcs.length} Folk · Housing ${housingText}`;
    castleSubtitleEl.dataset["working"] = "true";

    castleRecruitNpcBtn.disabled = isPenBusy();
    setInkTooltip(
      castleRecruitNpcBtn,
      isPenBusy()
        ? "Ink pen is currently drawing — wait for it to return"
        : foundingStage === "need_ruler"
          ? "Crown your founding King, Queen, or Ruler"
          : `Recruit new townsfolk (Housing ${housingText})`,
      "top",
    );

    castleNpcList.replaceChildren();
    if (npcs.length === 0) {
      const empty = document.createElement("div");
      empty.className = "parchment-castle-empty";
      empty.textContent =
        foundingStage === "need_ruler"
          ? "No ruler crowned yet. Click the folk seal above to crown your King or Queen."
          : "No townsfolk on the parchment yet. Click the folk seal above to recruit.";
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
      nameLine.className = "parchment-castle-npc-name parchment-title-with-icon";
      setElementWithInkIcon(
        nameLine,
        npc.isRuler ? "badge-crown" : !npc.canWork ? "badge-playful" : undefined,
        npc.label,
        14,
      );

      const roleLine = document.createElement("div");
      roleLine.className = "parchment-castle-npc-role";
      const upkeepText = npc.foodUpkeep > 0 ? ` · ${npc.foodUpkeep} Food/loop` : "";
      roleLine.textContent = `${npc.npcRole || "Townsfolk"}${upkeepText}`;

      const locLine = document.createElement("div");
      locLine.className = "parchment-castle-npc-loc";
      const insideBuilding = npc.insideStructureId
        ? items.get(npc.insideStructureId)
        : undefined;
      if (npc.isHungry) {
        locLine.dataset["hungry"] = "true";
        locLine.textContent = insideBuilding
          ? `Hungry · resting in ${insideBuilding.label}`
          : "Hungry · standing still";
      } else if (insideBuilding) {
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
        const warnRow = document.createElement("div");
        warnRow.className = "parchment-castle-npc-warn-icons";
        if (npc.isHungry) {
          const ic = createInkIconElement("status-hungry", { size: 16 });
          setInkTooltip(ic, `Hungry — needs ${npc.foodUpkeep} Food`, "top");
          warnRow.appendChild(ic);
        }
        if (hasWorkWarn) {
          const ic = createInkIconElement("status-no-work", { size: 16 });
          setInkTooltip(ic, npc.fitResult?.workIssue || "No matching workplace", "top");
          warnRow.appendChild(ic);
        }
        if (hasRestWarn) {
          const ic = createInkIconElement("status-no-rest", { size: 16 });
          setInkTooltip(ic, npc.fitResult?.restIssue || "No rest place", "top");
          warnRow.appendChild(ic);
        }
        info.appendChild(warnRow);
      }

      const actions = document.createElement("div");
      actions.className = "parchment-castle-npc-actions parchment-castle-npc-actions--circles";

      const locateBtn = createInkIconCircleButton(
        "action-locate",
        `Locate ${npc.label}`,
        insideBuilding
          ? `Reveal ${npc.label} inside ${insideBuilding.label}`
          : `Spotlight ${npc.label} on the parchment`,
        "default",
        18,
      );
      locateBtn.classList.add("parchment-circle-btn--sm");
      locateBtn.dataset["castleAction"] = "locate-npc";
      locateBtn.dataset["npcId"] = npc.id;
      locateBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        locateNpc(npc.id);
      });

      const inspectBtn = createInkIconCircleButton(
        "action-inspect",
        `Inspect ${npc.label}`,
        `Inspect ${npc.label}'s behavior loop`,
        "default",
        18,
      );
      inspectBtn.classList.add("parchment-circle-btn--sm");
      inspectBtn.dataset["castleAction"] = "inspect-npc";
      inspectBtn.dataset["npcId"] = npc.id;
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

  const renderBuildingInspector = (structure: ParchmentItemState): void => {
    const thumbUrl = getItemDisplayUrl(structure);
    if (buildingThumb.src !== thumbUrl) {
      buildingThumb.src = thumbUrl;
    }
    buildingThumb.alt = structure.label;

    setElementWithInkIcon(
      buildingTitleEl,
      structure.isMainBuilding ? "badge-star" : undefined,
      structure.label,
      15,
    );
    const scaleWord = SCALE_RULES[structure.scaleLevel].label;
    const insideWord = structure.concealsInside ? "Enclosed" : "Open-air";
    const restWord = structure.supportsRest ? " · Rest" : "";
    buildingSubtitleEl.textContent = `${structure.isMainBuilding ? "Main Castle · " : ""}${scaleWord} · ${insideWord}${restWord}`;
    buildingSubtitleEl.dataset["working"] = "true";

    const ownerTown = findTownContainingPoint(
      structure.centerX,
      structure.centerY,
      realmState.towns,
    );
    const showInspectorRecruit = shouldShowHousingRecruitButton(
      structure,
      ownerTown,
      ownerTown ? getItemsInTown(ownerTown) : [],
    );
    buildingInspectorRecruitBtn.hidden = !showInspectorRecruit;
    if (showInspectorRecruit && ownerTown) {
      const townStats = getTownHousingCounts(ownerTown);
      buildingInspectorRecruitBtn.disabled = isPenBusy();
      setInkTooltip(
        buildingInspectorRecruitBtn,
        isPenBusy()
          ? "Ink pen is busy drawing — wait for it to return"
          : progression.sandboxMode
            ? `Create NPC in ${ownerTown.name} (∞ housing)`
            : `Create NPC in ${ownerTown.name} (${townStats.housingUsed}/${townStats.housingCapacity} housing)`,
        "top",
      );
    }

    // Compact F13 icon chips showing what this building provides
    buildingEconomyEl.replaceChildren();
    if (structure.housingSlots > 0) {
      const hChip = createResourceChip("res-housing", `+${structure.housingSlots}`, "gain");
      setInkTooltip(hChip, `Provides +${structure.housingSlots} housing slots`, "top");
      buildingEconomyEl.appendChild(hChip);
    }
    if (structure.visitYield) {
      const entries: Array<{ id: "res-ink" | "res-coins" | "res-supplies"; val: number }> = [
        { id: "res-ink", val: structure.visitYield.ink },
        { id: "res-coins", val: structure.visitYield.coins },
        { id: "res-supplies", val: structure.visitYield.supplies },
      ];
      for (const e of entries) {
        if (e.val <= 0) continue;
        const chip = createResourceChip(e.id, `+${e.val}`, "gain");
        setInkTooltip(chip, "Earned when a fitted worker works here", "top");
        buildingEconomyEl.appendChild(chip);
      }
    }
    if (structure.conversion) {
      const conv = document.createElement("span");
      conv.className = "parchment-catalog-stat-tag parchment-catalog-stat-conv";
      conv.textContent = structure.conversion.description;
      buildingEconomyEl.appendChild(conv);
    }
    buildingEconomyEl.hidden = buildingEconomyEl.childElementCount === 0;

    const passiveText = structure.isMainBuilding
      ? `Passive tribute: ${formatRewardShort(computeMainCastlePassiveYield(activeScale))} / ${Math.round(MAIN_CASTLE_PASSIVE_INTERVAL_MS / 1000)}s`
      : "";
    const rolesText =
      structure.workRoles.length > 0
        ? `Roles: ${structure.workRoles.slice(0, 4).join(", ")}`
        : "";
    buildingSummaryEl.textContent = [structure.economySummary, passiveText, rolesText]
      .filter(Boolean)
      .join(" · ");
    buildingSummaryEl.hidden = !buildingSummaryEl.textContent.trim();

    // Find all NPCs living, working, resting, or visiting this building
    const landmarks = getLandmarks();
    const numbered = getNumberedLandmarkNames(landmarks);
    const displayName = (numbered.get(structure.id)?.displayName ?? structure.label).toLowerCase();
    const subjLower = structure.subject.toLowerCase();

    const connected: Array<{ npc: ParchmentItemState; relations: string[] }> = [];
    for (const candidate of items.values()) {
      if (candidate.role !== "npc") continue;
      const rels: string[] = [];
      if (candidate.insideStructureId === structure.id) {
        rels.push("Inside now");
      }
      const fitsWork =
        candidate.canWork &&
        Boolean(candidate.fitResult?.workableStructureIds.includes(structure.id));
      let targetsWork = false;
      let targetsRest = false;
      let targetsVisit = false;
      const steps = candidate.npcRuntime?.loop.steps ?? [];
      for (const step of steps) {
        const tgt = step.target.trim().toLowerCase();
        const verdictMatch = candidate.fitResult?.stepVerdicts.some(
          (v) => v.order === step.order && v.structureId === structure.id,
        );
        const nameMatch =
          verdictMatch ||
          tgt === displayName ||
          tgt === subjLower ||
          (subjLower.length >= 3 && tgt.includes(subjLower));
        if (!nameMatch) continue;
        if (step.action === "rest") {
          targetsRest = true;
        } else if (step.action !== "wait" && step.action !== "move_to") {
          targetsWork = true;
        } else {
          targetsVisit = true;
        }
      }
      if (targetsWork || fitsWork) rels.push("Works");
      if (targetsRest || (structure.housingSlots > 0 && candidate.isRuler && structure.isMainBuilding)) {
        rels.push("Rests / Lives");
      } else if (targetsVisit && rels.length === 0) {
        rels.push("Visits");
      }
      if (rels.length > 0) {
        connected.push({ npc: candidate, relations: rels });
      }
    }

    buildingFolkList.replaceChildren();
    if (connected.length === 0) {
      const empty = document.createElement("div");
      empty.className = "parchment-castle-empty";
      empty.textContent = "No townsfolk assigned to this place yet.";
      buildingFolkList.appendChild(empty);
      return;
    }

    for (const { npc, relations } of connected) {
      const row = document.createElement("div");
      row.className = "parchment-castle-npc-row parchment-building-folk-row";

      const thumb = document.createElement("img");
      thumb.className = "parchment-castle-npc-thumb";
      thumb.src = getItemDisplayUrl(npc);
      thumb.alt = npc.label;
      thumb.draggable = false;

      const info = document.createElement("div");
      info.className = "parchment-castle-npc-info";
      const nameLine = document.createElement("div");
      nameLine.className = "parchment-castle-npc-name parchment-title-with-icon";
      setElementWithInkIcon(
        nameLine,
        npc.isRuler ? "badge-crown" : !npc.canWork ? "badge-playful" : undefined,
        npc.label,
        13,
      );
      const relLine = document.createElement("div");
      relLine.className = "parchment-castle-npc-role";
      relLine.textContent = `${npc.npcRole || "Townsfolk"} · ${relations.join(" · ")}`;
      info.append(nameLine, relLine);

      const locateBtn = createInkIconCircleButton(
        "action-locate",
        `Locate ${npc.label}`,
        `Spotlight ${npc.label}`,
        "default",
        18,
      );
      locateBtn.classList.add("parchment-circle-btn--sm");
      locateBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        locateNpc(npc.id);
      });

      row.append(thumb, info, locateBtn);
      buildingFolkList.appendChild(row);
    }
  };

  const createFavStarSvg = (filled: boolean): SVGSVGElement => {
    const SVG_NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("viewBox", "0 0 20 20");
    svg.setAttribute("class", "parchment-fav-star-svg");
    svg.setAttribute("aria-hidden", "true");
    const star = document.createElementNS(SVG_NS, "path");
    star.setAttribute(
      "d",
      "M10 2.1 L12.35 7.0 L17.7 7.75 L13.8 11.5 L14.75 16.85 L10 14.3 L5.25 16.85 L6.2 11.5 L2.3 7.75 L7.65 7.0 Z",
    );
    star.setAttribute("fill", filled ? "#e2a928" : "none");
    star.setAttribute("stroke", "#1f1208");
    star.setAttribute("stroke-width", filled ? "1.65" : "1.55");
    star.setAttribute("stroke-linejoin", "round");
    svg.appendChild(star);
    return svg;
  };

  const getCatalogEntriesForCurrentMode = (
    kind: BlueprintKind,
  ): ReadonlyArray<BlueprintEntry> => {
    if (isRememberedCatalogBlockedForFounding(kind, getActiveFoundingStage())) {
      return [];
    }
    const allForKind = blueprintCatalog
      .getByKind(kind)
      .filter((entry) => !isStarterUniqueBlueprint(entry));
    if (kind !== "structure") {
      return allForKind;
    }
    if (activePenMode === "road" || activePenMode === "town" || activePenMode === "continent") {
      return [];
    }
    return allForKind.filter((entry) => {
      const effCat = entry.creationCategory ?? classifyCreationCategory(entry.subject);
      if (activePenMode === "nature") {
        return effCat === "nature";
      }
      if (activePenMode === "landmark") {
        return effCat === "landmark";
      }
      // Structure pen mode: show only buildings/structures (never nature or outdoor landmarks)
      return effCat !== "nature" && effCat !== "landmark";
    });
  };

  const renderCatalogSheet = (): void => {
    if (!catalogOpen) {
      return;
    }

    const kindEntries = getCatalogEntriesForCurrentMode(catalogKind);
    // Hide the contextual catalog immediately whenever it has no remembered items for this pen mode.
    if (kindEntries.length === 0) {
      setCatalogOpen(false);
      return;
    }

    const isNpcCatalog = catalogKind === "npc";
    const modeTitle = isNpcCatalog
      ? "Remembered NPCs"
      : activePenMode === "nature"
        ? "Remembered Nature"
        : activePenMode === "landmark"
          ? "Remembered Landmarks"
          : "Remembered Buildings";
    const modePlaceholder = isNpcCatalog
      ? "Search NPCs, roles, loops…"
      : activePenMode === "nature"
        ? "Search trees, forests, rivers…"
        : activePenMode === "landmark"
          ? "Search wells, gates, arches…"
          : "Search buildings, stats, tags…";
    catalogSheet.dataset["catalogKind"] = catalogKind;
    catalogTitleEl.textContent = modeTitle;
    catalogSheet.setAttribute("aria-label", `${modeTitle} catalog`);
    catalogSearchInput.placeholder = modePlaceholder;

    const favCount = kindEntries.reduce((acc, e) => acc + (e.favorite ? 1 : 0), 0);
    catalogSubtitleEl.textContent =
      favCount > 0
        ? `${kindEntries.length} saved · ${favCount} fav`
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
        iconBox.appendChild(createFavStarSvg(true));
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
      favBtn.appendChild(createFavStarSvg(entry.favorite));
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
            ? "Playful · no yield"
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
        const townHousing = getHousingForPoint();
        const housingCheck = checkHousingCapacity(
          progression,
          townHousing.housingUsed,
          townHousing.housingCapacity,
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
    // Never open remembered builds during founding Main Building or Ruler creation, or when empty.
    if (
      isRememberedCatalogBlockedForFounding(targetKind, getActiveFoundingStage()) ||
      getCatalogEntriesForCurrentMode(targetKind).length === 0
    ) {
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
    if (getCatalogEntriesForCurrentMode(kind).length === 0) {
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
    const existingSameRole = Array.from(items.values()).filter(
      (i) => i.role === role,
    );
    const focusCam = targetCamera;
    const focusedTown =
      role === "map"
        ? undefined
        : resolveFocusedTownForPlacement(
            focusCam.centerX,
            focusCam.centerY,
            focusCam.zoom,
            realmState,
            selectedTownId,
          );
    const occupiedPoints = Array.from(items.values())
      .filter((i) => i.role !== "map")
      .map((i) => ({ x: i.centerX, y: i.centerY }));

    return pickFocusedCatalogCenter({
      ...(focusedTown ? { focusedTown } : {}),
      cameraCenterX: focusCam.centerX,
      cameraCenterY: focusCam.centerY,
      zoom: focusCam.zoom,
      boundary: targetBoundary,
      catalogOpen,
      existingSameRoleCount: existingSameRole.length,
      occupiedPoints,
    });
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

    if (
      isStarterUniqueBlueprint(entry) ||
      isRememberedCatalogBlockedForFounding(entry.kind, getActiveFoundingStage())
    ) {
      setCatalogOpen(false);
      showStatusMessage(
        entry.kind === "npc"
          ? "Draw a unique Ruler — remembered NPCs cannot be used for your Ruler."
          : "Draw a unique Main Building — remembered builds cannot be used for your Main Building.",
        "warning",
        4200,
      );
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
      const clampedCenter = clampPointToLevelBoundary(
        (placementRect.left + placementRect.width * 0.5) / Math.max(stageW, 1),
        (placementRect.top + placementRect.height * 0.5) / Math.max(stageH, 1),
        targetBoundary,
      );
      centerX = clampedCenter.x;
      centerY = clampedCenter.y;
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

    const isCatalogOutsideTown =
      entry.kind === "structure" &&
      !entry.isMainBuilding &&
      realmState.towns.length > 0 &&
      findTownContainingPoint(centerX, centerY, realmState.towns) === undefined;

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
      housingSlots: isCatalogOutsideTown ? 0 : entry.housingSlots,
      housingCost: entry.housingCost,
      foodUpkeep: entry.foodUpkeep ?? (entry.kind === "npc" ? (entry.canWork ? 2 : 1) : 0),
      visitYield: isCatalogOutsideTown
        ? { ink: 0, coins: 0, supplies: 0 }
        : entry.visitYield
          ? { ...entry.visitYield }
          : undefined,
      ...(!isCatalogOutsideTown && entry.conversion !== undefined
        ? {
            conversion: {
              input: { ...entry.conversion.input },
              output: { ...entry.conversion.output },
              trigger: entry.conversion.trigger,
              description: entry.conversion.description,
            },
          }
        : {}),
      ...(!isCatalogOutsideTown && entry.workRoles !== undefined
        ? { workRoles: [...entry.workRoles] }
        : isCatalogOutsideTown
          ? { workRoles: [] }
          : {}),
      ...(isCatalogOutsideTown
        ? { supportsRest: false }
        : entry.supportsRest !== undefined
          ? { supportsRest: entry.supportsRest }
          : {}),
      sizeCategory: entry.sizeCategory,
      ...(entry.recommendedScale !== undefined
        ? { recommendedScale: entry.recommendedScale }
        : {}),
      ...(entry.anchors !== undefined ? { anchors: entry.anchors } : {}),
      ...(entry.creationCategory !== undefined
        ? { creationCategory: entry.creationCategory }
        : {}),
      catalogCategory: entry.catalogCategory,
      ...(entry.drawingPrompt !== undefined
        ? { drawingPrompt: entry.drawingPrompt }
        : {}),
      ...(savedDraft !== undefined ? { regionDraft: savedDraft } : {}),
      sourceBlueprintId: entry.id,
      concealsInside: isCatalogOutsideTown ? false : entry.concealsInside,
      canWork: entry.canWork,
      grantsWorkYield: entry.grantsWorkYield,
      summary: entry.summary,
      source: entry.categorySource,
      loop: entry.loop
        ? (JSON.parse(JSON.stringify(entry.loop)) as CompiledNpcLoop)
        : undefined,
      loopInstruction: entry.loopInstruction,
    });

    // Hide the right-hand folio if the fitted preview or confirm bar (in screen space) would overlap it.
    if (catalogOpen && pendingPreview) {
      const previewBox = getPreviewBox(pendingPreview, stageW, stageH);
      const screenPreviewBox = worldRectToScreenRect(
        previewBox,
        camera,
        stageW,
        stageH,
      );
      const previewRightEdge = Math.max(
        screenPreviewBox.left + screenPreviewBox.width,
        screenPreviewBox.left + screenPreviewBox.width * 0.5 + 150,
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

  const getActiveOuterMargin = (): number =>
    getCameraOuterMarginForSurface(getParchmentSurfaceMode(realmState.worldStage));

  let applyWorldStageBoundary = (
    _nextStage: WorldMapStage,
    _zoomOutOverview = false,
  ): void => {};
  let focusCameraOnWorldPoint = (
    _centerX: number,
    _centerY: number,
    _targetZoom?: number,
  ): void => {};
  let onRealmDeselectItems = (): void => {};
  let requestFullLayout = (): void => {};

  const renderCostChipsRow = (
    host: HTMLElement,
    cost: Readonly<ResourceBundle>,
  ): void => {
    host.replaceChildren();
    if (progression.sandboxMode) {
      const span = document.createElement("span");
      span.className = "parchment-catalog-stat-tag parchment-catalog-stat-gain";
      span.textContent = "Free in Sandbox";
      host.appendChild(span);
      return;
    }
    const entries: Array<{
      id: "res-ink" | "res-coins" | "res-supplies";
      val: number;
      have: number;
    }> = [
      { id: "res-ink", val: cost.ink, have: progression.resources.ink },
      { id: "res-coins", val: cost.coins, have: progression.resources.coins },
      { id: "res-supplies", val: cost.supplies, have: progression.resources.supplies },
    ];
    for (const e of entries) {
      if (e.val <= 0) continue;
      host.appendChild(
        createResourceChip(e.id, `−${e.val}`, e.have < e.val ? "deficit" : "normal"),
      );
    }
  };

  const SVG_NS_CONTINENTS = "http://www.w3.org/2000/svg";
  const continentsCommittedGroup = document.createElementNS(SVG_NS_CONTINENTS, "g");
  continentsCommittedGroup.setAttribute("class", "parchment-continents-committed");
  const continentTraceGroup = document.createElementNS(SVG_NS_CONTINENTS, "g");
  continentTraceGroup.setAttribute("class", "parchment-continent-trace-layer");
  const continentTracePathEl = document.createElementNS(SVG_NS_CONTINENTS, "path");
  continentTracePathEl.setAttribute("class", "parchment-continent-trace");
  continentTracePathEl.setAttribute("fill", "none");
  continentTracePathEl.setAttribute("vector-effect", "non-scaling-stroke");
  continentTracePathEl.style.display = "none";
  const continentStartBeaconEl = document.createElementNS(SVG_NS_CONTINENTS, "circle");
  continentStartBeaconEl.setAttribute("class", "parchment-continent-start-ring");
  continentStartBeaconEl.setAttribute("vector-effect", "non-scaling-stroke");
  continentStartBeaconEl.style.display = "none";
  continentTraceGroup.append(continentTracePathEl, continentStartBeaconEl);
  continentsSvgLayer.append(continentsCommittedGroup, continentTraceGroup);

  let continentTraceRafId: number | undefined;

  const renderContinentTraceOnly = (): void => {
    const { width: stageW, height: stageH } = getStageSize();
    const safeW = Math.max(1, Math.round(stageW));
    const safeH = Math.max(1, Math.round(stageH));
    continentsSvgLayer.setAttribute("viewBox", `0 0 ${safeW} ${safeH}`);

    const previewPts = pendingContinent?.points ?? continentTraceState?.points;
    if (previewPts && previewPts.length >= 2) {
      const closed = Boolean(pendingContinent || continentTraceState?.nearClose);
      // Fast lightweight polyline path during active freehand drag (avoids expensive curve rebuilding 60x/sec);
      // smooth quadratic curve is used once the loop is closed in `pendingContinent`.
      let d = "";
      if (pendingContinent) {
        d = buildSmoothRoadPathD(previewPts, safeW, safeH, true);
      } else {
        const parts: string[] = [];
        for (let i = 0; i < previewPts.length; i += 1) {
          const p = previewPts[i]!;
          parts.push(
            `${i === 0 ? "M" : "L"}${(p.x * safeW).toFixed(1)} ${(p.y * safeH).toFixed(1)}`,
          );
        }
        if (closed) {
          parts.push("Z");
        }
        d = parts.join(" ");
      }
      if (d) {
        continentTracePathEl.setAttribute(
          "class",
          closed
            ? "parchment-continent-trace parchment-continent-trace--closed"
            : "parchment-continent-trace",
        );
        continentTracePathEl.setAttribute("d", d);
        continentTracePathEl.setAttribute("fill", closed ? "rgba(110, 74, 34, 0.08)" : "none");
        continentTracePathEl.style.display = "";
      } else {
        continentTracePathEl.style.display = "none";
      }
      if (continentTraceState && previewPts.length >= 1) {
        const startPt = previewPts[0]!;
        const invZoom = clamp(1 / Math.max(0.05, camera.zoom), 1, 20);
        continentStartBeaconEl.setAttribute(
          "class",
          continentTraceState.nearClose
            ? "parchment-continent-start-ring parchment-continent-start-ring--ready"
            : "parchment-continent-start-ring",
        );
        continentStartBeaconEl.setAttribute("cx", (startPt.x * safeW).toFixed(1));
        continentStartBeaconEl.setAttribute("cy", (startPt.y * safeH).toFixed(1));
        continentStartBeaconEl.setAttribute(
          "r",
          ((continentTraceState.nearClose ? 13 : 9) * invZoom).toFixed(1),
        );
        continentStartBeaconEl.style.display = "";
      } else {
        continentStartBeaconEl.style.display = "none";
      }
    } else {
      continentTracePathEl.style.display = "none";
      continentStartBeaconEl.style.display = "none";
    }
  };

  const scheduleContinentTraceRender = (): void => {
    if (continentTraceRafId !== undefined) {
      return;
    }
    continentTraceRafId = window.requestAnimationFrame(() => {
      continentTraceRafId = undefined;
      renderContinentTraceOnly();
    });
  };

  const renderContinentsLayer = (): void => {
    const SVG_NS = SVG_NS_CONTINENTS;
    const { width: stageW, height: stageH } = getStageSize();
    const safeW = Math.max(1, Math.round(stageW));
    const safeH = Math.max(1, Math.round(stageH));
    continentsSvgLayer.setAttribute("viewBox", `0 0 ${safeW} ${safeH}`);
    continentsCommittedGroup.replaceChildren();
    stage.dataset["hasContinents"] = realmState.continents.length > 0 ? "true" : "false";

    for (const continent of realmState.continents) {
      const { outlineD, innerHatchD, rippleD, rippleOuterD } =
        buildContinentCoastlineSvgPaths(continent, safeW, safeH);
      if (!outlineD) continue;

      const isActive = continent.id === realmState.activeContinentId;
      const isSelected = continent.id === selectedContinentId;
      const isAdjustingCont = continent.id === adjustingContinentId;
      const group = document.createElementNS(SVG_NS, "g");
      group.setAttribute("class", "parchment-continent-group");
      group.dataset["continentId"] = continent.id;
      group.dataset["active"] = isActive ? "true" : "false";
      group.dataset["selected"] = isSelected ? "true" : "false";
      group.dataset["adjusting"] = isAdjustingCont ? "true" : "false";

      // Clickable landmass hit fill (subtle warm parchment tone; multiply-friendly)
      const hitFill = document.createElementNS(SVG_NS, "path");
      hitFill.setAttribute("class", "parchment-continent-fill");
      hitFill.setAttribute("d", outlineD);
      group.appendChild(hitFill);

      // Outer & primary coastal sea-ripple wave hatching rings (non-scaling-stroke stays razor-sharp at world zoom!)
      if (rippleOuterD) {
        const ripplesOuter = document.createElementNS(SVG_NS, "path");
        ripplesOuter.setAttribute("class", "parchment-continent-ripples-outer");
        ripplesOuter.setAttribute("d", rippleOuterD);
        ripplesOuter.setAttribute("fill", "none");
        ripplesOuter.setAttribute("vector-effect", "non-scaling-stroke");
        group.appendChild(ripplesOuter);
      }
      if (rippleD) {
        const ripples = document.createElementNS(SVG_NS, "path");
        ripples.setAttribute("class", "parchment-continent-ripples");
        ripples.setAttribute("d", rippleD);
        ripples.setAttribute("fill", "none");
        ripples.setAttribute("vector-effect", "non-scaling-stroke");
        group.appendChild(ripples);
      }

      // Interior shoreline dip-pen bluff/cliff hachures
      if (innerHatchD) {
        const innerHatch = document.createElementNS(SVG_NS, "path");
        innerHatch.setAttribute("class", "parchment-continent-inner-hatch");
        innerHatch.setAttribute("d", innerHatchD);
        innerHatch.setAttribute("fill", "none");
        innerHatch.setAttribute("vector-effect", "non-scaling-stroke");
        group.appendChild(innerHatch);
      }

      // Primary hand-inked shoreline
      const outline = document.createElementNS(SVG_NS, "path");
      outline.setAttribute("class", "parchment-continent-outline");
      outline.setAttribute("d", outlineD);
      outline.setAttribute("fill", "none");
      outline.setAttribute("vector-effect", "non-scaling-stroke");
      group.appendChild(outline);

      // Scale-compensated hand-inked cartographic continent name near top-interior of continent
      const labelY =
        continent.bounds.minY * safeH +
        Math.min(
          (continent.bounds.maxY - continent.bounds.minY) * safeH * 0.2,
          (continent.centroid.y - continent.bounds.minY) * safeH * 0.55,
        );
      const labelPin = document.createElementNS(SVG_NS, "g");
      labelPin.setAttribute("class", "parchment-continent-label-pin");
      labelPin.setAttribute(
        "transform",
        `translate(${(continent.centroid.x * safeW).toFixed(1)}, ${labelY.toFixed(1)})`,
      );
      const labelScale = document.createElementNS(SVG_NS, "g");
      labelScale.setAttribute("class", "parchment-map-pin-scale");
      const label = document.createElementNS(SVG_NS, "text");
      label.setAttribute("class", "parchment-continent-label");
      label.setAttribute("x", "0");
      label.setAttribute("y", "0");
      label.setAttribute("text-anchor", "middle");
      label.textContent = isActive ? `✦ ${continent.name} ✦` : continent.name;
      labelScale.appendChild(label);
      labelPin.appendChild(labelScale);
      group.appendChild(labelPin);

      group.addEventListener("pointerdown", (ev) => {
        if (ev.button !== 0 || (activeTool !== "select" && activeTool !== "erase")) {
          return;
        }
        // Only interact with continents when actually zoomed out to World-Map / Continent zoom!
        if (getMapZoomTier(camera.zoom, realmState.worldStage) !== "world") {
          return;
        }
        ev.stopPropagation();
        if (activeTool === "erase") {
          confirmEraseContinent(continent);
          return;
        }
        selectContinent(continent.id);
        if (adjustingContinentId === continent.id) {
          startContinentMoveDrag(continent, ev.pointerId, ev.clientX, ev.clientY);
        }
      });

      continentsCommittedGroup.appendChild(group);
    }

    renderContinentTraceOnly();
  };

  const renderTownsLayer = (): void => {
    const SVG_NS = "http://www.w3.org/2000/svg";
    const { width: stageW, height: stageH } = getStageSize();
    const safeW = Math.max(1, Math.round(stageW));
    const safeH = Math.max(1, Math.round(stageH));
    townsSvgLayer.setAttribute("viewBox", `0 0 ${safeW} ${safeH}`);
    townsSvgLayer.replaceChildren();

    const showTownBorders =
      isWildernessUnlocked(realmState.worldStage) ||
      realmState.towns.length > 1 ||
      isTownOverviewLod(camera.zoom, realmState.worldStage);

    if (showTownBorders) {
      for (const town of realmState.towns) {
        const bounds = getTownBounds(town);
        const { perimeterD, cornerTicksD } = buildTownBorderSvgPaths(
          bounds,
          safeW,
          safeH,
          hashTownSeed(town.id),
        );
        const isSelected = town.id === selectedTownId;
        const isAdjustingTown = town.id === adjustingTownId;
        const g = document.createElementNS(SVG_NS, "g");
        g.setAttribute("class", "parchment-town-group");
        g.dataset["townId"] = town.id;
        g.dataset["capital"] = town.isCapital ? "true" : "false";
        g.dataset["selected"] = isSelected ? "true" : "false";
        g.dataset["adjusting"] = isAdjustingTown ? "true" : "false";

        // Hit rectangle for whole-town selection at overview zoom
        const hitRect = document.createElementNS(SVG_NS, "rect");
        hitRect.setAttribute("class", "parchment-town-hit");
        hitRect.setAttribute("x", (bounds.minX * safeW).toFixed(1));
        hitRect.setAttribute("y", (bounds.minY * safeH).toFixed(1));
        hitRect.setAttribute("width", (bounds.width * safeW).toFixed(1));
        hitRect.setAttribute("height", (bounds.height * safeH).toFixed(1));
        g.appendChild(hitRect);

        const perimeter = document.createElementNS(SVG_NS, "path");
        perimeter.setAttribute("class", "parchment-town-border");
        perimeter.setAttribute("d", perimeterD);
        perimeter.setAttribute("fill", "none");
        perimeter.setAttribute("vector-effect", "non-scaling-stroke");
        g.appendChild(perimeter);

        const ticks = document.createElementNS(SVG_NS, "path");
        ticks.setAttribute("class", "parchment-town-corners");
        ticks.setAttribute("d", cornerTicksD);
        ticks.setAttribute("fill", "none");
        ticks.setAttribute("vector-effect", "non-scaling-stroke");
        g.appendChild(ticks);

        // Scale-compensated overview banner above the town border (regional zoom)
        const bannerPin = document.createElementNS(SVG_NS, "g");
        bannerPin.setAttribute("class", "parchment-town-banner-pin");
        bannerPin.setAttribute(
          "transform",
          `translate(${(town.centerX * safeW).toFixed(1)}, ${(bounds.minY * safeH).toFixed(1)})`,
        );
        const bannerScale = document.createElementNS(SVG_NS, "g");
        bannerScale.setAttribute("class", "parchment-map-pin-scale");
        if (town.isCapital) {
          // Hand-inked royal crown sitting right above the Capital town's name
          const bannerCrown = document.createElementNS(SVG_NS, "path");
          bannerCrown.setAttribute("class", "parchment-town-crown parchment-town-banner-crown");
          bannerCrown.setAttribute("fill", "none");
          bannerCrown.setAttribute(
            "d",
            "M -9 -26 L -11 -35 L -5 -30 L 0 -37 L 5 -30 L 11 -35 L 9 -26 Z M -9 -23.5 H 9",
          );
          bannerScale.appendChild(bannerCrown);
        }
        const title = document.createElementNS(SVG_NS, "text");
        title.setAttribute("class", "parchment-town-banner-label");
        title.setAttribute("x", "0");
        title.setAttribute("y", "-10");
        title.setAttribute("text-anchor", "middle");
        title.textContent = town.name;
        bannerScale.appendChild(title);
        bannerPin.appendChild(bannerScale);
        g.appendChild(bannerPin);

        // Iconic hand-inked medieval World-Map Emblem + proud serif name (with Royal Crown on top for Capital!)
        const worldPin = document.createElementNS(SVG_NS, "g");
        worldPin.setAttribute("class", "parchment-town-world-pin");
        worldPin.setAttribute(
          "transform",
          `translate(${(town.centerX * safeW).toFixed(1)}, ${(town.centerY * safeH).toFixed(1)})`,
        );
        const pinScale = document.createElementNS(SVG_NS, "g");
        pinScale.setAttribute("class", "parchment-map-pin-scale");

        if (town.isCapital) {
          // Crisp hand-inked medieval Royal Crown floating above the Capital town emblem
          const worldCrown = document.createElementNS(SVG_NS, "path");
          worldCrown.setAttribute("class", "parchment-town-crown");
          worldCrown.setAttribute("fill", "none");
          worldCrown.setAttribute(
            "d",
            "M -9 -17 L -11 -26 L -5 -21 L 0 -28 L 5 -21 L 11 -26 L 9 -17 Z M -9 -14.5 H 9",
          );
          pinScale.appendChild(worldCrown);
        }

        const emblemPath = document.createElementNS(SVG_NS, "path");
        emblemPath.setAttribute("class", "parchment-town-world-emblem");
        emblemPath.setAttribute("fill", "none");
        if (town.isCapital) {
          // Hand-inked medieval Royal Keep with crenellated towers & arched gate
          emblemPath.setAttribute(
            "d",
            "M -15 8 H 15 M -12 8 V -6 H -8 V -3 H -5 V -10 H 5 V -3 H 8 V -6 H 12 V 8 M -4 8 V 1 Q 0 -3 4 1 V 8",
          );
        } else {
          // Hand-inked medieval Walled Town marker (twin spires + ground flourish)
          emblemPath.setAttribute(
            "d",
            "M -11 7 H 11 M -8 7 V -2 L -4 -8 L 0 -2 V 7 M 1 7 V -4 L 5 -10 L 9 -4 V 7",
          );
        }
        pinScale.appendChild(emblemPath);

        const worldLabel = document.createElementNS(SVG_NS, "text");
        worldLabel.setAttribute(
          "class",
          town.isCapital
            ? "parchment-town-world-label parchment-town-world-label--capital"
            : "parchment-town-world-label",
        );
        worldLabel.setAttribute("x", "0");
        worldLabel.setAttribute("y", town.isCapital ? "26" : "24");
        worldLabel.setAttribute("text-anchor", "middle");
        worldLabel.textContent = town.name;
        pinScale.appendChild(worldLabel);

        const underline = document.createElementNS(SVG_NS, "path");
        underline.setAttribute("class", "parchment-town-world-underline");
        underline.setAttribute("fill", "none");
        underline.setAttribute("d", "M -28 33 Q 0 30.5 28 33");
        pinScale.appendChild(underline);

        worldPin.appendChild(pinScale);
        g.appendChild(worldPin);

        townsSvgLayer.appendChild(g);
      }
    }

    // Live Town Founding preview (shows Level-1 footprint + outer Max Level-2 clearance halo)
    const activePreview = pendingTownFound ?? (activePenMode === "town" && activeTool === "draw" ? townHoverPreview : undefined);
    if (activePreview) {
      const { check } = activePreview;
      const valid = check.valid;
      const g = document.createElementNS(SVG_NS, "g");
      g.setAttribute(
        "class",
        valid
          ? "parchment-town-ghost parchment-town-ghost--valid"
          : "parchment-town-ghost parchment-town-ghost--invalid",
      );

      // Outer Max Level-2 clearance footprint
      const maxRect = document.createElementNS(SVG_NS, "rect");
      maxRect.setAttribute("class", "parchment-town-ghost-max");
      maxRect.setAttribute("x", (check.candidateMaxBounds.minX * safeW).toFixed(1));
      maxRect.setAttribute("y", (check.candidateMaxBounds.minY * safeH).toFixed(1));
      maxRect.setAttribute("width", (check.candidateMaxBounds.width * safeW).toFixed(1));
      maxRect.setAttribute("height", (check.candidateMaxBounds.height * safeH).toFixed(1));
      g.appendChild(maxRect);

      // Inner Level-1 initial town footprint
      const baseRect = document.createElementNS(SVG_NS, "rect");
      baseRect.setAttribute("class", "parchment-town-ghost-base");
      baseRect.setAttribute("x", (check.candidateBaseBounds.minX * safeW).toFixed(1));
      baseRect.setAttribute("y", (check.candidateBaseBounds.minY * safeH).toFixed(1));
      baseRect.setAttribute("width", (check.candidateBaseBounds.width * safeW).toFixed(1));
      baseRect.setAttribute("height", (check.candidateBaseBounds.height * safeH).toFixed(1));
      g.appendChild(baseRect);

      const ghostLabel = document.createElementNS(SVG_NS, "text");
      ghostLabel.setAttribute("class", "parchment-town-ghost-label");
      ghostLabel.setAttribute("x", (activePreview.centerX * safeW).toFixed(1));
      ghostLabel.setAttribute("y", (check.candidateMaxBounds.minY * safeH - 18).toFixed(1));
      ghostLabel.setAttribute("text-anchor", "middle");
      ghostLabel.textContent = valid
        ? "Level-1 Town (Max Level-2 clearance OK)"
        : check.conflictingTownName
          ? `Too close to ${check.conflictingTownName} (Level-2 overlap)`
          : "Invalid placement (needs Level-2 clearance)";
      g.appendChild(ghostLabel);

      townsSvgLayer.appendChild(g);
    }
  };

  const countItemsInTown = (
    town: Readonly<TownRecord>,
  ): { structures: number; npcs: number } => {
    const b = getTownBounds(town);
    let structures = 0;
    let npcs = 0;
    for (const item of items.values()) {
      if (
        item.centerX >= b.minX &&
        item.centerX <= b.maxX &&
        item.centerY >= b.minY &&
        item.centerY <= b.maxY
      ) {
        if (item.role === "npc") npcs += 1;
        else if (item.role === "structure") structures += 1;
      }
    }
    return { structures, npcs };
  };

  const updateRealmSelectionOverlays = (): void => {
    const { width: stageW, height: stageH } = getStageSize();
    const safeW = Math.max(1, stageW);
    const safeH = Math.max(1, stageH);

    // 1) Whole-Town Selection Dock
    if (selectedTownId && !pendingTownFound && !pendingContinent && !pendingPreview) {
      const town = realmState.towns.find((t) => t.id === selectedTownId);
      if (!town) {
        selectedTownId = null;
        townActionDock.hidden = true;
      } else {
        const bounds = getTownBounds(town);
        const counts = countItemsInTown(town);
        const stageMaxed = isWorldSizeMaxed(realmState.worldStage);
        const nextUpgrade: RealmUpgradeAction | null = town.isCapital
          ? getNextCapitalOrWorldUpgrade(realmState, isQuickDemo)
          : getNextTownSizeUpgrade(town, isQuickDemo);

        townDockTitle.textContent = town.isCapital
          ? `${town.name} · Royal Seat`
          : town.name;
        const capInfo =
          town.isCapital && isWildernessUnlocked(realmState.worldStage)
            ? ` · Capital ${town.capitalTier}/3`
            : "";
        const townHousing = getTownHousingCounts(town);
        townDockMeta.textContent = `${TOWN_TIER_DIMENSIONS[town.sizeTier].label}${capInfo} · ${counts.structures} structures · ${counts.npcs} folk · Housing ${townHousing.housingUsed}/${townHousing.housingCapacity}`;

        // Hide upgrade button completely once the world is maxed (for Capital) or town is max size (for non-capital)
        if (!nextUpgrade || (town.isCapital && stageMaxed)) {
          townDockUpgradeBtn.hidden = true;
        } else {
          townDockUpgradeBtn.hidden = false;
          const affordable =
            progression.sandboxMode ||
            (progression.resources.ink >= nextUpgrade.cost.ink &&
              progression.resources.coins >= nextUpgrade.cost.coins &&
              progression.resources.supplies >= nextUpgrade.cost.supplies);
          townDockUpgradeBtn.disabled = Boolean(nextUpgrade.blockedReason) || isPenBusy();
          townDockUpgradeBtn.dataset["ready"] =
            !nextUpgrade.blockedReason && affordable ? "true" : "false";
          setInkTooltip(
            townDockUpgradeBtn,
            nextUpgrade.blockedReason
              ? `${nextUpgrade.label} — ${nextUpgrade.blockedReason}`
              : `${nextUpgrade.label} (${progression.sandboxMode ? "Free in Sandbox" : formatCostShort(nextUpgrade.cost)}) — ${nextUpgrade.description}`,
            "top",
          );
        }

        // Hide delete button on the Capital town (Capital can never be deleted!)
        townDockDeleteBtn.hidden = town.isCapital;
        const isMovingTown = adjustingTownId === town.id;
        townDockMoveBtn.dataset["active"] = isMovingTown ? "true" : "false";
        setInkTooltip(
          townDockMoveBtn,
          isMovingTown
            ? "Done adjusting town position"
            : "Adjust town position — drag to move town & everything inside",
          "top",
        );

        townActionDock.hidden = false;
        const sc = worldNormToScreen(town.centerX, bounds.minY, camera, safeW, safeH);
        const dockX = clamp(sc.x, 128, Math.max(128, safeW - 128));
        const dockY = clamp(sc.y - 16, 132, Math.max(132, safeH - 110));
        townActionDock.style.transform = `translate3d(${dockX.toFixed(1)}px, ${dockY.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    } else {
      townActionDock.hidden = true;
    }

    // 2) Active Continent Selection Dock
    if (selectedContinentId && !pendingTownFound && !pendingContinent && !pendingPreview) {
      const continent = realmState.continents.find((c) => c.id === selectedContinentId);
      if (!continent) {
        selectedContinentId = null;
        continentActionDock.hidden = true;
      } else {
        const townsInside = realmState.towns.filter((t) =>
          findContinentAtPoint(t.centerX, t.centerY, [continent]) !== undefined,
        ).length;
        const stageMaxed = isWorldSizeMaxed(realmState.worldStage);
        const nextWorldUpgrade = getNextCapitalOrWorldUpgrade(realmState, isQuickDemo);
        const isContinentStageUpgrade =
          nextWorldUpgrade &&
          (nextWorldUpgrade.kind === "folded_parchment" ||
            nextWorldUpgrade.kind === "wooden_table");

        continentDockTitle.textContent = `✦ ${continent.name} (Active Main Continent)`;
        continentDockMeta.textContent = `${getWorldStageLabel(realmState.worldStage)} · ${townsInside} ${townsInside === 1 ? "town" : "towns"}`;

        if (!isContinentStageUpgrade || stageMaxed) {
          continentDockUpgradeBtn.hidden = true;
        } else {
          continentDockUpgradeBtn.hidden = false;
          const affordable =
            progression.sandboxMode ||
            (progression.resources.ink >= nextWorldUpgrade.cost.ink &&
              progression.resources.coins >= nextWorldUpgrade.cost.coins &&
              progression.resources.supplies >= nextWorldUpgrade.cost.supplies);
          continentDockUpgradeBtn.disabled =
            Boolean(nextWorldUpgrade.blockedReason) || isPenBusy();
          continentDockUpgradeBtn.dataset["ready"] =
            !nextWorldUpgrade.blockedReason && affordable ? "true" : "false";
          setInkTooltip(
            continentDockUpgradeBtn,
            `${nextWorldUpgrade.label} (${progression.sandboxMode ? "Free in Sandbox" : formatCostShort(nextWorldUpgrade.cost)}) — ${nextWorldUpgrade.description}`,
            "top",
          );
        }

        const isMovingContinent = adjustingContinentId === continent.id;
        continentDockMoveBtn.dataset["active"] = isMovingContinent ? "true" : "false";
        setInkTooltip(
          continentDockMoveBtn,
          isMovingContinent
            ? "Done adjusting continent position"
            : "Adjust continent position — drag to move continent & everything inside",
          "top",
        );

        continentActionDock.hidden = false;
        const sc = worldNormToScreen(continent.centroid.x, continent.centroid.y, camera, safeW, safeH);
        const dockX = clamp(sc.x, 140, Math.max(140, safeW - 140));
        const dockY = clamp(sc.y - 14, 140, Math.max(140, safeH - 110));
        continentActionDock.style.transform = `translate3d(${dockX.toFixed(1)}px, ${dockY.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    } else {
      continentActionDock.hidden = true;
    }

    // 3) Pending Town Found Card position (screen-space crisp 1:1)
    if (pendingTownFound) {
      townFoundCard.hidden = false;
      const sc = worldNormToScreen(
        pendingTownFound.centerX,
        pendingTownFound.check.candidateBaseBounds.minY,
        camera,
        safeW,
        safeH,
      );
      const cx = clamp(sc.x, 144, Math.max(144, safeW - 144));
      const cy = clamp(sc.y - 14, 148, Math.max(148, safeH - 110));
      townFoundCard.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -100%)`;
    } else {
      townFoundCard.hidden = true;
    }

    // 4) Pending Continent Confirm Card position (screen-space crisp 1:1)
    if (pendingContinent) {
      continentConfirmCard.hidden = false;
      const sc = worldNormToScreen(
        pendingContinent.centroid.x,
        pendingContinent.centroid.y,
        camera,
        safeW,
        safeH,
      );
      const cx = clamp(sc.x, 144, Math.max(144, safeW - 144));
      const cy = clamp(sc.y, 120, Math.max(120, safeH - 120));
      continentConfirmCard.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, -50%)`;
    } else {
      continentConfirmCard.hidden = true;
    }
  };

  const selectTown = (townId: string | null): void => {
    const next = townId && realmState.towns.some((t) => t.id === townId) ? townId : null;
    if (next) {
      selectedContinentId = null;
      adjustingContinentId = null;
      onRealmDeselectItems();
    }
    if (next !== selectedTownId) {
      townRenameUi.form.hidden = true;
      adjustingTownId = null;
    }
    selectedTownId = next;
    renderTownsLayer();
    renderContinentsLayer();
    updateRealmSelectionOverlays();
  };

  const selectContinent = (continentId: string | null): void => {
    const next =
      continentId && realmState.continents.some((c) => c.id === continentId)
        ? continentId
        : null;
    if (next) {
      selectedTownId = null;
      adjustingTownId = null;
      realmState.activeContinentId = next;
      onRealmDeselectItems();
      const chosen = realmState.continents.find((c) => c.id === next);
      if (chosen) {
        showStatusMessage(
          `Active Main Continent set to "${chosen.name}".`,
          "info",
          2600,
        );
      }
    }
    if (next !== selectedContinentId) {
      continentRenameUi.form.hidden = true;
      adjustingContinentId = null;
    }
    selectedContinentId = next;
    renderContinentsLayer();
    renderTownsLayer();
    updateRealmSelectionOverlays();
  };

  const shiftItemByDelta = (item: ParchmentItemState, dx: number, dy: number): void => {
    item.centerX += dx;
    item.centerY += dy;
    if (item.npcRuntime) {
      item.npcRuntime.homeX += dx;
      item.npcRuntime.homeY += dy;
      item.npcRuntime.fromX += dx;
      item.npcRuntime.fromY += dy;
      item.npcRuntime.targetX += dx;
      item.npcRuntime.targetY += dy;
      if (item.npcRuntime.waypoints.length > 0) {
        item.npcRuntime.waypoints = item.npcRuntime.waypoints.map((pt) => ({
          x: pt.x + dx,
          y: pt.y + dy,
        }));
      }
    }
  };

  const shiftRoadByDelta = (road: ParchmentRoad, dx: number, dy: number): void => {
    for (const pt of road.points) {
      pt.x += dx;
      pt.y += dy;
    }
  };

  const collectAllContentsForContinentMove = (continent: Readonly<ContinentRecord>) => {
    const townIds: string[] = [];
    const outsideTownIds: string[] = [];
    const insideTownBounds: Array<ReturnType<typeof getTownBounds>> = [];
    for (const town of realmState.towns) {
      if (
        town.continentId === continent.id ||
        isPointInsideContinent(town.centerX, town.centerY, continent)
      ) {
        townIds.push(town.id);
        insideTownBounds.push(getTownBounds(town));
      } else {
        outsideTownIds.push(town.id);
      }
    }
    const itemIds: string[] = [];
    for (const item of items.values()) {
      if (
        isPointInsideContinent(item.centerX, item.centerY, continent) ||
        insideTownBounds.some((b) => isPointInsideRect(item.centerX, item.centerY, b))
      ) {
        itemIds.push(item.id);
      }
    }
    const roadIds: string[] = [];
    for (const road of roads.values()) {
      if (
        road.points.some(
          (pt) =>
            isPointInsideContinent(pt.x, pt.y, continent) ||
            insideTownBounds.some((b) => isPointInsideRect(pt.x, pt.y, b)),
        )
      ) {
        roadIds.push(road.id);
      }
    }
    return { townIds, itemIds, roadIds, outsideTownIds };
  };

  const applyTownMoveDelta = (
    town: TownRecord,
    dx: number,
    dy: number,
    itemIds: ReadonlyArray<string>,
    roadIds: ReadonlyArray<string>,
  ): boolean => {
    const candidates: ReadonlyArray<[number, number]> = [
      [dx, dy],
      [dx, 0],
      [0, dy],
    ];
    let chosen: [number, number] | undefined;
    for (const [cdx, cdy] of candidates) {
      if (Math.abs(cdx) < 1e-6 && Math.abs(cdy) < 1e-6) continue;
      const check = validateTownMovePlacement(
        town,
        town.centerX + cdx,
        town.centerY + cdy,
        realmState.towns,
        targetBoundary,
        realmState.continents,
      );
      if (check.valid) {
        chosen = [cdx, cdy];
        break;
      }
    }
    if (!chosen) {
      return false;
    }
    const [stepDx, stepDy] = chosen;
    town.centerX = Number((town.centerX + stepDx).toFixed(5));
    town.centerY = Number((town.centerY + stepDy).toFixed(5));
    const { width: stageW, height: stageH } = getStageSize();
    for (const itemId of itemIds) {
      const it = items.get(itemId);
      if (it) {
        shiftItemByDelta(it, stepDx, stepDy);
        layoutItem(it, stageW, stageH);
      }
    }
    for (const roadId of roadIds) {
      const rd = roads.get(roadId);
      if (rd) {
        shiftRoadByDelta(rd, stepDx, stepDy);
      }
    }
    renderTownsLayer();
    if (roadIds.length > 0) {
      renderRoadsLayer();
    }
    updateRealmSelectionOverlays();
    return true;
  };

  const applyContinentMoveDelta = (
    continent: ContinentRecord,
    dx: number,
    dy: number,
    townIds: ReadonlyArray<string>,
    itemIds: ReadonlyArray<string>,
    roadIds: ReadonlyArray<string>,
    outsideTownIds: ReadonlyArray<string>,
  ): boolean => {
    const outsideTownSet = new Set(outsideTownIds);
    const outsideTowns = realmState.towns.filter((t) => outsideTownSet.has(t.id));
    const candidates: ReadonlyArray<[number, number]> = [
      [dx, dy],
      [dx, 0],
      [0, dy],
    ];
    let chosen: [number, number] | undefined;
    for (const [cdx, cdy] of candidates) {
      if (Math.abs(cdx) < 1e-6 && Math.abs(cdy) < 1e-6) continue;
      const check = validateContinentMovePlacement(
        continent,
        cdx,
        cdy,
        realmState.continents,
        targetBoundary,
        outsideTowns,
      );
      if (check.valid) {
        chosen = [cdx, cdy];
        break;
      }
    }
    if (!chosen) {
      return false;
    }
    const [stepDx, stepDy] = chosen;
    translateContinentRecord(continent, stepDx, stepDy);
    for (const tId of townIds) {
      const t = realmState.towns.find((cand) => cand.id === tId);
      if (t) {
        t.centerX = Number((t.centerX + stepDx).toFixed(5));
        t.centerY = Number((t.centerY + stepDy).toFixed(5));
      }
    }
    const { width: stageW, height: stageH } = getStageSize();
    for (const itemId of itemIds) {
      const it = items.get(itemId);
      if (it) {
        shiftItemByDelta(it, stepDx, stepDy);
        layoutItem(it, stageW, stageH);
      }
    }
    for (const roadId of roadIds) {
      const rd = roads.get(roadId);
      if (rd) {
        shiftRoadByDelta(rd, stepDx, stepDy);
      }
    }
    renderContinentsLayer();
    renderTownsLayer();
    if (roadIds.length > 0) {
      renderRoadsLayer();
    }
    updateRealmSelectionOverlays();
    return true;
  };

  const startTownMoveDrag = (
    town: Readonly<TownRecord>,
    pointerId: number,
    clientX: number,
    clientY: number,
  ): void => {
    const bounds = getTownBounds(town);
    const itemIds: string[] = [];
    for (const item of items.values()) {
      if (isPointInsideRect(item.centerX, item.centerY, bounds)) {
        itemIds.push(item.id);
      }
    }
    const roadIds: string[] = [];
    for (const road of roads.values()) {
      if (road.points.every((pt) => isPointInsideRect(pt.x, pt.y, bounds))) {
        roadIds.push(road.id);
      }
    }
    realmMoveDragState = {
      kind: "town",
      targetId: town.id,
      pointerId,
      lastClientX: clientX,
      lastClientY: clientY,
      townIds: [town.id],
      itemIds,
      roadIds,
      outsideTownIds: [],
      moved: false,
    };
    stage.dataset["draggingRealm"] = "true";
  };

  const startContinentMoveDrag = (
    continent: Readonly<ContinentRecord>,
    pointerId: number,
    clientX: number,
    clientY: number,
  ): void => {
    const captured = collectAllContentsForContinentMove(continent);
    realmMoveDragState = {
      kind: "continent",
      targetId: continent.id,
      pointerId,
      lastClientX: clientX,
      lastClientY: clientY,
      townIds: captured.townIds,
      itemIds: captured.itemIds,
      roadIds: captured.roadIds,
      outsideTownIds: captured.outsideTownIds,
      moved: false,
    };
    stage.dataset["draggingRealm"] = "true";
  };

  const onWindowPointerMoveRealmDrag = (event: PointerEvent): void => {
    if (!realmMoveDragState || realmMoveDragState.pointerId !== event.pointerId) {
      return;
    }
    const { width: stageW, height: stageH } = getStageSize();
    const z = Math.max(0.05, camera.zoom);
    const dx = (event.clientX - realmMoveDragState.lastClientX) / Math.max(stageW * z, 1);
    const dy = (event.clientY - realmMoveDragState.lastClientY) / Math.max(stageH * z, 1);
    if (Math.abs(dx) < 1e-5 && Math.abs(dy) < 1e-5) {
      return;
    }

    let movedNow = false;
    if (realmMoveDragState.kind === "town") {
      const town = realmState.towns.find((t) => t.id === realmMoveDragState?.targetId);
      if (town) {
        movedNow = applyTownMoveDelta(
          town,
          dx,
          dy,
          realmMoveDragState.itemIds,
          realmMoveDragState.roadIds,
        );
      }
    } else {
      const cont = realmState.continents.find((c) => c.id === realmMoveDragState?.targetId);
      if (cont) {
        movedNow = applyContinentMoveDelta(
          cont,
          dx,
          dy,
          realmMoveDragState.townIds,
          realmMoveDragState.itemIds,
          realmMoveDragState.roadIds,
          realmMoveDragState.outsideTownIds,
        );
      }
    }

    realmMoveDragState.lastClientX = event.clientX;
    realmMoveDragState.lastClientY = event.clientY;
    if (movedNow) {
      realmMoveDragState.moved = true;
    }
  };

  const endRealmMoveDrag = (event: PointerEvent): void => {
    if (!realmMoveDragState || realmMoveDragState.pointerId !== event.pointerId) {
      return;
    }
    const didMove = realmMoveDragState.moved;
    const kind = realmMoveDragState.kind;
    realmMoveDragState = undefined;
    delete stage.dataset["draggingRealm"];
    if (didMove) {
      invalidateLandmarksCache();
      retargetAllNpcRuntimes();
      syncHousingCounterHud();
      if (kind === "continent") {
        const { width: stageW, height: stageH } = getStageSize();
        applyCameraAndOverlays(stageW, stageH);
      }
      emitChange();
    }
  };

  window.addEventListener("pointermove", onWindowPointerMoveRealmDrag);
  window.addEventListener("pointerup", endRealmMoveDrag);
  window.addEventListener("pointercancel", endRealmMoveDrag);

  const closeDeleteConfirm = (): void => {
    pendingDeleteAction = undefined;
    deleteConfirmOverlay.hidden = true;
    deleteConfirmSkipCheck.checked = false;
  };

  const requestDeleteWithConfirmation = (spec: {
    title: string;
    message: string;
    confirmLabel?: string;
    destructive?: boolean;
    onConfirm: () => void;
  }): void => {
    if (Date.now() < deleteConfirmSkipUntilMs) {
      spec.onConfirm();
      return;
    }
    pendingDeleteAction = spec.onConfirm;
    deleteConfirmTitle.textContent = spec.title;
    deleteConfirmMessage.textContent = spec.message;
    deleteConfirmCard.dataset["destructive"] = spec.destructive ? "true" : "false";
    deleteConfirmOkBtn.textContent = spec.confirmLabel ?? "Delete";
    deleteConfirmSkipCheck.checked = false;
    deleteConfirmOverlay.hidden = false;
    deleteConfirmCancelBtn.focus();
  };

  deleteConfirmOverlay.addEventListener("pointerdown", (ev) => {
    ev.stopPropagation();
    closeDeleteConfirm();
  });
  deleteConfirmCancelBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    closeDeleteConfirm();
  });
  deleteConfirmOkBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const action = pendingDeleteAction;
    const skipFor5Min = deleteConfirmSkipCheck.checked;
    closeDeleteConfirm();
    if (skipFor5Min) {
      deleteConfirmSkipUntilMs = Date.now() + DELETE_CONFIRM_SUPPRESS_DURATION_MS;
    }
    if (action) {
      action();
      if (skipFor5Min) {
        showStatusMessage(
          "Delete confirmations paused for 5 minutes.",
          "info",
          2600,
        );
      }
    }
  });

  const confirmEraseItem = (itemId: string): void => {
    const target = items.get(itemId);
    if (!target) {
      return;
    }
    if (target.isMainBuilding) {
      showStatusMessage(
        "Your Main Building cannot be deleted — use Redraw to restyle it for free.",
        "warning",
        3800,
      );
      return;
    }
    if (target.isRuler) {
      showStatusMessage(
        "Your Ruler cannot be deleted — use Redraw to restyle them for free.",
        "warning",
        3800,
      );
      return;
    }
    const extra =
      target.role === "npc"
        ? " This frees their housing slot."
        : target.housingSlots > 0
          ? ` Provides +${target.housingSlots} housing slots.`
          : "";
    requestDeleteWithConfirmation({
      title: `Erase "${target.label}"?`,
      message: `Remove "${target.label}" from the parchment?${extra}`,
      confirmLabel: "Erase",
      onConfirm: () => {
        const live = items.get(itemId);
        if (!live) return;
        const label = live.label;
        removeItem(itemId);
        showStatusMessage(`Erased "${label}".`, "info", 2200);
      },
    });
  };

  const confirmEraseRoad = (roadId: string): void => {
    const road = roads.get(roadId);
    if (!road) {
      return;
    }
    requestDeleteWithConfirmation({
      title: `Erase road "${road.label}"?`,
      message: `Remove the road "${road.label}" from the parchment?`,
      confirmLabel: "Erase",
      onConfirm: () => {
        const live = roads.get(roadId);
        if (!live) return;
        const label = live.label;
        removeRoad(roadId);
        showStatusMessage(`Erased road "${label}".`, "info", 2200);
      },
    });
  };

  const collectTownContents = (town: Readonly<TownRecord>) => {
    const bounds = getTownBounds(town);
    const itemsInside: ParchmentItemState[] = [];
    let structureCount = 0;
    let npcCount = 0;
    for (const item of items.values()) {
      if (isPointInsideRect(item.centerX, item.centerY, bounds)) {
        itemsInside.push(item);
        if (item.role === "npc") {
          npcCount += 1;
        } else {
          structureCount += 1;
        }
      }
    }
    const roadsInside: ParchmentRoad[] = [];
    for (const road of roads.values()) {
      if (road.points.some((pt) => isPointInsideRect(pt.x, pt.y, bounds))) {
        roadsInside.push(road);
      }
    }
    return { itemsInside, structureCount, npcCount, roadsInside };
  };

  const executeDeleteTown = (townId: string): boolean => {
    const town = realmState.towns.find((t) => t.id === townId);
    if (!town) {
      return false;
    }
    if (town.isCapital) {
      showStatusMessage(
        `Your Capital town "${town.name}" cannot be deleted.`,
        "warning",
        4000,
      );
      return false;
    }
    const contents = collectTownContents(town);
    if (contents.itemsInside.some((i) => i.isMainBuilding || i.isRuler)) {
      showStatusMessage(
        `Cannot delete "${town.name}" because it houses your Main Building or Ruler.`,
        "warning",
        4200,
      );
      return false;
    }
    for (const item of contents.itemsInside) {
      removeItem(item.id);
    }
    for (const road of contents.roadsInside) {
      if (selectedRoadId === road.id) {
        selectedRoadId = null;
        roadSelectionDock.hidden = true;
      }
      roads.delete(road.id);
    }

    const res = deleteTownFromState(realmState, town.id);
    if (!res.ok) {
      return false;
    }

    if (selectedTownId === town.id) {
      selectedTownId = null;
    }
    townRenameUi.form.hidden = true;
    dismissPendingTownFound();

    renderTownsLayer();
    renderContinentsLayer();
    renderRoadsLayer();
    invalidateLandmarksCache();
    retargetAllNpcRuntimes();
    syncMainCastlePassiveTimer();
    syncNpcHungerStates();
    syncPenModeUi();
    syncScaleUi();
    syncFoundingBanner();
    syncHousingCounterHud();
    updateSelectionOverlay();
    updateRealmSelectionOverlays();
    const { width: stageW, height: stageH } = getStageSize();
    applyCameraAndOverlays(stageW, stageH);
    emitProgressionChange();
    emitChange();

    const erasedParts: string[] = [];
    if (contents.structureCount > 0) {
      erasedParts.push(
        `${contents.structureCount} ${contents.structureCount === 1 ? "structure" : "structures"}`,
      );
    }
    if (contents.npcCount > 0) {
      erasedParts.push(`${contents.npcCount} ${contents.npcCount === 1 ? "NPC" : "NPCs"}`);
    }
    if (contents.roadsInside.length > 0) {
      erasedParts.push(
        `${contents.roadsInside.length} ${contents.roadsInside.length === 1 ? "road" : "roads"}`,
      );
    }
    showStatusMessage(
      erasedParts.length > 0
        ? `Deleted town "${town.name}" along with ${erasedParts.join(", ")}.`
        : `Deleted town "${town.name}".`,
      "warning",
      4600,
    );
    return true;
  };

  const confirmEraseTown = (town: Readonly<TownRecord>): void => {
    if (town.isCapital) {
      showStatusMessage(
        `Your Capital town "${town.name}" cannot be deleted.`,
        "warning",
        4000,
      );
      return;
    }
    const contents = collectTownContents(town);
    if (contents.itemsInside.some((i) => i.isMainBuilding || i.isRuler)) {
      showStatusMessage(
        `Cannot delete "${town.name}" because it houses your Main Building or Ruler.`,
        "warning",
        4200,
      );
      return;
    }
    const parts: string[] = [];
    if (contents.structureCount > 0) {
      parts.push(
        `${contents.structureCount} ${contents.structureCount === 1 ? "structure" : "structures"}`,
      );
    }
    if (contents.npcCount > 0) {
      parts.push(`${contents.npcCount} ${contents.npcCount === 1 ? "NPC" : "NPCs"}`);
    }
    if (contents.roadsInside.length > 0) {
      parts.push(
        `${contents.roadsInside.length} ${contents.roadsInside.length === 1 ? "road" : "roads"}`,
      );
    }
    requestDeleteWithConfirmation({
      title: `Delete Town "${town.name}"?`,
      message:
        parts.length > 0
          ? `Warning: Deleting "${town.name}" will permanently delete everything inside it (${parts.join(", ")}). This cannot be undone.`
          : `Warning: Deleting "${town.name}" will permanently erase this town and everything inside it. This cannot be undone.`,
      confirmLabel: "Delete Everything",
      destructive: true,
      onConfirm: () => {
        executeDeleteTown(town.id);
      },
    });
  };

  const collectContinentContents = (continent: Readonly<ContinentRecord>) => {
    const townsInside: TownRecord[] = [];
    const townBoundsInside: Array<ReturnType<typeof getTownBounds>> = [];
    let capitalTown: TownRecord | undefined;
    let capitalBounds: ReturnType<typeof getTownBounds> | undefined;
    for (const town of realmState.towns) {
      if (
        town.continentId === continent.id ||
        isPointInsideContinent(town.centerX, town.centerY, continent)
      ) {
        if (town.isCapital) {
          // Capital town (and everything inside it) is ALWAYS preserved when deleting its continent!
          capitalTown = town;
          capitalBounds = getTownBounds(town);
        } else {
          townsInside.push(town);
          townBoundsInside.push(getTownBounds(town));
        }
      }
    }

    const itemsInside: ParchmentItemState[] = [];
    let structureCount = 0;
    let npcCount = 0;
    for (const item of items.values()) {
      if (item.isMainBuilding || item.isRuler) {
        continue;
      }
      if (capitalBounds && isPointInsideRect(item.centerX, item.centerY, capitalBounds)) {
        continue;
      }
      const inCont =
        isPointInsideContinent(item.centerX, item.centerY, continent) ||
        townBoundsInside.some((b) => isPointInsideRect(item.centerX, item.centerY, b));
      if (inCont) {
        itemsInside.push(item);
        if (item.role === "npc") {
          npcCount += 1;
        } else {
          structureCount += 1;
        }
      }
    }

    const roadsInside: ParchmentRoad[] = [];
    for (const road of roads.values()) {
      // Keep roads belonging strictly inside the preserved Capital town safe.
      if (
        capitalBounds &&
        road.points.every((pt) => isPointInsideRect(pt.x, pt.y, capitalBounds))
      ) {
        continue;
      }
      const inCont = road.points.some(
        (pt) =>
          isPointInsideContinent(pt.x, pt.y, continent) ||
          townBoundsInside.some((b) => isPointInsideRect(pt.x, pt.y, b)),
      );
      if (inCont) {
        roadsInside.push(road);
      }
    }

    return {
      townsInside,
      itemsInside,
      structureCount,
      npcCount,
      roadsInside,
      capitalTown,
    };
  };

  const confirmEraseContinent = (continent: Readonly<ContinentRecord>): void => {
    continentRenameUi.form.hidden = true;
    const contents = collectContinentContents(continent);
    const parts: string[] = [];
    if (contents.townsInside.length > 0) {
      parts.push(
        `${contents.townsInside.length} ${contents.townsInside.length === 1 ? "town" : "towns"}`,
      );
    }
    if (contents.structureCount > 0) {
      parts.push(
        `${contents.structureCount} ${contents.structureCount === 1 ? "structure" : "structures"}`,
      );
    }
    if (contents.npcCount > 0) {
      parts.push(`${contents.npcCount} ${contents.npcCount === 1 ? "NPC" : "NPCs"}`);
    }
    if (contents.roadsInside.length > 0) {
      parts.push(
        `${contents.roadsInside.length} ${contents.roadsInside.length === 1 ? "road" : "roads"}`,
      );
    }
    const capitalSafeNote = contents.capitalTown
      ? ` Your Capital (${contents.capitalTown.name}) and everything inside it will remain safe.`
      : "";
    requestDeleteWithConfirmation({
      title: `Delete Continent "${continent.name}"?`,
      message:
        parts.length > 0
          ? `Warning: Deleting "${continent.name}" will permanently delete everything inside it (${parts.join(", ")}).${capitalSafeNote} This cannot be undone.`
          : contents.capitalTown
            ? `Warning: Deleting "${continent.name}" will erase this continent while keeping your Capital (${contents.capitalTown.name}) safe. This cannot be undone.`
            : `Warning: Deleting "${continent.name}" will permanently erase this continent and everything inside it. This cannot be undone.`,
      confirmLabel: "Delete Everything",
      destructive: true,
      onConfirm: () => {
        executeDeleteContinent(continent.id);
      },
    });
  };

  const executeDeleteContinent = (continentId: string): boolean => {
    const continent = realmState.continents.find((c) => c.id === continentId);
    if (!continent) {
      return false;
    }
    const contents = collectContinentContents(continent);
    const itemIdsToDelete = contents.itemsInside.map((i) => i.id);
    for (const itemId of itemIdsToDelete) {
      removeItem(itemId);
    }
    for (const road of contents.roadsInside) {
      if (selectedRoadId === road.id) {
        selectedRoadId = null;
        roadSelectionDock.hidden = true;
      }
      roads.delete(road.id);
    }

    const res = deleteContinentFromState(realmState, continent.id);
    if (!res.ok) {
      return false;
    }

    selectedContinentId = null;
    if (selectedTownId && res.deletedTowns.some((t) => t.id === selectedTownId)) {
      selectedTownId = null;
    }
    continentRenameUi.form.hidden = true;
    dismissPendingTownFound();
    dismissPendingContinent();

    renderContinentsLayer();
    renderTownsLayer();
    renderRoadsLayer();
    invalidateLandmarksCache();
    retargetAllNpcRuntimes();
    syncMainCastlePassiveTimer();
    syncNpcHungerStates();
    syncPenModeUi();
    syncScaleUi();
    syncFoundingBanner();
    syncHousingCounterHud();
    updateSelectionOverlay();
    updateRealmSelectionOverlays();
    const { width: stageW, height: stageH } = getStageSize();
    applyCameraAndOverlays(stageW, stageH);
    emitProgressionChange();
    emitChange();

    const erasedParts: string[] = [];
    if (res.deletedTowns.length > 0) {
      erasedParts.push(
        `${res.deletedTowns.length} ${res.deletedTowns.length === 1 ? "town" : "towns"}`,
      );
    }
    if (contents.structureCount > 0) {
      erasedParts.push(
        `${contents.structureCount} ${contents.structureCount === 1 ? "structure" : "structures"}`,
      );
    }
    if (contents.npcCount > 0) {
      erasedParts.push(`${contents.npcCount} ${contents.npcCount === 1 ? "NPC" : "NPCs"}`);
    }
    if (contents.roadsInside.length > 0) {
      erasedParts.push(
        `${contents.roadsInside.length} ${contents.roadsInside.length === 1 ? "road" : "roads"}`,
      );
    }
    const safeNote = res.preservedCapitalTown
      ? ` Capital "${res.preservedCapitalTown.name}" was kept safe.`
      : "";
    showStatusMessage(
      erasedParts.length > 0
        ? `Deleted "${continent.name}" along with ${erasedParts.join(", ")}.${safeNote}`
        : `Deleted continent "${continent.name}".${safeNote}`,
      "warning",
      4600,
    );
    return true;
  };

  const dismissPendingTownFound = (): void => {
    pendingTownFound = undefined;
    townHoverPreview = undefined;
    townFoundCard.hidden = true;
    townFoundInput.value = "";
    renderTownsLayer();
  };

  const dismissPendingContinent = (): void => {
    pendingContinent = undefined;
    continentTraceState = undefined;
    continentConfirmCard.hidden = true;
    continentConfirmInput.value = "";
    renderContinentsLayer();
  };

  const openTownFoundConfirm = (
    centerX: number,
    centerY: number,
    check: NewTownPlacementCheck,
  ): void => {
    pendingTownFound = { centerX, centerY, check };
    townHoverPreview = undefined;
    townFoundInput.value = suggestNextTownName(realmState.towns);
    renderCostChipsRow(townFoundCostRow, effectiveFoundTownCost);
    renderTownsLayer();
    updateRealmSelectionOverlays();
    townFoundInput.focus();
    townFoundInput.select();
  };

  const openContinentConfirm = (
    points: RoadPoint[],
    centroid: { x: number; y: number },
  ): void => {
    pendingContinent = { points, centroid };
    continentConfirmInput.value = suggestNextContinentName(realmState.continents);
    renderCostChipsRow(continentConfirmCostRow, effectiveChartContinentCost);
    renderContinentsLayer();
    updateRealmSelectionOverlays();
    continentConfirmInput.focus();
    continentConfirmInput.select();
  };

  const executeTownOrWorldUpgrade = (targetTownId?: string): boolean => {
    const town = targetTownId
      ? realmState.towns.find((t) => t.id === targetTownId)
      : realmState.towns.length > 0
        ? getCapitalTown(realmState)
        : undefined;

    const action: RealmUpgradeAction | null =
      !town || town.isCapital
        ? getNextCapitalOrWorldUpgrade(realmState, isQuickDemo)
        : getNextTownSizeUpgrade(town, isQuickDemo);

    if (!action) {
      showStatusMessage(
        !town || town.isCapital
          ? "Your map has reached its maximum size on the Wooden Table — keep building towns, roads, and continents!"
          : `${town.name} is already at Max Town Size.`,
        "info",
        3400,
      );
      return false;
    }

    if (action.blockedReason) {
      showStatusMessage(action.blockedReason, "warning", 4400);
      return false;
    }

    const spent = spendResources(progression, action.cost);
    if (!spent.ok) {
      showStatusMessage(spent.message, "warning", 4800);
      return false;
    }

    let boundaryExpanded = false;
    if (action.kind === "town_size" && town && !town.isCapital) {
      const res = applyTownSizeUpgrade(realmState, town.id);
      if (!res.ok) {
        refundResources(progression, action.cost);
        showStatusMessage(res.reason || "Upgrade unavailable.", "warning", 4200);
        return false;
      }
    } else {
      const res = applyCapitalOrWorldUpgrade(realmState, isQuickDemo);
      if (!res.ok) {
        refundResources(progression, action.cost);
        showStatusMessage(res.reason || "Upgrade unavailable.", "warning", 3600);
        return false;
      }
      boundaryExpanded = res.boundaryExpanded;
    }

    // Keep legacy `unlockedScales` / `activeScale` aligned so existing systems & dev panel stay seamless.
    const nextMapScale = getMapScaleForWorldStage(realmState.worldStage);
    if (!progression.unlockedScales.includes(nextMapScale)) {
      progression.unlockedScales.push(nextMapScale);
    }
    activeScale = nextMapScale;

    const fxX = town?.centerX ?? camera.centerX;
    const fxY = town?.centerY ?? camera.centerY;
    if (!progression.sandboxMode) {
      animateResourceBundleToLedger(fxX, fxY, action.cost, "spend");
    }
    spawnFloatingReward(fxX, fxY, action.shortLabel);

    if (action.kind === "wooden_table") {
      questTableDone = true;
    }

    // Sync world boundary & smooth zoom-out on major map expansions (especially 5x Wilderness!).
    const shouldZoomOutOverview =
      action.kind === "wilderness_5x" ||
      action.kind === "unlock_continents" ||
      action.kind === "folded_parchment" ||
      action.kind === "wooden_table";

    if (boundaryExpanded) {
      applyWorldStageBoundary(realmState.worldStage, shouldZoomOutOverview);
    }

    stage.dataset["worldStage"] = realmState.worldStage;
    stage.dataset["surfaceMode"] = getParchmentSurfaceMode(realmState.worldStage);
    stage.dataset["worldMaxed"] = isWorldSizeMaxed(realmState.worldStage) ? "true" : "false";

    syncNpcHungerStates();
    syncPenModeUi();
    syncScaleUi();
    syncFoundingBanner();
    renderContinentsLayer();
    renderTownsLayer();
    updateRealmSelectionOverlays();
    requestFullLayout();
    emitProgressionChange();

    const msgByKind: Record<RealmUpgradeAction["kind"], string> = {
      town_size: town
        ? `${town.name} expanded to ${TOWN_TIER_DIMENSIONS[town.sizeTier].label}!`
        : "Town expanded!",
      wilderness_5x:
        "5× Wilderness Expansion complete! Zooming out to reveal open wild lands — place Nature, connect Roads, and found new Towns!",
      capital_tier: `${action.label} achieved! Capital tribute and realm capacity increased.`,
      unlock_continents:
        "Continent Charter unlocked! Select Continent in the Ink Pen menu and trace a closed coastline loop from start to end.",
      folded_parchment:
        "Grand Atlas expanded! More of the master parchment sheet is now open to chart.",
      wooden_table:
        "Master's Wooden Table reached — maximum atlas size unlocked! Build freely across towns, wilderness, and continents.",
    };
    showStatusMessage(msgByKind[action.kind], "info", 5600);
    return true;
  };

  townDockUpgradeBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (selectedTownId) {
      executeTownOrWorldUpgrade(selectedTownId);
    }
  });
  townDockZoomBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const town = realmState.towns.find((t) => t.id === selectedTownId);
    if (!town) return;
    selectTown(null);
    focusCameraOnWorldPoint(town.centerX, town.centerY, 1.15);
  });
  townDockMoveBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const town = realmState.towns.find((t) => t.id === selectedTownId);
    if (!town) return;
    townRenameUi.form.hidden = true;
    adjustingContinentId = null;
    adjustingTownId = adjustingTownId === town.id ? null : town.id;
    renderTownsLayer();
    updateRealmSelectionOverlays();
    if (adjustingTownId === town.id) {
      showStatusMessage(
        `Adjusting "${town.name}" position — drag the town (or press Arrow keys) to move it inside its continent.`,
        "info",
        3400,
      );
    }
  });
  townDockRenameBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const town = realmState.towns.find((t) => t.id === selectedTownId);
    if (!town) return;
    const opening = townRenameUi.form.hidden;
    townRenameUi.form.hidden = !opening;
    if (opening) {
      townRenameUi.input.value = town.name;
      townRenameUi.input.focus();
      townRenameUi.input.select();
    }
  });
  townRenameUi.cancelBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    townRenameUi.form.hidden = true;
  });
  townRenameUi.form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const town = realmState.towns.find((t) => t.id === selectedTownId);
    if (!town) return;
    const nextName = townRenameUi.input.value.trim().slice(0, 32);
    if (!nextName) return;
    town.name = nextName;
    townRenameUi.form.hidden = true;
    if (town.isCapital && !questTownNameDone && getMainBuildingItem() !== undefined) {
      questTownNameDone = true;
      syncFoundingBanner();
    }
    renderTownsLayer();
    updateRealmSelectionOverlays();
    syncHousingCounterHud();
    showStatusMessage(`Renamed town to "${nextName}".`, "info", 2400);
  });
  townDockDeleteBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const town = realmState.towns.find((t) => t.id === selectedTownId);
    if (!town) return;
    confirmEraseTown(town);
  });
  townDockCloseBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    selectTown(null);
  });

  continentDockUpgradeBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    executeTownOrWorldUpgrade(
      realmState.towns.length > 0 ? getCapitalTown(realmState).id : undefined,
    );
  });
  continentDockMoveBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const continent = realmState.continents.find((c) => c.id === selectedContinentId);
    if (!continent) return;
    continentRenameUi.form.hidden = true;
    adjustingTownId = null;
    adjustingContinentId = adjustingContinentId === continent.id ? null : continent.id;
    renderContinentsLayer();
    updateRealmSelectionOverlays();
    if (adjustingContinentId === continent.id) {
      showStatusMessage(
        `Adjusting "${continent.name}" position — drag the continent (or press Arrow keys) without colliding with other continents.`,
        "info",
        3600,
      );
    }
  });
  continentDockRenameBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const continent = realmState.continents.find((c) => c.id === selectedContinentId);
    if (!continent) return;
    const opening = continentRenameUi.form.hidden;
    continentRenameUi.form.hidden = !opening;
    if (opening) {
      continentRenameUi.input.value = continent.name;
      continentRenameUi.input.focus();
      continentRenameUi.input.select();
    }
  });
  continentDockDeleteBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const continent = realmState.continents.find((c) => c.id === selectedContinentId);
    if (!continent) return;
    confirmEraseContinent(continent);
  });
  continentRenameUi.cancelBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    continentRenameUi.form.hidden = true;
  });
  continentRenameUi.form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    const continent = realmState.continents.find((c) => c.id === selectedContinentId);
    if (!continent) return;
    const nextName = continentRenameUi.input.value.trim().slice(0, 34);
    if (!nextName) return;
    continent.name = nextName;
    continentRenameUi.form.hidden = true;
    renderContinentsLayer();
    updateRealmSelectionOverlays();
    showStatusMessage(`Renamed continent to "${nextName}".`, "info", 2400);
  });
  continentDockZoomBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    const continent = realmState.continents.find((c) => c.id === selectedContinentId);
    if (!continent) return;
    focusCameraOnWorldPoint(continent.centroid.x, continent.centroid.y, Math.max(camera.zoom, 0.32));
  });
  continentDockCloseBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    selectContinent(null);
  });

  townFoundCancelBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    dismissPendingTownFound();
  });
  townFoundCard.addEventListener("submit", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    if (!pendingTownFound) return;
    const { centerX, centerY } = pendingTownFound;
    // Re-validate strict max level-2 clearance + continent land check right before committing.
    const recheck = validateNewTownPlacement(
      centerX,
      centerY,
      realmState.towns,
      targetBoundary,
      undefined,
      realmState.continents,
    );
    if (!recheck.valid) {
      showStatusMessage(
        recheck.reason || "Cannot found town here — too close to another town at max level-2 size.",
        "warning",
        4800,
      );
      dismissPendingTownFound();
      return;
    }
    const spent = spendResources(progression, effectiveFoundTownCost);
    if (!spent.ok) {
      showStatusMessage(spent.message, "warning", 4800);
      return;
    }
    const chosenName =
      townFoundInput.value.trim().slice(0, 28) || suggestNextTownName(realmState.towns);
    const parentContinent = findContinentAtPoint(centerX, centerY, realmState.continents);
    const newTown: TownRecord = {
      id: `town-${Date.now()}-${realmState.towns.length}`,
      name: chosenName,
      centerX,
      centerY,
      sizeTier: 0,
      isCapital: false,
      capitalTier: 0,
      ...(parentContinent ? { continentId: parentContinent.id } : {}),
      createdAt: Date.now(),
    };
    realmState.towns.push(newTown);
    dismissPendingTownFound();
    if (!progression.sandboxMode) {
      animateResourceBundleToLedger(centerX, centerY, effectiveFoundTownCost, "spend");
    }
    spawnFloatingReward(centerX, centerY, `Founded ${chosenName}`);
    questWildTownDone = true;
    syncFoundingBanner();
    renderTownsLayer();
    selectTown(newTown.id);
    emitProgressionChange();
    showStatusMessage(
      `Founded Level-1 Town "${chosenName}"! Click it at overview zoom to upgrade its size (2 cheap upgrades), or zoom in to build.`,
      "info",
      4800,
    );
  });

  continentConfirmCancelBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    dismissPendingContinent();
  });
  continentConfirmCard.addEventListener("submit", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    if (!pendingContinent) return;
    const validation = validateClosedContinentLoop(
      pendingContinent.points,
      targetBoundary,
    );
    if (!validation.valid) {
      showStatusMessage(
        validation.reason || "Continent coastline must be closed start-to-end.",
        "warning",
        4600,
      );
      dismissPendingContinent();
      return;
    }
    const spent = spendResources(progression, effectiveChartContinentCost);
    if (!spent.ok) {
      showStatusMessage(spent.message, "warning", 4800);
      return;
    }
    const chosenName =
      continentConfirmInput.value.trim().slice(0, 32) ||
      suggestNextContinentName(realmState.continents);
    const newContinent: ContinentRecord = {
      id: `continent-${Date.now()}-${realmState.continents.length}`,
      name: chosenName,
      points: validation.points,
      centroid: validation.centroid,
      bounds: validation.bounds,
      createdAt: Date.now(),
    };
    realmState.continents.push(newContinent);
    realmState.activeContinentId = newContinent.id;
    dismissPendingContinent();
    if (!progression.sandboxMode) {
      animateResourceBundleToLedger(
        newContinent.centroid.x,
        newContinent.centroid.y,
        effectiveChartContinentCost,
        "spend",
      );
    }
    spawnFloatingReward(
      newContinent.centroid.x,
      newContinent.centroid.y,
      `Charted ${chosenName}`,
    );
    questContinentDone = true;
    syncFoundingBanner();
    renderContinentsLayer();
    // Immediately repaint parchment canvas so land grass/rocks clip inside the new continent and open sea shows waves only!
    const { width: contW, height: contH } = getStageSize();
    syncWorldAndParchmentTransform(contW, contH);
    selectContinent(newContinent.id);
    emitProgressionChange();
    showStatusMessage(
      `Charted Continent "${chosenName}" as your Active Main Continent! Click it anytime to switch active continent or unfold the Grand Parchment.`,
      "info",
      5000,
    );
  });

  const PEN_MODE_ICON: Readonly<Record<InkPenMode, InkIconId>> = {
    structure: "pen-structure",
    road: "pen-road",
    nature: "pen-nature",
    landmark: "pen-landmark",
    town: "pen-town",
    continent: "pen-continent",
  };

  const PEN_MODE_LABEL: Readonly<Record<InkPenMode, string>> = {
    structure: "Structure",
    road: "Road",
    nature: "Nature",
    landmark: "Landmark",
    town: "Found Town",
    continent: "Continent",
  };

  const setPenSubmenuOpen = (open: boolean): void => {
    const next = open && !isPenBusy();
    if (next) {
      syncPenModeUi();
    }
    penSubmenuOpen = next;
    penSubmenu.hidden = !next;
    drawToolBtn.setAttribute("aria-expanded", String(next));
    if (next && getActiveFoundingStage() === "founded" && !questPenModesDone) {
      questPenModesDone = true;
      syncFoundingBanner();
    }
  };

  const syncPenModeUi = (): void => {
    const zoomTier = getMapZoomTier(camera.zoom, realmState.worldStage);
    const visibleModes = getVisiblePenModesForZoomTier(
      zoomTier,
      realmState.worldStage,
    );
    const visibleSet = new Set<InkPenMode>(visibleModes);

    // Dynamically switch active pen mode if zooming into a tier where the previous mode isn't offered.
    const prevMode = activePenMode;
    if (!visibleSet.has(activePenMode)) {
      activePenMode = visibleModes[0] ?? "nature";
      // Cancel any in-progress draft/preview belonging to the now-disallowed mode so players
      // can never carry a mode across zoom tiers where it is forbidden!
      townHoverPreview = undefined;
      dismissPendingTownFound();
      dismissPendingContinent();
      if (pendingRoad && !pendingRoad.generating) {
        dismissPendingRoad();
      }
      if (pendingRegion && !pendingRegion.generating && pendingRegion.kind === "structure") {
        dismissPendingRegion();
      }
      renderTownsLayer();
      renderContinentsLayer();
    }
    if (activePenMode !== prevMode && catalogOpen && catalogKind === "structure") {
      openContextualCatalog("structure");
    }

    stage.dataset["penMode"] = activePenMode;
    artLayer.dataset["penMode"] = activePenMode;
    for (const [mode, btn] of penModeButtons.entries()) {
      btn.hidden = !visibleSet.has(mode);
      const active = mode === activePenMode;
      btn.dataset["active"] = active ? "true" : "false";
      btn.setAttribute("aria-checked", String(active));
    }
    drawToolModePip.replaceChildren(
      createInkIconElement(PEN_MODE_ICON[activePenMode], {
        size: 16,
        className: "parchment-dock-pen-mode-icon",
      }),
    );
    drawToolModePip.hidden = activeTool !== "draw";
  };

  syncPenBusyUi = (): void => {
    const busy = isPenBusy();
    const phase = activeInkPen.getPhase();
    stage.dataset["penBusy"] = busy ? "true" : "false";
    stage.dataset["penPhase"] = phase;

    if (busy && penSubmenuOpen) {
      penSubmenuOpen = false;
      penSubmenu.hidden = true;
      drawToolBtn.setAttribute("aria-expanded", "false");
    }

    drawToolBtn.dataset["penBusy"] = busy ? "true" : "false";
    drawToolBtn.setAttribute("aria-disabled", String(busy));
    setInkTooltip(
      drawToolBtn,
      busy
        ? "Ink pen is actively drawing on the parchment — wait for it to return"
        : `Ink Pen · ${PEN_MODE_LABEL[activePenMode]} (2) — click to switch Structure / Road / Nature / Landmark`,
      "top",
    );

    castleRecruitNpcBtn.disabled = busy;
    buildingRecruitNpcBtn.disabled = busy;
    buildingInspectorRecruitBtn.disabled = busy;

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
    if (activeTool !== "draw") {
      setPenSubmenuOpen(false);
    }
    syncPenModeUi();
    syncPenBusyUi();
    syncFoundingBanner();
  };

  const setPenMode = (nextMode: InkPenMode): void => {
    if (isPenBusy()) {
      showStatusMessage(
        "Ink pen is busy drawing on the parchment — wait for it to finish.",
        "info",
        3000,
      );
      return;
    }
    if (nextMode === "town" && !isWildernessUnlocked(realmState.worldStage)) {
      syncPenModeUi();
      return;
    }
    if (nextMode === "continent" && !areContinentsUnlocked(realmState.worldStage)) {
      syncPenModeUi();
      return;
    }
    const curZoomTier = getMapZoomTier(camera.zoom, realmState.worldStage);
    const modeCheck = checkPenModeForZoomTier(nextMode, curZoomTier, realmState.worldStage);
    if (!modeCheck.allowed) {
      syncPenModeUi();
      showStatusMessage(
        modeCheck.reason || "This pen mode is not available at the current zoom level.",
        "warning",
        3600,
      );
      return;
    }
    const changed = activePenMode !== nextMode;
    activePenMode = nextMode;
    if (activeTool !== "draw") {
      activeTool = "draw";
    }
    selectItem(null);
    townHoverPreview = undefined;
    dismissPendingTownFound();
    dismissPendingContinent();
    if (nextMode === "road") {
      dismissPendingRegion();
      setCatalogOpen(false);
      if (changed) {
        showStatusMessage(
          "Road Pen — drag a path line across towns & wilderness, then describe or sketch your road.",
          "info",
          3600,
        );
      }
    } else if (nextMode === "town") {
      dismissPendingRegion();
      dismissPendingRoad();
      setCatalogOpen(false);
      if (changed) {
        showStatusMessage(
          `Found Town Pen — click open wilderness to place a Level-1 Town (clearance checked at max level-2 size · ${progression.sandboxMode ? "Free" : formatCostShort(effectiveFoundTownCost)}).`,
          "info",
          4200,
        );
      }
    } else if (nextMode === "continent") {
      dismissPendingRegion();
      dismissPendingRoad();
      setCatalogOpen(false);
      if (changed) {
        showStatusMessage(
          `Continent Pen — trace a coastline loop and close it back to the start point (${progression.sandboxMode ? "Free" : formatCostShort(effectiveChartContinentCost)}).`,
          "info",
          4200,
        );
      }
    } else {
      dismissPendingRoad();
      if (!pendingRegion || (catalogOpen && catalogKind === "structure")) {
        openContextualCatalog("structure");
      }
      if (changed) {
        const hint =
          nextMode === "nature"
            ? "Nature Pen — drag an area in towns or open wilderness to sketch natural features."
            : nextMode === "landmark"
              ? "Landmark Pen — drag an area inside a town to sketch wells, gates, arches, or outdoor props."
              : "Structure Pen — drag an area inside a town to sketch medieval buildings.";
        showStatusMessage(hint, "info", 3200);
      }
    }
    renderTownsLayer();
    syncToolUi();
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
    // Always clear town-founding / continent-tracing ghost visuals when switching bottom tools!
    townHoverPreview = undefined;
    if (nextTool !== "draw") {
      dismissPendingTownFound();
      dismissPendingContinent();
      if (nextTool !== "select") {
        adjustingTownId = null;
        adjustingContinentId = null;
      }
      renderTownsLayer();
      renderContinentsLayer();
    }
    syncToolUi();
    if (nextTool === "draw") {
      // Draw mode focuses purely on region/road creation without editing placed objects.
      selectItem(null);
      selectRoad(null);
      if (activePenMode !== "road" && !pendingRegion) {
        openContextualCatalog("structure");
      }
    } else if (nextTool === "erase") {
      selectItem(null);
      selectRoad(null);
      dismissPendingRoad();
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
    const desiredGlyph: "play" | "pause" = isPlaying ? "pause" : "play";
    if (lastGlobalPlayGlyph !== desiredGlyph) {
      setCircleGlyph(
        globalPlayBtn,
        desiredGlyph === "pause" ? ACTION_GLYPHS.pause : ACTION_GLYPHS.play,
        "#1f1208",
      );
      lastGlobalPlayGlyph = desiredGlyph;
    }
    globalPlayBtn.setAttribute(
      "aria-label",
      isPlaying ? "Pause NPC loops (Space)" : "Play NPC loops (Space)",
    );
    setInkTooltip(
      globalPlayBtn,
      isPlaying
        ? "Pause all NPC behavior loops (Space)"
        : "Play all NPC behavior loops (Space)",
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
    const nextText = item.isHungry
      ? "Hungry · waiting for food"
      : rt.activeReaction
        ? formatNpcStepSummary(rt)
        : rt.status === "paused"
          ? `Paused · ${formatNpcStepSummary(rt)}`
          : formatNpcStepSummary(rt);
    if (item.lastBadgeText !== nextText) {
      badge.textContent = nextText;
      item.lastBadgeText = nextText;
    }
    const nextStatus = item.isHungry
      ? "hungry"
      : rt.activeReaction
        ? "reaction"
        : rt.status;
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
    const hungryTooltip = item.isHungry
      ? `Hungry: Out of food (needs ${item.foodUpkeep} Food) — ${item.label} stands still until food is restored.`
      : "";
    const workTooltip =
      !item.isHungry && item.canWork && item.fitResult && !item.fitResult.canWorkNow
        ? item.fitResult.workIssue ||
          `Cannot work: No logical workplace or work step available for ${item.label}.`
        : "";
    const restTooltip =
      item.fitResult && !item.fitResult.canRestNow
        ? item.fitResult.restIssue ||
          `Cannot rest: Missing a Rest step or resting place for ${item.label}.`
        : "";

    const shouldShow =
      !item.insideStructureId &&
      (hungryTooltip.length > 0 || workTooltip.length > 0 || restTooltip.length > 0);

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

    const statusKey = `${hungryTooltip}|${workTooltip}|${restTooltip}`;
    if (item.lastStatusKey !== statusKey) {
      item.lastStatusKey = statusKey;
      container.replaceChildren();

      const makeStatusBadge = (
        kind: "hungry" | "no-work" | "no-rest",
        iconId: InkIconId,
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
          createInkIconElement(iconId, {
            size: 16,
            className: "parchment-status-f13-icon",
          }),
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

      if (hungryTooltip) {
        container.appendChild(
          makeStatusBadge(
            "hungry",
            "status-hungry",
            `Hungry: ${item.label}`,
            hungryTooltip,
          ),
        );
      }
      if (workTooltip) {
        container.appendChild(
          makeStatusBadge(
            "no-work",
            "status-no-work",
            `Work issue for ${item.label}`,
            workTooltip,
          ),
        );
      }
      if (restTooltip) {
        container.appendChild(
          makeStatusBadge(
            "no-rest",
            "status-no-rest",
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
        {
          isHungry: item.isHungry,
          resolvePath: resolveNpcRoadPath,
        },
      );
      const clampedPos = clampPointToLevelBoundary(
        advanced.x,
        advanced.y,
        targetBoundary,
        0.02,
      );
      const moved =
        Math.abs(clampedPos.x - item.centerX) > 1e-5 ||
        Math.abs(clampedPos.y - item.centerY) > 1e-5;
      item.centerX = clampedPos.x;
      item.centerY = clampedPos.y;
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
        // Trigger custom action voice line (or occasional ambient work/idle voice line) when visible & audible!
        if (!item.insideStructureId && !item.isHungry) {
          const customLine = advanced.completedStep.step.voiceLine?.trim();
          const nowVoiceMs = performance.now();
          if (customLine) {
            void speakLineForNpc(item, customLine);
          } else if (
            nowVoiceMs - (item.lastSpokeAtMs ?? 0) >= 18_000 &&
            item.voiceLines
          ) {
            const act = advanced.completedStep.step.action;
            const ambientLine =
              act === "rest" || act === "wait"
                ? item.voiceLines.idle
                : item.voiceLines.work;
            if (ambientLine) {
              void speakLineForNpc(item, ambientLine);
            }
          }
        }
      }
      if (item.speechBubbleEl && !item.speechBubbleEl.hidden) {
        if (item.insideStructureId) {
          clearNpcSpeechBubble(item);
        } else {
          syncNpcSpeechBubblePosition(item, stageW, stageH);
        }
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

    // Live spatial volume/pan/filter update as NPCs move, plus road-crossing short conversations!
    spatialVoiceEngine.updateAllSpatialPositions((npcId) => {
      const npc = items.get(npcId);
      if (!npc) {
        return { audible: false, gain: 0, pan: 0, lowpassHz: 1400 };
      }
      return resolveNpcSpatialMix(npc);
    });
    checkNpcRoadConversations(performance.now());

    if (shouldEmit) {
      if (castleHubOpenItemId) {
        const openCastle = items.get(castleHubOpenItemId);
        if (openCastle?.isMainBuilding) {
          renderMainCastleHub(openCastle);
        }
      }
      if (buildingInspectOpenItemId) {
        const openBldg = items.get(buildingInspectOpenItemId);
        if (openBldg && openBldg.role !== "npc") {
          renderBuildingInspector(openBldg);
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

  /**
   * Validates a drawn region at the player's active zoom tier (`detail` / `overview` / `world`).
   * At Regional & World zoom, projects boxes into current screen pixels and compares only against
   * same-tier objects so painting at Continent/Regional zoom behaves like a fresh Town canvas
   * without smaller town clutter interfering.
   */
  const validateRegionAtCurrentZoom = (
    worldRect: Readonly<RectBox>,
    zoomTier: MapZoomTier,
    zoom: number,
    prompt?: string,
    hasReferenceImage?: boolean,
  ) => {
    const paintScale = getEffectivePaintScale(zoomTier, activeScale);
    const targetRole = defaultRoleForScale(paintScale);
    if (zoomTier === "detail") {
      return validateRegionFit({
        rect: worldRect,
        existingBoxes: getExistingBoxes(),
        ...(prompt !== undefined ? { prompt } : {}),
        ...(hasReferenceImage !== undefined ? { hasReferenceImage } : {}),
        scale: paintScale,
        targetRole,
      });
    }

    const z = Math.max(0.06, zoom);
    const screenRect: RectBox = {
      left: worldRect.left * z,
      top: worldRect.top * z,
      width: worldRect.width * z,
      height: worldRect.height * z,
    };
    const { width: stageW, height: stageH } = getStageSize();
    const sameTierBoxes: ExistingPlacedBox[] = [];
    for (const item of items.values()) {
      if (item.scaleTier !== zoomTier) {
        continue;
      }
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
      sameTierBoxes.push({
        id: item.id,
        label: item.label,
        role: item.role,
        rect: {
          left: box.left * z,
          top: box.top * z,
          width: box.width * z,
          height: box.height * z,
        },
      });
    }
    return validateRegionFit({
      rect: screenRect,
      existingBoxes: sameTierBoxes,
      ...(prompt !== undefined ? { prompt } : {}),
      ...(hasReferenceImage !== undefined ? { hasReferenceImage } : {}),
      scale: paintScale,
      targetRole,
    });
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

  roadSketchPad = createRegionSketchPad({
    canvas: roadSketchCanvas,
    onStrokeChange: () => {
      roadErrorEl.textContent = "";
      roadErrorEl.hidden = true;
      syncPendingRoadUi();
    },
  });

  const renderRoadPreviewSvg = (
    points: ReadonlyArray<RoadPoint>,
    closed = false,
    snapPoint?: RoadPoint,
  ): void => {
    if (points.length < 2) {
      roadPreviewSvg.style.display = "none";
      roadPreviewSvg.replaceChildren();
      return;
    }
    const { width: stageW, height: stageH } = getStageSize();
    const safeW = Math.max(1, Math.round(stageW));
    const safeH = Math.max(1, Math.round(stageH));
    roadPreviewSvg.style.display = "block";
    roadPreviewSvg.setAttribute("viewBox", `0 0 ${safeW} ${safeH}`);
    roadPreviewSvg.replaceChildren();

    const isLoop = closed || isClosedRoadLoop(points);
    const SVG_NS = "http://www.w3.org/2000/svg";
    const d = buildSmoothRoadPathD(points, safeW, safeH, isLoop);
    if (!d) {
      return;
    }

    const center = document.createElementNS(SVG_NS, "path");
    center.setAttribute("class", "parchment-road-preview-line");
    center.setAttribute("d", d);
    center.setAttribute("fill", "none");
    roadPreviewSvg.appendChild(center);

    if (!isLoop) {
      const first = points[0]!;
      const last = points[points.length - 1]!;
      for (const pt of [first, last]) {
        const dot = document.createElementNS(SVG_NS, "circle");
        dot.setAttribute("class", "parchment-road-preview-end");
        dot.setAttribute("cx", (pt.x * safeW).toFixed(1));
        dot.setAttribute("cy", (pt.y * safeH).toFixed(1));
        dot.setAttribute("r", "3.5");
        roadPreviewSvg.appendChild(dot);
      }
    }

    // Crisp hand-inked snap/bind indicator ring when magnetized to an existing road or self-point
    if (snapPoint) {
      const ring = document.createElementNS(SVG_NS, "circle");
      ring.setAttribute("class", "parchment-road-snap-ring");
      ring.setAttribute("cx", (snapPoint.x * safeW).toFixed(1));
      ring.setAttribute("cy", (snapPoint.y * safeH).toFixed(1));
      ring.setAttribute("r", "9");
      roadPreviewSvg.appendChild(ring);
    }
  };

  const dismissPendingRoad = (): void => {
    if (roadTraceState?.pauseTimer !== undefined) {
      window.clearTimeout(roadTraceState.pauseTimer);
    }
    pendingRoad = undefined;
    roadTraceState = undefined;
    roadPreviewSvg.style.display = "none";
    roadPreviewSvg.replaceChildren();
    roadControlsBar.hidden = true;
    roadSketchWrap.hidden = true;
    roadSketchPad?.setInteractive(false);
    roadSketchPad?.clear();
    roadPromptInput.value = "";
    roadErrorEl.textContent = "";
    roadErrorEl.hidden = true;
  };

  const positionPendingRoadControls = (points: ReadonlyArray<RoadPoint>): void => {
    if (points.length < 2) {
      return;
    }
    const { width: stageW, height: stageH } = getStageSize();
    const mid = samplePolylineAtFraction(points, 0.5);
    const controlsW = Math.min(352, stageW - 24);
    const controlsH = pendingRoad?.sketchOpen ? 234 : 138;
    const minLeft = targetBoundary.minX * stageW + 8;
    const maxLeft = Math.max(minLeft, targetBoundary.maxX * stageW - controlsW - 8);
    const left = clamp(mid.x * stageW - controlsW * 0.5, minLeft, maxLeft);
    const preferredTop = mid.y * stageH + 22;
    const maxTop = targetBoundary.maxY * stageH - controlsH - 10;
    const minTop = targetBoundary.minY * stageH + 8;
    const top =
      preferredTop <= maxTop
        ? Math.max(minTop, preferredTop)
        : Math.max(minTop, mid.y * stageH - controlsH - 22);
    roadControlsBar.style.left = `${Math.round(left)}px`;
    roadControlsBar.style.top = `${Math.round(top)}px`;
  };

  const syncPendingRoadUi = (): void => {
    if (!pendingRoad) {
      roadControlsBar.hidden = true;
      return;
    }
    const isBusy = pendingRoad.generating;
    const rawText = roadPromptInput.value.trim();
    const hasSketch = roadSketchPad?.hasInk() ?? false;
    const styleKind = inferRoadStyleKind(rawText || "dirty road");
    const rawRoadCost = computeRoadCost(pendingRoad.points, styleKind);
    const baseEstCost = isQuickDemo ? scaleCostForQuickDemo(rawRoadCost) : rawRoadCost;
    const editingExisting = pendingRoad.editingRoadId
      ? roads.get(pendingRoad.editingRoadId)
      : undefined;
    const estCost = editingExisting
      ? computeDeltaCost(editingExisting.cost, baseEstCost, effectiveRedrawCost.ink)
      : baseEstCost;

    roadSketchWrap.hidden = !pendingRoad.sketchOpen;
    roadSketchPad?.setInteractive(pendingRoad.sketchOpen && !isBusy);
    roadSketchToggleBtn.dataset["active"] = pendingRoad.sketchOpen ? "true" : "false";
    roadSketchToggleBtn.disabled = isBusy;
    roadSketchAttachedPip.hidden = !hasSketch;

    const skTool = roadSketchPad?.getTool() ?? "pen";
    roadSketchPenBtn.dataset["active"] = skTool === "pen" ? "true" : "false";
    roadSketchEraserBtn.dataset["active"] = skTool === "eraser" ? "true" : "false";
    roadSketchPenBtn.disabled = isBusy;
    roadSketchEraserBtn.disabled = isBusy;
    roadPromptInput.disabled = isBusy;
    roadConfirmBtn.disabled = isBusy;
    roadCancelBtn.disabled = isBusy;

    roadCostRow.replaceChildren();
    if (progression.sandboxMode) {
      const free = document.createElement("span");
      free.className = "parchment-cost-free";
      free.textContent = "Free (Sandbox)";
      roadCostRow.appendChild(free);
    } else {
      const costEntries: Array<{
        id: "res-ink" | "res-coins" | "res-supplies";
        val: number;
        have: number;
      }> = [
        { id: "res-ink", val: estCost.ink, have: progression.resources.ink },
        { id: "res-coins", val: estCost.coins, have: progression.resources.coins },
        { id: "res-supplies", val: estCost.supplies, have: progression.resources.supplies },
      ];
      for (const c of costEntries) {
        if (c.val <= 0) continue;
        roadCostRow.appendChild(
          createResourceChip(c.id, `−${c.val}`, c.have < c.val ? "deficit" : "normal"),
        );
      }
    }

    positionPendingRoadControls(pendingRoad.points);
  };

  const getRoadBoundsRect = (points: ReadonlyArray<RoadPoint>): RectBox => {
    const { width: stageW, height: stageH } = getStageSize();
    let minX = Number.POSITIVE_INFINITY;
    let minY = Number.POSITIVE_INFINITY;
    let maxX = Number.NEGATIVE_INFINITY;
    let maxY = Number.NEGATIVE_INFINITY;
    for (const p of points) {
      minX = Math.min(minX, p.x * stageW);
      minY = Math.min(minY, p.y * stageH);
      maxX = Math.max(maxX, p.x * stageW);
      maxY = Math.max(maxY, p.y * stageH);
    }
    const pad = 16;
    const worldRect: RectBox = {
      left: minX - pad,
      top: minY - pad,
      width: Math.max(48, maxX - minX + pad * 2),
      height: Math.max(48, maxY - minY + pad * 2),
    };
    return worldRectToScreenRect(worldRect, camera, stageW, stageH);
  };

  const submitPendingRoad = async (): Promise<void> => {
    if (!pendingRoad || pendingRoad.generating || isPenBusy()) {
      return;
    }
    const roadDraft = pendingRoad;
    const rawText = roadPromptInput.value.trim();
    const hadSketch = roadSketchPad?.hasInk() ?? false;
    const referenceImage = hadSketch ? roadSketchPad?.exportReferencePng() : undefined;
    const promptText = rawText || (referenceImage ? "custom medieval road" : "dirty road");

    // Medieval era guardrail check
    if (rawText) {
      const themeCheck = evaluateMedievalThemeGuardrail(rawText);
      if (!themeCheck.allowed) {
        const msg =
          themeCheck.warning ||
          "Outside the medieval realm: try a dirt path, cobblestone road, flagstone lane, or royal red carpet.";
        roadErrorEl.textContent = msg;
        roadErrorEl.hidden = false;
        showStatusMessage(msg, "warning", 4600);
        return;
      }
    }

    roadDraft.generating = true;
    roadErrorEl.textContent = "";
    roadErrorEl.hidden = true;
    syncPendingRoadUi();

    const boundsRect = getRoadBoundsRect(roadDraft.points);
    const roadPathLen = computePolylineLength(roadDraft.points);
    activeInkPen.start(boundsRect);
    startInkProgress({
      screenRect: boundsRect,
      sizeRatio: clamp(roadPathLen * 0.08, 0.02, 0.35),
      kind: "road",
      label: `Inking ${promptText}…`,
    });
    syncPenBusyUi();
    showStatusMessage(`Inking "${promptText}" along your traced path…`, "info");

    try {
      const pathLen = roadPathLen;
      const mapContext = getMapContext();
      const evalRes = evaluateStructure
        ? await evaluateStructure({
            subject: promptText,
            ...(referenceImage !== undefined ? { referenceImage } : {}),
            scale: activeScale,
            tier: MIN_STRUCTURE_TIER,
            regionAreaRatio: clamp(pathLen * 0.04, 0.015, 0.2),
            widthPx: Math.round(boundsRect.width),
            heightPx: Math.round(boundsRect.height),
            ...(mapContext !== undefined ? { existingLandmarks: mapContext } : {}),
          }).catch(() => undefined)
        : undefined;

      if (pendingRoad !== roadDraft) {
        activeInkPen.finish({ immediateReturn: true });
        syncPenBusyUi();
        return;
      }

      if (evalRes && evalRes.ok && evalRes.data.evaluation.themeAllowed === false) {
        const warnMsg =
          evalRes.data.evaluation.themeWarning?.trim() ||
          "Outside the medieval realm: try a medieval dirt road, cobblestone road, or red carpet road.";
        roadDraft.generating = false;
        activeInkPen.finish({ immediateReturn: true });
        syncPenBusyUi();
        roadErrorEl.textContent = warnMsg;
        roadErrorEl.hidden = false;
        syncPendingRoadUi();
        showStatusMessage(warnMsg, "warning", 4800);
        return;
      }

      const inferredLabel =
        rawText ||
        (evalRes && evalRes.ok
          ? evalRes.data.evaluation.inferredSubject?.trim()
          : undefined) ||
        "Dirty Road";
      const cleanLabel =
        inferredLabel.charAt(0).toUpperCase() + inferredLabel.slice(1);
      const styleKind = inferRoadStyleKind(`${rawText} ${inferredLabel}`);
      const baseRoadCost = computeRoadCost(roadDraft.points, styleKind);
      const totalRoadCost: ResourceBundle =
        evalRes && evalRes.ok
          ? {
              ink: Math.max(
                baseRoadCost.ink,
                Math.min(baseRoadCost.ink + 4, evalRes.data.evaluation.cost.ink),
              ),
              coins: Math.max(
                baseRoadCost.coins,
                Math.min(baseRoadCost.coins + 8, evalRes.data.evaluation.cost.coins),
              ),
              supplies: Math.max(
                baseRoadCost.supplies,
                Math.min(baseRoadCost.supplies + 3, evalRes.data.evaluation.cost.supplies),
              ),
            }
          : baseRoadCost;
      const editingExisting = roadDraft.editingRoadId
        ? roads.get(roadDraft.editingRoadId)
        : undefined;
      const scaledRoadCost = isQuickDemo
        ? scaleCostForQuickDemo(totalRoadCost)
        : totalRoadCost;
      const finalCost: ResourceBundle = editingExisting
        ? computeDeltaCost(editingExisting.cost, scaledRoadCost, effectiveRedrawCost.ink)
        : scaledRoadCost;

      const spent = spendResources(progression, finalCost);
      if (!spent.ok) {
        roadDraft.generating = false;
        activeInkPen.finish({ immediateReturn: true });
        syncPenBusyUi();
        roadErrorEl.textContent = spent.message;
        roadErrorEl.hidden = false;
        syncPendingRoadUi();
        showStatusMessage(spent.message, "warning", 4800);
        return;
      }

      // For custom sketches or novel custom road styles, ask F13 to ink a custom motif and rasterize it
      // ONCE to a lightweight 48x48 PNG bitmap (avoiding slow SVG-in-SVG re-rasterization at 60fps).
      let swatchSvg: string | undefined;
      if (generateItem && (referenceImage || styleKind === "custom")) {
        const roadDrawPrompt =
          (evalRes && evalRes.ok && evalRes.data.evaluation.drawingPrompt?.trim()) ||
          (rawText ? `${rawText} paving pattern tile` : `${inferredLabel} road texture tile`);
        const drawRes = await generateItem({
          subject: roadDrawPrompt,
          category: "landmark",
          ...(referenceImage !== undefined ? { referenceImage } : {}),
          scale: activeScale,
          tier: MIN_STRUCTURE_TIER,
          role: "structure",
          bypassCache: Boolean(referenceImage || editingExisting),
        }).catch(() => undefined);
        if (drawRes && drawRes.ok) {
          try {
            const preparedSwatch = prepareSvgForParchment(drawRes.data.svg, {
              monochromeInk: true,
              silhouetteCutout: false,
            });
            const rasterized = await svgRasterCache.rasterize(
              preparedSwatch.dataUrl,
              48,
              48,
              preparedSwatch.aspectRatio,
              1,
            );
            swatchSvg = rasterized?.url;
          } catch {
            swatchSvg = undefined;
          }
        }
      }

      // Snap & gently curve open road endpoints onto any nearby existing road so crossings & T-junctions blend naturally.
      const otherRoads = Array.from(roads.values()).filter(
        (r) => r.id !== editingExisting?.id,
      );
      const isClosedLoop = roadDraft.closed || isClosedRoadLoop(roadDraft.points);
      const finalPoints = isClosedLoop
        ? roadDraft.points.map((p) => ({ x: p.x, y: p.y }))
        : snapAndCurveRoadEndpointsToNetwork(roadDraft.points, otherRoads, false);

      const roadId = editingExisting?.id ?? `parchment-road-${nextRoadIdCounter++}`;
      const roadZoomTier: MapZoomTier =
        editingExisting?.scaleTier ??
        getMapZoomTier(camera.zoom, realmState.worldStage);
      const baseWidthRatio =
        styleKind === "royal_carpet"
          ? 0.028
          : styleKind === "cobblestone" || styleKind === "stone"
            ? 0.025
            : 0.021;
      // Scale highway width natively when drawn at Regional zoom so it fits the regional canvas cleanly.
      const roadZoomBoost =
        roadZoomTier === "overview" ? Math.min(2.2, 1 / Math.max(0.36, camera.zoom)) : 1;
      const newRoad: ParchmentRoad = {
        id: roadId,
        label: cleanLabel,
        prompt: promptText,
        styleKind,
        points: finalPoints,
        closed: isClosedLoop,
        widthRatio: Number((baseWidthRatio * roadZoomBoost).toFixed(4)),
        scaleTier: roadZoomTier,
        cost: { ...totalRoadCost },
        summary:
          evalRes && evalRes.ok && evalRes.data.evaluation.summary
            ? evalRes.data.evaluation.summary
            : `${cleanLabel} connecting parchment landmarks`,
        ...(swatchSvg !== undefined
          ? { swatchSvg }
          : editingExisting?.swatchSvg && !referenceImage && rawText === editingExisting.prompt
            ? { swatchSvg: editingExisting.swatchSvg }
            : {}),
        ...(referenceImage !== undefined
          ? { referenceImage }
          : editingExisting?.referenceImage !== undefined && !hadSketch
            ? { referenceImage: editingExisting.referenceImage }
            : {}),
        createdAt: editingExisting?.createdAt ?? Date.now(),
      };

      roads.set(roadId, newRoad);
      if (getActiveFoundingStage() === "founded" && !questCraftDone) {
        questCraftDone = true;
      }
      if (
        isWildernessUnlocked(realmState.worldStage) &&
        !questWildRoadDone &&
        newRoad.points.some((pt) => isPointInWilderness(pt.x, pt.y, realmState))
      ) {
        questWildRoadDone = true;
      }
      syncFoundingBanner();
      const midPt = samplePolylineAtFraction(newRoad.points, 0.5);
      await waitForInkProgressCompletion({
        cached: !swatchSvg,
        isAborted: () => pendingRoad !== roadDraft,
      });
      if (pendingRoad !== roadDraft) {
        return;
      }
      activeInkPen.finish();
      dismissPendingRoad();
      renderRoadsLayer();
      updateSelectedRoadOverlay();
      retargetAllNpcRuntimes();
      syncNpcHungerStates();
      if (!progression.sandboxMode) {
        animateResourceBundleToLedger(midPt.x, midPt.y, finalCost, "spend");
      }
      syncScaleUi();
      emitProgressionChange();
      emitChange();
      showStatusMessage(
        editingExisting
          ? `Updated road "${cleanLabel}" in place.`
          : `Laid "${cleanLabel}" — click any road in Select mode to move, edit, or delete it.`,
        "info",
        3800,
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to create road.";
      roadDraft.generating = false;
      activeInkPen.finish({ immediateReturn: true });
      syncPenBusyUi();
      roadErrorEl.textContent = msg;
      roadErrorEl.hidden = false;
      syncPendingRoadUi();
      showStatusMessage(msg, "warning", 4600);
    } finally {
      stopInkProgress();
      syncPenBusyUi();
    }
  };

  roadSketchToggleBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (!pendingRoad || pendingRoad.generating) return;
    pendingRoad.sketchOpen = !pendingRoad.sketchOpen;
    if (pendingRoad.sketchOpen) {
      roadSketchPad?.resize(164, 86);
    }
    syncPendingRoadUi();
  });

  roadSketchPenBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    roadSketchPad?.setTool("pen");
    syncPendingRoadUi();
  });

  roadSketchEraserBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    roadSketchPad?.setTool("eraser");
    syncPendingRoadUi();
  });

  roadPromptInput.addEventListener("input", () => {
    roadErrorEl.textContent = "";
    roadErrorEl.hidden = true;
    syncPendingRoadUi();
  });

  roadCancelBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    dismissPendingRoad();
    updateSelectedRoadOverlay();
    showStatusMessage("Cancelled road edit.", "info", 1800);
  });

  roadControlsBar.addEventListener("submit", (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    void submitPendingRoad();
  });

  const startEditSelectedRoad = (roadId: string): void => {
    if (isPenBusy()) {
      showStatusMessage(
        "Ink pen is currently drawing — wait for it to return before editing a road.",
        "info",
        3000,
      );
      return;
    }
    const road = roads.get(roadId);
    if (!road) {
      return;
    }
    roadSelectionDock.hidden = true;
    pendingRoad = {
      points: road.points.map((p) => ({ x: p.x, y: p.y })),
      closed: Boolean(road.closed ?? isClosedRoadLoop(road.points)),
      generating: false,
      sketchOpen: Boolean(road.referenceImage),
      editingRoadId: road.id,
    };
    renderRoadPreviewSvg(pendingRoad.points, pendingRoad.closed);
    roadSketchPad?.clear();
    if (pendingRoad.sketchOpen) {
      roadSketchPad?.resize(164, 86);
      if (road.referenceImage) {
        void roadSketchPad?.loadImageOntoCanvas(road.referenceImage);
      }
    }
    roadPromptInput.value = road.prompt;
    roadErrorEl.textContent = "";
    roadErrorEl.hidden = true;
    roadControlsBar.hidden = false;
    syncPendingRoadUi();
    roadPromptInput.focus();
  };

  roadEditBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (selectedRoadId) {
      startEditSelectedRoad(selectedRoadId);
    }
  });

  roadDeleteBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    if (selectedRoadId) {
      confirmEraseRoad(selectedRoadId);
    }
  });

  const onWindowPointerMoveRoadDrag = (event: PointerEvent): void => {
    if (!roadDragState || roadDragState.pointerId !== event.pointerId) {
      return;
    }
    const road = roads.get(roadDragState.roadId);
    if (!road) {
      roadDragState = undefined;
      delete stage.dataset["draggingRoad"];
      return;
    }
    const { width: stageW, height: stageH } = getStageSize();
    const z = Math.max(0.1, camera.zoom);
    const dxNorm = (event.clientX - roadDragState.startClientX) / Math.max(stageW * z, 1);
    const dyNorm = (event.clientY - roadDragState.startClientY) / Math.max(stageH * z, 1);
    if (
      !roadDragState.moved &&
      Math.hypot(
        event.clientX - roadDragState.startClientX,
        event.clientY - roadDragState.startClientY,
      ) >= 3
    ) {
      roadDragState.moved = true;
    }
    if (!roadDragState.moved) {
      return;
    }
    road.points = translateRoadPointsClamped(roadDragState.originPoints, dxNorm, dyNorm);
    renderRoadsLayer();
    updateSelectedRoadOverlay();
  };

  const endRoadDrag = (event: PointerEvent): void => {
    if (!roadDragState || roadDragState.pointerId !== event.pointerId) {
      return;
    }
    const finished = roadDragState;
    roadDragState = undefined;
    delete stage.dataset["draggingRoad"];
    if (!finished.moved) {
      return;
    }
    const road = roads.get(finished.roadId);
    if (road && !road.closed) {
      const others = Array.from(roads.values()).filter((r) => r.id !== road.id);
      road.points = snapAndCurveRoadEndpointsToNetwork(road.points, others, false);
    }
    renderRoadsLayer();
    updateSelectedRoadOverlay();
    retargetAllNpcRuntimes();
    emitChange();
  };

  window.addEventListener("pointermove", onWindowPointerMoveRoadDrag);
  window.addEventListener("pointerup", endRoadDrag);
  window.addEventListener("pointercancel", endRoadDrag);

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
    syncBoundaryToScale(activeScale, true);
    const mainCastle = getMainBuildingItem();
    if (!result.alreadyUnlocked && !progression.sandboxMode && mainCastle) {
      animateResourceBundleToLedger(
        mainCastle.centerX,
        mainCastle.centerY,
        prevCost,
        "spend",
      );
    }
    syncNpcHungerStates();
    syncScaleUi();
    emitProgressionChange();
    updateSelectionOverlay();
    if (!result.alreadyUnlocked) {
      const rule = SCALE_RULES[scale];
      showStatusMessage(
        `Realm elevated to ${rule.label} scale! Boundary expanded — right-click drag to pan & scroll to zoom across your ${rule.label}.`,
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
    syncBoundaryToScale(activeScale, true);
    syncScaleUi();
    emitProgressionChange();
    const meta = MAP_SCALES.find((entry) => entry.id === scale);
    if (meta) {
      showStatusMessage(meta.hint, "info", 3200);
    }
  };

  const setSandboxMode = (enabled: boolean): void => {
    progression.sandboxMode = enabled;
    syncNpcHungerStates();
    syncPenModeUi();
    syncScaleUi();
    syncFoundingBanner();
    updateSelectionOverlay();
    updateRealmSelectionOverlays();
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
    syncNpcHungerStates();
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
      if (isCameraTutorialActive()) {
        return;
      }
      const stageState = getActiveFoundingStage();
      if (mode === "draw") {
        if (stageState === "need_ruler") {
          return;
        }
        if (isPenBusy()) {
          showStatusMessage(
            "Ink pen is busy drawing on the parchment — wait for it to finish.",
            "info",
            3000,
          );
          return;
        }
        if (stageState === "need_main_building") {
          setTool("draw");
          return;
        }
        if (activeTool !== "draw") {
          setTool("draw");
          setPenSubmenuOpen(true);
        } else {
          setPenSubmenuOpen(!penSubmenuOpen);
        }
        return;
      }
      if (mode === "select" && stageState === "need_main_building") {
        return;
      }
      if (mode === "erase" && stageState !== "founded") {
        return;
      }
      setPenSubmenuOpen(false);
      setTool(mode);
    });
  }

  for (const [penMode, subBtn] of penModeButtons.entries()) {
    subBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      setPenSubmenuOpen(false);
      setPenMode(penMode);
    });
  }

  stage.dataset["worldStage"] = realmState.worldStage;
  stage.dataset["surfaceMode"] = getParchmentSurfaceMode(realmState.worldStage);
  stage.dataset["worldMaxed"] = isWorldSizeMaxed(realmState.worldStage) ? "true" : "false";

  syncToolUi();
  syncScaleUi();
  syncFoundingBanner();
  emitProgressionChange();
  if (isSandboxModeStart) {
    showStatusMessage(
      "Sandbox Mode — unlimited resources, no quests, full map & all tools unlocked.",
      "info",
      4000,
    );
  } else if (isQuickDemo) {
    showStatusMessage(
      "Quick Demo — fast ~2-minute playthrough with 3 streamlined realm upgrades!",
      "info",
      4200,
    );
  }

  const positionFloatingNearRect = (
    floatingEl: HTMLElement,
    rect: RectBox,
    estimatedWidth: number,
    estimatedHeight: number,
  ): void => {
    const { width: stageW, height: stageH } = getStageSize();
    const minLeft = targetBoundary.minX * stageW + 8;
    const maxLeft = Math.max(minLeft, targetBoundary.maxX * stageW - estimatedWidth - 8);
    const preferredLeft = rect.left + rect.width * 0.5 - estimatedWidth * 0.5;
    const clampedLeft = clamp(preferredLeft, minLeft, maxLeft);

    const minTop = targetBoundary.minY * stageH + 8;
    const maxTop = Math.max(minTop, targetBoundary.maxY * stageH - estimatedHeight - 8);
    const spaceBelow = targetBoundary.maxY * stageH - (rect.top + rect.height);
    const preferredTop =
      spaceBelow >= estimatedHeight + 10
        ? rect.top + rect.height + 10
        : rect.top - estimatedHeight - 10;

    floatingEl.style.left = `${clampedLeft}px`;
    floatingEl.style.top = `${clamp(preferredTop, minTop, maxTop)}px`;
  };

  const emitChange = (): void => {
    scheduleAutoSave();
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
      worldPlane.appendChild(item.element);
    }
  };

  const scheduleZoomedRasterRefresh = (): void => {
    window.clearTimeout(zoomRasterTimer);
    zoomRasterTimer = window.setTimeout(() => {
      const zoomFactor = Math.max(1, camera.zoom);
      for (const item of items.values()) {
        if (item.element.dataset["culled"] === "true") {
          continue;
        }
        if (item.lastBoxW > 0 && item.lastBoxH > 0) {
          scheduleItemRaster(item, item.lastBoxW * zoomFactor, item.lastBoxH * zoomFactor);
        }
      }
      if (pendingPreview) {
        const { width: stageW, height: stageH } = getStageSize();
        const box = getPreviewBox(pendingPreview, stageW, stageH);
        schedulePreviewRaster(
          pendingPreview,
          box.width * zoomFactor,
          box.height * zoomFactor,
        );
      }
    }, 220);
  };

  const getParchmentSurfaceOptions = (
    stageW: number,
    stageH: number,
    tx: number,
    ty: number,
    zoom: number,
  ) => {
    const surfaceMode = getParchmentSurfaceMode(realmState.worldStage);
    const fullSheetBounds = getWorldStageBoundary("wooden_table");
    const continentsPx =
      realmState.continents.length > 0
        ? realmState.continents.map((c) =>
            c.points.map((pt) => ({ x: pt.x * stageW, y: pt.y * stageH })),
          )
        : undefined;
    return {
      camera: { tx, ty, zoom },
      surfaceMode,
      worldStage: realmState.worldStage,
      sheetBoundsPx: {
        left: renderedBoundary.minX * stageW,
        top: renderedBoundary.minY * stageH,
        right: renderedBoundary.maxX * stageW,
        bottom: renderedBoundary.maxY * stageH,
      },
      fullSheetBoundsPx: {
        left: fullSheetBounds.minX * stageW,
        top: fullSheetBounds.minY * stageH,
        right: fullSheetBounds.maxX * stageW,
        bottom: fullSheetBounds.maxY * stageH,
      },
      ...(continentsPx ? { continentsPx } : {}),
    };
  };

  const syncWorldAndParchmentTransform = (stageW: number, stageH: number): void => {
    const safeW = Math.max(1, stageW);
    const safeH = Math.max(1, stageH);
    const { tx, ty, zoom } = computeWorldPlaneTransform(camera, safeW, safeH);
    const transformStr = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${zoom.toFixed(4)})`;
    worldPlane.style.transform = transformStr;
    worldOverlayPlane.style.transform = transformStr;

    if (canvas instanceof HTMLCanvasElement) {
      renderParchment(
        canvas,
        safeW,
        safeH,
        getParchmentSurfaceOptions(safeW, safeH, tx, ty, zoom),
      );
    }
  };

  const clampItemCenterToActiveBoundary = (
    itemSpec: {
      role: ParchmentLayerRole;
      centerX: number;
      centerY: number;
      scale: number;
      aspectRatio: number;
      regionBounds?: { widthRatio: number; heightRatio: number } | undefined;
    },
    stageW: number,
    stageH: number,
    ownerTown?: Readonly<TownRecord>,
  ): { x: number; y: number } => {
    const safeW = Math.max(1, stageW);
    const safeH = Math.max(1, stageH);
    const box = computeItemBox(itemSpec, safeW, safeH);
    const activeBounds = ownerTown
      ? {
          scale: activeScale,
          ...getTownBounds(ownerTown),
        }
      : targetBoundary;
    return clampBoxCenterToLevelBoundary(
      itemSpec.centerX,
      itemSpec.centerY,
      box.width / safeW,
      box.height / safeH,
      activeBounds,
      0.008,
    );
  };

  const getOwningTownForItem = (
    item: Pick<ParchmentItemState, "role" | "centerX" | "centerY" | "scaleTier">,
    originX = item.centerX,
    originY = item.centerY,
  ): TownRecord | undefined => {
    const containing = findTownContainingPoint(originX, originY, realmState.towns);
    if (containing) {
      return containing;
    }
    // NPCs always belong to a town and cannot be dragged out into open wilderness/sea.
    // Prefer the focused town or nearest town so non-capital town NPCs never snap back to the Capital!
    if (item.role === "npc" && realmState.towns.length > 0) {
      return (
        resolveFocusedTownForPlacement(
          targetCamera.centerX,
          targetCamera.centerY,
          targetCamera.zoom,
          realmState,
          selectedTownId,
        ) ??
        findNearestTownToPoint(originX, originY, realmState.towns) ??
        getCapitalTown(realmState)
      );
    }
    return undefined;
  };

  const applyCameraAndOverlays = (
    stageW: number,
    stageH: number,
    _options: { isInteractiveMotion?: boolean } = {},
  ): void => {
    const safeW = Math.max(1, stageW);
    const safeH = Math.max(1, stageH);
    const { tx, ty, zoom } = computeWorldPlaneTransform(camera, safeW, safeH);
    const transformStr = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${zoom.toFixed(4)})`;
    worldPlane.style.transform = transformStr;
    worldOverlayPlane.style.transform = transformStr;

    if (canvas instanceof HTMLCanvasElement) {
      renderParchment(
        canvas,
        safeW,
        safeH,
        getParchmentSurfaceOptions(safeW, safeH, tx, ty, zoom),
      );
    }

    // Zoomed-out LOD: hide fine road hatching, tiny NPC badges, and tiny sway animations when viewing a wide overview.
    const nextLod = zoom < 0.68 ? "far" : "normal";
    if (stage.dataset["zoomLod"] !== nextLod) {
      stage.dataset["zoomLod"] = nextLod;
    }

    // 3-tier Cartographic Map LOD ("detail" -> "overview" -> "world") + exact inverse-zoom scale so UI docks/controls stay 1:1 readable even at full zoom-out.
    const invZoomClamped = clamp(1 / Math.max(0.04, zoom), 0.72, 24);
    const uiInvZoom = clamp(1 / Math.max(0.04, zoom), 1, 25);
    stage.style.setProperty("--map-inv-zoom", invZoomClamped.toFixed(4));
    stage.style.setProperty("--ui-inv-zoom", uiInvZoom.toFixed(4));

    // Only fade warm parchment background bubbles behind Main Player UI icons when the dark oak wooden table
    // around the master parchment sheet is actually visible in the viewport (never early on plain light parchment!).
    const surfaceNow = getParchmentSurfaceMode(realmState.worldStage);
    const masterBounds = getWorldStageBoundary("wooden_table");
    const halfViewW = 0.5 / Math.max(0.04, zoom);
    const halfViewH = 0.5 / Math.max(0.04, zoom);
    const viewMinX = camera.centerX - halfViewW;
    const viewMaxX = camera.centerX + halfViewW;
    const viewMinY = camera.centerY - halfViewH;
    const viewMaxY = camera.centerY + halfViewH;
    const sheetPadNorm = 0.28;
    const tableEdgeVisible =
      (surfaceNow !== "normal" || realmState.worldStage === "continents") &&
      (viewMinX < masterBounds.minX - sheetPadNorm ||
        viewMaxX > masterBounds.maxX + sheetPadNorm ||
        viewMinY < masterBounds.minY - sheetPadNorm ||
        viewMaxY > masterBounds.maxY + sheetPadNorm);
    const nextUiBubbles = tableEdgeVisible ? "true" : "false";
    if (stage.dataset["uiBubbles"] !== nextUiBubbles) {
      stage.dataset["uiBubbles"] = nextUiBubbles;
    }

    const nextMapLod: MapZoomTier = getMapZoomTier(zoom, realmState.worldStage);
    const isOverview = nextMapLod !== "detail";
    if (stage.dataset["mapLod"] !== nextMapLod) {
      stage.dataset["mapLod"] = nextMapLod;
      if (nextMapLod === "world") {
        zoomTierCaption.textContent = "World-Map Scale · Continents, Great Features & Towns";
        zoomTierCaption.hidden = false;
      } else if (nextMapLod === "overview") {
        zoomTierCaption.textContent = "Regional Scale · Wilderness, Highways & Towns";
        zoomTierCaption.hidden = false;
      } else {
        zoomTierCaption.hidden = true;
      }
      // Dynamically update available Ink Pen categories for the active zoom tier!
      syncPenModeUi();
      syncPenBusyUi();
      // Keep selection cleanly aligned to the active zoom tier.
      if (nextMapLod !== "world" && selectedContinentId) {
        selectContinent(null);
      }
      if (nextMapLod === "detail" && selectedTownId) {
        selectTown(null);
      }
      if (selectedId) {
        const curSel = items.get(selectedId);
        if (curSel && curSel.scaleTier !== nextMapLod) {
          selectedId = null;
          itemRenameUi.form.hidden = true;
          npcInspectorOpenItemId = null;
          castleHubOpenItemId = null;
          buildingInspectOpenItemId = null;
          updateSelectionOverlay();
        }
      }
      // Refresh creation overlays & marquee when crossing a zoom scale tier.
      if (pendingRegion && !pendingRegion.generating) {
        positionRegionControls(pendingRegion.rect);
      }
    }

    // Zoom-out town overview LOD: hide fine NPCs, display crisp borders/emblems around each town, and enable whole-town clicking.
    const nextTownOverview = isOverview ? "true" : "false";
    if (stage.dataset["townOverview"] !== nextTownOverview) {
      stage.dataset["townOverview"] = nextTownOverview;
      renderTownsLayer();
      if (nextTownOverview === "true" && selectedId) {
        // When pulling out past overview LOD, clear individual building selection cleanly.
        selectedId = null;
        npcInspectorOpenItemId = null;
        castleHubOpenItemId = null;
        buildingInspectOpenItemId = null;
        updateSelectionOverlay();
      }
    }

    if (selectedTownId || selectedContinentId || pendingTownFound || pendingContinent) {
      updateRealmSelectionOverlays();
    }

    // Live per-town Housing HUD update (switches per viewed town at Town zoom; hides at Region/Continent zoom).
    syncHousingCounterHud();

    // Live spatial audio attenuation whenever camera pans or zooms (silent when NPCs aren't visible!).
    spatialVoiceEngine.updateAllSpatialPositions((npcId) => {
      const npc = items.get(npcId);
      if (!npc) {
        return { audible: false, gain: 0, pan: 0, lowpassHz: 1400 };
      }
      return resolveNpcSpatialMix(npc);
    });

    // Compute visible world-pixel AABB with generous 180px screen-space margin for zero-pop culling.
    const invZoom = 1 / Math.max(0.05, zoom);
    const marginWorld = 180 * invZoom;
    const visMinX = -tx * invZoom - marginWorld;
    const visMaxX = (safeW - tx) * invZoom + marginWorld;
    const visMinY = -ty * invZoom - marginWorld;
    const visMaxY = (safeH - ty) * invZoom + marginWorld;
    const hideBadgesAtFarZoom = nextLod === "far";

    for (const item of items.values()) {
      let w = item.lastBoxW;
      let h = item.lastBoxH;
      if (w <= 0 || h <= 0) {
        const computed = computeItemBox(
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
        w = computed.width;
        h = computed.height;
      }
      const left = item.centerX * safeW - w * 0.5;
      const top = item.centerY * safeH - h * 0.5;
      const right = left + w;
      const bottom = top + h;

      const isCulled =
        right < visMinX || left > visMaxX || bottom < visMinY || top > visMaxY;
      const nextCulled = isCulled ? "true" : "false";
      if (item.element.dataset["culled"] !== nextCulled) {
        item.element.dataset["culled"] = nextCulled;
      }

      if (item.role !== "npc") {
        continue;
      }

      if (isCulled || hideBadgesAtFarZoom) {
        if (item.badgeElement && !item.badgeElement.hidden) {
          item.badgeElement.hidden = true;
          item.lastBadgeHidden = true;
        }
        if (item.statusElement && !item.statusElement.hidden) {
          item.statusElement.hidden = true;
        }
      } else {
        // Restore world-anchored badge/status visibility when re-entering view or normal zoom.
        const worldBox: RectBox = { left, top, width: w, height: h };
        if (item.badgeElement && item.badgeElement.hidden && !item.insideStructureId) {
          updateNpcBadge(item, worldBox);
        }
        if (item.statusElement && item.statusElement.hidden && !item.insideStructureId) {
          updateNpcStatusIcons(item, worldBox);
        }
      }
    }

    // Active ink pen lives in screen space (flies from bottom dock), so continuously project its
    // world-anchored target rect for structures, roads, AND item redraws as the player pans or zooms!
    if (activeGeneration) {
      const screenRect = worldRectToScreenRect(activeGeneration.rect, camera, safeW, safeH);
      activeInkPen.updateTargetRect(screenRect);
      updateInkProgressRect(screenRect);
    } else if (pendingRoad?.generating) {
      const screenRect = getRoadBoundsRect(pendingRoad.points);
      activeInkPen.updateTargetRect(screenRect);
      updateInkProgressRect(screenRect);
    } else if (activeRedrawItemId) {
      const redrawItemRef = items.get(activeRedrawItemId);
      if (redrawItemRef) {
        const worldBox = computeItemBox(
          {
            role: redrawItemRef.role,
            centerX: redrawItemRef.centerX,
            centerY: redrawItemRef.centerY,
            scale: redrawItemRef.scale,
            aspectRatio: redrawItemRef.sanitized.aspectRatio,
            regionBounds: redrawItemRef.regionBounds,
          },
          safeW,
          safeH,
        );
        const screenRect = worldRectToScreenRect(worldBox, camera, safeW, safeH);
        activeInkPen.updateTargetRect(screenRect);
        updateInkProgressRect(screenRect);
      }
    }
  };

  const scheduleCameraPanApply = (): void => {
    if (panSyncRafId !== undefined) {
      return;
    }
    panSyncRafId = window.requestAnimationFrame(() => {
      panSyncRafId = undefined;
      const { width: stageW, height: stageH } = getStageSize();
      applyCameraAndOverlays(stageW, stageH, { isInteractiveMotion: true });
    });
  };

  const tickCameraFrame = (now: number): void => {
    cameraRafId = undefined;
    const dtMs = lastCameraTs !== undefined ? Math.min(64, Math.max(1, now - lastCameraTs)) : 16;
    lastCameraTs = now;

    let keepRunning = false;
    let boundaryUpdated = false;

    // 1) Smoothly animate four-sided `- - -` level boundary expansion on scale upgrades.
    if (boundaryAnim) {
      const elapsed = now - boundaryAnim.startTs;
      const t = Math.min(1, Math.max(0, elapsed / boundaryAnim.durationMs));
      renderedBoundary = interpolateBoundary(boundaryAnim.from, boundaryAnim.to, t);
      boundaryUpdated = true;
      if (t >= 1) {
        renderedBoundary = { ...boundaryAnim.to };
        boundaryAnim = undefined;
      } else {
        keepRunning = true;
      }
    }

    // 2) Smoothly ease camera pan/zoom toward targetCamera (strictly clamped inside targetBoundary).
    const outerMargin = getActiveOuterMargin();
    const clampedTarget = clampCameraToBoundary(targetCamera, targetBoundary, outerMargin);
    targetCamera = clampedTarget;
    const alpha = 1 - Math.exp(-dtMs * 0.018);
    const dx = clampedTarget.centerX - camera.centerX;
    const dy = clampedTarget.centerY - camera.centerY;
    const dz = clampedTarget.zoom - camera.zoom;

    if (Math.abs(dx) > 1e-4 || Math.abs(dy) > 1e-4 || Math.abs(dz) > 1e-4) {
      camera = clampCameraToBoundary(
        {
          centerX: camera.centerX + dx * alpha,
          centerY: camera.centerY + dy * alpha,
          zoom: camera.zoom + dz * alpha,
        },
        targetBoundary,
        outerMargin,
      );
      keepRunning = true;
    } else {
      camera = { ...clampedTarget };
    }

    const { width: stageW, height: stageH } = getStageSize();
    if (boundaryUpdated) {
      renderLevelBoundaryCorners(boundarySvgLayer, renderedBoundary, stageW, stageH);
    }
    applyCameraAndOverlays(stageW, stageH, { isInteractiveMotion: keepRunning });

    if (keepRunning) {
      cameraRafId = window.requestAnimationFrame(tickCameraFrame);
    } else {
      lastCameraTs = undefined;
    }
  };

  const ensureCameraLoopRunning = (): void => {
    if (cameraRafId !== undefined) {
      return;
    }
    lastCameraTs = undefined;
    cameraRafId = window.requestAnimationFrame(tickCameraFrame);
  };

  const syncBoundaryToTarget = (
    nextTarget: LevelBoundary,
    animate = true,
    zoomOutOverview = false,
  ): void => {
    const outerMargin = getActiveOuterMargin();
    const changed =
      Math.abs(nextTarget.width - targetBoundary.width) > 1e-4 ||
      Math.abs(nextTarget.height - targetBoundary.height) > 1e-4;
    targetBoundary = nextTarget;

    if (zoomOutOverview) {
      const { minZoom } = getCameraZoomBounds(nextTarget, outerMargin);
      // Smoothly pull the camera back so the player immediately sees the expanded realm scale & borders.
      const scenicZoom = Math.min(camera.zoom, Math.max(minZoom, minZoom * 1.18));
      targetCamera = clampCameraToBoundary(
        {
          centerX: (nextTarget.minX + nextTarget.maxX) * 0.5,
          centerY: (nextTarget.minY + nextTarget.maxY) * 0.5,
          zoom: scenicZoom,
        },
        targetBoundary,
        outerMargin,
      );
    } else {
      targetCamera = clampCameraToBoundary(targetCamera, targetBoundary, outerMargin);
    }

    if (!animate || !changed) {
      boundaryAnim = undefined;
      renderedBoundary = { ...targetBoundary };
      camera = clampCameraToBoundary(camera, targetBoundary, outerMargin);
      const { width: stageW, height: stageH } = getStageSize();
      renderLevelBoundaryCorners(boundarySvgLayer, renderedBoundary, stageW, stageH);
      applyCameraAndOverlays(stageW, stageH);
      if (zoomOutOverview) {
        ensureCameraLoopRunning();
      }
      return;
    }
    boundaryAnim = {
      from: { ...renderedBoundary },
      to: { ...targetBoundary },
      startTs: performance.now(),
      durationMs: zoomOutOverview ? 760 : 520,
    };
    ensureCameraLoopRunning();
  };

  const syncBoundaryToScale = (nextScale: MapScale, animate = true): void => {
    syncBoundaryToTarget(getLevelBoundary(nextScale), animate, false);
  };

  applyWorldStageBoundary = (
    nextStage: WorldMapStage,
    zoomOutOverview = false,
  ): void => {
    syncBoundaryToTarget(getWorldStageBoundary(nextStage), true, zoomOutOverview);
  };

  focusCameraOnWorldPoint = (
    centerX: number,
    centerY: number,
    targetZoom?: number,
  ): void => {
    const outerMargin = getActiveOuterMargin();
    targetCamera = clampCameraToBoundary(
      {
        centerX,
        centerY,
        zoom: targetZoom ?? targetCamera.zoom,
      },
      targetBoundary,
      outerMargin,
    );
    ensureCameraLoopRunning();
    scheduleZoomedRasterRefresh();
  };

  const setCamera = (next: Partial<MapCameraState>): MapCameraState => {
    const outerMargin = getActiveOuterMargin();
    const merged: MapCameraState = {
      centerX: next.centerX ?? camera.centerX,
      centerY: next.centerY ?? camera.centerY,
      zoom: next.zoom ?? camera.zoom,
    };
    const clamped = clampCameraToBoundary(merged, targetBoundary, outerMargin);
    camera = clamped;
    targetCamera = { ...clamped };
    const { width: stageW, height: stageH } = getStageSize();
    applyCameraAndOverlays(stageW, stageH);
    scheduleZoomedRasterRefresh();
    return { ...camera };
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

    if (preview.redrawTargetId) {
      previewTitleEl.textContent = `Redraw · ${preview.label}`;
    } else if (preview.isMainBuilding) {
      setElementWithInkIcon(previewTitleEl, "badge-star", preview.label, 14);
    } else if (preview.isRuler) {
      setElementWithInkIcon(previewTitleEl, "badge-crown", preview.label, 14);
    } else {
      previewTitleEl.textContent = preview.label;
    }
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
      const townHousing = getHousingForPoint(preview.centerX, preview.centerY);
      const housingCheck = checkHousingCapacity(
        progression,
        townHousing.housingUsed,
        townHousing.housingCapacity,
        preview.housingCost,
      );
      if (!housingCheck.allowed) {
        housingBlockedReason = townHousing.town
          ? `${townHousing.town.name}: ${housingCheck.message}`
          : housingCheck.message;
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
      playfulBadge.className = "parchment-playful-tag parchment-title-with-icon";
      setElementWithInkIcon(playfulBadge, "badge-playful", "Playful · no work yield", 13);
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
    const worldBox = getPreviewBox(preview, stageW, stageH);

    preview.element.style.transform = `translate3d(${worldBox.left.toFixed(1)}px, ${worldBox.top.toFixed(1)}px, 0)`;
    preview.element.style.width = `${worldBox.width}px`;
    preview.element.style.height = `${worldBox.height}px`;
    if (!resizeState) {
      const z = Math.max(1, camera.zoom);
      schedulePreviewRaster(preview, worldBox.width * z, worldBox.height * z);
    }

    // selectionBox lives inside `worldOverlayPlane` (world pixels), so it stays locked to the preview & scales with the map.
    selectionBox.hidden = false;
    selectionBox.style.transform = `translate3d(${worldBox.left.toFixed(1)}px, ${worldBox.top.toFixed(1)}px, 0)`;
    selectionBox.style.width = `${worldBox.width}px`;
    selectionBox.style.height = `${worldBox.height}px`;
    lastSelectionBoxW = worldBox.width;
    lastSelectionBoxH = worldBox.height;
    selectionBox.dataset["role"] = preview.role;
    selectionBox.dataset["mode"] = "preview";
    renderHandInkedFrame(selectionFrameSvg, worldBox.width, worldBox.height, {
      variant: "marquee",
      seed: 47,
    });
    actionDock.hidden = true;
    busyBadge.hidden = true;
    setHandlesVisible(true);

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
    worldPlane.appendChild(element);

    const { width: stageW, height: stageH } = getStageSize();
    const previewOwnerTown = getOwningTownForItem(
      {
        role: spec.role,
        centerX: spec.centerX,
        centerY: spec.centerY,
        scaleTier: spec.scaleTier ?? "detail",
      },
      spec.centerX,
      spec.centerY,
    );
    const initialClamped = clampItemCenterToActiveBoundary(
      {
        role: spec.role,
        centerX: spec.centerX,
        centerY: spec.centerY,
        scale: spec.scale,
        aspectRatio: spec.sanitized.aspectRatio,
        regionBounds: spec.regionBounds,
      },
      stageW,
      stageH,
      previewOwnerTown,
    );
    const state: PendingPreviewState = {
      ...spec,
      cost: isQuickDemo ? scaleCostForQuickDemo(spec.cost) : spec.cost,
      centerX: initialClamped.x,
      centerY: initialClamped.y,
      element,
      imgElement: img,
      ...(previewOwnerTown ? { ownerTown: previewOwnerTown } : {}),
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
      const z = Math.max(0.1, camera.zoom);
      const dx = (event.clientX - previewDrag.startClientX) / Math.max(stageW * z, 1);
      const dy = (event.clientY - previewDrag.startClientY) / Math.max(stageH * z, 1);
      const clamped = clampItemCenterToActiveBoundary(
        {
          role: state.role,
          centerX: previewDrag.originCenterX + dx,
          centerY: previewDrag.originCenterY + dy,
          scale: state.scale,
          aspectRatio: state.sanitized.aspectRatio,
          regionBounds: state.regionBounds,
        },
        stageW,
        stageH,
        state.ownerTown,
      );
      state.centerX = clamped.x;
      state.centerY = clamped.y;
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

    // --- In-place commit for Canvas-Based Structure Redraw (strictly >= 0 delta cost; free & stat-locked for Main Building) ---
    if (preview.redrawTargetId) {
      const target = items.get(preview.redrawTargetId);
      if (!target) {
        discardPendingPreview(true);
        return;
      }
      const isProtectedStarterRedraw = target.isMainBuilding || target.isRuler;
      const deltaCost: ResourceBundle = isProtectedStarterRedraw
        ? { ink: 0, coins: 0, supplies: 0 }
        : clampNonNegativeBundle(preview.cost);
      if (!isProtectedStarterRedraw) {
        const spent = spendResources(progression, deltaCost);
        if (!spent.ok) {
          updatePreviewConfirmCard();
          showStatusMessage(spent.message, "warning", 5200);
          return;
        }
      }

      preview.element.remove();
      pendingPreview = undefined;
      previewConfirmCard.hidden = true;
      delete selectionBox.dataset["mode"];
      setCatalogOpen(false);

      const prevHousing = target.housingSlots;
      target.rawSvg = preview.rawSvg;
      target.sanitized = preview.sanitized;
      target.cacheKey = preview.cacheKey;
      target.centerX = preview.centerX;
      target.centerY = preview.centerY;
      target.scale = preview.scale;
      target.regionBounds = preview.regionBounds
        ? { ...preview.regionBounds }
        : target.regionBounds;
      target.anchors = preview.anchors ?? target.anchors;
      target.drawingPrompt = preview.drawingPrompt;

      if (!isProtectedStarterRedraw) {
        const nextTotalCost = preview.revisedTotalCost
          ? clampNonNegativeBundle(preview.revisedTotalCost)
          : {
              ink: target.cost.ink + deltaCost.ink,
              coins: target.cost.coins + deltaCost.coins,
              supplies: target.cost.supplies + deltaCost.supplies,
            };
        target.subject = preview.subject;
        target.label = preview.label;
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
        target.creationCategory =
          preview.creationCategory ?? classifyCreationCategory(preview.subject);
        target.concealsInside = preview.concealsInside;
        target.economySummary = preview.summary;
      }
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

      syncNpcHungerStates();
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
      const townHousing = getHousingForPoint(preview.centerX, preview.centerY);
      const capCheck = checkPlacementCapacity(
        progression,
        "npc",
        {
          ...counts,
          housingUsed: townHousing.housingUsed,
          housingCapacity: townHousing.housingCapacity,
        },
        preview.housingCost,
        computeRealmCapacityBonus(realmState),
      );
      if (!capCheck.allowed) {
        updatePreviewConfirmCard();
        showStatusMessage(
          townHousing.town ? `${townHousing.town.name}: ${capCheck.message}` : capCheck.message,
          "warning",
          5200,
        );
        return;
      }
    } else {
      const capCheck = checkPlacementCapacity(
        progression,
        preview.role,
        counts,
        1,
        computeRealmCapacityBonus(realmState),
      );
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
    if (isQuickDemo && prevFoundingStage === "founded" && !questCraftDone) {
      questCraftDone = true;
    }
    try {
      placed = placeSvg({
        svg: preview.rawSvg,
        subject: preview.subject,
        label: preview.label,
        ...(preview.npcRole !== undefined ? { npcRole: preview.npcRole } : {}),
        role: preview.role,
        scaleLevel: preview.scaleLevel,
        ...(preview.scaleTier !== undefined ? { scaleTier: preview.scaleTier } : {}),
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

    if (
      preview.kind === "structure" &&
      isPointInWilderness(placed.centerX, placed.centerY, realmState) &&
      !questWildNatureDone
    ) {
      questWildNatureDone = true;
    }

    syncScaleUi();
    syncFoundingBanner();
    emitProgressionChange();
    const nextFoundingStage = getActiveFoundingStage();
    if (prevFoundingStage === "need_main_building" && nextFoundingStage === "need_ruler") {
      showStatusMessage(
        `Quest 1 complete! "${placed.label}" now generates passive Ink, Coins & Food. Next: Name your Town using the Rename quill on your Main Castle.`,
        "info",
        5000,
      );
    } else if (prevFoundingStage === "need_ruler" && nextFoundingStage === "founded") {
      showStatusMessage(
        `Quest 3 complete! Ruler "${placed.label}" crowned (+${formatRewardShort(QUEST_RULER_REWARD)}) — all cartographer tools unlocked!`,
        "info",
        5200,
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
    const maxW = Math.max(36, targetBoundary.width * stageW - 16);
    const maxH = Math.max(36, targetBoundary.height * stageH - 16);
    const clampedW = Math.min(draft.rect.width, maxW);
    const clampedH = Math.min(draft.rect.height, maxH);
    const minLeft = targetBoundary.minX * stageW + 8;
    const maxLeft = Math.max(minLeft, targetBoundary.maxX * stageW - clampedW - 8);
    const minTop = targetBoundary.minY * stageH + 8;
    const maxTop = Math.max(minTop, targetBoundary.maxY * stageH - clampedH - 8);
    const rect: RectBox = {
      left: clamp(draft.rect.left, minLeft, maxLeft),
      top: clamp(draft.rect.top, minTop, maxTop),
      width: clampedW,
      height: clampedH,
    };

    pendingRegion = {
      kind: draft.kind,
      rect,
      generating: false,
      zoomTier: getMapZoomTier(camera.zoom, realmState.worldStage),
      captureZoom: camera.zoom,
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
      const { width: sw, height: sh } = getStageSize();
      const rx = (rect.left + rect.width * 0.5) / Math.max(1, sw);
      const ry = (rect.top + rect.height * 0.5) / Math.max(1, sh);
      const townHousing = getHousingForPoint(rx, ry);
      const housingCheck = checkHousingCapacity(
        progression,
        townHousing.housingUsed,
        townHousing.housingCapacity,
        1,
      );
      if (!housingCheck.allowed) {
        promptErrorEl.textContent = townHousing.town
          ? `${townHousing.town.name}: ${housingCheck.message}`
          : housingCheck.message;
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
      voiceLine?: string;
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
      if (options.voiceLine !== undefined) {
        const cleanVoice = options.voiceLine.trim().slice(0, 140);
        if (cleanVoice) {
          nextStep.voiceLine = cleanVoice;
        } else {
          delete nextStep.voiceLine;
        }
      }

      const current = items.get(itemId);
      if (!current?.npcRuntime) {
        return;
      }
      if (nextStep.voiceLine && current.voiceId) {
        void fetchOrSynthesizeVoiceAudio(current.voiceId, nextStep.voiceLine);
      }

      updateNpcLoopStep(
        current.npcRuntime,
        stepIndex,
        nextStep,
        current.centerX,
        current.centerY,
        getLandmarks(),
        resolveNpcRoadPath,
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
      voiceLine?: string;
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
      if (options.voiceLine?.trim()) {
        nextStep.voiceLine = options.voiceLine.trim().slice(0, 140);
      }

      const current = items.get(itemId);
      if (!current?.npcRuntime) {
        return;
      }
      if (nextStep.voiceLine && current.voiceId) {
        void fetchOrSynthesizeVoiceAudio(current.voiceId, nextStep.voiceLine);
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

    const voiceInput = document.createElement("input");
    voiceInput.type = "text";
    voiceInput.className = "parchment-step-text-input parchment-step-voice-input";
    voiceInput.placeholder = 'Optional Gradium voice line (e.g. "Fresh bread ready!")';
    voiceInput.maxLength = 140;
    voiceInput.setAttribute("aria-label", "Optional custom voice line for this step");
    if (existing?.voiceLine) {
      voiceInput.value = existing.voiceLine;
    }

    form.append(pickRow, textRow, voiceInput);

    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const rawText = textInput.value.trim();
      const rawVoice = voiceInput.value.trim();
      const chosenAction = actionSelect.value as NpcActionType;
      const chosenTarget = targetSelect.value.trim();
      const textUnchanged = existing && rawText === existing.summary.trim();

      const payload: {
        editText?: string;
        presetAction?: NpcActionType;
        presetTarget?: string;
        voiceLine?: string;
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
      if (rawVoice || existing?.voiceLine) {
        payload.voiceLine = rawVoice;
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
    const hungerLabel = item.isHungry ? " · Hungry" : "";
    setElementWithInkIcon(
      npcRoleTraitBadge,
      item.isHungry
        ? "status-hungry"
        : !item.canWork
          ? "badge-playful"
          : item.isRuler
            ? "badge-crown"
            : undefined,
      item.canWork
        ? `${item.npcRole || "Townsfolk"} · Working${upkeepLabel}${hungerLabel}`
        : `${item.npcRole || "Playful"} · No work yield${upkeepLabel}${hungerLabel}`,
      13,
    );
    npcRoleTraitBadge.dataset["working"] = item.canWork ? "true" : "false";

    if (rt) {
      const currentStep = getCurrentNpcStep(rt);
      const stepPos = `${rt.stepIndex + 1}/${rt.loop.steps.length}`;
      if (item.isHungry) {
        npcStepReadout.textContent = `${item.label} · Hungry`;
        npcStepDetail.textContent = "Standing still until Food/Supplies are restored";
      } else if (rt.activeReaction) {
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
      npcSheetPlayBtn.replaceChildren(
        makeGlyphImg(
          rt.status === "playing" ? ACTION_GLYPHS.pause : ACTION_GLYPHS.play,
          "#1f1208",
        ),
        Object.assign(document.createElement("span"), {
          textContent:
            rt.status === "playing"
              ? "Pause"
              : rt.status === "completed"
                ? "Replay"
                : "Play",
        }),
      );
      npcLoopModeBtn.hidden = false;
      npcLoopModeBtn.textContent =
        rt.loop.loopMode === "ping_pong"
          ? "Ping-Pong"
          : rt.loop.loopMode === "once"
            ? "Once"
            : "Repeat";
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

    // Sync Gradium voice selector for the currently inspected NPC
    const voiceOff = Boolean(item.voiceDisabled);
    const resolvedVoice = voiceOff
      ? NPC_VOICE_NONE_VALUE
      : item.voiceId || pickLocalDefaultVoiceForNpc(item).id;
    if (npcVoiceSelect.value !== resolvedVoice) {
      npcVoiceSelect.value = resolvedVoice;
    }
    npcVoiceSelect.disabled = isBusy;
    npcVoiceSampleBtn.disabled = isBusy || voiceOff;
    npcVoiceClearBtn.hidden = voiceOff;
    npcVoiceClearBtn.disabled = isBusy;
    npcTtsInput.disabled = isBusy || voiceOff;
    npcTtsInput.placeholder = voiceOff
      ? "Gradium voice removed — pick a voice above to speak"
      : "Type line for NPC to speak (Gradium)…";
    npcTtsSubmitBtn.disabled = isBusy || voiceOff;

    // Preserve active inline input focus while NPC animates between steps!
    const structuralKey = rt
      ? `${item.id}|p${ladderPage}|${editingStepIndex ?? "none"}|${addingStepOpen ? "add" : "no"}|${stepEditBusy ? "busy" : "idle"}|${rt.loop.steps.map((s) => `${s.id}:${s.action}:${s.target}:${s.summary}:${s.entersInterior ?? ""}:${s.voiceLine ?? ""}`).join(";")}`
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
        if (step.voiceLine?.trim()) {
          const voiceTag = document.createElement("div");
          voiceTag.className = "parchment-rung-voice-tag";
          voiceTag.textContent = `♪ “${step.voiceLine.trim()}”`;
          setInkTooltip(voiceTag, `Custom Gradium voice line: ${step.voiceLine.trim()}`, "top");
          body.appendChild(voiceTag);
        }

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
              resolveNpcRoadPath,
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
   * Lightweight GPU-only position sync for selection box during continuous
   * walking frames and item dragging (zero DOM/SVG rebuilds, zero tactical trails).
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
    if (
      Math.abs(box.width - lastSelectionBoxW) >= 0.5 ||
      Math.abs(box.height - lastSelectionBoxH) >= 0.5
    ) {
      selectionBox.style.width = `${box.width}px`;
      selectionBox.style.height = `${box.height}px`;
      lastSelectionBoxW = box.width;
      lastSelectionBoxH = box.height;
      renderHandInkedFrame(selectionFrameSvg, box.width, box.height, {
        variant: "selection",
        seed: hashSeedFromId(selected.id),
      });
    }
    const dockClearance = !occupantsRow.hidden ? 156 : 96;
    const minWorldTop = targetBoundary.minY * stageH + dockClearance;
    const nextToolbarPos = box.top < minWorldTop ? "bottom" : "top";
    if (selectionBox.dataset["toolbarPosition"] !== nextToolbarPos) {
      selectionBox.dataset["toolbarPosition"] = nextToolbarPos;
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
      buildingInspector.hidden = true;
      castleUpgradeBtn.hidden = true;
      castleRosterBtn.hidden = true;
      buildingRecruitNpcBtn.hidden = true;
      buildingInspectBtn.hidden = true;
      setHandlesVisible(false);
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
    lastSelectionBoxW = box.width;
    lastSelectionBoxH = box.height;
    selectionBox.dataset["role"] = selected.role;
    selectionBox.dataset["mode"] =
      adjustingItemId === selected.id ? "adjust" : "select";
    selectionBox.dataset["toolbarPosition"] =
      box.top < targetBoundary.minY * stageH + dockClearance ? "bottom" : "top";
    renderHandInkedFrame(selectionFrameSvg, box.width, box.height, {
      variant: "selection",
      seed: hashSeedFromId(selected.id),
    });

    actionDock.hidden = false;
    // Show 4-corner resize handles for structures when Adjust Placement is active; NPCs allow moving placement only.
    setHandlesVisible(adjustingItemId === selected.id && !isNpc);
    adjustBtn.dataset["active"] = adjustingItemId === selected.id ? "true" : "false";

    // Subtle hand-inked caption above the circular buttons (with F13 ink badges)
    if (isNpc) {
      const captionIcon: InkIconId | undefined = selected.isHungry
        ? "status-hungry"
        : selected.isRuler
          ? "badge-crown"
          : !selected.canWork
            ? "badge-playful"
            : undefined;
      const traitText = selected.isHungry
        ? " · Hungry"
        : !selected.canWork
          ? " · Playful"
          : "";
      setElementWithInkIcon(
        actionCaption,
        captionIcon,
        selected.npcRole
          ? `${selected.label} · ${selected.npcRole}${traitText}`
          : `${selected.label}${traitText}`,
        14,
      );
      setInkTooltip(
        actionCaption,
        selected.isHungry
          ? "Out of food — standing still until Food/Supplies are replenished"
          : selected.npcRuntime
            ? formatNpcStepSummary(selected.npcRuntime)
            : "Click the quill seal to open the behavior ladder",
        "top",
      );
    } else {
      const parts = [selected.label];
      if (selected.housingSlots > 0) {
        parts.push(`+${selected.housingSlots} housing`);
      }
      if (occupantCount > 0) {
        parts.push(`${occupantCount} inside`);
      }
      setElementWithInkIcon(
        actionCaption,
        selected.isMainBuilding ? "badge-star" : undefined,
        parts.join(" · "),
        14,
      );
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
    const foundingStageNow = getActiveFoundingStage();
    const isQuestGatedAction = foundingStageNow !== "founded";

    // Structure / Map / NPC circular buttons
    const isProtectedStarter = selected.isMainBuilding || selected.isRuler;
    const redrawCostLabel =
      progression.sandboxMode || isProtectedStarter
        ? "Free"
        : formatCostShort(effectiveRedrawCost);
    redrawBtn.hidden = !canGenerate || isQuestGatedAction;
    redrawBtn.disabled = isBusy || isPenBusy();
    setInkTooltip(
      redrawBtn,
      selected.busyAction === "redraw"
        ? "Redrawing ink artwork…"
        : isPenBusy()
          ? "Ink pen is currently drawing — wait for it to return"
          : selected.isRuler
            ? "Redraw Ruler portrait (Free — keeps all stats)"
            : selected.isMainBuilding
              ? "Redraw Main Building on sketch canvas (Free — keeps all stats)"
              : isNpc
                ? `Redraw NPC portrait (${redrawCostLabel})`
                : "Redraw on sketch canvas — edit ink/text with Gemini delta pricing (≥ 0)",
      "top",
    );

    adjustBtn.hidden = isQuestGatedAction;
    adjustBtn.disabled = isBusy;
    setInkTooltip(
      adjustBtn,
      adjustingItemId === selected.id
        ? "Done adjusting placement"
        : isNpc
          ? "Adjust placement — drag to move this NPC"
          : "Adjust placement — drag to move or resize",
      "top",
    );

    removeBtn.hidden = isQuestGatedAction || isProtectedStarter;
    removeBtn.disabled = isBusy || isProtectedStarter;
    setInkTooltip(
      removeBtn,
      isNpc ? "Dismiss & erase NPC (frees housing)" : "Erase structure (Delete)",
      "top",
    );

    itemRenameBtn.hidden = false;
    itemRenameBtn.disabled = isBusy;
    itemRenameBtn.dataset["active"] = itemRenameUi.form.hidden ? "false" : "true";
    setInkTooltip(
      itemRenameBtn,
      isNpc
        ? "Rename this NPC"
        : selected.isMainBuilding
          ? "Rename Main Building & Town"
          : "Rename this structure",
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

    // NPC circular buttons & stationary behavior scroll (Pause/Play kept; Skip Step removed)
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
      } else {
        npcPlayPauseBtn.hidden = true;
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
      castleUpgradeBtn.hidden = true;
      castleRosterBtn.hidden = true;
      buildingRecruitNpcBtn.hidden = true;
      buildingInspectBtn.hidden = true;
      castleSheet.hidden = true;
      buildingInspector.hidden = true;
    } else {
      npcPlayPauseBtn.hidden = true;
      npcLoopPopoverBtn.hidden = true;
      npcInspector.hidden = true;

      const isMainCastle = selected.role === "structure" && selected.isMainBuilding;
      const showCastleRoster = isMainCastle && castleHubOpenItemId === selected.id;
      const showBuildingInspect = buildingInspectOpenItemId === selected.id;

      // Circular Town / Capital / World Upgrade button directly on Main Castle.
      // Removed completely once the Wooden Table max-size cap is reached.
      const nextCapitalUpgrade = getNextCapitalOrWorldUpgrade(realmState, isQuickDemo);
      const hideUpgradeBecauseMaxed =
        !nextCapitalUpgrade || isWorldSizeMaxed(realmState.worldStage);
      castleUpgradeBtn.hidden =
        !isMainCastle || isQuestGatedAction || hideUpgradeBecauseMaxed;
      if (isMainCastle && !isQuestGatedAction && nextCapitalUpgrade && !hideUpgradeBecauseMaxed) {
        const affordable =
          progression.sandboxMode ||
          (progression.resources.ink >= nextCapitalUpgrade.cost.ink &&
            progression.resources.coins >= nextCapitalUpgrade.cost.coins &&
            progression.resources.supplies >= nextCapitalUpgrade.cost.supplies);
        castleUpgradeBtn.disabled = isBusy || Boolean(nextCapitalUpgrade.blockedReason);
        castleUpgradeBtn.dataset["upgraded"] = "false";
        castleUpgradeBtn.dataset["ready"] =
          !nextCapitalUpgrade.blockedReason && affordable ? "true" : "false";
        setInkTooltip(
          castleUpgradeBtn,
          nextCapitalUpgrade.blockedReason
            ? `${nextCapitalUpgrade.label} — ${nextCapitalUpgrade.blockedReason}`
            : `${nextCapitalUpgrade.label} (${progression.sandboxMode ? "Free in Sandbox" : formatCostShort(nextCapitalUpgrade.cost)}) — ${nextCapitalUpgrade.description}`,
          "top",
        );
      }

      // Circular Settlement Folk Roster / Crown Ruler selector directly on Main Castle
      castleRosterBtn.hidden = !isMainCastle;
      castleRosterBtn.disabled = isBusy;
      castleRosterBtn.dataset["active"] = showCastleRoster ? "true" : "false";
      setInkTooltip(
        castleRosterBtn,
        foundingStageNow === "need_ruler"
          ? "Crown your Ruler (King / Queen) to complete Quest 2"
          : showCastleRoster
            ? "Hide Settlement Folk roster"
            : "Settlement Folk — view roster, locate NPCs & recruit",
        "top",
      );

      // In newly founded towns without a Main Building, every housing-providing building exposes NPC creation!
      const selectedOwnerTown =
        selected.role === "structure"
          ? findTownContainingPoint(selected.centerX, selected.centerY, realmState.towns)
          : undefined;
      const showHousingRecruit =
        !isQuestGatedAction &&
        shouldShowHousingRecruitButton(
          selected,
          selectedOwnerTown,
          selectedOwnerTown ? getItemsInTown(selectedOwnerTown) : [],
        );
      buildingRecruitNpcBtn.hidden = !showHousingRecruit;
      if (showHousingRecruit && selectedOwnerTown) {
        const townStats = getTownHousingCounts(selectedOwnerTown);
        buildingRecruitNpcBtn.disabled = isBusy || isPenBusy();
        setInkTooltip(
          buildingRecruitNpcBtn,
          isPenBusy()
            ? "Ink pen is busy drawing — wait for it to return"
            : progression.sandboxMode
              ? `Create NPC in ${selectedOwnerTown.name} (∞ housing)`
              : `Create NPC in ${selectedOwnerTown.name} (${townStats.housingUsed}/${townStats.housingCapacity} housing)`,
          "top",
        );
      }

      // Compact Building Inspection toggle button (minimal & opt-in, revealed once founded)
      buildingInspectBtn.hidden = selected.role !== "structure" || isQuestGatedAction;
      buildingInspectBtn.disabled = isBusy;
      buildingInspectBtn.dataset["active"] = showBuildingInspect ? "true" : "false";
      setInkTooltip(
        buildingInspectBtn,
        showBuildingInspect
          ? "Hide building inspection"
          : "Inspect what this building does & which folk use it",
        "top",
      );

      castleSheet.hidden = !showCastleRoster;
      if (showCastleRoster) {
        renderMainCastleHub(selected);
      }

      buildingInspector.hidden = !showBuildingInspect;
      if (showBuildingInspect) {
        renderBuildingInspector(selected);
      }
    }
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
    const rasterZoom = Math.max(1, camera.zoom);
    if (item.lastBoxW !== box.width || item.lastBoxH !== box.height) {
      item.element.style.width = `${box.width}px`;
      item.element.style.height = `${box.height}px`;
      item.lastBoxW = box.width;
      item.lastBoxH = box.height;
      if (!resizeState) {
        scheduleItemRaster(item, box.width * rasterZoom, box.height * rasterZoom);
      }
    } else if (!item.rasterUrl && !resizeState) {
      scheduleItemRaster(item, box.width * rasterZoom, box.height * rasterZoom);
    }

    const nextProtected = item.isMainBuilding || item.isRuler ? "true" : "false";
    if (item.element.dataset["protected"] !== nextProtected) {
      item.element.dataset["protected"] = nextProtected;
    }
    const nextSelected = item.id === selectedId ? "true" : "false";
    if (item.element.dataset["selected"] !== nextSelected) {
      item.element.dataset["selected"] = nextSelected;
    }
    const nextAdjusting = item.id === adjustingItemId ? "true" : "false";
    if (item.element.dataset["adjusting"] !== nextAdjusting) {
      item.element.dataset["adjusting"] = nextAdjusting;
    }
    if (item.element.dataset["role"] !== item.role) {
      item.element.dataset["role"] = item.role;
    }
    const nextWildItem =
      item.role === "structure" &&
      isPointInWilderness(item.centerX, item.centerY, realmState)
        ? "true"
        : "false";
    if (item.element.dataset["inWilderness"] !== nextWildItem) {
      item.element.dataset["inWilderness"] = nextWildItem;
    }
    if (item.element.dataset["scaleTier"] !== item.scaleTier) {
      item.element.dataset["scaleTier"] = item.scaleTier;
    }
    const nextMainBld = item.isMainBuilding ? "true" : "false";
    if (item.element.dataset["mainBuilding"] !== nextMainBld) {
      item.element.dataset["mainBuilding"] = nextMainBld;
    }
    const normW = box.width / Math.max(1, stageW);
    const normH = box.height / Math.max(1, stageH);
    const isMajorLandmark =
      item.isMainBuilding ||
      item.sizeCategory === "grand" ||
      item.sizeCategory === "large" ||
      (item.recommendedScale ?? 1) >= 1.2 ||
      item.scale >= 1.2 ||
      (item.scaleTier === "detail" && Math.max(normW, normH) >= 0.13) ||
      (item.scaleTier === "overview" && Math.max(normW, normH) >= 0.28);
    const nextLandmarkSize = isMajorLandmark ? "major" : "normal";
    if (item.element.dataset["landmarkSize"] !== nextLandmarkSize) {
      item.element.dataset["landmarkSize"] = nextLandmarkSize;
    }
    const nextBusy = item.busyAction ? "true" : "false";
    if (item.element.dataset["busy"] !== nextBusy) {
      item.element.dataset["busy"] = nextBusy;
    }
    const nextInside = item.insideStructureId ? "true" : "false";
    if (item.element.dataset["inside"] !== nextInside) {
      item.element.dataset["inside"] = nextInside;
    }
    const nextHungry = item.isHungry ? "true" : "false";
    if (item.element.dataset["hungry"] !== nextHungry) {
      item.element.dataset["hungry"] = nextHungry;
    }
    const nextMoving =
      !item.isHungry &&
      item.npcRuntime?.status === "playing" &&
      item.npcRuntime.phase === "moving"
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
    const outerMargin = getActiveOuterMargin();
    camera = clampCameraToBoundary(camera, targetBoundary, outerMargin);
    targetCamera = clampCameraToBoundary(targetCamera, targetBoundary, outerMargin);
    syncWorldAndParchmentTransform(stageW, stageH);
    renderLevelBoundaryCorners(boundarySvgLayer, renderedBoundary, stageW, stageH);
    renderContinentsLayer();
    renderTownsLayer();
    renderRoadsLayer();
    for (const item of items.values()) {
      layoutItem(item, stageW, stageH);
    }
    if (pendingRoad) {
      renderRoadPreviewSvg(pendingRoad.points, pendingRoad.closed);
      positionPendingRoadControls(pendingRoad.points);
    }
    updateSelectedRoadOverlay();
    updateRealmSelectionOverlays();
    if (pendingRegion && !pendingRegion.generating) {
      const boundMinX = targetBoundary.minX * stageW + 6;
      const boundMaxX = Math.max(boundMinX, targetBoundary.maxX * stageW - pendingRegion.rect.width - 6);
      const boundMinY = targetBoundary.minY * stageH + 6;
      const boundMaxY = Math.max(boundMinY, targetBoundary.maxY * stageH - pendingRegion.rect.height - 6);
      const clampedLeft = clamp(pendingRegion.rect.left, boundMinX, boundMaxX);
      const clampedTop = clamp(pendingRegion.rect.top, boundMinY, boundMaxY);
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
    if (next !== null && selectedRoadId !== null) {
      selectedRoadId = null;
      roadSelectionDock.hidden = true;
      renderRoadsLayer();
    }
    if (next !== null && (selectedTownId !== null || selectedContinentId !== null)) {
      selectedTownId = null;
      selectedContinentId = null;
      renderTownsLayer();
      renderContinentsLayer();
      updateRealmSelectionOverlays();
    }
    // Never dismiss an active generation or pending creation area when selecting/inspecting items.
    if (next !== selectedId) {
      itemRenameUi.form.hidden = true;
      const nextItem = next ? items.get(next) : undefined;
      // Auto-open the stationary behavior sheet for NPCs; keep building/castle inspection minimal
      // so clicking the Main Castle or any building reveals circular ink buttons first.
      npcInspectorOpenItemId = nextItem?.role === "npc" ? next : null;
      castleHubOpenItemId = null;
      buildingInspectOpenItemId = null;
      if (nextItem?.role === "npc") {
        if (catalogOpen) {
          setCatalogOpen(false);
        }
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
    if (next !== null && getActiveFoundingStage() === "founded" && !questInspectDone) {
      questInspectDone = true;
      syncFoundingBanner();
    }
    layout();
    emitChange();
  };

  onRealmDeselectItems = (): void => {
    if (selectedId !== null) {
      selectItem(null);
    }
    if (selectedRoadId !== null) {
      selectRoad(null);
    }
  };
  requestFullLayout = (): void => {
    layout();
  };

  const scaleItem = (id: string, nextScale: number): void => {
    const item = items.get(id);
    if (!item) {
      return;
    }
    const { width: stageW, height: stageH } = getStageSize();
    item.scale = clamp(nextScale, MIN_SCALE, MAX_SCALE);
    const ownerTown = getOwningTownForItem(item);
    const clamped = clampItemCenterToActiveBoundary(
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
      ownerTown,
    );
    item.centerX = clamped.x;
    item.centerY = clamped.y;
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
    if (!item || item.isMainBuilding || item.isRuler) {
      return false;
    }
    item.element.remove();
    item.badgeElement?.remove();
    item.statusElement?.remove();
    clearNpcSpeechBubble(item);
    item.speechBubbleEl?.remove();
    spatialVoiceEngine.stopNpc(id);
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
      buildingInspectOpenItemId = null;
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
    roads.clear();
    selectedRoadId = null;
    roadDragState = undefined;
    delete stage.dataset["draggingRoad"];
    roadSelectionDock.hidden = true;
    questPanDone = false;
    questPanRewardClaimed = false;
    questZoomDone = false;
    questZoomRewardClaimed = false;
    questCastleRewardClaimed = false;
    questTownNameDone = false;
    questTownNameRewardClaimed = false;
    quest2RewardClaimed = false;
    activeRedrawItemId = undefined;
    questInspectDone = false;
    questPenModesDone = false;
    questCraftDone = false;
    quest3RewardClaimed = false;
    questWildNatureDone = false;
    questWildRoadDone = false;
    questWildTownDone = false;
    questWildRewardClaimed = false;
    questContinentDone = false;
    questTableDone = false;
    questEmpireRewardClaimed = false;
    realmState = createInitialRealmState();
    selectedTownId = null;
    selectedContinentId = null;
    adjustingTownId = null;
    adjustingContinentId = null;
    realmMoveDragState = undefined;
    delete stage.dataset["draggingRealm"];
    spatialVoiceEngine.stopAll();
    npcSpeechLayer.replaceChildren();
    closeDeleteConfirm();
    deleteConfirmSkipUntilMs = 0;
    dismissPendingTownFound();
    dismissPendingContinent();
    activeScale = "town";
    progression.unlockedScales = ["town"];
    stage.dataset["worldStage"] = realmState.worldStage;
    stage.dataset["surfaceMode"] = "normal";
    stage.dataset["worldMaxed"] = "false";
    stage.dataset["townOverview"] = "false";
    stage.dataset["uiBubbles"] = "false";
    stage.dataset["hasContinents"] = "false";
    syncBoundaryToTarget(getWorldStageBoundary("town_0"), false, false);
    camera = createInitialCameraState("town");
    targetCamera = { ...camera };
    progression.resources.ink = 0;
    progression.resources.coins = 0;
    progression.resources.supplies = 0;
    lastQuestStage = "need_main_building";
    displayedQuestChapter = "camera";
    pendingQuestChapter = null;
    if (castlePassiveTimerId !== undefined) {
      window.clearInterval(castlePassiveTimerId);
      castlePassiveTimerId = undefined;
    }
    window.clearTimeout(questDismissTimer);
    window.clearTimeout(questFadeSwapTimer);
    delete questPanel.dataset["transition"];
    dismissPendingRoad();
    renderRoadsLayer();
    invalidateLandmarksCache();
    selectedId = null;
    npcInspectorOpenItemId = null;
    castleHubOpenItemId = null;
    buildingInspectOpenItemId = null;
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
      resolveNpcRoadPath,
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
      restartNpcRuntime(rt, item.centerX, item.centerY, getLandmarks(), resolveNpcRoadPath);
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
          restartNpcRuntime(
            item.npcRuntime,
            item.centerX,
            item.centerY,
            landmarks,
            resolveNpcRoadPath,
          );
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
      const spend = spendResources(progression, effectiveNpcSpawnCost);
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
          refundResources(progression, effectiveNpcSpawnCost);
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
        cost: { ...effectiveNpcSpawnCost },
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
        refundResources(progression, effectiveNpcSpawnCost);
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
    if (getActiveFoundingStage() === "founded" && !questCraftDone) {
      questCraftDone = true;
      syncFoundingBanner();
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
    const maxW = Math.max(96, Math.round(targetBoundary.width * stageW - 16));
    const maxH = Math.max(96, Math.round(targetBoundary.height * stageH - 16));
    const clampedW = clamp(Math.round(rawBox.width), 96, maxW);
    const clampedH = clamp(Math.round(rawBox.height), 96, maxH);
    const boundMinX = Math.round(targetBoundary.minX * stageW + 8);
    const boundMaxX = Math.max(boundMinX, Math.round(targetBoundary.maxX * stageW - clampedW - 8));
    const boundMinY = Math.round(targetBoundary.minY * stageH + 8);
    const boundMaxY = Math.max(boundMinY, Math.round(targetBoundary.maxY * stageH - clampedH - 8));
    const rect: RectBox = {
      left: Math.round(clamp(rawBox.left, boundMinX, boundMaxX)),
      top: Math.round(clamp(rawBox.top, boundMinY, boundMaxY)),
      width: clampedW,
      height: clampedH,
    };

    item.element.dataset["redrawing"] = "true";
    const redrawZoom = camera.zoom;
    pendingRegion = {
      kind: "structure",
      rect,
      generating: false,
      zoomTier: item.scaleTier,
      captureZoom: redrawZoom,
      redrawItemId: item.id,
    };
    const regionRef = pendingRegion;
    regionMode = "sketch";
    regionMarquee.dataset["kind"] = "redraw";
    regionWarning.hidden = true;
    renderMarquee(rect, "valid", `Redraw · ${item.label} · Sketch`);
    const sketchScale = Math.min(1, Math.max(0.07, redrawZoom));
    sketchPad?.resize(
      clamp(Math.round(rect.width * sketchScale), 96, 1024),
      clamp(Math.round(rect.height * sketchScale), 96, 1024),
    );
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

    const isFreeStarterRedraw = item.isRuler;
    if (!isFreeStarterRedraw) {
      const spend = spendResources(progression, effectiveRedrawCost);
      if (!spend.ok) {
        showStatusMessage(spend.message, "warning", 5200);
        return;
      }
      emitProgressionChange();
    }

    item.busyAction = "redraw";
    activeRedrawItemId = id;
    const { width: stageW, height: stageH } = getStageSize();
    const npcWorldBox = computeItemBox(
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
    const npcBox = worldRectToScreenRect(npcWorldBox, camera, stageW, stageH);
    activeInkPen.start(npcBox);
    startInkProgress({
      screenRect: npcBox,
      sizeRatio: (npcBox.width * npcBox.height) / Math.max(1, stageW * stageH),
      kind: "redraw",
      label: `Re-inking ${item.label}…`,
    });
    syncPenBusyUi();
    layout();
    emitChange();
    showStatusMessage(
      isFreeStarterRedraw
        ? `Redrawing Ruler "${item.label}" in monochrome ink (Free — stats preserved)…`
        : `Redrawing "${item.label}" in monochrome ink…`,
      "info",
    );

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
        if (!isFreeStarterRedraw) {
          refundResources(progression, effectiveRedrawCost);
          emitProgressionChange();
        }
        activeInkPen.finish({ immediateReturn: true });
        showStatusMessage(formatApiError(result.error), "warning", 5200);
        return;
      }

      const prepared = prepareSvgForParchment(result.data.svg, {
        monochromeInk: current.monochromeInk,
        silhouetteCutout: true,
      });
      await waitForInkProgressCompletion({
        cached: result.data.cached,
        isAborted: () => !items.has(id),
      });
      const liveCurrent = items.get(id);
      if (!liveCurrent) {
        activeInkPen.finish({ immediateReturn: true });
        return;
      }
      liveCurrent.rawSvg = result.data.svg;
      liveCurrent.sanitized = prepared;
      liveCurrent.cacheKey = result.data.cacheKey;
      liveCurrent.rasterUrl = undefined;
      liveCurrent.rasterWidth = 0;
      liveCurrent.rasterHeight = 0;
      liveCurrent.rasterToken += 1;
      liveCurrent.imgElement.src = prepared.dataUrl;
      triggerInkRevealOnElement(liveCurrent.element);
      stopInkProgress({ completed: true, cached: result.data.cached });
      activeInkPen.finish();
      if (!progression.sandboxMode && !isFreeStarterRedraw) {
        animateResourceBundleToLedger(current.centerX, current.centerY, effectiveRedrawCost, "spend");
      }
      showStatusMessage(
        isFreeStarterRedraw
          ? `Redrew Ruler "${current.label}" cleanly onto parchment (Free — all stats preserved).`
          : `Redrew "${current.label}" cleanly onto parchment.`,
        "info",
        3000,
      );
    } catch (error) {
      if (!isFreeStarterRedraw) {
        refundResources(progression, effectiveRedrawCost);
        emitProgressionChange();
      }
      activeInkPen.finish({ immediateReturn: true });
      const msg = error instanceof Error ? error.message : "Failed to redraw SVG.";
      showStatusMessage(msg, "warning", 5200);
    } finally {
      if (activeRedrawItemId === id) {
        activeRedrawItemId = undefined;
      }
      stopInkProgress();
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
        ownerTown?: TownRecord;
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
    const minWorldX = targetBoundary.minX * stageW + 8;
    const maxWorldX = targetBoundary.maxX * stageW - 8;
    const minWorldY = targetBoundary.minY * stageH + 8;
    const maxWorldY = targetBoundary.maxY * stageH - 8;

    const uiScale = clamp(1 / Math.max(0.08, camera.zoom), 1, 10.5);
    const modeRingW = 92 * uiScale;
    const modeRingH = 40 * uiScale;
    const modeGap = 12 * uiScale;
    const modeLeft = clamp(
      centerX - modeRingW * 0.5,
      minWorldX,
      Math.max(minWorldX, maxWorldX - modeRingW),
    );
    const modeTop =
      rect.top - modeRingH - modeGap >= minWorldY
        ? rect.top - modeRingH - modeGap
        : rect.top + 8 * uiScale;
    regionModeRing.style.left = `${Math.round(modeLeft)}px`;
    regionModeRing.style.top = `${Math.round(modeTop)}px`;

    // Position circular sketch tools / minimal text line centered just below the world region.
    const controlsW =
      (regionMode === "text" ? Math.min(340, stageW - 28) : 196) * uiScale;
    const hasTextChips =
      pendingRegion?.kind === "npc" || activeScale === "town";
    const controlsH =
      (regionMode === "text" ? (hasTextChips ? 96 : 64) : 56) * uiScale;
    const controlsLeft = clamp(
      centerX - controlsW * 0.5,
      minWorldX,
      Math.max(minWorldX, maxWorldX - controlsW),
    );
    const belowTop = rect.top + rect.height + 12 * uiScale;
    const controlsTop =
      belowTop + controlsH <= maxWorldY
        ? belowTop
        : Math.max(minWorldY, rect.top - controlsH - 56 * uiScale);
    regionControlsBar.style.left = `${Math.round(controlsLeft)}px`;
    regionControlsBar.style.top = `${Math.round(controlsTop)}px`;
  };

  const pickInitialNpcCreationRect = (
    catalogWillOpen: boolean,
    anchorTown?: Readonly<TownRecord>,
  ): RectBox => {
    const { width: stageW, height: stageH } = getStageSize();
    const minDim = Math.min(stageW, stageH);
    const rectW = Math.round(clamp(minDim * 0.21, 138, 184));
    const rectH = Math.round(clamp(minDim * 0.25, 158, 210));

    const focusCam = targetCamera;
    const resolvedTown =
      anchorTown ??
      resolveFocusedTownForPlacement(
        focusCam.centerX,
        focusCam.centerY,
        focusCam.zoom,
        realmState,
        selectedTownId,
      );
    const activeRect = resolvedTown ? getTownBounds(resolvedTown) : targetBoundary;

    const pad = 16;
    const leftMin = Math.round(activeRect.minX * stageW + pad);
    const rightLimit = Math.max(
      leftMin + rectW,
      Math.round(activeRect.maxX * stageW - pad - (catalogWillOpen ? 48 : 0)),
    );
    const topMin = Math.round(activeRect.minY * stageH + pad);
    const bottomLimit = Math.max(
      topMin + rectH,
      Math.round(activeRect.maxY * stageH - pad),
    );

    const existingBoxes = getExistingBoxes().filter((b) => b.role !== "map");
    // Center strictly inside the resolved town (or current camera focus), never snapping to the Capital Town.
    const camInTown =
      resolvedTown &&
      isPointInsideRect(focusCam.centerX, focusCam.centerY, activeRect);
    const anchorCenterX = (camInTown ? focusCam.centerX : resolvedTown ? resolvedTown.centerX : focusCam.centerX) * stageW;
    const anchorCenterY = (camInTown ? focusCam.centerY : resolvedTown ? resolvedTown.centerY : focusCam.centerY) * stageH;
    const offsets: ReadonlyArray<{ ox: number; oy: number }> = [
      { ox: 0, oy: 0 },
      { ox: -rectW * 1.15, oy: 0 },
      { ox: rectW * 1.15, oy: 0 },
      { ox: 0, oy: -rectH * 0.9 },
      { ox: 0, oy: rectH * 0.9 },
      { ox: -rectW * 1.1, oy: -rectH * 0.85 },
      { ox: rectW * 1.1, oy: rectH * 0.85 },
    ];

    for (const off of offsets) {
      const candidate: RectBox = {
        left: Math.round(
          clamp(anchorCenterX + off.ox - rectW * 0.5, leftMin, rightLimit - rectW),
        ),
        top: Math.round(
          clamp(anchorCenterY + off.oy - rectH * 0.5, topMin, bottomLimit - rectH),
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
      left: Math.round(clamp(anchorCenterX - rectW * 0.5, leftMin, rightLimit - rectW)),
      top: Math.round(clamp(anchorCenterY - rectH * 0.5, topMin, bottomLimit - rectH)),
      width: rectW,
      height: rectH,
    };
  };

  const openRegionPrompt = (
    rect: RectBox,
    kind: BlueprintKind = "structure",
  ): void => {
    window.clearTimeout(invalidMarqueeTimer);
    const zoomTier = getMapZoomTier(camera.zoom, realmState.worldStage);
    const captureZoom = camera.zoom;
    pendingRegion = { kind, rect, generating: false, zoomTier, captureZoom };
    regionMode = "sketch";
    regionMarquee.dataset["kind"] = kind;
    regionWarning.hidden = true;
    renderMarquee(rect, "valid", formatPendingRegionTag(kind, rect, "sketch"));
    // Size the sketch backing buffer to screen pixels so freehand pen strokes feel identical at Town, Regional, and World zoom!
    const sketchScale = Math.min(1, Math.max(0.07, captureZoom));
    sketchPad?.resize(
      clamp(Math.round(rect.width * sketchScale), 96, 1024),
      clamp(Math.round(rect.height * sketchScale), 96, 1024),
    );
    sketchPad?.clear();
    sketchPad?.setTool("pen");
    promptInput.value = "";
    clearPromptInlineError();

    if (kind === "npc") {
      const { width: sw, height: sh } = getStageSize();
      const rx = (rect.left + rect.width * 0.5) / Math.max(1, sw);
      const ry = (rect.top + rect.height * 0.5) / Math.max(1, sh);
      const townHousing = getHousingForPoint(rx, ry);
      const housingCheck = checkHousingCapacity(
        progression,
        townHousing.housingUsed,
        townHousing.housingCapacity,
        1,
      );
      if (!housingCheck.allowed) {
        promptErrorEl.textContent = townHousing.town
          ? `${townHousing.town.name}: ${housingCheck.message}`
          : housingCheck.message;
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

  const openNpcCreationRegion = (anchorTown?: Readonly<TownRecord>): void => {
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
    const hasRememberedNpcs =
      !isRememberedCatalogBlockedForFounding("npc", getActiveFoundingStage()) &&
      blueprintCatalog.getByKind("npc").length > 0;
    const rect = pickInitialNpcCreationRect(hasRememberedNpcs, anchorTown);
    openRegionPrompt(rect, "npc");
  };

  questTownNameActionBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    const castle = getMainBuildingItem();
    if (!castle) {
      return;
    }
    if (activeTool !== "select") {
      setTool("select");
    }
    selectItem(castle.id);
    const ownerTown =
      findTownContainingPoint(castle.centerX, castle.centerY, realmState.towns) ??
      getCapitalTown(realmState);
    itemRenameUi.form.hidden = false;
    itemRenameUi.input.value = castle.label;
    if (itemRenameUi.secondaryRow && itemRenameUi.secondaryInput) {
      itemRenameUi.primaryLabel.textContent = "Keep";
      itemRenameUi.primaryLabel.hidden = false;
      itemRenameUi.secondaryRow.hidden = false;
      itemRenameUi.secondaryInput.value = ownerTown.name;
      itemRenameUi.secondaryInput.focus();
      itemRenameUi.secondaryInput.select();
    } else {
      itemRenameUi.input.focus();
      itemRenameUi.input.select();
    }
    updateSelectionOverlay();
  });

  quest2ActionBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!questTownNameDone && !progression.sandboxMode && getMainBuildingItem() !== undefined) {
      showStatusMessage(
        "Quest 2: Name your Town first (click Name Town or the Rename quill on your Main Castle).",
        "info",
        3800,
      );
      return;
    }
    openNpcCreationRegion();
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
    const worldRect: RectBox = { ...input.rect };
    const gen: ActiveGenerationState = {
      id: nextGenerationId++,
      kind: input.kind,
      rect: worldRect,
      normRect: {
        leftRatio: worldRect.left / safeW,
        topRatio: worldRect.top / safeH,
        widthRatio: worldRect.width / safeW,
        heightRatio: worldRect.height / safeH,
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
    const screenTargetRect = worldRectToScreenRect(worldRect, camera, safeW, safeH);
    const viewportSizeRatio =
      (screenTargetRect.width * screenTargetRect.height) /
      Math.max(1, safeW * safeH);
    const isFoundingMainStart =
      input.kind === "structure" &&
      !input.redrawItemId &&
      getActiveFoundingStage() === "need_main_building";
    activeInkPen.start(screenTargetRect);
    startInkProgress({
      screenRect: screenTargetRect,
      sizeRatio: viewportSizeRatio,
      kind: input.redrawItemId
        ? "redraw"
        : input.kind === "npc"
          ? "npc"
          : "structure",
      label: input.statusLabel,
      ...(isFoundingMainStart ? { isMainBuilding: true } : {}),
    });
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
    const worldTargetRect = targetRect;
    const paintZoomTier: MapZoomTier =
      regionRef.zoomTier ?? getMapZoomTier(camera.zoom, realmState.worldStage);
    const paintZoom = regionRef.captureZoom ?? camera.zoom;
    const paintScale: MapScale = getEffectivePaintScale(paintZoomTier, activeScale);
    const regionAreaRatio =
      paintZoomTier === "detail"
        ? (worldTargetRect.width * worldTargetRect.height) /
          Math.max(1, stageW * stageH)
        : computeViewportNormalizedAreaRatio(
            worldTargetRect.width,
            worldTargetRect.height,
            stageW,
            stageH,
            paintZoom,
          );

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
        const isRedrawOutsideTown =
          !targetItem.isMainBuilding &&
          realmState.towns.length > 0 &&
          findTownContainingPoint(
            targetItem.centerX,
            targetItem.centerY,
            realmState.towns,
          ) === undefined;
        const baseFinalEval = targetItem.isMainBuilding
          ? enforceMainBuildingSpec(evaluation, evaluation.inferredSubject || targetItem.subject)
          : evaluation;
        let finalEval: StructureEconomySpec = baseFinalEval;
        if (isRedrawOutsideTown) {
          const { conversion: _droppedConversion, ...restEval } = baseFinalEval;
          finalEval = {
            ...restEval,
            housingSlots: 0,
            visitYield: { ink: 0, coins: 0, supplies: 0 },
            workRoles: [],
            supportsRest: false,
            concealsInside: false,
          };
        }
        const isMainBuildingRedraw = targetItem.isMainBuilding;
        // Double-clamp deltaCost >= 0 on the client as well; Main Building redraw is always Free and preserves all stats!
        const deltaCost: ResourceBundle = isMainBuildingRedraw
          ? { ink: 0, coins: 0, supplies: 0 }
          : clampNonNegativeBundle(evaluated.deltaCost);
        const resolvedSubject =
          finalEval.inferredSubject?.trim() ||
          rawText ||
          targetItem.subject;
        const resolvedCategory: RegionCreationCategory =
          finalEval.category ?? classifyCreationCategory(resolvedSubject);
        const drawingSubject =
          finalEval.drawingPrompt?.trim() ||
          (rawText ? `${targetItem.subject}, ${rawText}` : targetItem.subject);

        updateActiveGenerationLabel(gen, `Re-inking "${isMainBuildingRedraw ? targetItem.label : resolvedSubject}"…`);
        showStatusMessage(`Re-inking "${isMainBuildingRedraw ? targetItem.label : resolvedSubject}"…`, "info");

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
        const clampedCenter = clampPointToLevelBoundary(
          gen.normRect.leftRatio + gen.normRect.widthRatio * 0.5,
          gen.normRect.topRatio + gen.normRect.heightRatio * 0.5,
          targetBoundary,
        );
        const centerX = clampedCenter.x;
        const centerY = clampedCenter.y;

        await waitForInkProgressCompletion({
          cached: drawRes.data.cached,
          isAborted: () => gen.aborted || activeGeneration !== gen,
        });
        if (gen.aborted || activeGeneration !== gen) {
          return;
        }
        finishActiveGeneration(gen, { completed: true, cached: drawRes.data.cached });
        openPreview({
          kind: "structure",
          subject: isMainBuildingRedraw ? targetItem.subject : resolvedSubject,
          label: isMainBuildingRedraw
            ? targetItem.label
            : formatStructureLabel(resolvedSubject, MIN_STRUCTURE_TIER),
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
            widthRatio: Math.max(0.03, gen.normRect.widthRatio),
            heightRatio: Math.max(0.03, gen.normRect.heightRatio),
          },
          regionAreaRatio,
          cost: deltaCost,
          revisedTotalCost: isMainBuildingRedraw ? { ...targetItem.cost } : finalEval.cost,
          housingSlots: isMainBuildingRedraw
            ? targetItem.housingSlots
            : targetItem.role === "structure"
              ? finalEval.housingSlots
              : 0,
          housingCost: 0,
          foodUpkeep: 0,
          visitYield: isMainBuildingRedraw
            ? (targetItem.visitYield ? { ...targetItem.visitYield } : undefined)
            : finalEval.visitYield,
          ...((isMainBuildingRedraw ? targetItem.conversion : finalEval.conversion) !== undefined
            ? {
                conversion: isMainBuildingRedraw
                  ? targetItem.conversion!
                  : finalEval.conversion!,
              }
            : {}),
          ...((isMainBuildingRedraw ? targetItem.workRoles : finalEval.workRoles) !== undefined
            ? {
                workRoles: isMainBuildingRedraw
                  ? [...targetItem.workRoles]
                  : finalEval.workRoles!,
              }
            : {}),
          supportsRest: isMainBuildingRedraw
            ? targetItem.supportsRest
            : finalEval.supportsRest ?? false,
          sizeCategory: isMainBuildingRedraw
            ? targetItem.sizeCategory
            : finalEval.sizeCategory,
          ...((isMainBuildingRedraw ? targetItem.recommendedScale : finalEval.recommendedScale) !==
          undefined
            ? {
                recommendedScale: isMainBuildingRedraw
                  ? targetItem.recommendedScale!
                  : finalEval.recommendedScale!,
              }
            : {}),
          ...(finalEval.anchors !== undefined ? { anchors: finalEval.anchors } : {}),
          ...(targetItem.isMainBuilding ? { isMainBuilding: true } : {}),
          creationCategory: isMainBuildingRedraw
            ? targetItem.creationCategory
            : resolvedCategory,
          ...(finalEval.catalogCategory !== undefined
            ? { catalogCategory: finalEval.catalogCategory }
            : {}),
          ...(drawingSubject ? { drawingPrompt: drawingSubject } : {}),
          regionDraft: savedRegionDraft,
          redrawTargetId: targetItem.id,
          changeSummary: isMainBuildingRedraw
            ? "Cosmetic redraw (Free — Main Building stats unchanged)"
            : evaluated.changeSummary,
          concealsInside: isMainBuildingRedraw
            ? targetItem.concealsInside
            : targetItem.role === "structure"
              ? finalEval.concealsInside
              : false,
          canWork: true,
          grantsWorkYield: true,
          summary: isMainBuildingRedraw ? targetItem.economySummary : finalEval.summary,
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
      const capCheck = checkPlacementCapacity(
        progression,
        "npc",
        counts,
        1,
        computeRealmCapacityBonus(realmState),
      );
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
        const draftCenterX =
          gen.normRect.leftRatio + gen.normRect.widthRatio * 0.5;
        const draftCenterY =
          gen.normRect.topRatio + gen.normRect.heightRatio * 0.5;
        const mapContext = getMapContextForPoint(draftCenterX, draftCenterY);
        const draftTown = findTownContainingPoint(
          draftCenterX,
          draftCenterY,
          realmState.towns,
        );
        const draftTownBounds = draftTown ? getTownBounds(draftTown) : undefined;
        const landmarkNames = (draftTownBounds
          ? getLandmarks().filter((l) =>
              isPointInsideRect(l.centerX, l.centerY, draftTownBounds),
            )
          : getLandmarks()
        ).map((l) => l.label);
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

        const npcCenterX =
          gen.normRect.leftRatio + gen.normRect.widthRatio * 0.5;
        const npcCenterY =
          gen.normRect.topRatio + gen.normRect.heightRatio * 0.5;
        const townHousing = getHousingForPoint(npcCenterX, npcCenterY);
        const housingRecheck = checkHousingCapacity(
          progression,
          townHousing.housingUsed,
          townHousing.housingCapacity,
          draft.housingCost,
        );
        if (!housingRecheck.allowed) {
          restoreDraftAfterGenerationError(
            gen,
            "Housing full",
            townHousing.town
              ? `${townHousing.town.name}: ${housingRecheck.message}`
              : housingRecheck.message,
          );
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
        const clampedCenter = clampPointToLevelBoundary(
          gen.normRect.leftRatio + gen.normRect.widthRatio * 0.5,
          gen.normRect.topRatio + gen.normRect.heightRatio * 0.5,
          targetBoundary,
        );
        const centerX = clampedCenter.x;
        const centerY = clampedCenter.y;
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

        await waitForInkProgressCompletion({
          cached: drawRes.data.cached,
          isAborted: () => gen.aborted || activeGeneration !== gen,
        });
        if (gen.aborted || activeGeneration !== gen) {
          return;
        }
        finishActiveGeneration(gen, { completed: true, cached: drawRes.data.cached });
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
    const targetRole = defaultRoleForScale(paintScale);
    const fit = validateRegionAtCurrentZoom(
      worldTargetRect,
      paintZoomTier,
      paintZoom,
      rawText,
      hasReferenceImage,
    );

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
      1,
      computeRealmCapacityBonus(realmState),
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
      `Interpreting ${statusSubject} & appraising map value (${paintScale} scale)…`,
      "info",
    );

    try {
      const mapContext = getMapContext();
      const existingCatalogCategories = blueprintCatalog.getDynamicCategories("structure");
      const isFoundingMainBuilding =
        targetRole === "structure" && getActiveFoundingStage() === "need_main_building";
      const regionCenterX =
        (worldTargetRect.left + worldTargetRect.width * 0.5) / Math.max(1, stageW);
      const regionCenterY =
        (worldTargetRect.top + worldTargetRect.height * 0.5) / Math.max(1, stageH);
      const isInOpenSea = isPointInOpenSea(
        regionCenterX,
        regionCenterY,
        realmState,
      );
      const isInWilderness =
        !isInOpenSea &&
        (paintZoomTier === "world" ||
          isPointInWilderness(regionCenterX, regionCenterY, realmState));
      const placementZone: "town" | "wilderness" | "sea" = isInOpenSea
        ? "sea"
        : isInWilderness
          ? "wilderness"
          : "town";

      // Run Gemini first so it validates medieval theme, wilderness/sea suitability, classifies the player's true intent,
      // decides common-sense sizing & door anchors, and shapes a strict 2D front-view prompt.
      const evalResult = evaluateStructure
        ? await evaluateStructure({
            ...(rawText ? { subject: rawText } : {}),
            ...(referenceImage !== undefined ? { referenceImage } : {}),
            scale: paintScale,
            tier: MIN_STRUCTURE_TIER,
            regionAreaRatio,
            widthPx: Math.round(targetRect.width * Math.min(1, paintZoom)),
            heightPx: Math.round(targetRect.height * Math.min(1, paintZoom)),
            ...(mapContext !== undefined ? { existingLandmarks: mapContext } : {}),
            ...(existingCatalogCategories.length > 0
              ? { existingCategories: existingCatalogCategories }
              : {}),
            ...(isFoundingMainBuilding ? { isMainBuilding: true } : {}),
            placementZone,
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
              scale: paintScale,
              tier: MIN_STRUCTURE_TIER,
              regionAreaRatio,
              role: targetRole === "map" ? "map" : "structure",
              ...(isFoundingMainBuilding ? { isMainBuilding: true } : {}),
            });
      const source: "gemini" | "fallback" =
        evalResult && evalResult.ok ? "gemini" : "fallback";

      // Medieval era theme + wilderness natural-feature suitability checks.
      const localThemeCheck = rawText
        ? evaluateMedievalThemeGuardrail(rawText)
        : { allowed: true };
      if (rawEvaluation.themeAllowed === false || !localThemeCheck.allowed) {
        const warnMsg =
          rawEvaluation.themeWarning?.trim() ||
          localThemeCheck.warning ||
          (isInOpenSea
            ? "Open sea requires maritime features (ships, sea monsters, reefs) or land features on an island (e.g. 'tree on a small island')."
            : isInWilderness
              ? "Wilderness only allows natural features (forests, lakes, mountains, groves). Place buildings inside a town or found a new town first."
              : "Outside the medieval realm: try a medieval structure, fantasy landmark, or medieval-era workshop.");
        restoreDraftAfterGenerationError(
          gen,
          isInOpenSea ? "Open sea rule" : isInWilderness ? "Wilderness rule" : "Off-theme",
          warnMsg,
        );
        return;
      }

      if (isInOpenSea) {
        const seaCheck = evaluateSeaPlacementFallback(
          rawText || rawEvaluation.inferredSubject?.trim() || fallbackSubject,
        );
        if (!seaCheck.allowed) {
          restoreDraftAfterGenerationError(
            gen,
            "Open sea rule",
            seaCheck.warning ||
              "Open sea cannot hold bare land features — draw inside a continent or add an island base (e.g. 'tree on a small island').",
          );
          return;
        }
      } else if (isInWilderness) {
        const wildCheck = evaluateWildernessNatureFallback(
          rawEvaluation.inferredSubject?.trim() || rawText || fallbackSubject,
          rawEvaluation.category,
        );
        if (!wildCheck.allowed) {
          restoreDraftAfterGenerationError(
            gen,
            "Wilderness rule",
            wildCheck.warning ||
              "Wilderness outside towns only allows natural features (trees, mountains, rivers, groves).",
          );
          return;
        }
      }

      const baseEvaluation = isFoundingMainBuilding
        ? enforceMainBuildingSpec(
            rawEvaluation,
            rawText || rawEvaluation.inferredSubject || "Royal Keep",
          )
        : rawEvaluation;
      // Structures/features generated outside towns never grant NPC resources, housing, rest, or conversions.
      let evaluation: StructureEconomySpec = baseEvaluation;
      if (!isFoundingMainBuilding && placementZone !== "town") {
        const { conversion: _droppedConversion, ...restEval } = baseEvaluation;
        evaluation = {
          ...restEval,
          housingSlots: 0,
          visitYield: { ink: 0, coins: 0, supplies: 0 },
          workRoles: [],
          supportsRest: false,
          concealsInside: false,
          summary: `${baseEvaluation.sizeCategory} ${
            rawText || baseEvaluation.inferredSubject?.trim() || fallbackSubject
          } (${placementZone === "sea" ? "open-sea feature" : "wilderness landmark"})`,
        };
      }

      const resolvedSubject =
        rawText || evaluation.inferredSubject?.trim() || fallbackSubject;
      const penCategoryHint: RegionCreationCategory | undefined =
        activePenMode === "nature"
          ? "nature"
          : activePenMode === "landmark"
            ? "landmark"
            : undefined;
      const resolvedCategory: RegionCreationCategory = isFoundingMainBuilding
        ? "structure"
        : evaluation.category ??
          (rawText ? classifyCreationCategory(resolvedSubject) : penCategoryHint ?? "creative");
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
        scale: paintScale,
        tier: MIN_STRUCTURE_TIER,
        role: targetRole,
        bypassCache: isRegenFromBackToEdit,
        placementZone,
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
      const clampedCenter = clampPointToLevelBoundary(
        gen.normRect.leftRatio + gen.normRect.widthRatio * 0.5,
        gen.normRect.topRatio + gen.normRect.heightRatio * 0.5,
        targetBoundary,
      );
      const centerX = clampedCenter.x;
      const centerY = clampedCenter.y;
      const worldDrawnRect: RectBox = {
        left: gen.normRect.leftRatio * liveSize.width,
        top: gen.normRect.topRatio * liveSize.height,
        width: gen.normRect.widthRatio * liveSize.width,
        height: gen.normRect.heightRatio * liveSize.height,
      };

      const recommendedScale =
        evaluation.recommendedScale ??
        inferRecommendedScale(resolvedSubject, "structure", paintScale);
      const sized = computeCommonSensePreviewBounds({
        role: targetRole,
        recommendedScale,
        aspectRatio: prepared.aspectRatio,
        stageWidth: liveSize.width,
        stageHeight: liveSize.height,
        drawnRect: worldDrawnRect,
        promptText: rawText || resolvedSubject,
        canvasZoom: paintZoom,
      });
      const resolvedAnchors =
        evaluation.anchors ??
        defaultStructureAnchors(
          resolvedSubject,
          targetRole === "structure" ? evaluation.concealsInside : false,
          resolvedCategory,
        );

      await waitForInkProgressCompletion({
        cached: result.data.cached,
        isAborted: () => gen.aborted || activeGeneration !== gen,
      });
      if (gen.aborted || activeGeneration !== gen) {
        return;
      }
      finishActiveGeneration(gen, { completed: true, cached: result.data.cached });
      openPreview({
        kind: "structure",
        subject: resolvedSubject,
        label: formatStructureLabel(resolvedSubject, MIN_STRUCTURE_TIER),
        npcRole: undefined,
        role: targetRole,
        scaleLevel: paintScale,
        scaleTier: paintZoomTier,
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
        confirmEraseItem(itemId);
        return;
      }

      // Only allow editing/selecting items belonging to the active zoom tier!
      // Larger structures from smaller zooms remain non-editable look-only visuals.
      const currentLod = getMapZoomTier(camera.zoom, realmState.worldStage);
      if (item.scaleTier !== currentLod) {
        if (currentLod === "overview") {
          const ownerTown = findTownContainingPoint(
            item.centerX,
            item.centerY,
            realmState.towns,
          );
          if (ownerTown) {
            selectTown(ownerTown.id);
          }
        }
        return;
      }

      // Zoom-out town overview LOD: clicking inside a town selects the whole town instead of an individual building.
      if (isTownOverviewLod(camera.zoom, realmState.worldStage)) {
        const ownerTown = findTownContainingPoint(
          item.centerX,
          item.centerY,
          realmState.towns,
        );
        if (ownerTown) {
          selectTown(ownerTown.id);
          return;
        }
      }

      selectItem(itemId);

      // Default selection only inspects — moving placement requires toggling "Adjust placement" first!
      if (adjustingItemId !== itemId) {
        return;
      }

      const ownerTown = getOwningTownForItem(item, item.centerX, item.centerY);
      dragState = {
        itemId,
        pointerId: event.pointerId,
        startClientX: event.clientX,
        startClientY: event.clientY,
        originCenterX: item.centerX,
        originCenterY: item.centerY,
        ...(ownerTown ? { ownerTown } : {}),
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
      const z = Math.max(0.1, camera.zoom);
      const dx = (event.clientX - dragState.startClientX) / Math.max(stageW * z, 1);
      const dy = (event.clientY - dragState.startClientY) / Math.max(stageH * z, 1);

      const clamped = clampItemCenterToActiveBoundary(
        {
          role: item.role,
          centerX: dragState.originCenterX + dx,
          centerY: dragState.originCenterY + dy,
          scale: item.scale,
          aspectRatio: item.sanitized.aspectRatio,
          regionBounds: item.regionBounds,
        },
        stageW,
        stageH,
        dragState.ownerTown,
      );
      item.centerX = clamped.x;
      item.centerY = clamped.y;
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
          retargetNpcRuntime(
            item.npcRuntime,
            item.centerX,
            item.centerY,
            getLandmarks(),
            resolveNpcRoadPath,
          );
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
        const sc = worldNormToScreen(
          pendingPreview.centerX,
          pendingPreview.centerY,
          camera,
          stageRect.width,
          stageRect.height,
        );
        const centerClientX = stageRect.left + sc.x;
        const centerClientY = stageRect.top + sc.y;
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
      const sc = worldNormToScreen(
        item.centerX,
        item.centerY,
        camera,
        stageRect.width,
        stageRect.height,
      );
      const centerClientX = stageRect.left + sc.x;
      const centerClientY = stageRect.top + sc.y;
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

      const { width: stageW, height: stageH } = getStageSize();
      if (resizeState.target === "preview" && pendingPreview) {
        pendingPreview.scale = clamp(resizeState.originScale * ratio, MIN_SCALE, MAX_SCALE);
        const clamped = clampItemCenterToActiveBoundary(
          {
            role: pendingPreview.role,
            centerX: pendingPreview.centerX,
            centerY: pendingPreview.centerY,
            scale: pendingPreview.scale,
            aspectRatio: pendingPreview.sanitized.aspectRatio,
            regionBounds: pendingPreview.regionBounds,
          },
          stageW,
          stageH,
          pendingPreview.ownerTown,
        );
        pendingPreview.centerX = clamped.x;
        pendingPreview.centerY = clamped.y;
        layoutPendingPreview();
        return;
      }

      const item = resizeState.itemId ? items.get(resizeState.itemId) : undefined;
      if (!item) {
        return;
      }
      item.scale = clamp(resizeState.originScale * ratio, MIN_SCALE, MAX_SCALE);
      const clamped = clampItemCenterToActiveBoundary(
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
        getOwningTownForItem(item),
      );
      item.centerX = clamped.x;
      item.centerY = clamped.y;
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
    layout();
    updateSelectionOverlay();
  });

  removeBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      confirmEraseItem(selectedId);
    }
  });

  itemRenameBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!selectedId) {
      return;
    }
    const target = items.get(selectedId);
    if (!target) {
      return;
    }
    const opening = itemRenameUi.form.hidden;
    itemRenameUi.form.hidden = !opening;
    if (opening) {
      itemRenameUi.input.value = target.label;
      const ownerTown = target.isMainBuilding
        ? (findTownContainingPoint(target.centerX, target.centerY, realmState.towns) ??
            getCapitalTown(realmState))
        : undefined;
      if (target.isMainBuilding && ownerTown && itemRenameUi.secondaryRow && itemRenameUi.secondaryInput) {
        itemRenameUi.primaryLabel.textContent = "Keep";
        itemRenameUi.primaryLabel.hidden = false;
        itemRenameUi.secondaryRow.hidden = false;
        itemRenameUi.secondaryInput.value = ownerTown.name;
      } else {
        itemRenameUi.primaryLabel.hidden = true;
        if (itemRenameUi.secondaryRow) {
          itemRenameUi.secondaryRow.hidden = true;
        }
      }
      itemRenameUi.input.focus();
      itemRenameUi.input.select();
    }
    updateSelectionOverlay();
  });

  itemRenameUi.cancelBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    itemRenameUi.form.hidden = true;
    updateSelectionOverlay();
  });

  itemRenameUi.form.addEventListener("submit", (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (!selectedId) {
      return;
    }
    const target = items.get(selectedId);
    if (!target) {
      return;
    }
    const nextLabel = itemRenameUi.input.value.trim().slice(0, 34);
    const ownerTown = target.isMainBuilding
      ? (findTownContainingPoint(target.centerX, target.centerY, realmState.towns) ??
          getCapitalTown(realmState))
      : undefined;
    const nextTownName =
      target.isMainBuilding && ownerTown && itemRenameUi.secondaryInput
        ? itemRenameUi.secondaryInput.value.trim().slice(0, 32)
        : "";
    if (!nextLabel && !nextTownName) {
      return;
    }

    const messages: string[] = [];
    if (nextLabel && nextLabel !== target.label) {
      target.label = nextLabel;
      target.imgElement.alt = nextLabel;
      if (target.role === "structure" || target.role === "map") {
        invalidateLandmarksCache();
      } else if (target.role === "npc") {
        lastLadderRenderKey = "";
      }
      messages.push(`Renamed to "${nextLabel}"`);
    }
    if (ownerTown && nextTownName) {
      if (nextTownName !== ownerTown.name) {
        ownerTown.name = nextTownName;
        renderTownsLayer();
        updateRealmSelectionOverlays();
        syncHousingCounterHud();
        messages.push(`Town renamed to "${nextTownName}"`);
      }
      if (ownerTown.isCapital && !questTownNameDone) {
        questTownNameDone = true;
        syncFoundingBanner();
        messages.push("Next: Crown your Ruler!");
      }
    }
    itemRenameUi.form.hidden = true;
    updateSelectionOverlay();
    emitChange();
    if (messages.length > 0) {
      showStatusMessage(`${messages.join(" · ")}.`, "info", 2800);
    }
  });

  // --- NPC Circular Action Ring & Simplified Creator Event Handlers ---
  npcPlayPauseBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (selectedId) {
      toggleNpcLoopPlayback(selectedId);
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

  castleUpgradeBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    executeTownOrWorldUpgrade(getCapitalTown(realmState).id);
  });

  castleRosterBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!selectedId) {
      return;
    }
    const item = items.get(selectedId);
    if (!item?.isMainBuilding) {
      return;
    }
    if (getActiveFoundingStage() === "need_ruler") {
      if (!questTownNameDone && !progression.sandboxMode) {
        showStatusMessage(
          "Quest 2: Name your Town first using the Rename quill on your Main Castle before crowning a Ruler.",
          "info",
          3800,
        );
        return;
      }
      openNpcCreationRegion();
      return;
    }
    if (castleHubOpenItemId === selectedId) {
      castleHubOpenItemId = null;
    } else {
      if (catalogOpen) {
        setCatalogOpen(false);
      }
      npcInspectorOpenItemId = null;
      buildingInspectOpenItemId = null;
      castleHubOpenItemId = selectedId;
    }
    updateSelectionOverlay();
  });

  buildingInspectBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!selectedId) {
      return;
    }
    const item = items.get(selectedId);
    if (!item || item.role !== "structure") {
      return;
    }
    if (buildingInspectOpenItemId === selectedId) {
      buildingInspectOpenItemId = null;
    } else {
      if (catalogOpen) {
        setCatalogOpen(false);
      }
      npcInspectorOpenItemId = null;
      castleHubOpenItemId = null;
      buildingInspectOpenItemId = selectedId;
    }
    updateSelectionOverlay();
  });

  buildingCloseBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    buildingInspectOpenItemId = null;
    updateSelectionOverlay();
  });

  castleCloseBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    castleHubOpenItemId = null;
    updateSelectionOverlay();
  });

  buildingRecruitNpcBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    const target = selectedId ? items.get(selectedId) : undefined;
    const ownerTown = target
      ? findTownContainingPoint(target.centerX, target.centerY, realmState.towns)
      : undefined;
    openNpcCreationRegion(ownerTown);
  });

  buildingInspectorRecruitBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    const target =
      (buildingInspectOpenItemId ? items.get(buildingInspectOpenItemId) : undefined) ??
      (selectedId ? items.get(selectedId) : undefined);
    const ownerTown = target
      ? findTownContainingPoint(target.centerX, target.centerY, realmState.towns)
      : undefined;
    openNpcCreationRegion(ownerTown);
  });

  castleRecruitNpcBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    const openCastle = castleHubOpenItemId
      ? items.get(castleHubOpenItemId)
      : getMainBuildingItem();
    const ownerTown = openCastle
      ? findTownContainingPoint(openCastle.centerX, openCastle.centerY, realmState.towns)
      : undefined;
    openNpcCreationRegion(ownerTown);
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

  const toggleAllNpcLoops = (): void => {
    let anyLooping = false;
    let anyPlaying = false;
    for (const item of items.values()) {
      if (item.npcRuntime) {
        anyLooping = true;
        if (item.npcRuntime.status === "playing") {
          anyPlaying = true;
        }
      }
    }
    if (!anyLooping) {
      return;
    }
    setAllLoopsPlaying(!anyPlaying);
  };

  globalPlayBtn.addEventListener("click", (event) => {
    event.stopPropagation();
    toggleAllNpcLoops();
  });

  const isRectInsideActiveBoundary = (
    worldRect: Readonly<RectBox>,
    stageW: number,
    stageH: number,
  ): boolean => {
    const safeW = Math.max(1, stageW);
    const safeH = Math.max(1, stageH);
    const minX = worldRect.left / safeW;
    const maxX = (worldRect.left + worldRect.width) / safeW;
    const minY = worldRect.top / safeH;
    const maxY = (worldRect.top + worldRect.height) / safeH;
    const tol = 0.004;
    return (
      minX >= targetBoundary.minX - tol &&
      maxX <= targetBoundary.maxX + tol &&
      minY >= targetBoundary.minY - tol &&
      maxY <= targetBoundary.maxY + tol
    );
  };

  // --- Empty parchment pointer handlers: click to deselect / select town or continent, drag in Draw mode ---
  const onArtLayerPointerDown = (event: PointerEvent): void => {
    const tgt = event.target;
    const isSurfaceTarget =
      tgt === artLayer ||
      tgt === worldPlane ||
      tgt === roadsSvgLayer ||
      tgt === boundarySvgLayer ||
      tgt === townsSvgLayer ||
      tgt === continentsSvgLayer ||
      (tgt instanceof SVGElement &&
        (townsSvgLayer.contains(tgt) || continentsSvgLayer.contains(tgt)));
    if (!isSurfaceTarget) {
      return;
    }
    if (event.button !== 0) {
      return;
    }
    if (penSubmenuOpen) {
      setPenSubmenuOpen(false);
    }
    if (pendingRegion?.generating || pendingRoad?.generating) {
      return;
    }
    if (pendingPreview) {
      // Keep uncommitted preview visible until user explicitly clicks Confirm or Cancel.
      return;
    }

    const stageRect = stage.getBoundingClientRect();
    const x = clamp(event.clientX - stageRect.left, 0, stageRect.width);
    const y = clamp(event.clientY - stageRect.top, 0, stageRect.height);
    const startWorld = screenToWorldNorm(x, y, camera, stageRect.width, stageRect.height);

    if (activeTool !== "draw" || isCameraTutorialActive()) {
      const clickZoomTier = getMapZoomTier(camera.zoom, realmState.worldStage);
      // At World-Map ("world") zoom where continents are clickable:
      // Clicking ANYWHERE inside a charted continent (even over a town inside it!) opens the Continent UI!
      // In Erase mode, clicking a continent opens the delete confirmation dialog.
      if (
        (activeTool === "select" || activeTool === "erase") &&
        !isCameraTutorialActive() &&
        clickZoomTier === "world" &&
        realmState.continents.length > 0
      ) {
        const hitContinent = findContinentAtPoint(
          startWorld.x,
          startWorld.y,
          realmState.continents,
        );
        if (hitContinent) {
          if (activeTool === "erase") {
            confirmEraseContinent(hitContinent);
          } else {
            selectContinent(hitContinent.id);
            if (adjustingContinentId === hitContinent.id) {
              startContinentMoveDrag(hitContinent, event.pointerId, event.clientX, event.clientY);
            }
          }
          return;
        }
      }
      // At Regional ("overview") zoom (or World zoom before any continent covers a town),
      // clicking inside a town selects the whole town (or triggers town deletion in Erase mode!).
      // At Town ("detail") zoom, clicking empty space inside or outside a town acts purely as empty space.
      if (
        (activeTool === "select" || activeTool === "erase") &&
        !isCameraTutorialActive() &&
        (clickZoomTier === "overview" || clickZoomTier === "world")
      ) {
        const directTownId =
          tgt instanceof SVGElement
            ? tgt.closest<SVGGElement>(".parchment-town-group")?.dataset["townId"]
            : undefined;
        const hitTown =
          (directTownId
            ? realmState.towns.find((t) => t.id === directTownId)
            : undefined) ??
          findTownContainingPoint(startWorld.x, startWorld.y, realmState.towns);
        if (hitTown) {
          if (activeTool === "erase") {
            confirmEraseTown(hitTown);
          } else {
            selectTown(hitTown.id);
            if (adjustingTownId === hitTown.id) {
              startTownMoveDrag(hitTown, event.pointerId, event.clientX, event.clientY);
            }
          }
          return;
        }
      }
      selectItem(null);
      selectRoad(null);
      selectTown(null);
      selectContinent(null);
      setCatalogOpen(false);
      return;
    }

    if (isPenBusy()) {
      showStatusMessage(
        "Ink pen is currently drawing — wait for it to return before starting a new drawing.",
        "info",
        3000,
      );
      return;
    }

    // Prevent starting any road trace, town founding, continent coastline, or region drawing outside the active level boundary.
    if (!isPointInsideLevelBoundary(startWorld.x, startWorld.y, targetBoundary, 0.004)) {
      showStatusMessage(
        `Stay inside your ${getWorldStageLabel(realmState.worldStage)} boundary — upgrade at your Main Town to expand.`,
        "warning",
        3400,
      );
      return;
    }

    // Enforce zoom-tier native painting behavior: smaller town tools don't paint in Regional/World view!
    const currentZoomTier = getMapZoomTier(camera.zoom, realmState.worldStage);
    const tierCheck = checkPenModeForZoomTier(
      activePenMode,
      currentZoomTier,
      realmState.worldStage,
    );
    if (!tierCheck.allowed) {
      showStatusMessage(
        tierCheck.reason || "Switch pen mode or zoom into Town view for this tool.",
        "warning",
        4600,
      );
      return;
    }

    // Found Town Pen Mode: validate strict max level-2 clearance against all existing towns and boundary.
    if (activePenMode === "town") {
      selectItem(null);
      selectTown(null);
      selectContinent(null);
      const check = validateNewTownPlacement(
        startWorld.x,
        startWorld.y,
        realmState.towns,
        targetBoundary,
        undefined,
        realmState.continents,
      );
      townHoverPreview = { centerX: startWorld.x, centerY: startWorld.y, check };
      renderTownsLayer();
      if (!check.valid) {
        showStatusMessage(
          check.reason ||
            "Invalid town placement — both towns must have full clearance at max level-2 size.",
          "warning",
          4800,
        );
        return;
      }
      openTownFoundConfirm(startWorld.x, startWorld.y, check);
      return;
    }

    // Continent Pen Mode: reuse the smooth path-tracing road-drawing flow; requires closing start-to-end.
    if (activePenMode === "continent") {
      selectItem(null);
      selectTown(null);
      selectContinent(null);
      dismissPendingContinent();
      const clampedStart = clampPointToLevelBoundary(
        startWorld.x,
        startWorld.y,
        targetBoundary,
        0.02,
      );
      continentTraceState = {
        pointerId: event.pointerId,
        points: [clampedStart],
        nearClose: false,
      };
      renderContinentTraceOnly();
      artLayer.setPointerCapture(event.pointerId);
      return;
    }

    // Road Pen Mode: trace a smooth curved path directly across the parchment (no box selection).
    if (activePenMode === "road") {
      const stageState = getActiveFoundingStage();
      if (stageState === "need_main_building") {
        showStatusMessage(
          "Charter I: Switch pen to Structure and draw your Main Castle first before laying roads.",
          "warning",
          4200,
        );
        return;
      }
      if (stageState === "need_ruler") {
        showStatusMessage(
          "Charter II: Crown your King/Ruler first before laying roads.",
          "warning",
          4200,
        );
        return;
      }
      selectItem(null);
      dismissPendingRoad();
      const rawStartPt = clampPointToLevelBoundary(
        startWorld.x,
        startWorld.y,
        targetBoundary,
        0.012,
      );
      const startSnap = findRoadSnapTarget(
        rawStartPt,
        [],
        Array.from(roads.values()),
        0.052,
      );
      const normPt = startSnap ? startSnap.point : rawStartPt;
      roadTraceState = {
        pointerId: event.pointerId,
        points: [normPt],
        ...(startSnap ? { snapTarget: { point: startSnap.point, kind: startSnap.kind } } : {}),
      };
      artLayer.setPointerCapture(event.pointerId);
      return;
    }

    const clampedStartWorld = clampPointToLevelBoundary(
      startWorld.x,
      startWorld.y,
      targetBoundary,
      0.006,
    );
    const startWorldPxX = clampedStartWorld.x * stageRect.width;
    const startWorldPxY = clampedStartWorld.y * stageRect.height;
    regionDragState = {
      pointerId: event.pointerId,
      startX: startWorldPxX,
      startY: startWorldPxY,
      currentX: startWorldPxX,
      currentY: startWorldPxY,
      moved: false,
    };
    artLayer.setPointerCapture(event.pointerId);
  };

  const onArtLayerPointerMove = (event: PointerEvent): void => {
    // Live ghost footprint + max level-2 clearance preview while hovering in Found Town mode (only in allowed zoom tiers!).
    if (
      activeTool === "draw" &&
      activePenMode === "town" &&
      !pendingTownFound &&
      !cameraPanState &&
      checkPenModeForZoomTier("town", getMapZoomTier(camera.zoom, realmState.worldStage), realmState.worldStage).allowed
    ) {
      const stageRect = stage.getBoundingClientRect();
      const sx = clamp(event.clientX - stageRect.left, 0, stageRect.width);
      const sy = clamp(event.clientY - stageRect.top, 0, stageRect.height);
      const w = screenToWorldNorm(sx, sy, camera, stageRect.width, stageRect.height);
      const check = validateNewTownPlacement(
        w.x,
        w.y,
        realmState.towns,
        targetBoundary,
        undefined,
        realmState.continents,
      );
      townHoverPreview = { centerX: w.x, centerY: w.y, check };
      renderTownsLayer();
      return;
    }

    // Live closed-loop continent coastline tracing (rAF-throttled trace-only SVG update for 60fps smoothness).
    if (continentTraceState && continentTraceState.pointerId === event.pointerId) {
      const trace = continentTraceState;
      const stageRect = stage.getBoundingClientRect();
      const sx = clamp(event.clientX - stageRect.left, 0, stageRect.width);
      const sy = clamp(event.clientY - stageRect.top, 0, stageRect.height);
      const rawWorld = screenToWorldNorm(sx, sy, camera, stageRect.width, stageRect.height);
      const clamped = clampPointToLevelBoundary(rawWorld.x, rawWorld.y, targetBoundary, 0.02);
      const last = trace.points[trace.points.length - 1]!;
      const minStep =
        14 / Math.max(Math.min(stageRect.width, stageRect.height) * camera.zoom, 1);
      if (Math.hypot(clamped.x - last.x, clamped.y - last.y) >= minStep) {
        trace.points.push(clamped);
        const first = trace.points[0]!;
        const totalLen = computePolylineLength(trace.points, false);
        const closeTol = Math.min(0.45, Math.max(0.11, totalLen * 0.14));
        trace.nearClose =
          trace.points.length >= 8 &&
          totalLen >= 0.45 &&
          Math.hypot(clamped.x - first.x, clamped.y - first.y) <= closeTol;
        scheduleContinentTraceRender();
      }
      return;
    }

    if (roadTraceState && roadTraceState.pointerId === event.pointerId) {
      const trace = roadTraceState;
      const stageRect = stage.getBoundingClientRect();
      const x = clamp(event.clientX - stageRect.left, 0, stageRect.width);
      const y = clamp(event.clientY - stageRect.top, 0, stageRect.height);
      const rawWorld = screenToWorldNorm(x, y, camera, stageRect.width, stageRect.height);
      const clamped = clampPointToLevelBoundary(rawWorld.x, rawWorld.y, targetBoundary, 0.012);
      const existingRoads = Array.from(roads.values());

      // Live proximity snap when cursor passes very close to an existing road or earlier self-point.
      const tightSnap = findRoadSnapTarget(clamped, trace.points, existingRoads, 0.028);
      const activePt = tightSnap ? tightSnap.point : clamped;
      trace.snapTarget = tightSnap
        ? { point: tightSnap.point, kind: tightSnap.kind }
        : undefined;

      const last = trace.points[trace.points.length - 1]!;
      const minStep =
        6 / Math.max(Math.min(stageRect.width, stageRect.height) * camera.zoom, 1);
      if (Math.hypot(activePt.x - last.x, activePt.y - last.y) >= minStep) {
        trace.points.push(activePt);
        renderRoadPreviewSvg(
          trace.points,
          trace.snapTarget?.kind === "self-start",
          trace.snapTarget?.point,
        );
      } else if (tightSnap) {
        renderRoadPreviewSvg(
          trace.points,
          tightSnap.kind === "self-start",
          tightSnap.point,
        );
      }

      // Pause/dwell smart snap: if the player pauses near an existing road or self-point, bind cleanly to it.
      if (trace.pauseTimer !== undefined) {
        window.clearTimeout(trace.pauseTimer);
      }
      const dwellCursor = { x: clamped.x, y: clamped.y };
      trace.pauseTimer = window.setTimeout(() => {
        if (roadTraceState !== trace) {
          return;
        }
        trace.pauseTimer = undefined;
        const dwellSnap = findRoadSnapTarget(
          dwellCursor,
          trace.points,
          Array.from(roads.values()),
          0.058,
        );
        if (!dwellSnap) {
          return;
        }
        trace.snapTarget = { point: dwellSnap.point, kind: dwellSnap.kind };
        const tip = trace.points[trace.points.length - 1]!;
        if (Math.hypot(dwellSnap.point.x - tip.x, dwellSnap.point.y - tip.y) > 0.002) {
          trace.points.push({ x: dwellSnap.point.x, y: dwellSnap.point.y });
        }
        renderRoadPreviewSvg(
          trace.points,
          dwellSnap.kind === "self-start",
          dwellSnap.point,
        );
      }, 170);
      return;
    }

    if (!regionDragState || regionDragState.pointerId !== event.pointerId) {
      return;
    }
    const stageRect = stage.getBoundingClientRect();
    const rawScreenX = clamp(event.clientX - stageRect.left, 0, stageRect.width);
    const rawScreenY = clamp(event.clientY - stageRect.top, 0, stageRect.height);
    const rawWorld = screenToWorldNorm(
      rawScreenX,
      rawScreenY,
      camera,
      stageRect.width,
      stageRect.height,
    );
    const clampedWorld = clampPointToLevelBoundary(
      rawWorld.x,
      rawWorld.y,
      targetBoundary,
      0.006,
    );
    regionDragState.currentX = clampedWorld.x * stageRect.width;
    regionDragState.currentY = clampedWorld.y * stageRect.height;

    const distScreen =
      Math.hypot(
        regionDragState.currentX - regionDragState.startX,
        regionDragState.currentY - regionDragState.startY,
      ) * camera.zoom;
    if (!regionDragState.moved && distScreen >= DRAG_SELECT_THRESHOLD_PX) {
      regionDragState.moved = true;
      selectItem(null);
      dismissPendingRegion();
    }

    if (!regionDragState.moved) {
      return;
    }

    const worldRect = getDraggedRect(regionDragState);
    const dragZoomTier = getMapZoomTier(camera.zoom, realmState.worldStage);
    const dispScale = dragZoomTier === "detail" ? 1 : Math.max(0.06, camera.zoom);
    const dimLabel = `${Math.round(worldRect.width * dispScale)}×${Math.round(worldRect.height * dispScale)}px`;

    if (!isRectInsideActiveBoundary(worldRect, stageRect.width, stageRect.height)) {
      renderMarquee(worldRect, "invalid", `${dimLabel} · Outside ${getWorldStageLabel(realmState.worldStage)}`);
      return;
    }

    const liveFit = validateRegionAtCurrentZoom(worldRect, dragZoomTier, camera.zoom);

    if (liveFit.valid) {
      const tierPrefix =
        dragZoomTier === "world"
          ? "World · "
          : dragZoomTier === "overview"
            ? "Region · "
            : "";
      renderMarquee(worldRect, "valid", `${tierPrefix}${dimLabel}`);
      regionWarning.hidden = true;
    } else {
      const shortReason =
        liveFit.code === "overlap"
          ? "Overlaps object"
          : liveFit.code === "bad_aspect_ratio"
            ? "Too squished"
            : "Too small";
      renderMarquee(worldRect, "invalid", `${dimLabel} · ${shortReason}`);
    }
  };

  const endRegionDrag = (event: PointerEvent): void => {
    if (continentTraceState && continentTraceState.pointerId === event.pointerId) {
      const finishedContinent = continentTraceState;
      continentTraceState = undefined;
      if (artLayer.hasPointerCapture(event.pointerId)) {
        artLayer.releasePointerCapture(event.pointerId);
      }
      const validation = validateClosedContinentLoop(
        finishedContinent.points,
        targetBoundary,
        realmState.continents,
        realmState.towns,
      );
      if (!validation.valid) {
        renderContinentTraceOnly();
        showStatusMessage(
          validation.reason ||
            "Continents must form a closed shape from start to end — bring your ink pen back to the starting ring.",
          "warning",
          4800,
        );
        return;
      }
      openContinentConfirm(validation.points, validation.centroid);
      return;
    }

    if (roadTraceState && roadTraceState.pointerId === event.pointerId) {
      const finishedRoad = roadTraceState;
      if (finishedRoad.pauseTimer !== undefined) {
        window.clearTimeout(finishedRoad.pauseTimer);
      }
      roadTraceState = undefined;
      if (artLayer.hasPointerCapture(event.pointerId)) {
        artLayer.releasePointerCapture(event.pointerId);
      }

      // Bind/snap the stop point cleanly onto any nearby existing road or earlier self-point.
      const finalRawPoints = finishedRoad.points.slice();
      if (finalRawPoints.length >= 2) {
        const stopTip = finalRawPoints[finalRawPoints.length - 1]!;
        const endSnap =
          finishedRoad.snapTarget ??
          findRoadSnapTarget(stopTip, finalRawPoints, Array.from(roads.values()), 0.058);
        if (endSnap) {
          if (Math.hypot(endSnap.point.x - stopTip.x, endSnap.point.y - stopTip.y) > 0.002) {
            finalRawPoints.push({ x: endSnap.point.x, y: endSnap.point.y });
          } else {
            finalRawPoints[finalRawPoints.length - 1] = {
              x: endSnap.point.x,
              y: endSnap.point.y,
            };
          }
        }
      }

      const resampled = simplifyAndResampleRoadPath(finalRawPoints, 0.024, {
        minX: targetBoundary.minX + 0.012,
        maxX: targetBoundary.maxX - 0.012,
        minY: targetBoundary.minY + 0.012,
        maxY: targetBoundary.maxY - 0.012,
      });
      if (computePolylineLength(resampled) < 0.045) {
        dismissPendingRoad();
        selectItem(null);
        return;
      }
      const closedLoop = isClosedRoadLoop(resampled);
      pendingRoad = {
        points: resampled,
        closed: closedLoop,
        generating: false,
        sketchOpen: false,
      };
      renderRoadPreviewSvg(resampled, closedLoop);
      roadSketchPad?.clear();
      roadPromptInput.value = "";
      roadErrorEl.textContent = "";
      roadErrorEl.hidden = true;
      roadControlsBar.hidden = false;
      syncPendingRoadUi();
      roadPromptInput.focus();
      return;
    }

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

    const worldRect = getDraggedRect(finished);
    const { width: stageW, height: stageH } = getStageSize();

    if (getActiveFoundingStage() === "need_ruler") {
      showFitWarningAtRegion(
        worldRect,
        "Charter II: Crown your King/Ruler first (click 'Crown Ruler' or select your Castle) so your Main Building begins producing resources.",
      );
      return;
    }

    if (!isRectInsideActiveBoundary(worldRect, stageW, stageH)) {
      showFitWarningAtRegion(
        worldRect,
        `Outside your ${getWorldStageLabel(realmState.worldStage)} boundary. Draw within the four-sided ink marks or upgrade at your Main Town.`,
      );
      return;
    }

    const dragZoomTier = getMapZoomTier(camera.zoom, realmState.worldStage);

    // Wilderness placement guardrail: outside town borders, only Nature features (and World Landmarks at World zoom) are allowed.
    if (isWildernessUnlocked(realmState.worldStage)) {
      const normRect = {
        minX: worldRect.left / Math.max(1, stageW),
        maxX: (worldRect.left + worldRect.width) / Math.max(1, stageW),
        minY: worldRect.top / Math.max(1, stageH),
        maxY: (worldRect.top + worldRect.height) / Math.max(1, stageH),
        width: worldRect.width / Math.max(1, stageW),
        height: worldRect.height / Math.max(1, stageH),
      };
      const centerX = (normRect.minX + normRect.maxX) * 0.5;
      const centerY = (normRect.minY + normRect.maxY) * 0.5;
      const insideTown =
        isRectFullyInsideAnyTown(normRect, realmState.towns) ??
        findTownContainingPoint(centerX, centerY, realmState.towns);
      const allowLandmarkAtWorld =
        dragZoomTier === "world" && activePenMode === "landmark";
      if (!insideTown && activePenMode !== "nature" && !allowLandmarkAtWorld) {
        showFitWarningAtRegion(
          worldRect,
          "Wilderness outside town borders only accepts Nature features, Roads, or founding a new Town. Switch pen to Nature or draw inside a town.",
        );
        return;
      }
    }

    const fit = validateRegionAtCurrentZoom(worldRect, dragZoomTier, camera.zoom);

    if (!fit.valid) {
      showFitWarningAtRegion(worldRect, fit.message);
      return;
    }

    openRegionPrompt(worldRect, "structure");
  };

  // --- Hold-Right-Click Smooth Camera Panning & Scroll-Wheel Camera Zoom ---
  const isCameraBlockedTarget = (target: EventTarget | null): boolean => {
    if (!(target instanceof HTMLElement)) {
      return false;
    }
    return Boolean(
      target.closest(
        "#dev-api-panel, #dev-api-toggle, .parchment-npc-sheet, .parchment-catalog-sheet, .parchment-tool-dock, .parchment-pen-submenu, .parchment-region-controls, .parchment-region-mode-ring, .parchment-road-controls, .parchment-realm-dock, .parchment-realm-confirm-card, .parchment-confirm-card, .parchment-resource-hud, .parchment-quest-list, .hud-corner, input, textarea, select",
      ),
    );
  };

  const onStagePointerDownCamera = (event: PointerEvent): void => {
    if (event.button !== 2) {
      return;
    }
    if (isCameraBlockedTarget(event.target)) {
      return;
    }
    event.preventDefault();
    if (penSubmenuOpen) {
      setPenSubmenuOpen(false);
    }
    suppressNextContextMenu = true;
    cameraPanState = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      originCamera: { ...camera },
      moved: false,
    };
    stage.dataset["panning"] = "true";
  };

  const onWindowPointerMoveCamera = (event: PointerEvent): void => {
    if (!cameraPanState || cameraPanState.pointerId !== event.pointerId) {
      return;
    }
    const dx = event.clientX - cameraPanState.startClientX;
    const dy = event.clientY - cameraPanState.startClientY;
    const distPx = Math.hypot(dx, dy);
    if (!cameraPanState.moved && distPx >= 2) {
      cameraPanState.moved = true;
    }
    if (!questPanDone && distPx >= 24) {
      questPanDone = true;
      syncFoundingBanner();
    }
    const { width: stageW, height: stageH } = getStageSize();
    const panned = panCameraByScreenDelta(
      cameraPanState.originCamera,
      dx,
      dy,
      stageW,
      stageH,
      targetBoundary,
      getActiveOuterMargin(),
    );
    camera = panned;
    targetCamera = { ...panned };
    scheduleCameraPanApply();
  };

  const endCameraPan = (event: PointerEvent): void => {
    if (!cameraPanState || cameraPanState.pointerId !== event.pointerId) {
      return;
    }
    cameraPanState = undefined;
    delete stage.dataset["panning"];
    const { width: stageW, height: stageH } = getStageSize();
    applyCameraAndOverlays(stageW, stageH, { isInteractiveMotion: false });
  };

  const onStageContextMenu = (event: MouseEvent): void => {
    if (isEditableTarget(event.target)) {
      return;
    }
    if (
      event.target instanceof HTMLElement &&
      event.target.closest("#dev-api-panel")
    ) {
      return;
    }
    if (suppressNextContextMenu || !isCameraBlockedTarget(event.target)) {
      event.preventDefault();
      suppressNextContextMenu = false;
    }
  };

  const onStageWheelZoom = (event: WheelEvent): void => {
    if (isCameraBlockedTarget(event.target)) {
      return;
    }
    if (!Number.isFinite(event.deltaY) || event.deltaY === 0) {
      return;
    }
    if (penSubmenuOpen) {
      setPenSubmenuOpen(false);
    }
    event.preventDefault();
    const { width: stageW, height: stageH } = getStageSize();
    const cursorX = clamp(event.clientX - cachedStageLeft, 0, stageW);
    const cursorY = clamp(event.clientY - cachedStageTop, 0, stageH);
    const clampedDelta = clamp(event.deltaY, -180, 180);
    const zoomFactor = Math.exp(-clampedDelta * 0.0016);
    targetCamera = zoomCameraAtScreenPoint(
      targetCamera,
      zoomFactor,
      cursorX,
      cursorY,
      stageW,
      stageH,
      targetBoundary,
      getActiveOuterMargin(),
    );
    ensureCameraLoopRunning();
    scheduleZoomedRasterRefresh();
    if (!questZoomDone) {
      questZoomDone = true;
      syncFoundingBanner();
    }
  };

  stage.addEventListener("pointerdown", onStagePointerDownCamera);
  window.addEventListener("pointermove", onWindowPointerMoveCamera);
  window.addEventListener("pointerup", endCameraPan);
  window.addEventListener("pointercancel", endCameraPan);
  stage.addEventListener("contextmenu", onStageContextMenu);
  stage.addEventListener("wheel", onStageWheelZoom, { passive: false });

  const onArtLayerPointerLeave = (): void => {
    if (townHoverPreview && !pendingTownFound) {
      townHoverPreview = undefined;
      renderTownsLayer();
    }
  };
  artLayer.addEventListener("pointerdown", onArtLayerPointerDown);
  artLayer.addEventListener("pointermove", onArtLayerPointerMove);
  artLayer.addEventListener("pointerup", endRegionDrag);
  artLayer.addEventListener("pointercancel", endRegionDrag);
  artLayer.addEventListener("pointerleave", onArtLayerPointerLeave);

  // Keyboard shortcuts for tools, preview confirm/cancel, selection & dismiss (strictly preserving F fullscreen & inputs).
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape") {
      const devPanel = document.getElementById("dev-api-panel");
      if (devPanel && devPanel.hidden !== true) {
        return;
      }
      if (!itemRenameUi.form.hidden) {
        event.preventDefault();
        itemRenameUi.form.hidden = true;
        updateSelectionOverlay();
        return;
      }
      if (!townRenameUi.form.hidden) {
        event.preventDefault();
        townRenameUi.form.hidden = true;
        return;
      }
      if (!deleteConfirmOverlay.hidden) {
        event.preventDefault();
        closeDeleteConfirm();
        return;
      }
      if (!continentRenameUi.form.hidden) {
        event.preventDefault();
        continentRenameUi.form.hidden = true;
        return;
      }
      if (penSubmenuOpen) {
        event.preventDefault();
        setPenSubmenuOpen(false);
        return;
      }
      if (pendingTownFound) {
        event.preventDefault();
        dismissPendingTownFound();
        return;
      }
      if (pendingContinent) {
        event.preventDefault();
        dismissPendingContinent();
        return;
      }
      if (pendingRoad && !pendingRoad.generating) {
        event.preventDefault();
        dismissPendingRoad();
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
      if (buildingInspectOpenItemId) {
        event.preventDefault();
        buildingInspectOpenItemId = null;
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
      if (adjustingTownId) {
        event.preventDefault();
        adjustingTownId = null;
        renderTownsLayer();
        updateRealmSelectionOverlays();
        return;
      }
      if (adjustingContinentId) {
        event.preventDefault();
        adjustingContinentId = null;
        renderContinentsLayer();
        updateRealmSelectionOverlays();
        return;
      }
      if (adjustingItemId) {
        event.preventDefault();
        adjustingItemId = null;
        layout();
        updateSelectionOverlay();
        return;
      }
      if (selectedId) {
        event.preventDefault();
        selectItem(null);
        return;
      }
      if (selectedTownId) {
        event.preventDefault();
        selectTown(null);
        return;
      }
      if (selectedContinentId) {
        event.preventDefault();
        selectContinent(null);
        return;
      }
      if (selectedRoadId) {
        event.preventDefault();
        selectRoad(null);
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
    const questStage = getActiveFoundingStage();
    if (isCameraTutorialActive()) {
      return;
    }
    if (event.code === "Space" || event.key === " ") {
      if (!deleteConfirmOverlay.hidden || isCameraTutorialActive() || globalLoopGroup.hidden) {
        return;
      }
      event.preventDefault();
      toggleAllNpcLoops();
      return;
    }

    if (lowerKey === "1" || lowerKey === "v") {
      if (questStage === "need_main_building") return;
      event.preventDefault();
      setTool("select");
      return;
    }
    if (lowerKey === "2" || lowerKey === "b") {
      if (questStage === "need_ruler") return;
      event.preventDefault();
      setTool("draw");
      return;
    }
    if (lowerKey === "3" || lowerKey === "e") {
      if (questStage !== "founded") return;
      event.preventDefault();
      setTool("erase");
      return;
    }
    if (lowerKey === "4" || lowerKey === "n") {
      if (questStage === "need_main_building") return;
      event.preventDefault();
      openNpcCreationRegion();
      return;
    }

    if (!selectedId) {
      if (selectedTownId) {
        const selTown = realmState.towns.find((t) => t.id === selectedTownId);
        if (selTown && (event.key === "Delete" || event.key === "Backspace")) {
          event.preventDefault();
          confirmEraseTown(selTown);
          return;
        }
        if (selTown && adjustingTownId === selTown.id) {
          const nudgeTown = event.shiftKey ? 0.08 : 0.025;
          let dx = 0;
          let dy = 0;
          if (event.key === "ArrowLeft") dx = -nudgeTown;
          else if (event.key === "ArrowRight") dx = nudgeTown;
          else if (event.key === "ArrowUp") dy = -nudgeTown;
          else if (event.key === "ArrowDown") dy = nudgeTown;
          if (dx !== 0 || dy !== 0) {
            event.preventDefault();
            const bounds = getTownBounds(selTown);
            const tItems = Array.from(items.values())
              .filter((it) => isPointInsideRect(it.centerX, it.centerY, bounds))
              .map((it) => it.id);
            const tRoads = Array.from(roads.values())
              .filter((r) => r.points.every((pt) => isPointInsideRect(pt.x, pt.y, bounds)))
              .map((r) => r.id);
            if (applyTownMoveDelta(selTown, dx, dy, tItems, tRoads)) {
              invalidateLandmarksCache();
              retargetAllNpcRuntimes();
              syncHousingCounterHud();
              emitChange();
            }
          }
          return;
        }
      }
      if (selectedContinentId) {
        const selCont = realmState.continents.find((c) => c.id === selectedContinentId);
        if (selCont && (event.key === "Delete" || event.key === "Backspace")) {
          event.preventDefault();
          confirmEraseContinent(selCont);
          return;
        }
        if (selCont && adjustingContinentId === selCont.id) {
          const nudgeCont = event.shiftKey ? 0.16 : 0.05;
          let dx = 0;
          let dy = 0;
          if (event.key === "ArrowLeft") dx = -nudgeCont;
          else if (event.key === "ArrowRight") dx = nudgeCont;
          else if (event.key === "ArrowUp") dy = -nudgeCont;
          else if (event.key === "ArrowDown") dy = nudgeCont;
          if (dx !== 0 || dy !== 0) {
            event.preventDefault();
            const captured = collectAllContentsForContinentMove(selCont);
            if (
              applyContinentMoveDelta(
                selCont,
                dx,
                dy,
                captured.townIds,
                captured.itemIds,
                captured.roadIds,
                captured.outsideTownIds,
              )
            ) {
              invalidateLandmarksCache();
              retargetAllNpcRuntimes();
              syncHousingCounterHud();
              const { width: stageW, height: stageH } = getStageSize();
              applyCameraAndOverlays(stageW, stageH);
              emitChange();
            }
          }
          return;
        }
      }
      if (selectedRoadId) {
        const selRoad = roads.get(selectedRoadId);
        if (!selRoad) {
          return;
        }
        if (event.key === "Delete" || event.key === "Backspace") {
          event.preventDefault();
          confirmEraseRoad(selRoad.id);
          return;
        }
        const nudgeRoad = event.shiftKey ? 0.03 : 0.01;
        let dx = 0;
        let dy = 0;
        if (event.key === "ArrowLeft") dx = -nudgeRoad;
        else if (event.key === "ArrowRight") dx = nudgeRoad;
        else if (event.key === "ArrowUp") dy = -nudgeRoad;
        else if (event.key === "ArrowDown") dy = nudgeRoad;
        if (dx !== 0 || dy !== 0) {
          event.preventDefault();
          selRoad.points = translateRoadPointsClamped(selRoad.points, dx, dy);
          renderRoadsLayer();
          updateSelectedRoadOverlay();
          retargetAllNpcRuntimes();
          emitChange();
        }
      }
      return;
    }

    const item = items.get(selectedId);
    if (!item) {
      return;
    }

    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      confirmEraseItem(item.id);
      return;
    }

    // Only allow placement/scale adjustments via keyboard when "Adjust placement" is active!
    if (adjustingItemId !== item.id) {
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
    const { width: nudgeW, height: nudgeH } = getStageSize();
    const nudgeOwnerTown = getOwningTownForItem(item);
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      const clamped = clampItemCenterToActiveBoundary(
        {
          role: item.role,
          centerX: item.centerX - nudgeStep,
          centerY: item.centerY,
          scale: item.scale,
          aspectRatio: item.sanitized.aspectRatio,
          regionBounds: item.regionBounds,
        },
        nudgeW,
        nudgeH,
        nudgeOwnerTown,
      );
      item.centerX = clamped.x;
      layout();
      emitChange();
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      const clamped = clampItemCenterToActiveBoundary(
        {
          role: item.role,
          centerX: item.centerX + nudgeStep,
          centerY: item.centerY,
          scale: item.scale,
          aspectRatio: item.sanitized.aspectRatio,
          regionBounds: item.regionBounds,
        },
        nudgeW,
        nudgeH,
        nudgeOwnerTown,
      );
      item.centerX = clamped.x;
      layout();
      emitChange();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const clamped = clampItemCenterToActiveBoundary(
        {
          role: item.role,
          centerX: item.centerX,
          centerY: item.centerY - nudgeStep,
          scale: item.scale,
          aspectRatio: item.sanitized.aspectRatio,
          regionBounds: item.regionBounds,
        },
        nudgeW,
        nudgeH,
        nudgeOwnerTown,
      );
      item.centerY = clamped.y;
      layout();
      emitChange();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      const clamped = clampItemCenterToActiveBoundary(
        {
          role: item.role,
          centerX: item.centerX,
          centerY: item.centerY + nudgeStep,
          scale: item.scale,
          aspectRatio: item.sanitized.aspectRatio,
          regionBounds: item.regionBounds,
        },
        nudgeW,
        nudgeH,
        nudgeOwnerTown,
      );
      item.centerY = clamped.y;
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
    const scaleTier: MapZoomTier =
      input.scaleTier ??
      (input.role === "npc"
        ? "detail"
        : getMapZoomTier(camera.zoom, realmState.worldStage));
    const subject = (input.subject ?? input.label).trim() || "Structure";
    const label = input.label.trim() || formatStructureLabel(subject, tier);

    const { width: stageW, height: stageH } = getStageSize();
    let centerX: number;
    let centerY: number;
    let regionBounds: { widthRatio: number; heightRatio: number } | undefined;
    let regionAreaRatio = input.regionAreaRatio ?? 0.06;

    if (input.regionRect) {
      const clampedCenter = clampPointToLevelBoundary(
        (input.regionRect.left + input.regionRect.width * 0.5) / Math.max(stageW, 1),
        (input.regionRect.top + input.regionRect.height * 0.5) / Math.max(stageH, 1),
        targetBoundary,
      );
      centerX = clampedCenter.x;
      centerY = clampedCenter.y;
      const widthRatio = Math.max(36, input.regionRect.width) / Math.max(stageW, 1);
      const heightRatio = Math.max(36, input.regionRect.height) / Math.max(stageH, 1);
      regionBounds = { widthRatio, heightRatio };
      if (input.regionAreaRatio === undefined) {
        regionAreaRatio = widthRatio * heightRatio;
      }
    } else if (input.centerX !== undefined && input.centerY !== undefined) {
      const clampedCenter = clampPointToLevelBoundary(
        input.centerX,
        input.centerY,
        targetBoundary,
      );
      centerX = clampedCenter.x;
      centerY = clampedCenter.y;
    } else {
      const defaults = pickOpenCatalogPreviewCenter(input.role);
      centerX = defaults.centerX;
      centerY = defaults.centerY;
    }

    const resolvedScale = clamp(input.scale ?? 1, MIN_SCALE, MAX_SCALE);
    const placedOwnerTown = getOwningTownForItem(
      {
        role: input.role,
        centerX,
        centerY,
        scaleTier,
      },
      centerX,
      centerY,
    );
    const clampedPlacedCenter = clampItemCenterToActiveBoundary(
      {
        role: input.role,
        centerX,
        centerY,
        scale: resolvedScale,
        aspectRatio: sanitized.aspectRatio,
        regionBounds,
      },
      stageW,
      stageH,
      placedOwnerTown,
    );
    centerX = clampedPlacedCenter.x;
    centerY = clampedPlacedCenter.y;

    const isMainBuilding =
      input.role === "structure" && Boolean(input.isMainBuilding);
    const isPlacedOutsideTown =
      input.role === "structure" &&
      !isMainBuilding &&
      realmState.towns.length > 0 &&
      findTownContainingPoint(centerX, centerY, realmState.towns) === undefined;

    const fallbackEcon =
      input.role === "structure" &&
      !isPlacedOutsideTown &&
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
      input.role === "structure" && !isPlacedOutsideTown
        ? (input.housingSlots ?? fallbackEcon?.housingSlots ?? 0)
        : 0;
    const housingCost =
      input.role === "npc" ? (input.housingCost ?? 1) : 0;
    const visitYield =
      input.role === "structure"
        ? isPlacedOutsideTown
          ? { ink: 0, coins: 0, supplies: 0 }
          : (input.visitYield ?? fallbackEcon?.visitYield)
        : undefined;
    const conversion =
      input.role === "structure" && !isPlacedOutsideTown
        ? (input.conversion ?? fallbackEcon?.conversion)
        : undefined;
    const workRoles =
      input.role === "structure" && !isPlacedOutsideTown
        ? (input.workRoles ?? fallbackEcon?.workRoles ?? [])
        : [];
    const supportsRest =
      input.role === "structure" && !isPlacedOutsideTown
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
      input.role === "structure" && !isPlacedOutsideTown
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
            resolveNpcRoadPath,
          )
        : undefined;

    const state: ParchmentItemState = {
      id,
      subject,
      label,
      npcRole: input.npcRole,
      role: input.role,
      scaleLevel,
      scaleTier,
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
      // Generate NPC's reusable Gradium voice pack asynchronously in the background (never blocks NPC spawning!).
      void hydrateNpcVoicePack(state);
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
    syncNpcHungerStates();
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

  const exportSaveSnapshot = (): GameModeSaveSnapshot => {
    const serializedItems: SerializedParchmentItem[] = sortItemsForRender(
      Array.from(items.values()),
    ).map((item) => ({
      id: item.id,
      subject: item.subject,
      label: item.label,
      ...(item.npcRole !== undefined ? { npcRole: item.npcRole } : {}),
      role: item.role,
      scaleLevel: item.scaleLevel,
      scaleTier: item.scaleTier,
      tier: item.tier,
      ...(item.cacheKey !== undefined ? { cacheKey: item.cacheKey } : {}),
      monochromeInk: item.monochromeInk,
      rawSvg: item.rawSvg,
      centerX: item.centerX,
      centerY: item.centerY,
      scale: item.scale,
      ...(item.regionBounds !== undefined
        ? { regionBounds: { ...item.regionBounds } }
        : {}),
      order: item.order,
      cost: { ...item.cost },
      housingSlots: item.housingSlots,
      housingCost: item.housingCost,
      foodUpkeep: item.foodUpkeep,
      isHungry: item.isHungry,
      ...(item.visitYield !== undefined ? { visitYield: { ...item.visitYield } } : {}),
      ...(item.conversion !== undefined
        ? {
            conversion: {
              input: { ...item.conversion.input },
              output: { ...item.conversion.output },
              trigger: item.conversion.trigger,
              description: item.conversion.description,
            },
          }
        : {}),
      workRoles: [...item.workRoles],
      supportsRest: item.supportsRest,
      ...(item.sizeCategory !== undefined ? { sizeCategory: item.sizeCategory } : {}),
      ...(item.recommendedScale !== undefined
        ? { recommendedScale: item.recommendedScale }
        : {}),
      ...(item.anchors !== undefined
        ? { anchors: JSON.parse(JSON.stringify(item.anchors)) as StructureAnchors }
        : {}),
      isMainBuilding: item.isMainBuilding,
      isRuler: item.isRuler,
      creationCategory: item.creationCategory,
      ...(item.drawingPrompt !== undefined ? { drawingPrompt: item.drawingPrompt } : {}),
      concealsInside: item.concealsInside,
      canWork: item.canWork,
      grantsWorkYield: item.grantsWorkYield,
      ...(item.economySummary !== undefined ? { economySummary: item.economySummary } : {}),
      regionAreaRatio: item.regionAreaRatio,
      ...(item.npcRuntime !== undefined
        ? {
            loop: JSON.parse(JSON.stringify(item.npcRuntime.loop)) as CompiledNpcLoop,
            loopInstruction: item.npcRuntime.instruction,
            loopStatus: item.npcRuntime.status,
          }
        : {}),
      ...(item.voiceId !== undefined ? { voiceId: item.voiceId } : {}),
      ...(item.voiceName !== undefined ? { voiceName: item.voiceName } : {}),
      ...(item.voiceLines !== undefined
        ? { voiceLines: { ...item.voiceLines } }
        : {}),
      ...(item.voiceDisabled ? { voiceDisabled: true } : {}),
    }));

    return {
      version: GAME_SAVE_VERSION,
      mode: gameMode,
      savedAt: Date.now(),
      activeScale,
      activeTool,
      activePenMode,
      nextIdCounter,
      nextOrderCounter,
      nextRoadIdCounter,
      progression: {
        resources: { ...progression.resources },
        renown: progression.renown,
        unlockedScales: [...progression.unlockedScales],
        stepsCompleted: progression.stepsCompleted,
        sandboxMode: progression.sandboxMode,
      },
      realmState: JSON.parse(JSON.stringify(realmState)) as RealmProgressionState,
      camera: { ...camera },
      quests: {
        displayedQuestChapter,
        questPanDone,
        questPanRewardClaimed,
        questZoomDone,
        questZoomRewardClaimed,
        questCastleRewardClaimed,
        questTownNameDone,
        questTownNameRewardClaimed,
        quest2RewardClaimed,
        questInspectDone,
        questPenModesDone,
        questCraftDone,
        quest3RewardClaimed,
        questWildNatureDone,
        questWildRoadDone,
        questWildTownDone,
        questWildRewardClaimed,
        questContinentDone,
        questTableDone,
        questEmpireRewardClaimed,
        lastQuestStage,
      },
      roads: Array.from(roads.values()).map((r) => ({
        ...r,
        points: r.points.map((p) => ({ ...p })),
        cost: { ...r.cost },
      })),
      items: serializedItems,
    };
  };

  flushSaveStateRef = (): void => {
    if (!onSaveStateChange) {
      return;
    }
    try {
      onSaveStateChange(exportSaveSnapshot());
    } catch {
      // ignore save errors
    }
  };

  const restoreFromSave = (saved: GameModeSaveSnapshot): void => {
    progression.resources = { ...saved.progression.resources };
    progression.renown = saved.progression.renown;
    progression.unlockedScales = [...saved.progression.unlockedScales];
    progression.stepsCompleted = saved.progression.stepsCompleted ?? 0;
    progression.sandboxMode = isSandboxModeStart ? true : Boolean(saved.progression.sandboxMode);

    realmState = JSON.parse(JSON.stringify(saved.realmState)) as RealmProgressionState;
    activeScale = saved.activeScale;
    activeTool = saved.activeTool;
    activePenMode = saved.activePenMode;
    nextIdCounter = Math.max(1, Math.round(saved.nextIdCounter));
    nextOrderCounter = Math.max(1, Math.round(saved.nextOrderCounter));
    nextRoadIdCounter = Math.max(1, Math.round(saved.nextRoadIdCounter));

    const q = saved.quests;
    displayedQuestChapter = isSandboxModeStart ? "hidden" : q.displayedQuestChapter;
    pendingQuestChapter = null;
    questPanDone = isSandboxModeStart ? true : Boolean(q.questPanDone);
    questPanRewardClaimed = isSandboxModeStart ? true : Boolean(q.questPanRewardClaimed);
    questZoomDone = isSandboxModeStart ? true : Boolean(q.questZoomDone);
    questZoomRewardClaimed = isSandboxModeStart ? true : Boolean(q.questZoomRewardClaimed);
    questCastleRewardClaimed = isSandboxModeStart ? true : Boolean(q.questCastleRewardClaimed);
    questTownNameDone = isSandboxModeStart ? true : Boolean(q.questTownNameDone);
    questTownNameRewardClaimed = isSandboxModeStart ? true : Boolean(q.questTownNameRewardClaimed);
    quest2RewardClaimed = isSandboxModeStart ? true : Boolean(q.quest2RewardClaimed);
    questInspectDone = isSandboxModeStart ? true : Boolean(q.questInspectDone);
    questPenModesDone = isSandboxModeStart ? true : Boolean(q.questPenModesDone);
    questCraftDone = isSandboxModeStart ? true : Boolean(q.questCraftDone);
    quest3RewardClaimed = isSandboxModeStart ? true : Boolean(q.quest3RewardClaimed);
    questWildNatureDone = isSandboxModeStart ? true : Boolean(q.questWildNatureDone);
    questWildRoadDone = isSandboxModeStart ? true : Boolean(q.questWildRoadDone);
    questWildTownDone = isSandboxModeStart ? true : Boolean(q.questWildTownDone);
    questWildRewardClaimed = isSandboxModeStart ? true : Boolean(q.questWildRewardClaimed);
    questContinentDone = isSandboxModeStart ? true : Boolean(q.questContinentDone);
    questTableDone = isSandboxModeStart ? true : Boolean(q.questTableDone);
    questEmpireRewardClaimed = isSandboxModeStart ? true : Boolean(q.questEmpireRewardClaimed);
    lastQuestStage = isSandboxModeStart ? "founded" : q.lastQuestStage;

    stage.dataset["worldStage"] = realmState.worldStage;
    stage.dataset["surfaceMode"] = getParchmentSurfaceMode(realmState.worldStage);
    stage.dataset["worldMaxed"] = isWorldSizeMaxed(realmState.worldStage) ? "true" : "false";
    stage.dataset["hasContinents"] = realmState.continents.length > 0 ? "true" : "false";

    const nextBound = getWorldStageBoundary(realmState.worldStage);
    targetBoundary = { ...nextBound };
    renderedBoundary = { ...nextBound };
    camera = clampCameraToBoundary(saved.camera, targetBoundary);
    targetCamera = { ...camera };

    roads.clear();
    for (const savedRoad of saved.roads) {
      roads.set(savedRoad.id, {
        ...savedRoad,
        points: savedRoad.points.map((p) => ({ ...p })),
        cost: { ...savedRoad.cost },
      });
    }
    renderRoadsLayer();
    renderTownsLayer();
    renderContinentsLayer();

    // Restore non-NPCs first so NPCs resolve landmarks and road paths immediately.
    const sortedSaved = [...saved.items].sort((a, b) => {
      const rankA = a.role === "npc" ? 1 : 0;
      const rankB = b.role === "npc" ? 1 : 0;
      return rankA - rankB || a.order - b.order;
    });

    let hasPlayingNpc = false;
    for (const entry of sortedSaved) {
      let sanitized: SanitizedSvg;
      try {
        sanitized = prepareSvgForParchment(entry.rawSvg, {
          monochromeInk: entry.monochromeInk,
          silhouetteCutout: entry.role !== "map",
        });
      } catch {
        continue;
      }

      const element = document.createElement("div");
      element.className = "parchment-item";
      element.dataset["itemId"] = entry.id;
      element.dataset["role"] = entry.role;
      element.setAttribute("role", "button");

      const img = document.createElement("img");
      img.className = "parchment-item-img";
      img.src = sanitized.dataUrl;
      img.alt = entry.label;
      img.draggable = false;
      element.appendChild(img);

      const npcRuntime =
        entry.loop !== undefined
          ? createNpcRuntime(
              JSON.parse(JSON.stringify(entry.loop)) as CompiledNpcLoop,
              entry.loopInstruction?.trim() || entry.loop.summary,
              entry.centerX,
              entry.centerY,
              getLandmarks(),
              entry.loopStatus !== "paused",
              resolveNpcRoadPath,
            )
          : undefined;
      if (npcRuntime && entry.loopStatus === "paused") {
        npcRuntime.status = "paused";
      }
      if (npcRuntime?.status === "playing") {
        hasPlayingNpc = true;
      }

      const state: ParchmentItemState = {
        id: entry.id,
        subject: entry.subject,
        label: entry.label,
        npcRole: entry.npcRole,
        role: entry.role,
        scaleLevel: entry.scaleLevel,
        scaleTier: entry.scaleTier,
        tier: entry.tier,
        cacheKey: entry.cacheKey,
        monochromeInk: entry.monochromeInk,
        rawSvg: entry.rawSvg,
        sanitized,
        centerX: entry.centerX,
        centerY: entry.centerY,
        scale: clamp(entry.scale, MIN_SCALE, MAX_SCALE),
        regionBounds: entry.regionBounds ? { ...entry.regionBounds } : undefined,
        order: entry.order,
        cost: { ...entry.cost },
        housingSlots: entry.housingSlots,
        housingCost: entry.housingCost,
        foodUpkeep: entry.foodUpkeep,
        isHungry: Boolean(entry.isHungry),
        visitYield: entry.visitYield ? { ...entry.visitYield } : undefined,
        conversion: entry.conversion
          ? {
              input: { ...entry.conversion.input },
              output: { ...entry.conversion.output },
              trigger: entry.conversion.trigger,
              description: entry.conversion.description,
            }
          : undefined,
        workRoles: [...entry.workRoles],
        supportsRest: entry.supportsRest,
        sizeCategory: entry.sizeCategory,
        recommendedScale: entry.recommendedScale,
        anchors: entry.anchors
          ? (JSON.parse(JSON.stringify(entry.anchors)) as StructureAnchors)
          : undefined,
        isMainBuilding: Boolean(entry.isMainBuilding),
        isRuler: Boolean(entry.isRuler),
        creationCategory: entry.creationCategory,
        drawingPrompt: entry.drawingPrompt,
        concealsInside: entry.concealsInside,
        canWork: entry.canWork,
        grantsWorkYield: entry.grantsWorkYield,
        insideStructureId: undefined,
        economySummary: entry.economySummary,
        regionAreaRatio: entry.regionAreaRatio,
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
        ...(entry.voiceId !== undefined ? { voiceId: entry.voiceId } : {}),
        ...(entry.voiceName !== undefined ? { voiceName: entry.voiceName } : {}),
        ...(entry.voiceLines !== undefined
          ? { voiceLines: { ...entry.voiceLines } }
          : {}),
        ...(entry.voiceDisabled ? { voiceDisabled: true } : {}),
      };
      element.setAttribute("aria-label", `${roleBadgeText(state)}: ${entry.label}`);
      items.set(entry.id, state);
      invalidateLandmarksCache();
      attachItemPointerHandlers(element, entry.id);
    }

    syncDomOrder();
    retargetAllNpcRuntimes();
    for (const item of items.values()) {
      if (item.role === "npc") {
        syncNpcInteriorState(item);
        evaluateFitForNpc(item);
        if (!item.voiceLines && !item.voiceDisabled) {
          void hydrateNpcVoicePack(item);
        }
      }
    }
    syncNpcHungerStates();
    syncToolUi();
    syncScaleUi();
    syncFoundingBanner();
    syncMainCastlePassiveTimer();
    syncGlobalLoopHud();
    emitProgressionChange();
    layout();
    if (hasPlayingNpc) {
      ensureAnimationLoopRunning();
    }
    showStatusMessage(
      `Restored saved ${gameMode === "quick-demo" ? "Quick Demo" : gameMode === "sandbox" ? "Sandbox" : "Campaign"} progress.`,
      "info",
      3200,
    );
  };

  if (initialSave && initialSave.mode === gameMode) {
    restoreFromSave(initialSave);
  }
  isInitializingLayer = false;

  const destroy = (): void => {
    if (saveDebounceTimer !== undefined) {
      window.clearTimeout(saveDebounceTimer);
      saveDebounceTimer = undefined;
    }
    if (animationFrameId !== undefined) {
      window.cancelAnimationFrame(animationFrameId);
      animationFrameId = undefined;
    }
    if (cameraRafId !== undefined) {
      window.cancelAnimationFrame(cameraRafId);
      cameraRafId = undefined;
    }
    if (panSyncRafId !== undefined) {
      window.cancelAnimationFrame(panSyncRafId);
      panSyncRafId = undefined;
    }
    if (continentTraceRafId !== undefined) {
      window.cancelAnimationFrame(continentTraceRafId);
      continentTraceRafId = undefined;
    }
    if (castlePassiveTimerId !== undefined) {
      window.clearInterval(castlePassiveTimerId);
      castlePassiveTimerId = undefined;
    }
    if (roadTraceState?.pauseTimer !== undefined) {
      window.clearTimeout(roadTraceState.pauseTimer);
    }
    window.clearTimeout(questDismissTimer);
    window.clearTimeout(questFadeSwapTimer);
    window.clearTimeout(zoomRasterTimer);
    window.clearTimeout(statusResetTimer);
    window.clearTimeout(invalidMarqueeTimer);
    clearLocateBeacon();
    abortActiveGeneration();
    spatialVoiceEngine.destroy();
    window.removeEventListener("pointerdown", onFirstGestureUnlockAudio);
    window.removeEventListener("keydown", onFirstGestureUnlockAudio);
    activeInkPen.destroy();
    discardPendingPreview(true);
    unsubscribeCatalog();
    catalogThumbUrlCache.clear();
    sketchPad?.destroy();
    roadSketchPad?.destroy();
    svgRasterCache.dispose();
    listeners.clear();
    progressionListeners.clear();
    artLayer.removeEventListener("pointerdown", onArtLayerPointerDown);
    artLayer.removeEventListener("pointermove", onArtLayerPointerMove);
    artLayer.removeEventListener("pointerleave", onArtLayerPointerLeave);
    artLayer.removeEventListener("pointerup", endRegionDrag);
    artLayer.removeEventListener("pointercancel", endRegionDrag);
    stage.removeEventListener("pointerdown", onStagePointerDownCamera);
    window.removeEventListener("pointermove", onWindowPointerMoveRealmDrag);
    window.removeEventListener("pointerup", endRealmMoveDrag);
    window.removeEventListener("pointercancel", endRealmMoveDrag);
    window.removeEventListener("pointermove", onWindowPointerMoveCamera);
    window.removeEventListener("pointerup", endCameraPan);
    window.removeEventListener("pointercancel", endCameraPan);
    window.removeEventListener("pointermove", onWindowPointerMoveRoadDrag);
    window.removeEventListener("pointerup", endRoadDrag);
    window.removeEventListener("pointercancel", endRoadDrag);
    stage.removeEventListener("contextmenu", onStageContextMenu);
    stage.removeEventListener("wheel", onStageWheelZoom);
    window.removeEventListener("keydown", onKeyDown);
    delete stage.dataset["panning"];
    delete stage.dataset["draggingRoad"];
    delete stage.dataset["gameMode"];
    delete stage.dataset["worldStage"];
    delete stage.dataset["surfaceMode"];
    delete stage.dataset["worldMaxed"];
    delete stage.dataset["hasContinents"];
    delete stage.dataset["tool"];
    delete stage.dataset["penMode"];
    delete stage.dataset["penBusy"];
    delete stage.dataset["penPhase"];
    artLayer.remove();
    selectionLayer.remove();
    resourceHud.remove();
    questPanel.remove();
    dockHost.remove();
    npcInspector.remove();
    castleSheet.remove();
    buildingInspector.remove();
    catalogSheet.remove();
    cornerActions.remove();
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
    getPenMode: () => activePenMode,
    setPenMode,
    getRoads: () => Array.from(roads.values()),
    removeRoad,
    getCamera: () => ({ ...camera }),
    setCamera,
    getLevelBoundary: () => ({ ...targetBoundary }),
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
    exportSaveSnapshot,
    layout,
    subscribe,
    destroy,
  };
}
