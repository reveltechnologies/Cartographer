export type ApiProvider = "espresso" | "gemini" | "gradium" | "server";

export interface ApiErrorPayload {
  status: number;
  code: string;
  message: string;
  provider: ApiProvider;
  retryable: boolean;
  retryAfterSeconds?: number;
  param?: string;
}

export type ApiResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ApiErrorPayload };

export type DrawingKind = "auto" | "map" | "npc" | "drawing" | "diagram" | "chart";

export interface EspressoDrawRequest {
  prompt?: string;
  referenceImage?: string;
  kind?: DrawingKind;
  labels?: boolean;
  language?: string;
  photo?: boolean;
  bypassCache?: boolean;
}

export interface EspressoGeneratedPhoto {
  format: string;
  width: number;
  height: number;
  b64Json: string;
}

export interface EspressoDrawResult {
  svg: string;
  prompt: string;
  resolvedPrompt: string;
  kind: DrawingKind;
  cacheKey: string;
  cached: boolean;
  cacheLayer: "memory" | "disk" | "none";
  model: string;
  createdAt: string;
  photo?: EspressoGeneratedPhoto;
}

export type NpcActionType =
  | "move_to"
  | "patrol"
  | "gather"
  | "craft"
  | "trade"
  | "interact"
  | "guard"
  | "wait"
  | "rest"
  | "custom";

export interface NpcLoopStep {
  id: string;
  order: number;
  action: NpcActionType;
  target: string;
  summary: string;
  durationTicks: number;
  condition?: string;
  onInterrupt?: string;
  entersInterior?: boolean;
  workFit?: boolean;
  workFitReason?: string;
  /** Optional custom spoken voice line synthesized by Gradium when performing this action step. */
  voiceLine?: string;
}

export interface NpcLoopReaction {
  trigger: string;
  response: string;
  priority: "low" | "normal" | "high";
}

export interface CompiledNpcLoop {
  npcName: string;
  role: string;
  summary: string;
  loopMode: "repeat" | "ping_pong" | "once";
  tickScale: "seconds" | "game_minutes" | "phases";
  steps: NpcLoopStep[];
  reactions: NpcLoopReaction[];
  drawingPromptSuggestion: string;
  canWork?: boolean;
  grantsWorkYield?: boolean;
}

export interface CompileNpcLoopRequest {
  instruction: string;
  npcName?: string;
  role?: string;
  mapContext?: string;
}

export interface CompileNpcLoopResult {
  loop: CompiledNpcLoop;
  model: string;
  compiledAt: string;
}

export interface EconomyResourceBundle {
  ink: number;
  coins: number;
  supplies: number;
}

export type StructureSizeCategory = "small" | "medium" | "large" | "grand";

export type RegionCreationCategory =
  | "nature"
  | "structure"
  | "landmark"
  | "creative";

export interface StructureConversionSpec {
  input: EconomyResourceBundle;
  output: EconomyResourceBundle;
  trigger: "patron" | "worker" | "any";
  description: string;
}

export interface NormalizedPoint {
  /** Normalized X coordinate within the rendered artwork box (0 = left, 0.5 = center, 1 = right). */
  x: number;
  /** Normalized Y coordinate within the rendered artwork box (0 = top, 0.5 = middle, 1 = bottom). */
  y: number;
}

export interface StructureAnchors {
  /** Primary entrance / doorway coordinate where NPCs walk to enter or visit. */
  door?: NormalizedPoint;
  /** Optional exterior work/interaction spot (e.g. forge yard, well rim, stall counter). */
  workSpot?: NormalizedPoint;
  /** Optional exterior resting/porch/garden spot. */
  restSpot?: NormalizedPoint;
}

export interface StructureEconomySpec {
  cost: EconomyResourceBundle;
  housingSlots: number;
  visitYield: EconomyResourceBundle;
  conversion?: StructureConversionSpec;
  workRoles?: string[];
  supportsRest?: boolean;
  sizeCategory: StructureSizeCategory;
  /** Gemini-decided common-sense relative map scale multiplier (e.g. 0.55 prop, 1.0 cottage, 1.8 giant/castle). */
  recommendedScale?: number;
  /** Gemini-defined positional anchors (door, workSpot, restSpot) in normalized [0..1] box coordinates. */
  anchors?: StructureAnchors;
  /** True when the request fits Cartographer's medieval + balanced fantasy/tinkerer theme. */
  themeAllowed?: boolean;
  /** Clear warning/rejection message when themeAllowed is false. */
  themeWarning?: string;
  /** True when this structure is the founding Main Building (>= +1 to all core resources). */
  isMainBuilding?: boolean;
  concealsInside: boolean;
  summary: string;
  category?: RegionCreationCategory;
  catalogCategory?: string;
  inferredSubject?: string;
  drawingPrompt?: string;
}

export interface EvaluateStructureRequest {
  subject?: string;
  referenceImage?: string;
  scale: "town" | "city" | "district" | "region" | "continent";
  tier?: number;
  regionAreaRatio: number;
  widthPx?: number;
  heightPx?: number;
  existingLandmarks?: string;
  existingCategories?: string[];
  isMainBuilding?: boolean;
  placementZone?: "town" | "wilderness" | "sea";
}

export interface EvaluateStructureResult {
  evaluation: StructureEconomySpec;
  model: string;
  evaluatedAt: string;
}

export interface EvaluateStructureRedrawRequest {
  previousSubject: string;
  previousSummary?: string;
  previousCost: EconomyResourceBundle;
  previousHousingSlots: number;
  previousVisitYield?: EconomyResourceBundle;
  previousConversion?: StructureConversionSpec;
  previousReferenceImage?: string;
  editText?: string;
  revisedReferenceImage?: string;
  scale: "town" | "city" | "district" | "region" | "continent";
  regionAreaRatio: number;
  widthPx?: number;
  heightPx?: number;
  existingLandmarks?: string;
  existingCategories?: string[];
}

export interface EvaluateStructureRedrawResult {
  evaluation: StructureEconomySpec;
  deltaCost: EconomyResourceBundle;
  changeSummary: string;
  model: string;
  evaluatedAt: string;
}

export interface DraftNpcRequest {
  prompt?: string;
  referenceImage?: string;
  scale?: "town" | "city" | "district" | "region" | "continent";
  mapContext?: string;
  existingCategories?: string[];
  isRuler?: boolean;
  mainBuildingName?: string;
}

export interface DraftedNpcSpec {
  npcName: string;
  role: string;
  appearance: string;
  cost: EconomyResourceBundle;
  housingCost: number;
  foodUpkeep: number;
  canWork: boolean;
  grantsWorkYield: boolean;
  /** Gemini-decided common-sense relative NPC size multiplier (e.g. 0.42 tiny fairy, 0.72 human, 1.7 giant). */
  recommendedScale?: number;
  /** True when the request fits Cartographer's medieval + balanced fantasy/tinkerer theme. */
  themeAllowed?: boolean;
  /** Clear warning/rejection message when themeAllowed is false. */
  themeWarning?: string;
  /** True when this NPC is the founding King/Ruler of the realm. */
  isRuler?: boolean;
  catalogCategory?: string;
  loop: CompiledNpcLoop;
}

export interface DraftNpcResult {
  draft: DraftedNpcSpec;
  model: string;
  draftedAt: string;
}

export interface LocateStructureAnchorsRequest {
  subject: string;
  summary?: string;
  concealsInside: boolean;
  imageDataUrl: string;
}

export interface LocateStructureAnchorsResult {
  anchors: StructureAnchors;
  model: string;
  locatedAt: string;
}

export interface NpcFitStructureInput {
  id: string;
  label: string;
  subject: string;
  summary?: string;
  housingSlots: number;
  concealsInside: boolean;
  supportsRest?: boolean;
  hasWorkYield: boolean;
  hasPatronConversion: boolean;
  hasWorkerConversion: boolean;
  workRoles?: string[];
}

export interface EvaluateNpcFitRequest {
  npcName: string;
  role: string;
  canWork: boolean;
  steps: ReadonlyArray<{
    order: number;
    action: NpcActionType;
    target: string;
    summary: string;
  }>;
  structures: ReadonlyArray<NpcFitStructureInput>;
}

export interface NpcStepFitVerdict {
  order: number;
  structureId?: string;
  fitsWork: boolean;
  reason?: string;
}

export interface EvaluateNpcFitResult {
  workableStructureIds: string[];
  canWorkNow: boolean;
  workIssue?: string;
  canRestNow: boolean;
  restIssue?: string;
  stepVerdicts: NpcStepFitVerdict[];
  model: string;
  evaluatedAt: string;
}

export interface CategorizeBlueprintRequest {
  kind: "structure" | "npc";
  label: string;
  subject?: string;
  npcRole?: string;
  summary?: string;
  scale?: "town" | "city" | "district" | "region" | "continent";
  existingCategories?: string[];
}

export interface CategorizeBlueprintResult {
  category: string;
  source: "gemini" | "fallback";
  model: string;
  categorizedAt: string;
}

export interface NormalizeNpcStepRequest {
  npcName: string;
  role: string;
  stepIndex: number;
  currentStep?: NpcLoopStep;
  editText?: string;
  presetAction?: NpcActionType;
  presetTarget?: string;
  mapContext?: string;
}

export interface NormalizeNpcStepResult {
  step: NpcLoopStep;
  model: string;
  normalizedAt: string;
}

export interface SvgCacheStats {
  memoryEntries: number;
  diskEntries: number;
  cacheDir: string;
}

export interface AudioCacheStats {
  memoryEntries: number;
  diskEntries: number;
  cacheDir: string;
}

export interface GradiumVoiceOption {
  id: string;
  name: string;
  archetype: string;
  gender: "masculine" | "feminine";
  accent: string;
  description: string;
}

export interface GradiumTtsRequest {
  text: string;
  voiceId?: string;
  paddingBonus?: number;
  bypassCache?: boolean;
}

export interface GradiumTtsResult {
  audioDataUrl: string;
  text: string;
  voiceId: string;
  voiceName: string;
  cacheKey: string;
  cached: boolean;
  cacheLayer: "memory" | "disk" | "none";
  byteLength: number;
  createdAt: string;
}

export interface GradiumVoicesResult {
  configured: boolean;
  voices: ReadonlyArray<GradiumVoiceOption>;
}

export interface NpcVoicePackLines {
  greet: string;
  reply: string;
  work: string;
  idle: string;
}

export interface ScriptNpcVoicesRequest {
  npcName: string;
  role: string;
  summary?: string;
  isRuler?: boolean;
  steps?: ReadonlyArray<{
    order: number;
    action: NpcActionType;
    target: string;
    summary: string;
  }>;
}

export interface ScriptNpcVoicesResult {
  voiceId: string;
  voiceName: string;
  lines: NpcVoicePackLines;
  stepLines?: Array<{ order: number; text: string }>;
  source: "gemini" | "fallback";
  model: string;
  scriptedAt: string;
}

export interface ApiStatusResult {
  espressoConfigured: boolean;
  geminiConfigured: boolean;
  gradiumConfigured?: boolean;
  espressoModel: string;
  espressoMaxRetries: 0;
  espressoRateLimitPerSecond: number;
  geminiModel: string;
  httpPort?: number;
  cache: SvgCacheStats;
  audioCache?: AudioCacheStats;
}

export class ApiServiceError extends Error {
  readonly status: number;
  readonly code: string;
  readonly provider: ApiProvider;
  readonly retryable: boolean;
  readonly retryAfterSeconds: number | undefined;
  readonly param: string | undefined;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = "ApiServiceError";
    this.status = payload.status;
    this.code = payload.code;
    this.provider = payload.provider;
    this.retryable = payload.retryable;
    this.retryAfterSeconds = payload.retryAfterSeconds;
    this.param = payload.param;
  }

  toPayload(): ApiErrorPayload {
    const payload: ApiErrorPayload = {
      status: this.status,
      code: this.code,
      message: this.message,
      provider: this.provider,
      retryable: this.retryable,
    };
    if (this.retryAfterSeconds !== undefined) {
      payload.retryAfterSeconds = this.retryAfterSeconds;
    }
    if (this.param !== undefined) {
      payload.param = this.param;
    }
    return payload;
  }
}
