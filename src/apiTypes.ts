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
  prompt: string;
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
