import { loadServerConfig, redactSecrets, type ServerConfig } from "./env.js";
import {
  ESPRESSO_MAX_RETRIES,
  ESPRESSO_MODEL,
  ESPRESSO_RATE_LIMIT_PER_SECOND,
  EspressoClient,
} from "./espressoClient.js";
import { GeminiNpcCompiler } from "./geminiClient.js";
import { SlidingWindowRateLimiter } from "./rateLimiter.js";
import { SvgPromptCache } from "./svgCache.js";
import {
  ApiServiceError,
  type ApiErrorPayload,
  type ApiResult,
  type ApiStatusResult,
  type CategorizeBlueprintRequest,
  type CategorizeBlueprintResult,
  type CompileNpcLoopRequest,
  type CompileNpcLoopResult,
  type DraftNpcRequest,
  type DraftNpcResult,
  type EspressoDrawRequest,
  type EspressoDrawResult,
  type EvaluateNpcFitRequest,
  type EvaluateNpcFitResult,
  type EvaluateStructureRedrawRequest,
  type EvaluateStructureRedrawResult,
  type EvaluateStructureRequest,
  type EvaluateStructureResult,
  type LocateStructureAnchorsRequest,
  type LocateStructureAnchorsResult,
  type NormalizeNpcStepRequest,
  type NormalizeNpcStepResult,
} from "./types.js";

export interface CartographerApiServiceOptions {
  config?: ServerConfig;
  cwd?: string;
  envPath?: string;
  cacheDir?: string;
  espressoFetch?: typeof fetch;
  geminiFetch?: typeof fetch;
  espressoRateLimiter?: SlidingWindowRateLimiter;
}

export class CartographerApiService {
  readonly espresso: EspressoClient;
  readonly gemini: GeminiNpcCompiler;
  readonly cache: SvgPromptCache;
  private readonly secrets: readonly string[];
  private httpPort: number | undefined;

  constructor(options: CartographerApiServiceOptions = {}) {
    const config =
      options.config ??
      loadServerConfig({
        ...(options.cwd !== undefined ? { cwd: options.cwd } : {}),
        ...(options.envPath !== undefined ? { envPath: options.envPath } : {}),
        ...(options.cacheDir !== undefined ? { cacheDir: options.cacheDir } : {}),
      });

    this.secrets = [
      config.espressoApiKey,
      config.geminiApiKey,
      config.gradiumApiKey ?? "",
    ];
    this.cache = new SvgPromptCache({ cacheDir: config.cacheDir });

    this.espresso = new EspressoClient({
      apiKey: config.espressoApiKey,
      baseUrl: config.espressoBaseUrl,
      maxRetries: ESPRESSO_MAX_RETRIES,
      cache: this.cache,
      ...(options.espressoRateLimiter !== undefined
        ? { rateLimiter: options.espressoRateLimiter }
        : {}),
      ...(options.espressoFetch !== undefined
        ? { fetchImpl: options.espressoFetch }
        : {}),
    });

    this.gemini = new GeminiNpcCompiler({
      apiKey: config.geminiApiKey,
      baseUrl: config.geminiBaseUrl,
      model: config.geminiModel,
      ...(options.geminiFetch !== undefined ? { fetchImpl: options.geminiFetch } : {}),
    });
  }

  setHttpPort(port: number | undefined): void {
    this.httpPort = port;
  }

  getStatus(): ApiStatusResult {
    const status: ApiStatusResult = {
      espressoConfigured: this.espresso.isConfigured(),
      geminiConfigured: this.gemini.isConfigured(),
      espressoModel: ESPRESSO_MODEL,
      espressoMaxRetries: ESPRESSO_MAX_RETRIES,
      espressoRateLimitPerSecond: ESPRESSO_RATE_LIMIT_PER_SECOND,
      geminiModel: this.gemini.model,
      cache: this.cache.getStats(),
    };
    if (this.httpPort !== undefined) {
      status.httpPort = this.httpPort;
    }
    return status;
  }

  async generateDrawing(
    request: EspressoDrawRequest,
  ): Promise<ApiResult<EspressoDrawResult>> {
    try {
      const data = await this.espresso.generateDrawing(request);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: this.toSafeError(error, "espresso") };
    }
  }

  async compileNpcLoop(
    request: CompileNpcLoopRequest,
  ): Promise<ApiResult<CompileNpcLoopResult>> {
    try {
      const data = await this.gemini.compileNpcLoop(request);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: this.toSafeError(error, "gemini") };
    }
  }

  async evaluateStructure(
    request: EvaluateStructureRequest,
  ): Promise<ApiResult<EvaluateStructureResult>> {
    try {
      const data = await this.gemini.evaluateStructure(request);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: this.toSafeError(error, "gemini") };
    }
  }

  async evaluateStructureRedraw(
    request: EvaluateStructureRedrawRequest,
  ): Promise<ApiResult<EvaluateStructureRedrawResult>> {
    try {
      const data = await this.gemini.evaluateStructureRedraw(request);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: this.toSafeError(error, "gemini") };
    }
  }

  async evaluateNpcFit(
    request: EvaluateNpcFitRequest,
  ): Promise<ApiResult<EvaluateNpcFitResult>> {
    try {
      const data = await this.gemini.evaluateNpcFit(request);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: this.toSafeError(error, "gemini") };
    }
  }

  async draftNpc(
    request: DraftNpcRequest,
  ): Promise<ApiResult<DraftNpcResult>> {
    try {
      const data = await this.gemini.draftNpc(request);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: this.toSafeError(error, "gemini") };
    }
  }

  async normalizeNpcStep(
    request: NormalizeNpcStepRequest,
  ): Promise<ApiResult<NormalizeNpcStepResult>> {
    try {
      const data = await this.gemini.normalizeNpcStep(request);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: this.toSafeError(error, "gemini") };
    }
  }

  async categorizeBlueprint(
    request: CategorizeBlueprintRequest,
  ): Promise<ApiResult<CategorizeBlueprintResult>> {
    try {
      const data = await this.gemini.categorizeBlueprint(request);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: this.toSafeError(error, "gemini") };
    }
  }

  async locateStructureAnchors(
    request: LocateStructureAnchorsRequest,
  ): Promise<ApiResult<LocateStructureAnchorsResult>> {
    try {
      const data = await this.gemini.locateStructureAnchors(request);
      return { ok: true, data };
    } catch (error) {
      return { ok: false, error: this.toSafeError(error, "gemini") };
    }
  }

  private toSafeError(
    error: unknown,
    fallbackProvider: "espresso" | "gemini" | "gradium" | "server",
  ): ApiErrorPayload {
    if (error instanceof ApiServiceError) {
      const payload = error.toPayload();
      return {
        ...payload,
        message: redactSecrets(payload.message, this.secrets),
      };
    }

    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return {
      status: 500,
      code: "internal_error",
      provider: fallbackProvider,
      retryable: false,
      message: redactSecrets(message, this.secrets),
    };
  }
}
