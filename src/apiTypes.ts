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
  canWork?: boolean;
  grantsWorkYield?: boolean;
  steps: NpcLoopStep[];
  reactions: NpcLoopReaction[];
  drawingPromptSuggestion: string;
}

export interface EconomyResourceBundle {
  ink: number;
  coins: number;
  supplies: number;
}

export type StructureSizeCategory = "small" | "medium" | "large" | "grand";

export type RegionCreationCategory =
  | "structure"
  | "nature"
  | "landmark"
  | "creative";

export interface NormalizedPoint {
  x: number;
  y: number;
}

export interface StructureAnchors {
  door?: NormalizedPoint;
  workSpot?: NormalizedPoint;
  restSpot?: NormalizedPoint;
}

export interface StructureConversionSpec {
  input: EconomyResourceBundle;
  output: EconomyResourceBundle;
  trigger: "patron" | "worker" | "any";
  description: string;
}

export interface StructureEconomySpec {
  cost: EconomyResourceBundle;
  housingSlots: number;
  visitYield: EconomyResourceBundle;
  conversion?: StructureConversionSpec;
  workRoles?: string[];
  supportsRest?: boolean;
  sizeCategory: StructureSizeCategory;
  recommendedScale?: number;
  anchors?: StructureAnchors;
  themeAllowed?: boolean;
  themeWarning?: string;
  isMainBuilding?: boolean;
  category?: RegionCreationCategory;
  catalogCategory?: string;
  concealsInside: boolean;
  inferredSubject?: string;
  drawingPrompt?: string;
  summary: string;
}

export interface NpcStepFitVerdict {
  order: number;
  structureId?: string;
  fitsWork: boolean;
  reason?: string;
}

export interface NpcFitStructureInput {
  id: string;
  label: string;
  subject: string;
  housingSlots: number;
  concealsInside: boolean;
  supportsRest: boolean;
  hasWorkYield: boolean;
  hasPatronConversion: boolean;
  hasWorkerConversion: boolean;
  workRoles?: string[];
  summary?: string;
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

export interface DraftedNpcSpec {
  npcName: string;
  role: string;
  appearance: string;
  cost: EconomyResourceBundle;
  housingCost: number;
  foodUpkeep: number;
  canWork: boolean;
  grantsWorkYield: boolean;
  catalogCategory?: string;
  recommendedScale?: number;
  themeAllowed?: boolean;
  themeWarning?: string;
  isRuler?: boolean;
  loop: CompiledNpcLoop;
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
