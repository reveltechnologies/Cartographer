import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DEFAULT_GRADIUM_BASE_URL } from "./env.js";
import {
  ApiServiceError,
  type AudioCacheStats,
  type GradiumTtsRequest,
  type GradiumTtsResult,
  type GradiumVoiceOption,
} from "./types.js";

export const GRADIUM_TTS_MODEL = "default" as const;

/**
 * Curated medieval-ready subset of Gradium's official English flagship voices.
 * Sharing this 8-voice cast across NPCs lets Gemini reuse short greetings and
 * ambient chatter through our persistent audio cache with zero extra credits!
 */
export const GRADIUM_MEDIEVAL_VOICES: ReadonlyArray<GradiumVoiceOption> = [
  {
    id: "2rvLkgYrTjtRKncj",
    name: "Warren",
    archetype: "Deep Noble",
    gender: "masculine",
    accent: "US",
    description: "Low, chest-deep resonance — ideal for Kings, Lords, Knights, and Blacksmiths.",
  },
  {
    id: "So1JQqkLvBzUhTIP",
    name: "Lydia",
    archetype: "Crisp Royal",
    gender: "feminine",
    accent: "GB",
    description: "Lifted, crisp British voice — ideal for Queens, Stewards, and Healers.",
  },
  {
    id: "A255XGZGUmCRQF3X",
    name: "Jasper",
    archetype: "Warm Villager",
    gender: "masculine",
    accent: "GB",
    description: "Gentle British lilt — ideal for Bakers, Merchants, and Innkeepers.",
  },
  {
    id: "x69x43aS-5mVLCX2",
    name: "Christian",
    archetype: "Wise Scholar",
    gender: "masculine",
    accent: "GB",
    description: "Warm scholarly British tone — ideal for Scribes, Wizards, and Sages.",
  },
  {
    id: "aq7ltaIQ6ZJUY0jR",
    name: "Haley",
    archetype: "Storyteller",
    gender: "feminine",
    accent: "GB",
    description: "Confident warm British storyteller — ideal for Tavern Keepers and Herbalists.",
  },
  {
    id: "IBVzgY91NZ1IJ0oP",
    name: "Benjamin",
    archetype: "Lively Bard",
    gender: "masculine",
    accent: "GB",
    description: "Joyful master-of-ceremony flair — ideal for Bards, Jesters, and Heralds.",
  },
  {
    id: "Bla6SbVMczYnOhfK",
    name: "Marlowe",
    archetype: "Bright Sprite",
    gender: "feminine",
    accent: "US",
    description: "Bubbly warm charm — ideal for Fairies, Apprentices, and cheerful folk.",
  },
  {
    id: "P0GYBrxlhTy5CC87",
    name: "Charles",
    archetype: "Steady Guard",
    gender: "masculine",
    accent: "GB",
    description: "Warm reliable British baritone — ideal for Guards, Watchmen, and Farmers.",
  },
];

export const DEFAULT_GRADIUM_VOICE_ID = GRADIUM_MEDIEVAL_VOICES[2]!.id; // Jasper

export function findGradiumVoiceById(voiceId: string | undefined): GradiumVoiceOption {
  if (voiceId) {
    const found = GRADIUM_MEDIEVAL_VOICES.find((v) => v.id === voiceId);
    if (found) {
      return found;
    }
  }
  return GRADIUM_MEDIEVAL_VOICES[2]!;
}

/** Deterministic medieval voice picker used when Gemini is offline or as fallback. */
export function pickFallbackGradiumVoice(
  npcName: string,
  role: string,
  isRuler = false,
): GradiumVoiceOption {
  const combined = `${npcName} ${role}`.toLowerCase();
  if (/\b(queen|lady|duchess|empress|princess|matron|nun|priestess)\b/.test(combined)) {
    return GRADIUM_MEDIEVAL_VOICES[1]!; // Lydia
  }
  if (isRuler || /\b(king|lord|duke|emperor|knight|blacksmith|smithy|forge|armorer)\b/.test(combined)) {
    return GRADIUM_MEDIEVAL_VOICES[0]!; // Warren
  }
  if (/\b(wizard|mage|scribe|scholar|alchemist|sage|monk|librarian|inventor|tinker)\b/.test(combined)) {
    return GRADIUM_MEDIEVAL_VOICES[3]!; // Christian
  }
  if (/\b(bard|jester|joker|clown|minstrel|herald|crier|entertainer)\b/.test(combined)) {
    return GRADIUM_MEDIEVAL_VOICES[5]!; // Benjamin
  }
  if (/\b(fairy|pixie|sprite|apprentice|girl|maiden|child)\b/.test(combined)) {
    return GRADIUM_MEDIEVAL_VOICES[6]!; // Marlowe
  }
  if (/\b(herbalist|weaver|healer|barmaid|witch|sister|woman|mother|tavern\s*keeper|innkeeper)\b/.test(combined)) {
    return GRADIUM_MEDIEVAL_VOICES[4]!; // Haley
  }
  if (/\b(guard|watchman|watch|captain|soldier|archer|farmer|woodcutter|mason|miller)\b/.test(combined)) {
    return GRADIUM_MEDIEVAL_VOICES[7]!; // Charles
  }
  return GRADIUM_MEDIEVAL_VOICES[2]!; // Jasper
}

export function normalizeSpeechText(text: string): string {
  return text.trim().replace(/\s+/g, " ").slice(0, 220);
}

export function computeAudioCacheKey(
  voiceId: string,
  text: string,
  paddingBonus = 0,
): string {
  const canonical = JSON.stringify({
    v: voiceId.trim(),
    t: normalizeSpeechText(text).toLowerCase(),
    p: Number(paddingBonus.toFixed(1)),
  });
  return crypto.createHash("sha256").update(canonical).digest("hex").slice(0, 28);
}

interface CachedAudioRecord {
  audioDataUrl: string;
  byteLength: number;
  createdAt: string;
}

export class AudioPromptCache {
  private readonly memory = new Map<string, CachedAudioRecord>();
  private readonly cacheDir: string;
  private readonly maxMemoryEntries: number;
  private diskReady = false;

  constructor(options: { cacheDir: string; maxMemoryEntries?: number }) {
    this.cacheDir = options.cacheDir;
    this.maxMemoryEntries = Math.max(20, options.maxMemoryEntries ?? 240);
  }

  private ensureDir(): boolean {
    if (this.diskReady) {
      return true;
    }
    try {
      fs.mkdirSync(this.cacheDir, { recursive: true });
      this.diskReady = true;
      return true;
    } catch {
      return false;
    }
  }

  private wavPath(key: string): string {
    return path.join(this.cacheDir, `${key}.wav`);
  }

  get(
    key: string,
  ): { record: CachedAudioRecord; layer: "memory" | "disk" } | undefined {
    const mem = this.memory.get(key);
    if (mem) {
      return { record: mem, layer: "memory" };
    }
    if (!this.ensureDir()) {
      return undefined;
    }
    const filePath = this.wavPath(key);
    if (!fs.existsSync(filePath)) {
      return undefined;
    }
    try {
      const buf = fs.readFileSync(filePath);
      if (buf.byteLength < 44) {
        return undefined;
      }
      const stat = fs.statSync(filePath);
      const record: CachedAudioRecord = {
        audioDataUrl: `data:audio/wav;base64,${buf.toString("base64")}`,
        byteLength: buf.byteLength,
        createdAt: stat.mtime.toISOString(),
      };
      this.putMemory(key, record);
      return { record, layer: "disk" };
    } catch {
      return undefined;
    }
  }

  set(key: string, wavBuffer: Buffer): CachedAudioRecord {
    const record: CachedAudioRecord = {
      audioDataUrl: `data:audio/wav;base64,${wavBuffer.toString("base64")}`,
      byteLength: wavBuffer.byteLength,
      createdAt: new Date().toISOString(),
    };
    this.putMemory(key, record);
    if (this.ensureDir()) {
      try {
        fs.writeFileSync(this.wavPath(key), wavBuffer);
      } catch {
        // Non-fatal: in-memory cache still holds the audio.
      }
    }
    return record;
  }

  private putMemory(key: string, record: CachedAudioRecord): void {
    if (this.memory.size >= this.maxMemoryEntries && !this.memory.has(key)) {
      const oldest = this.memory.keys().next().value;
      if (oldest !== undefined) {
        this.memory.delete(oldest);
      }
    }
    this.memory.set(key, record);
  }

  getStats(): AudioCacheStats {
    let diskEntries = 0;
    try {
      if (fs.existsSync(this.cacheDir)) {
        diskEntries = fs
          .readdirSync(this.cacheDir)
          .filter((f) => f.endsWith(".wav")).length;
      }
    } catch {
      diskEntries = 0;
    }
    return {
      memoryEntries: this.memory.size,
      diskEntries,
      cacheDir: this.cacheDir,
    };
  }
}

export interface GradiumClientOptions {
  apiKey: string;
  baseUrl?: string;
  cache: AudioPromptCache;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

export class GradiumClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  readonly cache: AudioPromptCache;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly inflight = new Map<string, Promise<GradiumTtsResult>>();

  constructor(options: GradiumClientOptions) {
    this.apiKey = options.apiKey.trim();
    this.baseUrl = (options.baseUrl ?? DEFAULT_GRADIUM_BASE_URL).replace(/\/+$/, "");
    this.cache = options.cache;
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 25_000;
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  getVoices(): ReadonlyArray<GradiumVoiceOption> {
    return GRADIUM_MEDIEVAL_VOICES;
  }

  async synthesizeSpeech(request: GradiumTtsRequest): Promise<GradiumTtsResult> {
    const text = normalizeSpeechText(request.text ?? "");
    if (!text) {
      throw new ApiServiceError({
        status: 400,
        code: "invalid_request",
        param: "text",
        provider: "gradium",
        retryable: false,
        message: "Provide speech text for Gradium TTS.",
      });
    }

    const voice = findGradiumVoiceById(request.voiceId);
    const paddingBonus =
      typeof request.paddingBonus === "number" && Number.isFinite(request.paddingBonus)
        ? Math.max(-3, Math.min(3, Number(request.paddingBonus.toFixed(1))))
        : 0;
    const cacheKey = computeAudioCacheKey(voice.id, text, paddingBonus);

    if (!request.bypassCache) {
      const cached = this.cache.get(cacheKey);
      if (cached) {
        return {
          audioDataUrl: cached.record.audioDataUrl,
          text,
          voiceId: voice.id,
          voiceName: voice.name,
          cacheKey,
          cached: true,
          cacheLayer: cached.layer,
          byteLength: cached.record.byteLength,
          createdAt: cached.record.createdAt,
        };
      }
      const pending = this.inflight.get(cacheKey);
      if (pending) {
        return pending;
      }
    }

    if (!this.isConfigured()) {
      throw new ApiServiceError({
        status: 503,
        code: "gradium_not_configured",
        provider: "gradium",
        retryable: false,
        message: "GRADIUM_API_KEY is not configured in .env.",
      });
    }

    const task = this.fetchSpeechFromGradium(voice, text, paddingBonus, cacheKey);
    if (!request.bypassCache) {
      this.inflight.set(cacheKey, task);
    }
    try {
      return await task;
    } finally {
      this.inflight.delete(cacheKey);
    }
  }

  private async fetchSpeechFromGradium(
    voice: GradiumVoiceOption,
    text: string,
    paddingBonus: number,
    cacheKey: string,
  ): Promise<GradiumTtsResult> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const bodyPayload: Record<string, unknown> = {
        text,
        voice_id: voice.id,
        model_name: GRADIUM_TTS_MODEL,
        output_format: "wav",
        only_audio: true,
      };
      if (paddingBonus !== 0) {
        bodyPayload["json_config"] = { padding_bonus: paddingBonus };
      }

      const response = await this.fetchImpl(`${this.baseUrl}/speech/tts`, {
        method: "POST",
        headers: {
          "x-api-key": this.apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(bodyPayload),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => "");
        const retryAfterRaw = response.headers.get("retry-after");
        const retryAfter = retryAfterRaw ? Number.parseFloat(retryAfterRaw) : undefined;
        throw new ApiServiceError({
          status: response.status,
          code:
            response.status === 401 || response.status === 403
              ? "gradium_auth_error"
              : response.status === 402
                ? "gradium_credits_exhausted"
                : response.status === 429
                  ? "rate_limited"
                  : "gradium_upstream_error",
          provider: "gradium",
          retryable: response.status === 429 || response.status >= 500,
          ...(retryAfter !== undefined && Number.isFinite(retryAfter)
            ? { retryAfterSeconds: retryAfter }
            : {}),
          message:
            errText.trim().slice(0, 220) ||
            `Gradium TTS request failed with HTTP ${response.status}.`,
        });
      }

      const arrayBuf = await response.arrayBuffer();
      const wavBuffer = Buffer.from(arrayBuf);
      if (wavBuffer.byteLength < 44) {
        throw new ApiServiceError({
          status: 502,
          code: "invalid_audio_response",
          provider: "gradium",
          retryable: true,
          message: "Gradium returned an empty or truncated WAV audio payload.",
        });
      }

      const stored = this.cache.set(cacheKey, wavBuffer);
      return {
        audioDataUrl: stored.audioDataUrl,
        text,
        voiceId: voice.id,
        voiceName: voice.name,
        cacheKey,
        cached: false,
        cacheLayer: "none",
        byteLength: stored.byteLength,
        createdAt: stored.createdAt,
      };
    } catch (error) {
      if (error instanceof ApiServiceError) {
        throw error;
      }
      const isAbort = error instanceof Error && error.name === "AbortError";
      throw new ApiServiceError({
        status: isAbort ? 504 : 502,
        code: isAbort ? "gradium_timeout" : "gradium_network_error",
        provider: "gradium",
        retryable: true,
        message: isAbort
          ? "Gradium TTS timed out."
          : error instanceof Error
            ? error.message
            : "Failed to reach Gradium TTS.",
      });
    } finally {
      clearTimeout(timer);
    }
  }
}
