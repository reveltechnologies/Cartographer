import crypto from "node:crypto";
import { DEFAULT_ESPRESSO_BASE_URL, redactSecrets } from "./env.js";
import { SlidingWindowRateLimiter } from "./rateLimiter.js";
import {
  buildSvgCacheKey,
  normalizePromptForCache,
  type CachedSvgEntry,
  type SvgPromptCache,
} from "./svgCache.js";
import {
  ApiServiceError,
  type ApiProvider,
  type DrawingKind,
  type EspressoDrawRequest,
  type EspressoDrawResult,
  type EspressoGeneratedPhoto,
} from "./types.js";

export const ESPRESSO_MODEL = "espresso" as const;
export const ESPRESSO_MAX_RETRIES = 0 as const;
export const ESPRESSO_RATE_LIMIT_PER_SECOND = 2;
export const ESPRESSO_RATE_LIMIT_WINDOW_MS = 1_000;
export const ESPRESSO_DEFAULT_TIMEOUT_MS = 300_000;
export const ESPRESSO_MAX_PROMPT_LENGTH = 8_000;
export const ESPRESSO_MAX_REFERENCE_IMAGE_BYTES = 5 * 1024 * 1024;

const REFERENCE_IMAGE_DATA_URL_RE =
  /^data:(image\/(?:png|jpeg|jpg));base64,([A-Za-z0-9+/=\s]+)$/i;

export interface ValidatedReferenceImage {
  mimeType: "image/png" | "image/jpeg";
  base64Data: string;
  dataUrl: string;
  byteLength: number;
  sha256: string;
}

export function validateReferenceImageDataUrl(
  raw: string,
  provider: ApiProvider = "espresso",
): ValidatedReferenceImage {
  const trimmed = raw.trim();
  const match = REFERENCE_IMAGE_DATA_URL_RE.exec(trimmed);
  if (!match?.[1] || !match[2]) {
    throw new ApiServiceError({
      status: 400,
      code: "invalid_request",
      param: "referenceImage",
      provider,
      retryable: false,
      message:
        "Reference image must be a base64 data URL with MIME type image/png or image/jpeg.",
    });
  }

  const rawMime = match[1].toLowerCase();
  const mimeType: "image/png" | "image/jpeg" =
    rawMime === "image/png" ? "image/png" : "image/jpeg";
  const base64Data = match[2].replace(/\s+/g, "");
  const decoded = Buffer.from(base64Data, "base64");
  if (decoded.byteLength === 0) {
    throw new ApiServiceError({
      status: 400,
      code: "invalid_request",
      param: "referenceImage",
      provider,
      retryable: false,
      message: "Reference image payload is empty.",
    });
  }
  if (decoded.byteLength > ESPRESSO_MAX_REFERENCE_IMAGE_BYTES) {
    throw new ApiServiceError({
      status: 413,
      code: "request_too_large",
      param: "referenceImage",
      provider,
      retryable: false,
      message: "Reference image exceeds the 5 MB size limit.",
    });
  }

  const dataUrl = `data:${mimeType};base64,${base64Data}`;
  const sha256 = crypto.createHash("sha256").update(decoded).digest("hex");
  return {
    mimeType,
    base64Data,
    dataUrl,
    byteLength: decoded.byteLength,
    sha256,
  };
}

export const ESPRESSO_SUPPORTED_LANGUAGES: ReadonlySet<string> = new Set([
  "en",
  "fr",
  "de",
  "es",
  "it",
  "pt-PT",
  "pt-BR",
  "nl",
  "ca",
  "eu",
  "gl",
  "cy",
  "ga",
  "mt",
  "sv",
  "da",
  "nb",
  "fi",
  "is",
  "pl",
  "cs",
  "sk",
  "hu",
  "sl",
  "hr",
  "ro",
  "et",
  "lv",
  "lt",
  "bg",
  "sr",
  "sr-Latn",
  "bs",
  "mk",
  "sq",
  "el",
  "tr",
  "uk",
  "ru",
  "be",
  "zh-Hans",
  "zh-Hant",
  "ja",
  "ko",
  "id",
  "ms",
  "fil",
  "vi",
  "th",
  "hi",
  "bn",
  "ar",
  "fa",
  "ur",
  "he",
]);

export interface EspressoClientOptions {
  apiKey: string;
  baseUrl?: string;
  timeoutMs?: number;
  maxRetries?: 0;
  cache: SvgPromptCache;
  rateLimiter?: SlidingWindowRateLimiter;
  fetchImpl?: typeof fetch;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseRetryAfterSeconds(headerValue: string | null): number | undefined {
  if (!headerValue) {
    return undefined;
  }
  const trimmed = headerValue.trim();
  const numeric = Number(trimmed);
  if (Number.isFinite(numeric) && numeric >= 0) {
    return Math.ceil(numeric);
  }
  const parsedDate = Date.parse(trimmed);
  if (Number.isFinite(parsedDate)) {
    const diffSeconds = Math.ceil((parsedDate - Date.now()) / 1000);
    return Math.max(1, diffSeconds);
  }
  return undefined;
}

function resolveEspressoPrompt(rawPrompt: string, kind: DrawingKind): string {
  const normalized = normalizePromptForCache(rawPrompt);
  if (kind === "map" && !/\bmap\b/i.test(normalized)) {
    return `map of ${normalized}`;
  }
  return normalized;
}

function extractUpstreamError(body: unknown): {
  code?: string;
  message?: string;
  param?: string;
} {
  if (!isRecord(body)) {
    return {};
  }
  const errorObj = body["error"];
  if (!isRecord(errorObj)) {
    return {};
  }
  const result: { code?: string; message?: string; param?: string } = {};
  if (typeof errorObj["code"] === "string") {
    result.code = errorObj["code"];
  }
  if (typeof errorObj["message"] === "string") {
    result.message = errorObj["message"];
  }
  if (typeof errorObj["param"] === "string") {
    result.param = errorObj["param"];
  }
  return result;
}

function extractPhoto(body: unknown): EspressoGeneratedPhoto | undefined {
  if (!isRecord(body)) {
    return undefined;
  }
  const generatedImage = body["generated_image"];
  if (!isRecord(generatedImage)) {
    return undefined;
  }
  const image = generatedImage["image"];
  if (!isRecord(image)) {
    return undefined;
  }
  const format = image["format"];
  const width = image["width"];
  const height = image["height"];
  const b64Json = image["b64_json"];
  if (
    typeof format === "string" &&
    typeof width === "number" &&
    typeof height === "number" &&
    typeof b64Json === "string" &&
    b64Json.length > 0
  ) {
    return { format, width, height, b64Json };
  }
  return undefined;
}

const SVG_DRAWABLE_ELEMENT_RE =
  /<(?:path|rect|circle|ellipse|polygon|polyline|line|text)\b/i;

function isCompleteDrawableSvg(candidate: string): boolean {
  const start = candidate.search(/<svg\b/i);
  const end = candidate.search(/<\/svg>/i);
  if (start < 0 || end < start) {
    return false;
  }
  return SVG_DRAWABLE_ELEMENT_RE.test(candidate.slice(start, end));
}

function extractSvgContent(body: unknown): string | undefined {
  if (!isRecord(body)) {
    return undefined;
  }
  const choices = body["choices"];
  if (Array.isArray(choices) && choices.length > 0) {
    const first = choices[0];
    if (isRecord(first) && isRecord(first["message"])) {
      const content = first["message"]["content"];
      if (typeof content === "string" && isCompleteDrawableSvg(content)) {
        return content;
      }
    }
  }

  const generatedImage = body["generated_image"];
  if (isRecord(generatedImage)) {
    const svg = generatedImage["svg"];
    if (typeof svg === "string" && isCompleteDrawableSvg(svg)) {
      return svg;
    }
  }

  return undefined;
}

function toDrawResult(
  entry: CachedSvgEntry,
  cached: boolean,
  cacheLayer: "memory" | "disk" | "none",
): EspressoDrawResult {
  const result: EspressoDrawResult = {
    svg: entry.svg,
    prompt: entry.prompt,
    resolvedPrompt: entry.resolvedPrompt,
    kind: entry.kind,
    cacheKey: entry.cacheKey,
    cached,
    cacheLayer,
    model: entry.model,
    createdAt: entry.createdAt,
  };
  if (entry.photo !== undefined) {
    result.photo = entry.photo;
  }
  return result;
}

export class EspressoClient {
  readonly baseUrl: string;
  readonly timeoutMs: number;
  readonly maxRetries: 0 = ESPRESSO_MAX_RETRIES;
  readonly cache: SvgPromptCache;
  readonly rateLimiter: SlidingWindowRateLimiter;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;
  private readonly inFlight = new Map<string, Promise<CachedSvgEntry>>();

  constructor(options: EspressoClientOptions) {
    if (options.maxRetries !== undefined && options.maxRetries !== 0) {
      throw new Error("EspressoClient requires maxRetries to be 0.");
    }
    this.apiKey = options.apiKey.trim();
    this.baseUrl = (options.baseUrl ?? DEFAULT_ESPRESSO_BASE_URL).replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs ?? ESPRESSO_DEFAULT_TIMEOUT_MS;
    this.cache = options.cache;
    this.rateLimiter =
      options.rateLimiter ??
      new SlidingWindowRateLimiter({
        maxRequests: ESPRESSO_RATE_LIMIT_PER_SECOND,
        windowMs: ESPRESSO_RATE_LIMIT_WINDOW_MS,
      });
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  async generateDrawing(request: EspressoDrawRequest): Promise<EspressoDrawResult> {
    const rawPrompt = typeof request.prompt === "string" ? request.prompt.trim() : "";
    const rawReferenceImage =
      typeof request.referenceImage === "string" ? request.referenceImage.trim() : "";
    const validatedImage = rawReferenceImage
      ? validateReferenceImageDataUrl(rawReferenceImage, "espresso")
      : undefined;

    if (!rawPrompt && !validatedImage) {
      throw new ApiServiceError({
        status: 400,
        code: "invalid_request",
        param: "prompt",
        provider: "espresso",
        retryable: false,
        message: "Provide either a non-empty prompt or a reference image.",
      });
    }

    const kind: DrawingKind = request.kind ?? "auto";
    const resolvedPrompt = rawPrompt ? resolveEspressoPrompt(rawPrompt, kind) : "";
    if (resolvedPrompt.length > ESPRESSO_MAX_PROMPT_LENGTH) {
      throw new ApiServiceError({
        status: 413,
        code: "request_too_large",
        param: "prompt",
        provider: "espresso",
        retryable: false,
        message: `Prompt exceeds F13 Espresso's ${ESPRESSO_MAX_PROMPT_LENGTH}-character limit.`,
      });
    }

    const labels = Boolean(request.labels);
    const photo = Boolean(request.photo);
    const language = (request.language ?? "en").trim() || "en";
    if (!ESPRESSO_SUPPORTED_LANGUAGES.has(language)) {
      throw new ApiServiceError({
        status: 400,
        code: "invalid_request",
        param: "language",
        provider: "espresso",
        retryable: false,
        message: `Unsupported Espresso language code "${language}".`,
      });
    }

    const cacheKey = buildSvgCacheKey({
      resolvedPrompt,
      labels,
      language,
      photo,
      ...(validatedImage !== undefined
        ? { referenceImageHash: validatedImage.sha256 }
        : {}),
    });

    if (!request.bypassCache) {
      const hit = await this.cache.get(cacheKey);
      if (hit) {
        return toDrawResult(hit.entry, true, hit.layer);
      }

      const existingFlight = this.inFlight.get(cacheKey);
      if (existingFlight) {
        const entry = await existingFlight;
        return toDrawResult(entry, true, "memory");
      }
    }

    if (!this.isConfigured()) {
      throw new ApiServiceError({
        status: 503,
        code: "missing_api_key",
        provider: "espresso",
        retryable: false,
        message: "ESPRESSO_API_KEY is not configured in .env.",
      });
    }

    const execution = this.fetchAndCache({
      cacheKey,
      prompt: rawPrompt || "[reference sketch]",
      resolvedPrompt,
      ...(validatedImage !== undefined
        ? { referenceImageDataUrl: validatedImage.dataUrl }
        : {}),
      kind,
      labels,
      language,
      photo,
    });

    if (!request.bypassCache) {
      this.inFlight.set(cacheKey, execution);
    }

    try {
      const entry = await execution;
      return toDrawResult(entry, false, "none");
    } finally {
      if (this.inFlight.get(cacheKey) === execution) {
        this.inFlight.delete(cacheKey);
      }
    }
  }

  private async fetchAndCache(params: {
    cacheKey: string;
    prompt: string;
    resolvedPrompt: string;
    referenceImageDataUrl?: string;
    kind: DrawingKind;
    labels: boolean;
    language: string;
    photo: boolean;
  }): Promise<CachedSvgEntry> {
    await this.rateLimiter.acquire();

    const userContent: unknown = params.referenceImageDataUrl
      ? [
          {
            type: "image_url",
            image_url: { url: params.referenceImageDataUrl },
          },
          ...(params.resolvedPrompt
            ? [{ type: "text", text: params.resolvedPrompt }]
            : []),
        ]
      : params.resolvedPrompt;

    const payload: Record<string, unknown> = {
      model: ESPRESSO_MODEL,
      messages: [{ role: "user", content: userContent }],
    };
    if (params.labels) {
      payload["labels"] = true;
    }
    if (params.language !== "en") {
      payload["language"] = params.language;
    }
    if (params.photo) {
      payload["photo"] = true;
    }

    let response: Response;
    try {
      // Strictly single attempt (max_retries: 0); never auto-retry on errors.
      response = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw this.mapTransportError(error);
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

    const svg = extractSvgContent(parsedBody);
    if (!svg) {
      throw new ApiServiceError({
        status: 502,
        code: "invalid_svg_response",
        provider: "espresso",
        retryable: true,
        message: "F13 Espresso returned a response without valid SVG content.",
      });
    }

    const entry: CachedSvgEntry = {
      cacheKey: params.cacheKey,
      prompt: params.prompt,
      resolvedPrompt: params.resolvedPrompt,
      kind: params.kind,
      model: ESPRESSO_MODEL,
      createdAt: new Date().toISOString(),
      svg,
    };
    const generatedPhoto = extractPhoto(parsedBody);
    if (generatedPhoto !== undefined) {
      entry.photo = generatedPhoto;
    }

    await this.cache.set(entry);
    return entry;
  }

  private mapTransportError(error: unknown): ApiServiceError {
    const isTimeout =
      error instanceof Error &&
      (error.name === "TimeoutError" || error.name === "AbortError");
    if (isTimeout) {
      return new ApiServiceError({
        status: 504,
        code: "timeout",
        provider: "espresso",
        retryable: true,
        message: `F13 Espresso request timed out after ${Math.round(this.timeoutMs / 1000)}s. Please try again.`,
      });
    }

    const rawMessage = error instanceof Error ? error.message : "Network error";
    const safeMessage = redactSecrets(rawMessage, [this.apiKey]);
    return new ApiServiceError({
      status: 502,
      code: "network_error",
      provider: "espresso",
      retryable: true,
      message: `Could not reach F13 Espresso API: ${safeMessage}`,
    });
  }

  private mapHttpError(
    status: number,
    headers: Headers,
    body: unknown,
  ): ApiServiceError {
    const upstream = extractUpstreamError(body);
    const upstreamMsg = upstream.message
      ? redactSecrets(upstream.message, [this.apiKey])
      : undefined;

    if (status === 422) {
      return new ApiServiceError({
        status: 422,
        code: upstream.code ?? "unsupported_request",
        ...(upstream.param !== undefined ? { param: upstream.param } : {}),
        provider: "espresso",
        retryable: false,
        message:
          upstreamMsg ??
          "This prompt cannot be drawn by F13 Espresso. Describe a concrete object, character, diagram, chart, or map.",
      });
    }

    if (status === 429) {
      const retryAfterSeconds = parseRetryAfterSeconds(headers.get("retry-after")) ?? 1;
      this.rateLimiter.applyCooldown(retryAfterSeconds * 1000);
      return new ApiServiceError({
        status: 429,
        code: upstream.code ?? "rate_limit_exceeded",
        provider: "espresso",
        retryable: true,
        retryAfterSeconds,
        message:
          upstreamMsg ??
          `F13 Espresso rate limit exceeded (max 2 requests/second). Wait ${retryAfterSeconds}s and try again.`,
      });
    }

    if (status === 502) {
      return new ApiServiceError({
        status: 502,
        code: upstream.code ?? "generation_failed",
        provider: "espresso",
        retryable: true,
        message:
          upstreamMsg ??
          "F13 Espresso could not generate the drawing (502). Please try again.",
      });
    }

    if (status === 504) {
      return new ApiServiceError({
        status: 504,
        code: upstream.code ?? "timeout",
        provider: "espresso",
        retryable: true,
        message:
          upstreamMsg ??
          "F13 Espresso timed out while generating the drawing (504). Please try again.",
      });
    }

    if (status === 401) {
      return new ApiServiceError({
        status: 401,
        code: upstream.code ?? "invalid_api_key",
        provider: "espresso",
        retryable: false,
        message:
          "F13 Espresso rejected ESPRESSO_API_KEY (missing, invalid, or past its 48-hour expiry).",
      });
    }

    return new ApiServiceError({
      status,
      code: upstream.code ?? `http_${status}`,
      ...(upstream.param !== undefined ? { param: upstream.param } : {}),
      provider: "espresso",
      retryable: status >= 500,
      message: upstreamMsg ?? `F13 Espresso request failed with HTTP ${status}.`,
    });
  }
}
