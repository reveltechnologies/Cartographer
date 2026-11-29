import type {
  ApiErrorPayload,
  ApiResult,
  ApiStatusResult,
  CategorizeBlueprintRequest,
  CategorizeBlueprintResult,
  CompileNpcLoopRequest,
  CompileNpcLoopResult,
  DraftNpcRequest,
  DraftNpcResult,
  EspressoDrawRequest,
  EspressoDrawResult,
  EvaluateNpcFitRequest,
  EvaluateNpcFitResult,
  EvaluateStructureRedrawRequest,
  EvaluateStructureRedrawResult,
  EvaluateStructureRequest,
  EvaluateStructureResult,
  GradiumTtsRequest,
  GradiumTtsResult,
  GradiumVoicesResult,
  LocateStructureAnchorsRequest,
  LocateStructureAnchorsResult,
  NormalizeNpcStepRequest,
  NormalizeNpcStepResult,
  ScriptNpcVoicesRequest,
  ScriptNpcVoicesResult,
} from "./apiTypes";

export type ApiTransport = "ipc" | "http";

export function getApiTransport(): ApiTransport {
  return window.cartographerApi ? "ipc" : "http";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function extractHttpError(status: number, body: unknown): ApiErrorPayload {
  if (isRecord(body) && isRecord(body["error"])) {
    const err = body["error"];
    const payload: ApiErrorPayload = {
      status: typeof err["status"] === "number" ? err["status"] : status,
      code: typeof err["code"] === "string" ? err["code"] : `http_${status}`,
      message:
        typeof err["message"] === "string"
          ? err["message"]
          : `Request failed with HTTP ${status}.`,
      provider:
        err["provider"] === "espresso" ||
        err["provider"] === "gemini" ||
        err["provider"] === "gradium"
          ? err["provider"]
          : "server",
      retryable: Boolean(err["retryable"]),
    };
    if (typeof err["retryAfterSeconds"] === "number") {
      payload.retryAfterSeconds = err["retryAfterSeconds"];
    }
    if (typeof err["param"] === "string") {
      payload.param = err["param"];
    }
    return payload;
  }

  return {
    status,
    code: `http_${status}`,
    provider: "server",
    retryable: status >= 500 || status === 429,
    message: `API request failed with HTTP ${status}.`,
  };
}

async function fetchApiJson<T>(
  path: string,
  init?: RequestInit,
): Promise<ApiResult<T>> {
  try {
    const response = await fetch(path, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
    const text = await response.text();
    let parsed: unknown;
    try {
      parsed = text ? (JSON.parse(text) as unknown) : undefined;
    } catch {
      parsed = undefined;
    }

    if (!response.ok) {
      return { ok: false, error: extractHttpError(response.status, parsed) };
    }

    if (isRecord(parsed) && parsed["ok"] === true && "data" in parsed) {
      return { ok: true, data: parsed["data"] as T };
    }

    return {
      ok: false,
      error: {
        status: 502,
        code: "invalid_api_response",
        provider: "server",
        retryable: true,
        message: "Local API server returned an unexpected response shape.",
      },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not reach local API server.";
    return {
      ok: false,
      error: {
        status: 503,
        code: "server_unreachable",
        provider: "server",
        retryable: true,
        message: `Local API server unreachable (${message}). Start the server or launch via Electron.`,
      },
    };
  }
}

export function getApiStatus(): Promise<ApiResult<ApiStatusResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.getStatus();
  }
  return fetchApiJson<ApiStatusResult>("/api/health", { method: "GET" });
}

export function generateDrawing(
  request: EspressoDrawRequest,
): Promise<ApiResult<EspressoDrawResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.generateDrawing(request);
  }
  return fetchApiJson<EspressoDrawResult>("/api/espresso/draw", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function compileNpcLoop(
  request: CompileNpcLoopRequest,
): Promise<ApiResult<CompileNpcLoopResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.compileNpcLoop(request);
  }
  return fetchApiJson<CompileNpcLoopResult>("/api/gemini/compile-npc-loop", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function evaluateStructure(
  request: EvaluateStructureRequest,
): Promise<ApiResult<EvaluateStructureResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.evaluateStructure(request);
  }
  return fetchApiJson<EvaluateStructureResult>("/api/gemini/evaluate-structure", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function evaluateStructureRedraw(
  request: EvaluateStructureRedrawRequest,
): Promise<ApiResult<EvaluateStructureRedrawResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.evaluateStructureRedraw(request);
  }
  return fetchApiJson<EvaluateStructureRedrawResult>(
    "/api/gemini/evaluate-structure-redraw",
    {
      method: "POST",
      body: JSON.stringify(request),
    },
  );
}

export function evaluateNpcFit(
  request: EvaluateNpcFitRequest,
): Promise<ApiResult<EvaluateNpcFitResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.evaluateNpcFit(request);
  }
  return fetchApiJson<EvaluateNpcFitResult>("/api/gemini/evaluate-npc-fit", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function draftNpc(
  request: DraftNpcRequest,
): Promise<ApiResult<DraftNpcResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.draftNpc(request);
  }
  return fetchApiJson<DraftNpcResult>("/api/gemini/draft-npc", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function normalizeNpcStep(
  request: NormalizeNpcStepRequest,
): Promise<ApiResult<NormalizeNpcStepResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.normalizeNpcStep(request);
  }
  return fetchApiJson<NormalizeNpcStepResult>("/api/gemini/normalize-npc-step", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function categorizeBlueprint(
  request: CategorizeBlueprintRequest,
): Promise<ApiResult<CategorizeBlueprintResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.categorizeBlueprint(request);
  }
  return fetchApiJson<CategorizeBlueprintResult>("/api/gemini/categorize-blueprint", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function locateStructureAnchors(
  request: LocateStructureAnchorsRequest,
): Promise<ApiResult<LocateStructureAnchorsResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.locateStructureAnchors(request);
  }
  return fetchApiJson<LocateStructureAnchorsResult>("/api/gemini/locate-anchors", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function getGradiumVoices(): Promise<ApiResult<GradiumVoicesResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.getGradiumVoices();
  }
  return fetchApiJson<GradiumVoicesResult>("/api/gradium/voices", {
    method: "GET",
  });
}

export function synthesizeSpeech(
  request: GradiumTtsRequest,
): Promise<ApiResult<GradiumTtsResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.synthesizeSpeech(request);
  }
  return fetchApiJson<GradiumTtsResult>("/api/gradium/tts", {
    method: "POST",
    body: JSON.stringify(request),
  });
}

export function scriptNpcVoices(
  request: ScriptNpcVoicesRequest,
): Promise<ApiResult<ScriptNpcVoicesResult>> {
  if (window.cartographerApi) {
    return window.cartographerApi.scriptNpcVoices(request);
  }
  return fetchApiJson<ScriptNpcVoicesResult>("/api/gemini/script-npc-voices", {
    method: "POST",
    body: JSON.stringify(request),
  });
}
