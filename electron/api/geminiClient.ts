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
  type NpcActionType,
  type NpcLoopReaction,
  type NpcLoopStep,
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

    if (!this.isConfigured()) {
      throw new ApiServiceError({
        status: 503,
        code: "missing_api_key",
        provider: "gemini",
        retryable: false,
        message: "GEMINI_API_KEY is not configured in .env.",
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
            parts: [{ text: SYSTEM_INSTRUCTION }],
          },
          contents: [
            {
              role: "user",
              parts: [{ text: userPromptLines.join("\n") }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema: NPC_LOOP_RESPONSE_SCHEMA,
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
        message: "Gemini returned an empty response while compiling the NPC loop.",
      });
    }

    let parsedLoopJson: unknown;
    try {
      parsedLoopJson = JSON.parse(stripJsonCodeFence(textPayload)) as unknown;
    } catch {
      throw new ApiServiceError({
        status: 502,
        code: "invalid_gemini_json",
        provider: "gemini",
        retryable: true,
        message: "Gemini returned malformed JSON for the NPC behavior loop.",
      });
    }

    const loop = validateCompiledLoop(parsedLoopJson, npcName, role);
    return {
      loop,
      model: this.model,
      compiledAt: new Date().toISOString(),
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
