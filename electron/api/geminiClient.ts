import {
  DEFAULT_GEMINI_BASE_URL,
  DEFAULT_GEMINI_MODEL,
  redactSecrets,
} from "./env.js";
import {
  ApiServiceError,
  type CompiledNpcLoop,
  type CompileNpcLoopRequest,
  type CompileNpcLoopResult,
  type DraftedNpcSpec,
  type DraftNpcRequest,
  type DraftNpcResult,
  type EconomyResourceBundle,
  type EvaluateStructureRequest,
  type EvaluateStructureResult,
  type NpcActionType,
  type NpcLoopReaction,
  type NpcLoopStep,
  type StructureEconomySpec,
  type StructureSizeCategory,
} from "./types.js";

export const GEMINI_DEFAULT_TIMEOUT_MS = 60_000;
export const GEMINI_MAX_RETRIES = 0 as const;

const VALID_ACTIONS: ReadonlySet<NpcActionType> = new Set([
  "move_to",
  "patrol",
  "gather",
  "craft",
  "trade",
  "interact",
  "guard",
  "wait",
  "rest",
  "custom",
]);

const NPC_LOOP_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    npcName: { type: "STRING" },
    role: { type: "STRING" },
    summary: { type: "STRING" },
    loopMode: {
      type: "STRING",
      enum: ["repeat", "ping_pong", "once"],
    },
    tickScale: {
      type: "STRING",
      enum: ["seconds", "game_minutes", "phases"],
    },
    steps: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          id: { type: "STRING" },
          order: { type: "INTEGER" },
          action: {
            type: "STRING",
            enum: [
              "move_to",
              "patrol",
              "gather",
              "craft",
              "trade",
              "interact",
              "guard",
              "wait",
              "rest",
              "custom",
            ],
          },
          target: { type: "STRING" },
          summary: { type: "STRING" },
          durationTicks: { type: "INTEGER" },
          condition: { type: "STRING" },
          onInterrupt: { type: "STRING" },
        },
        required: ["id", "order", "action", "target", "summary", "durationTicks"],
      },
    },
    reactions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          trigger: { type: "STRING" },
          response: { type: "STRING" },
          priority: {
            type: "STRING",
            enum: ["low", "normal", "high"],
          },
        },
        required: ["trigger", "response", "priority"],
      },
    },
    drawingPromptSuggestion: { type: "STRING" },
  },
  required: [
    "npcName",
    "role",
    "summary",
    "loopMode",
    "tickScale",
    "steps",
    "reactions",
    "drawingPromptSuggestion",
  ],
};

const SYSTEM_INSTRUCTION = [
  "You are the NPC behavior compiler for Cartographer, a living hand-drawn map game.",
  "Convert a player's plain-language NPC routine into a concise, deterministic JSON behavior loop.",
  "Rules:",
  "- Produce 2 to 8 ordered steps that form a coherent loop.",
  "- Use concrete map targets (e.g. 'North Dock', 'Market Square', 'Watchtower').",
  "- durationTicks must be a positive integer (1 to 100).",
  "- Include 1 to 4 reactive rules in reactions (for interruptions like storms, intruders, customers, or low supplies).",
  "- drawingPromptSuggestion must be a short, concrete description of the NPC suitable for a dip-pen black ink line-art illustration (e.g. 'a medieval harbor ferryman holding a brass lantern').",
  "- Return ONLY valid JSON matching the requested schema.",
].join("\n");

const STRUCTURE_EVALUATION_SCHEMA = {
  type: "OBJECT",
  properties: {
    cost: {
      type: "OBJECT",
      properties: {
        ink: { type: "INTEGER" },
        coins: { type: "INTEGER" },
        supplies: { type: "INTEGER" },
      },
      required: ["ink", "coins", "supplies"],
    },
    housingSlots: { type: "INTEGER" },
    visitYield: {
      type: "OBJECT",
      properties: {
        ink: { type: "INTEGER" },
        coins: { type: "INTEGER" },
        supplies: { type: "INTEGER" },
      },
      required: ["ink", "coins", "supplies"],
    },
    sizeCategory: {
      type: "STRING",
      enum: ["small", "medium", "large", "grand"],
    },
    summary: { type: "STRING" },
  },
  required: ["cost", "housingSlots", "visitYield", "sizeCategory", "summary"],
};

const STRUCTURE_EVAL_SYSTEM_INSTRUCTION = [
  "You are the town economy appraiser for Cartographer, a living hand-drawn medieval parchment map game.",
  "Evaluate a newly drawn building or landmark based on its subject, drawn parchment footprint size, tier, and map scale.",
  "Economy guidelines:",
  "- Resources are Ink, Coins, and Supplies. Players start with 60 Ink, 80 Coins, 40 Supplies.",
  "- Larger drawn footprints and higher tiers/scales MUST cost more AND grant better housing/yields than small ones.",
  "- Typical Town T1 small structure cost: ink 8-14, coins 8-16, supplies 0-8. Large Town T1 structure (e.g. large tavern/guildhall): ink 16-28, coins 20-38, supplies 8-16.",
  "- housingSlots (integer 0 to 8): lodging/dwelling/workshop buildings grant housing slots proportional to size & tier (e.g. small cottage/workshop: 1-2, medium tavern/inn/house: 2-3, large tavern/inn/manor: 3-5). Non-habitable landmarks like a stone well, cobblestone lane, road, bridge, gate, or statue grant 0 housing slots.",
  "- visitYield (ink 0-18, coins 0-28, supplies 0-22): resources produced each time an NPC visits or works at this structure. Match the building's trade (e.g. tavern yields coins + ink; blacksmith/bakery/mill yields supplies + coins; market yields coins + supplies; library/chapel yields ink + coins) and scale up with footprint size and tier.",
  "- summary: a concise 1-sentence appraisal (max 90 chars).",
  "- Return ONLY valid JSON matching the requested schema.",
].join("\n");

const NPC_DRAFT_SCHEMA = {
  type: "OBJECT",
  properties: {
    npcName: { type: "STRING" },
    role: { type: "STRING" },
    appearance: { type: "STRING" },
    cost: {
      type: "OBJECT",
      properties: {
        ink: { type: "INTEGER" },
        coins: { type: "INTEGER" },
        supplies: { type: "INTEGER" },
      },
      required: ["ink", "coins", "supplies"],
    },
    housingCost: { type: "INTEGER" },
    summary: { type: "STRING" },
    loopMode: {
      type: "STRING",
      enum: ["repeat", "ping_pong", "once"],
    },
    tickScale: {
      type: "STRING",
      enum: ["seconds", "game_minutes", "phases"],
    },
    steps: NPC_LOOP_RESPONSE_SCHEMA.properties.steps,
    reactions: NPC_LOOP_RESPONSE_SCHEMA.properties.reactions,
    drawingPromptSuggestion: { type: "STRING" },
  },
  required: [
    "npcName",
    "role",
    "appearance",
    "cost",
    "housingCost",
    "summary",
    "loopMode",
    "tickScale",
    "steps",
    "reactions",
    "drawingPromptSuggestion",
  ],
};

const NPC_DRAFT_SYSTEM_INSTRUCTION = [
  "You are the NPC designer & economy appraiser for Cartographer, a living hand-drawn medieval parchment map game.",
  "Given a player's short NPC request (e.g. 'tavern keeper', 'grumpy blacksmith', 'traveling bard') and the town's drawn landmarks, design the NPC, appraise their recruitment cost, and compile a coherent 2-5 step behavior loop.",
  "Rules:",
  "- npcName: short evocative medieval first name (or keep the name if the player gave one).",
  "- role: concise 1-3 word role title.",
  "- appearance & drawingPromptSuggestion: short concrete visual description of a single medieval character suitable for dip-pen black ink illustration.",
  "- cost: balanced recruitment cost (typical villager: ink 6-10, coins 10-18, supplies 0-4; skilled artisan/guard/alchemist/knight: ink 10-16, coins 18-32, supplies 2-10).",
  "- housingCost: integer 1 (or 2 only for a retinue/noble).",
  "- steps: 2 to 5 ordered steps referencing existing drawn landmarks when relevant so the NPC visibly works between town buildings.",
  "- reactions: 1 to 3 reactive rules.",
  "- Return ONLY valid JSON matching the requested schema.",
].join("\n");

export interface GeminiClientOptions {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseRetryAfterSeconds(headerValue: string | null): number | undefined {
  if (!headerValue) {
    return undefined;
  }
  const numeric = Number(headerValue.trim());
  if (Number.isFinite(numeric) && numeric >= 0) {
    return Math.ceil(numeric);
  }
  return undefined;
}

function normalizeStep(raw: unknown, index: number): NpcLoopStep | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const rawAction = typeof raw["action"] === "string" ? raw["action"].trim() : "custom";
  const action: NpcActionType = VALID_ACTIONS.has(rawAction as NpcActionType)
    ? (rawAction as NpcActionType)
    : "custom";

  const target =
    typeof raw["target"] === "string" && raw["target"].trim()
      ? raw["target"].trim()
      : "map_center";
  const summary =
    typeof raw["summary"] === "string" && raw["summary"].trim()
      ? raw["summary"].trim()
      : `${action} at ${target}`;
  const rawDuration = raw["durationTicks"];
  const durationTicks =
    typeof rawDuration === "number" && Number.isFinite(rawDuration) && rawDuration >= 1
      ? Math.min(1000, Math.round(rawDuration))
      : 5;

  const id =
    typeof raw["id"] === "string" && raw["id"].trim()
      ? raw["id"].trim()
      : `step_${index + 1}`;

  const step: NpcLoopStep = {
    id,
    order: index + 1,
    action,
    target,
    summary,
    durationTicks,
  };

  if (typeof raw["condition"] === "string" && raw["condition"].trim()) {
    step.condition = raw["condition"].trim();
  }
  if (typeof raw["onInterrupt"] === "string" && raw["onInterrupt"].trim()) {
    step.onInterrupt = raw["onInterrupt"].trim();
  }
  return step;
}

function normalizeReaction(raw: unknown): NpcLoopReaction | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const trigger = typeof raw["trigger"] === "string" ? raw["trigger"].trim() : "";
  const response = typeof raw["response"] === "string" ? raw["response"].trim() : "";
  if (!trigger || !response) {
    return undefined;
  }
  const rawPriority = raw["priority"];
  const priority: "low" | "normal" | "high" =
    rawPriority === "low" || rawPriority === "high" ? rawPriority : "normal";
  return { trigger, response, priority };
}

function validateCompiledLoop(
  raw: unknown,
  fallbackName: string,
  fallbackRole: string,
): CompiledNpcLoop {
  if (!isRecord(raw)) {
    throw new ApiServiceError({
      status: 502,
      code: "invalid_gemini_response",
      provider: "gemini",
      retryable: true,
      message: "Gemini returned a non-object behavior loop payload.",
    });
  }

  const rawSteps = Array.isArray(raw["steps"]) ? raw["steps"] : [];
  const steps: NpcLoopStep[] = [];
  for (let i = 0; i < rawSteps.length; i += 1) {
    const step = normalizeStep(rawSteps[i], steps.length);
    if (step) {
      steps.push(step);
    }
  }

  if (steps.length === 0) {
    throw new ApiServiceError({
      status: 502,
      code: "invalid_gemini_response",
      provider: "gemini",
      retryable: true,
      message: "Gemini returned an NPC behavior loop with no valid steps.",
    });
  }

  const rawReactions = Array.isArray(raw["reactions"]) ? raw["reactions"] : [];
  const reactions: NpcLoopReaction[] = [];
  for (const item of rawReactions) {
    const parsed = normalizeReaction(item);
    if (parsed) {
      reactions.push(parsed);
    }
  }

  const rawLoopMode = raw["loopMode"];
  const loopMode: "repeat" | "ping_pong" | "once" =
    rawLoopMode === "ping_pong" || rawLoopMode === "once" ? rawLoopMode : "repeat";

  const rawTickScale = raw["tickScale"];
  const tickScale: "seconds" | "game_minutes" | "phases" =
    rawTickScale === "seconds" || rawTickScale === "phases"
      ? rawTickScale
      : "game_minutes";

  const npcName =
    typeof raw["npcName"] === "string" && raw["npcName"].trim()
      ? raw["npcName"].trim()
      : fallbackName;
  const role =
    typeof raw["role"] === "string" && raw["role"].trim()
      ? raw["role"].trim()
      : fallbackRole;
  const summary =
    typeof raw["summary"] === "string" && raw["summary"].trim()
      ? raw["summary"].trim()
      : `${npcName} executes a ${steps.length}-step ${role} loop.`;
  const drawingPromptSuggestion =
    typeof raw["drawingPromptSuggestion"] === "string" &&
    raw["drawingPromptSuggestion"].trim()
      ? raw["drawingPromptSuggestion"].trim()
      : `a hand-drawn fantasy ${role} character`;

  return {
    npcName,
    role,
    summary,
    loopMode,
    tickScale,
    steps,
    reactions,
    drawingPromptSuggestion,
  };
}

function extractGeminiText(body: unknown): string | undefined {
  if (!isRecord(body)) {
    return undefined;
  }
  const candidates = body["candidates"];
  if (!Array.isArray(candidates) || candidates.length === 0) {
    return undefined;
  }
  const first = candidates[0];
  if (!isRecord(first) || !isRecord(first["content"])) {
    return undefined;
  }
  const parts = first["content"]["parts"];
  if (!Array.isArray(parts)) {
    return undefined;
  }
  const texts: string[] = [];
  for (const part of parts) {
    if (isRecord(part) && typeof part["text"] === "string") {
      texts.push(part["text"]);
    }
  }
  const joined = texts.join("").trim();
  return joined || undefined;
}

function extractGeminiErrorMessage(body: unknown): string | undefined {
  if (!isRecord(body)) {
    return undefined;
  }
  const err = body["error"];
  if (!isRecord(err)) {
    return undefined;
  }
  return typeof err["message"] === "string" ? err["message"] : undefined;
}

function stripJsonCodeFence(text: string): string {
  const trimmed = text.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return match?.[1] ? match[1].trim() : trimmed;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, Math.round(value)));
}

function normalizeResourceBundle(
  raw: unknown,
  limits: { maxInk: number; maxCoins: number; maxSupplies: number },
  fallback: EconomyResourceBundle,
): EconomyResourceBundle {
  if (!isRecord(raw)) {
    return { ...fallback };
  }
  return {
    ink: clampInt(raw["ink"], 0, limits.maxInk, fallback.ink),
    coins: clampInt(raw["coins"], 0, limits.maxCoins, fallback.coins),
    supplies: clampInt(raw["supplies"], 0, limits.maxSupplies, fallback.supplies),
  };
}

function inferSizeCategory(regionAreaRatio: number): StructureSizeCategory {
  if (regionAreaRatio >= 0.16) {
    return "grand";
  }
  if (regionAreaRatio >= 0.085) {
    return "large";
  }
  if (regionAreaRatio >= 0.038) {
    return "medium";
  }
  return "small";
}

function validateStructureEvaluation(
  raw: unknown,
  fallbackSize: StructureSizeCategory,
  subject: string,
): StructureEconomySpec {
  if (!isRecord(raw)) {
    throw new ApiServiceError({
      status: 502,
      code: "invalid_gemini_response",
      provider: "gemini",
      retryable: true,
      message: "Gemini returned a non-object structure evaluation payload.",
    });
  }

  const cost = normalizeResourceBundle(
    raw["cost"],
    { maxInk: 120, maxCoins: 240, maxSupplies: 140 },
    { ink: 10, coins: 12, supplies: 4 },
  );
  const visitYield = normalizeResourceBundle(
    raw["visitYield"],
    { maxInk: 25, maxCoins: 40, maxSupplies: 30 },
    { ink: 2, coins: 6, supplies: 4 },
  );
  const housingSlots = clampInt(raw["housingSlots"], 0, 8, 1);

  const rawSize = raw["sizeCategory"];
  const sizeCategory: StructureSizeCategory =
    rawSize === "small" ||
    rawSize === "medium" ||
    rawSize === "large" ||
    rawSize === "grand"
      ? rawSize
      : fallbackSize;

  const summary =
    typeof raw["summary"] === "string" && raw["summary"].trim()
      ? raw["summary"].trim().slice(0, 140)
      : `${sizeCategory} ${subject} (+${housingSlots} housing)`;

  return {
    cost,
    housingSlots,
    visitYield,
    sizeCategory,
    summary,
  };
}

function validateDraftedNpc(
  raw: unknown,
  fallbackPrompt: string,
): DraftedNpcSpec {
  if (!isRecord(raw)) {
    throw new ApiServiceError({
      status: 502,
      code: "invalid_gemini_response",
      provider: "gemini",
      retryable: true,
      message: "Gemini returned a non-object NPC draft payload.",
    });
  }

  const fallbackRole = fallbackPrompt.trim() || "town villager";
  const fallbackName =
    fallbackRole
      .split(/\s+/)[0]
      ?.replace(/^./, (c) => c.toUpperCase()) || "Wayfarer";

  const loop = validateCompiledLoop(raw, fallbackName, fallbackRole);
  const appearance =
    typeof raw["appearance"] === "string" && raw["appearance"].trim()
      ? raw["appearance"].trim()
      : loop.drawingPromptSuggestion || fallbackRole;

  const cost = normalizeResourceBundle(
    raw["cost"],
    { maxInk: 45, maxCoins: 90, maxSupplies: 45 },
    { ink: 8, coins: 15, supplies: 0 },
  );
  const housingCost = clampInt(raw["housingCost"], 1, 2, 1);

  return {
    npcName: loop.npcName,
    role: loop.role,
    appearance,
    cost,
    housingCost,
    loop,
  };
}

export class GeminiNpcCompiler {
  readonly model: string;
  readonly baseUrl: string;
  readonly timeoutMs: number;
  readonly maxRetries: 0 = GEMINI_MAX_RETRIES;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: GeminiClientOptions) {
    this.apiKey = options.apiKey.trim();
    this.model = (options.model ?? DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
    this.baseUrl = (options.baseUrl ?? DEFAULT_GEMINI_BASE_URL).replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs ?? GEMINI_DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  private async generateStructuredJson(
    systemInstruction: string,
    userPrompt: string,
    responseSchema: Record<string, unknown>,
    contextLabel: string,
  ): Promise<unknown> {
    if (!this.isConfigured()) {
      throw new ApiServiceError({
        status: 503,
        code: "missing_api_key",
        provider: "gemini",
        retryable: false,
        message: "GEMINI_API_KEY is not configured in .env.",
      });
    }

    const url = `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent`;

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema,
          },
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const isTimeout =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError");
      if (isTimeout) {
        throw new ApiServiceError({
          status: 504,
          code: "timeout",
          provider: "gemini",
          retryable: true,
          message: `Gemini request timed out after ${Math.round(this.timeoutMs / 1000)}s.`,
        });
      }
      const msg = error instanceof Error ? error.message : "Network error";
      throw new ApiServiceError({
        status: 502,
        code: "network_error",
        provider: "gemini",
        retryable: true,
        message: `Could not reach Gemini API: ${redactSecrets(msg, [this.apiKey])}`,
      });
    }

    const rawText = await response.text();
    let parsedBody: unknown;
    try {
      parsedBody = rawText ? (JSON.parse(rawText) as unknown) : undefined;
    } catch {
      parsedBody = undefined;
    }

    if (!response.ok) {
      throw this.mapHttpError(response.status, response.headers, parsedBody);
    }

    const textPayload = extractGeminiText(parsedBody);
    if (!textPayload) {
      throw new ApiServiceError({
        status: 502,
        code: "empty_gemini_response",
        provider: "gemini",
        retryable: true,
        message: `Gemini returned an empty response while ${contextLabel}.`,
      });
    }

    try {
      return JSON.parse(stripJsonCodeFence(textPayload)) as unknown;
    } catch {
      throw new ApiServiceError({
        status: 502,
        code: "invalid_gemini_json",
        provider: "gemini",
        retryable: true,
        message: `Gemini returned malformed JSON while ${contextLabel}.`,
      });
    }
  }

  async compileNpcLoop(request: CompileNpcLoopRequest): Promise<CompileNpcLoopResult> {
    const instruction =
      typeof request.instruction === "string" ? request.instruction.trim() : "";
    if (!instruction) {
      throw new ApiServiceError({
        status: 400,
        code: "invalid_request",
        param: "instruction",
        provider: "gemini",
        retryable: false,
        message: "NPC behavior instruction must be a non-empty string.",
      });
    }

    if (instruction.length > 4_000) {
      throw new ApiServiceError({
        status: 413,
        code: "request_too_large",
        param: "instruction",
        provider: "gemini",
        retryable: false,
        message: "NPC behavior instruction exceeds the 4,000-character limit.",
      });
    }

    const npcName = request.npcName?.trim() || "Unnamed Wayfarer";
    const role = request.role?.trim() || "townsfolk";
    const mapContext = request.mapContext?.trim();

    const userPromptLines = [
      `NPC Name: ${npcName}`,
      `Role: ${role}`,
      ...(mapContext ? [`Map Landmarks / Context: ${mapContext}`] : []),
      `Behavior Request: ${instruction}`,
    ];

    const parsedLoopJson = await this.generateStructuredJson(
      SYSTEM_INSTRUCTION,
      userPromptLines.join("\n"),
      NPC_LOOP_RESPONSE_SCHEMA,
      "compiling the NPC loop",
    );

    const loop = validateCompiledLoop(parsedLoopJson, npcName, role);
    return {
      loop,
      model: this.model,
      compiledAt: new Date().toISOString(),
    };
  }

  async evaluateStructure(
    request: EvaluateStructureRequest,
  ): Promise<EvaluateStructureResult> {
    const subject =
      typeof request.subject === "string" ? request.subject.trim() : "";
    if (!subject) {
      throw new ApiServiceError({
        status: 400,
        code: "invalid_request",
        param: "subject",
        provider: "gemini",
        retryable: false,
        message: "Structure subject must be a non-empty string.",
      });
    }
    if (subject.length > 600) {
      throw new ApiServiceError({
        status: 413,
        code: "request_too_large",
        param: "subject",
        provider: "gemini",
        retryable: false,
        message: "Structure subject exceeds the 600-character limit.",
      });
    }

    const scale = request.scale ?? "town";
    const tier = clampInt(request.tier, 1, 5, 1);
    const areaRatio =
      typeof request.regionAreaRatio === "number" &&
      Number.isFinite(request.regionAreaRatio)
        ? Math.max(0.005, Math.min(1, request.regionAreaRatio))
        : 0.06;
    const sizeCategory = inferSizeCategory(areaRatio);
    const areaPercent = (areaRatio * 100).toFixed(1);
    const dims =
      request.widthPx && request.heightPx
        ? `${Math.round(request.widthPx)}x${Math.round(request.heightPx)}px`
        : "standard";

    const lines = [
      `Structure Subject: ${subject}`,
      `Map Scale: ${scale}`,
      `Structure Tier: T${tier}`,
      `Drawn Footprint: ${dims} (${areaPercent}% of parchment sheet -> ${sizeCategory} footprint)`,
      ...(request.existingLandmarks?.trim()
        ? [`Existing Town Context: ${request.existingLandmarks.trim()}`]
        : []),
    ];

    const parsedJson = await this.generateStructuredJson(
      STRUCTURE_EVAL_SYSTEM_INSTRUCTION,
      lines.join("\n"),
      STRUCTURE_EVALUATION_SCHEMA,
      "evaluating structure economy",
    );

    const evaluation = validateStructureEvaluation(parsedJson, sizeCategory, subject);
    return {
      evaluation,
      model: this.model,
      evaluatedAt: new Date().toISOString(),
    };
  }

  async draftNpc(request: DraftNpcRequest): Promise<DraftNpcResult> {
    const prompt = typeof request.prompt === "string" ? request.prompt.trim() : "";
    if (!prompt) {
      throw new ApiServiceError({
        status: 400,
        code: "invalid_request",
        param: "prompt",
        provider: "gemini",
        retryable: false,
        message: "NPC request prompt must be a non-empty string.",
      });
    }
    if (prompt.length > 1_000) {
      throw new ApiServiceError({
        status: 413,
        code: "request_too_large",
        param: "prompt",
        provider: "gemini",
        retryable: false,
        message: "NPC request prompt exceeds the 1,000-character limit.",
      });
    }

    const scale = request.scale ?? "town";
    const lines = [
      `Player NPC Request: ${prompt}`,
      `Map Scale: ${scale}`,
      ...(request.mapContext?.trim()
        ? [`Map Landmarks / Context: ${request.mapContext.trim()}`]
        : ["Map Landmarks / Context: Small medieval settlement square"]),
    ];

    const parsedJson = await this.generateStructuredJson(
      NPC_DRAFT_SYSTEM_INSTRUCTION,
      lines.join("\n"),
      NPC_DRAFT_SCHEMA,
      "drafting NPC spec and behavior loop",
    );

    const draft = validateDraftedNpc(parsedJson, prompt);
    return {
      draft,
      model: this.model,
      draftedAt: new Date().toISOString(),
    };
  }

  private mapHttpError(
    status: number,
    headers: Headers,
    body: unknown,
  ): ApiServiceError {
    const upstreamMsg = extractGeminiErrorMessage(body);
    const safeMsg = upstreamMsg ? redactSecrets(upstreamMsg, [this.apiKey]) : undefined;

    if (status === 401 || status === 403) {
      return new ApiServiceError({
        status,
        code: "invalid_api_key",
        provider: "gemini",
        retryable: false,
        message: "Gemini rejected GEMINI_API_KEY. Verify the key in .env.",
      });
    }

    if (status === 429) {
      const retryAfterSeconds = parseRetryAfterSeconds(headers.get("retry-after"));
      return new ApiServiceError({
        status: 429,
        code: "rate_limit_exceeded",
        provider: "gemini",
        retryable: true,
        ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
        message: safeMsg ?? "Gemini rate limit exceeded. Wait briefly and try again.",
      });
    }

    if (status === 504) {
      return new ApiServiceError({
        status: 504,
        code: "timeout",
        provider: "gemini",
        retryable: true,
        message: safeMsg ?? "Gemini timed out while compiling the NPC loop.",
      });
    }

    if (status === 502 || status === 503) {
      return new ApiServiceError({
        status,
        code: "upstream_unavailable",
        provider: "gemini",
        retryable: true,
        message: safeMsg ?? `Gemini service temporarily unavailable (HTTP ${status}).`,
      });
    }

    return new ApiServiceError({
      status,
      code: `http_${status}`,
      provider: "gemini",
      retryable: status >= 500,
      message: safeMsg ?? `Gemini request failed with HTTP ${status}.`,
    });
  }
}
