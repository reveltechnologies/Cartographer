export type ApiProvider = "espresso" | "gemini" | "server";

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

export interface StructureEconomySpec {
  cost: EconomyResourceBundle;
  housingSlots: number;
  visitYield: EconomyResourceBundle;
  sizeCategory: StructureSizeCategory;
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
  scale: "town" | "district" | "region" | "continent";
  tier: number;
  regionAreaRatio: number;
  widthPx?: number;
  heightPx?: number;
  existingLandmarks?: string;
  existingCategories?: string[];
}

export interface EvaluateStructureResult {
  evaluation: StructureEconomySpec;
  model: string;
  evaluatedAt: string;
}

export interface DraftNpcRequest {
  prompt?: string;
  referenceImage?: string;
  scale?: "town" | "district" | "region" | "continent";
  mapContext?: string;
  existingCategories?: string[];
}

export interface DraftedNpcSpec {
  npcName: string;
  role: string;
  appearance: string;
  cost: EconomyResourceBundle;
  housingCost: number;
  canWork: boolean;
  grantsWorkYield: boolean;
  catalogCategory?: string;
  loop: CompiledNpcLoop;
}

export interface DraftNpcResult {
  draft: DraftedNpcSpec;
  model: string;
  draftedAt: string;
}

export interface CategorizeBlueprintRequest {
  kind: "structure" | "npc";
  label: string;
  subject?: string;
  npcRole?: string;
  summary?: string;
  scale?: "town" | "district" | "region" | "continent";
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

export interface ApiStatusResult {
  espressoConfigured: boolean;
  geminiConfigured: boolean;
  espressoModel: string;
  espressoMaxRetries: 0;
  espressoRateLimitPerSecond: number;
  geminiModel: string;
  httpPort?: number;
  cache: SvgCacheStats;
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
