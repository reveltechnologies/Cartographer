import http, { type IncomingMessage, type Server, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";
import type { CartographerApiService } from "./apiService.js";
import type {
  ApiErrorPayload,
  CategorizeBlueprintRequest,
  CompileNpcLoopRequest,
  DraftNpcRequest,
  DrawingKind,
  EspressoDrawRequest,
  EvaluateStructureRequest,
  NormalizeNpcStepRequest,
  NpcActionType,
  NpcLoopStep,
} from "./types.js";

const MAX_BODY_BYTES = 8 * 1024 * 1024;
const LOCALHOST_ORIGIN_RE = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

export interface ApiHttpServerHandle {
  server: Server;
  host: string;
  port: number;
  url: string;
  close: () => Promise<void>;
}

export interface StartApiHttpServerOptions {
  host?: string;
  port?: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function setCorsHeaders(req: IncomingMessage, res: ServerResponse): void {
  const origin = req.headers.origin;
  if (origin && LOCALHOST_ORIGIN_RE.test(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  extraHeaders?: Record<string, string>,
): void {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.setHeader(k, v);
    }
  }
  res.end(payload);
}

function sendError(res: ServerResponse, error: ApiErrorPayload): void {
  const headers: Record<string, string> = {};
  if (error.status === 429 && error.retryAfterSeconds !== undefined) {
    headers["Retry-After"] = String(error.retryAfterSeconds);
  }
  sendJson(res, error.status, { ok: false, error }, headers);
}

async function readJsonBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let totalBytes = 0;

  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += buf.length;
    if (totalBytes > MAX_BODY_BYTES) {
      throw {
        status: 413,
        code: "request_too_large",
        provider: "server",
        retryable: false,
        message: "Request body exceeds the 8 MB limit.",
      } satisfies ApiErrorPayload;
    }
    chunks.push(buf);
  }

  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) {
    return {};
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw) as unknown;
  } catch {
    throw {
      status: 400,
      code: "invalid_json",
      provider: "server",
      retryable: false,
      message: "Request body must be valid JSON.",
    } satisfies ApiErrorPayload;
  }

  if (!isRecord(parsed)) {
    throw {
      status: 400,
      code: "invalid_request",
      provider: "server",
      retryable: false,
      message: "Request body must be a JSON object.",
    } satisfies ApiErrorPayload;
  }

  return parsed;
}

function parseDrawingKind(value: unknown): DrawingKind | undefined {
  if (
    value === "auto" ||
    value === "map" ||
    value === "npc" ||
    value === "drawing" ||
    value === "diagram" ||
    value === "chart"
  ) {
    return value;
  }
  return undefined;
}

function parseDrawRequest(body: Record<string, unknown>): EspressoDrawRequest {
  const req: EspressoDrawRequest = {};
  if (typeof body["prompt"] === "string") {
    req.prompt = body["prompt"];
  }
  if (typeof body["referenceImage"] === "string" && body["referenceImage"].trim()) {
    req.referenceImage = body["referenceImage"];
  }
  const kind = parseDrawingKind(body["kind"]);
  if (kind !== undefined) {
    req.kind = kind;
  }
  if (typeof body["labels"] === "boolean") {
    req.labels = body["labels"];
  }
  if (typeof body["language"] === "string") {
    req.language = body["language"];
  }
  if (typeof body["photo"] === "boolean") {
    req.photo = body["photo"];
  }
  if (typeof body["bypassCache"] === "boolean") {
    req.bypassCache = body["bypassCache"];
  }
  return req;
}

function parseNpcLoopRequest(body: Record<string, unknown>): CompileNpcLoopRequest {
  const req: CompileNpcLoopRequest = {
    instruction: typeof body["instruction"] === "string" ? body["instruction"] : "",
  };
  if (typeof body["npcName"] === "string") {
    req.npcName = body["npcName"];
  }
  if (typeof body["role"] === "string") {
    req.role = body["role"];
  }
  if (typeof body["mapContext"] === "string") {
    req.mapContext = body["mapContext"];
  }
  return req;
}

function parseMapScale(
  value: unknown,
): "town" | "district" | "region" | "continent" {
  if (
    value === "town" ||
    value === "district" ||
    value === "region" ||
    value === "continent"
  ) {
    return value;
  }
  return "town";
}

function parseStringArray(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) {
    return undefined;
  }
  const items = value
    .filter((entry): entry is string => typeof entry === "string" && entry.trim().length > 0)
    .map((entry) => entry.trim())
    .slice(0, 24);
  return items.length > 0 ? items : undefined;
}

function parseEvaluateStructureRequest(
  body: Record<string, unknown>,
): EvaluateStructureRequest {
  const req: EvaluateStructureRequest = {
    scale: parseMapScale(body["scale"]),
    tier: typeof body["tier"] === "number" && Number.isFinite(body["tier"]) ? body["tier"] : 1,
    regionAreaRatio:
      typeof body["regionAreaRatio"] === "number" && Number.isFinite(body["regionAreaRatio"])
        ? body["regionAreaRatio"]
        : 0.06,
  };
  if (typeof body["subject"] === "string") {
    req.subject = body["subject"];
  }
  if (typeof body["referenceImage"] === "string" && body["referenceImage"].trim()) {
    req.referenceImage = body["referenceImage"];
  }
  if (typeof body["widthPx"] === "number" && Number.isFinite(body["widthPx"])) {
    req.widthPx = body["widthPx"];
  }
  if (typeof body["heightPx"] === "number" && Number.isFinite(body["heightPx"])) {
    req.heightPx = body["heightPx"];
  }
  if (typeof body["existingLandmarks"] === "string") {
    req.existingLandmarks = body["existingLandmarks"];
  }
  const existingCategories = parseStringArray(body["existingCategories"]);
  if (existingCategories) {
    req.existingCategories = existingCategories;
  }
  return req;
}

function parseDraftNpcRequest(body: Record<string, unknown>): DraftNpcRequest {
  const req: DraftNpcRequest = {};
  if (typeof body["prompt"] === "string") {
    req.prompt = body["prompt"];
  }
  if (typeof body["referenceImage"] === "string" && body["referenceImage"].trim()) {
    req.referenceImage = body["referenceImage"];
  }
  if (body["scale"] !== undefined) {
    req.scale = parseMapScale(body["scale"]);
  }
  if (typeof body["mapContext"] === "string") {
    req.mapContext = body["mapContext"];
  }
  const existingCategories = parseStringArray(body["existingCategories"]);
  if (existingCategories) {
    req.existingCategories = existingCategories;
  }
  return req;
}

function parseCategorizeBlueprintRequest(
  body: Record<string, unknown>,
): CategorizeBlueprintRequest {
  const req: CategorizeBlueprintRequest = {
    kind: body["kind"] === "npc" ? "npc" : "structure",
    label: typeof body["label"] === "string" ? body["label"] : "",
  };
  if (typeof body["subject"] === "string") {
    req.subject = body["subject"];
  }
  if (typeof body["npcRole"] === "string") {
    req.npcRole = body["npcRole"];
  }
  if (typeof body["summary"] === "string") {
    req.summary = body["summary"];
  }
  if (body["scale"] !== undefined) {
    req.scale = parseMapScale(body["scale"]);
  }
  const existingCategories = parseStringArray(body["existingCategories"]);
  if (existingCategories) {
    req.existingCategories = existingCategories;
  }
  return req;
}

const VALID_NPC_ACTIONS: ReadonlySet<NpcActionType> = new Set([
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

function parseNpcAction(value: unknown): NpcActionType | undefined {
  if (typeof value === "string" && VALID_NPC_ACTIONS.has(value as NpcActionType)) {
    return value as NpcActionType;
  }
  return undefined;
}

function parseOptionalStep(value: unknown): NpcLoopStep | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const action = parseNpcAction(value["action"]) ?? "custom";
  const target = typeof value["target"] === "string" ? value["target"] : "town";
  const summary =
    typeof value["summary"] === "string" ? value["summary"] : `${action} at ${target}`;
  const durationTicks =
    typeof value["durationTicks"] === "number" && Number.isFinite(value["durationTicks"])
      ? Math.max(1, Math.round(value["durationTicks"]))
      : 6;
  const order =
    typeof value["order"] === "number" && Number.isFinite(value["order"])
      ? Math.max(1, Math.round(value["order"]))
      : 1;
  const step: NpcLoopStep = {
    id: typeof value["id"] === "string" && value["id"] ? value["id"] : `step_${order}`,
    order,
    action,
    target,
    summary,
    durationTicks,
  };
  if (typeof value["entersInterior"] === "boolean") {
    step.entersInterior = value["entersInterior"];
  }
  return step;
}

function parseNormalizeNpcStepRequest(
  body: Record<string, unknown>,
): NormalizeNpcStepRequest {
  const req: NormalizeNpcStepRequest = {
    npcName: typeof body["npcName"] === "string" ? body["npcName"] : "Villager",
    role: typeof body["role"] === "string" ? body["role"] : "townsfolk",
    stepIndex:
      typeof body["stepIndex"] === "number" && Number.isFinite(body["stepIndex"])
        ? Math.max(0, Math.round(body["stepIndex"]))
        : 0,
  };
  const currentStep = parseOptionalStep(body["currentStep"]);
  if (currentStep) {
    req.currentStep = currentStep;
  }
  if (typeof body["editText"] === "string") {
    req.editText = body["editText"];
  }
  const presetAction = parseNpcAction(body["presetAction"]);
  if (presetAction) {
    req.presetAction = presetAction;
  }
  if (typeof body["presetTarget"] === "string") {
    req.presetTarget = body["presetTarget"];
  }
  if (typeof body["mapContext"] === "string") {
    req.mapContext = body["mapContext"];
  }
  return req;
}

function isErrorPayload(value: unknown): value is ApiErrorPayload {
  return (
    isRecord(value) &&
    typeof value["status"] === "number" &&
    typeof value["code"] === "string" &&
    typeof value["message"] === "string"
  );
}

export function createApiHttpServer(service: CartographerApiService): Server {
  return http.createServer((req, res) => {
    void handleRequest(service, req, res);
  });
}

async function handleRequest(
  service: CartographerApiService,
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  setCorsHeaders(req, res);

  const method = (req.method ?? "GET").toUpperCase();
  if (method === "OPTIONS") {
    res.statusCode = 204;
    res.end();
    return;
  }

  const pathname = new URL(req.url ?? "/", "http://127.0.0.1").pathname;

  if (method === "GET" && (pathname === "/api/health" || pathname === "/api/status")) {
    sendJson(res, 200, { ok: true, data: service.getStatus() });
    return;
  }

  if (method === "POST" && pathname === "/api/espresso/draw") {
    try {
      const body = await readJsonBody(req);
      const result = await service.generateDrawing(parseDrawRequest(body));
      if (result.ok) {
        sendJson(res, 200, result);
      } else {
        sendError(res, result.error);
      }
    } catch (error) {
      if (isErrorPayload(error)) {
        sendError(res, error);
      } else {
        sendError(res, {
          status: 500,
          code: "internal_error",
          provider: "server",
          retryable: false,
          message: "Failed to handle drawing request.",
        });
      }
    }
    return;
  }

  if (method === "POST" && pathname === "/api/gemini/compile-npc-loop") {
    try {
      const body = await readJsonBody(req);
      const result = await service.compileNpcLoop(parseNpcLoopRequest(body));
      if (result.ok) {
        sendJson(res, 200, result);
      } else {
        sendError(res, result.error);
      }
    } catch (error) {
      if (isErrorPayload(error)) {
        sendError(res, error);
      } else {
        sendError(res, {
          status: 500,
          code: "internal_error",
          provider: "server",
          retryable: false,
          message: "Failed to handle NPC loop compilation request.",
        });
      }
    }
    return;
  }

  if (method === "POST" && pathname === "/api/gemini/evaluate-structure") {
    try {
      const body = await readJsonBody(req);
      const result = await service.evaluateStructure(
        parseEvaluateStructureRequest(body),
      );
      if (result.ok) {
        sendJson(res, 200, result);
      } else {
        sendError(res, result.error);
      }
    } catch (error) {
      if (isErrorPayload(error)) {
        sendError(res, error);
      } else {
        sendError(res, {
          status: 500,
          code: "internal_error",
          provider: "server",
          retryable: false,
          message: "Failed to handle structure evaluation request.",
        });
      }
    }
    return;
  }

  if (method === "POST" && pathname === "/api/gemini/draft-npc") {
    try {
      const body = await readJsonBody(req);
      const result = await service.draftNpc(parseDraftNpcRequest(body));
      if (result.ok) {
        sendJson(res, 200, result);
      } else {
        sendError(res, result.error);
      }
    } catch (error) {
      if (isErrorPayload(error)) {
        sendError(res, error);
      } else {
        sendError(res, {
          status: 500,
          code: "internal_error",
          provider: "server",
          retryable: false,
          message: "Failed to handle NPC drafting request.",
        });
      }
    }
    return;
  }

  if (method === "POST" && pathname === "/api/gemini/normalize-npc-step") {
    try {
      const body = await readJsonBody(req);
      const result = await service.normalizeNpcStep(
        parseNormalizeNpcStepRequest(body),
      );
      if (result.ok) {
        sendJson(res, 200, result);
      } else {
        sendError(res, result.error);
      }
    } catch (error) {
      if (isErrorPayload(error)) {
        sendError(res, error);
      } else {
        sendError(res, {
          status: 500,
          code: "internal_error",
          provider: "server",
          retryable: false,
          message: "Failed to handle NPC step normalization request.",
        });
      }
    }
    return;
  }

  if (method === "POST" && pathname === "/api/gemini/categorize-blueprint") {
    try {
      const body = await readJsonBody(req);
      const result = await service.categorizeBlueprint(
        parseCategorizeBlueprintRequest(body),
      );
      if (result.ok) {
        sendJson(res, 200, result);
      } else {
        sendError(res, result.error);
      }
    } catch (error) {
      if (isErrorPayload(error)) {
        sendError(res, error);
      } else {
        sendError(res, {
          status: 500,
          code: "internal_error",
          provider: "server",
          retryable: false,
          message: "Failed to handle blueprint categorization request.",
        });
      }
    }
    return;
  }

  sendError(res, {
    status: 404,
    code: "not_found",
    provider: "server",
    retryable: false,
    message: `Unknown API route: ${method} ${pathname}`,
  });
}

export async function startApiHttpServer(
  service: CartographerApiService,
  options: StartApiHttpServerOptions = {},
): Promise<ApiHttpServerHandle> {
  const host = options.host ?? "127.0.0.1";
  const requestedPort = options.port ?? 3000;
  const server = createApiHttpServer(service);

  await new Promise<void>((resolve, reject) => {
    const onError = (err: Error): void => {
      server.off("listening", onListening);
      reject(err);
    };
    const onListening = (): void => {
      server.off("error", onError);
      resolve();
    };
    server.once("error", onError);
    server.once("listening", onListening);
    server.listen(requestedPort, host);
  });

  const address = server.address() as AddressInfo;
  const actualPort = address.port;
  service.setHttpPort(actualPort);

  return {
    server,
    host,
    port: actualPort,
    url: `http://${host}:${actualPort}`,
    close: () =>
      new Promise<void>((resolve, reject) => {
        service.setHttpPort(undefined);
        server.close((err) => {
          if (err) {
            reject(err);
          } else {
            resolve();
          }
        });
      }),
  };
}
