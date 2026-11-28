import crypto from "node:crypto";
import fs from "node:fs";
import fsp from "node:fs/promises";
import path from "node:path";
import type {
  DrawingKind,
  EspressoGeneratedPhoto,
  SvgCacheStats,
} from "./types.js";

export interface SvgCacheKeyInput {
  resolvedPrompt: string;
  labels: boolean;
  language: string;
  photo: boolean;
  referenceImageHash?: string;
}

export interface CachedSvgEntry {
  cacheKey: string;
  prompt: string;
  resolvedPrompt: string;
  kind: DrawingKind;
  model: string;
  createdAt: string;
  svg: string;
  photo?: EspressoGeneratedPhoto;
}

interface DiskSvgMeta {
  cacheKey: string;
  prompt: string;
  resolvedPrompt: string;
  kind: DrawingKind;
  model: string;
  createdAt: string;
  photo?: EspressoGeneratedPhoto;
}

export interface SvgCacheLookup {
  entry: CachedSvgEntry;
  layer: "memory" | "disk";
}

export interface SvgCacheOptions {
  cacheDir: string;
  maxMemoryEntries?: number;
}

export function normalizePromptForCache(prompt: string): string {
  return prompt.trim().replace(/\s+/g, " ");
}

export function buildSvgCacheKey(input: SvgCacheKeyInput): string {
  const payload: Record<string, unknown> = {
    v: 1,
    prompt: normalizePromptForCache(input.resolvedPrompt),
    labels: input.labels,
    language: input.language,
    photo: input.photo,
  };
  if (input.referenceImageHash) {
    payload["referenceImageHash"] = input.referenceImageHash;
  }
  const canonical = JSON.stringify(payload);
  return crypto.createHash("sha256").update(canonical, "utf8").digest("hex");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parsePhoto(value: unknown): EspressoGeneratedPhoto | undefined {
  if (!isRecord(value)) {
    return undefined;
  }
  const format = value["format"];
  const width = value["width"];
  const height = value["height"];
  const b64Json = value["b64Json"];
  if (
    typeof format === "string" &&
    typeof width === "number" &&
    typeof height === "number" &&
    typeof b64Json === "string"
  ) {
    return { format, width, height, b64Json };
  }
  return undefined;
}

function parseDiskMeta(raw: unknown): DiskSvgMeta | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const cacheKey = raw["cacheKey"];
  const prompt = raw["prompt"];
  const resolvedPrompt = raw["resolvedPrompt"];
  const kind = raw["kind"];
  const model = raw["model"];
  const createdAt = raw["createdAt"];
  if (
    typeof cacheKey !== "string" ||
    typeof prompt !== "string" ||
    typeof resolvedPrompt !== "string" ||
    typeof kind !== "string" ||
    typeof model !== "string" ||
    typeof createdAt !== "string"
  ) {
    return undefined;
  }

  const parsedKind: DrawingKind =
    kind === "map" ||
    kind === "npc" ||
    kind === "drawing" ||
    kind === "diagram" ||
    kind === "chart"
      ? kind
      : "auto";

  const meta: DiskSvgMeta = {
    cacheKey,
    prompt,
    resolvedPrompt,
    kind: parsedKind,
    model,
    createdAt,
  };
  const photo = parsePhoto(raw["photo"]);
  if (photo !== undefined) {
    meta.photo = photo;
  }
  return meta;
}

export class SvgPromptCache {
  readonly cacheDir: string;
  private readonly maxMemoryEntries: number;
  private readonly memory = new Map<string, CachedSvgEntry>();

  constructor(options: SvgCacheOptions) {
    this.cacheDir = options.cacheDir;
    this.maxMemoryEntries = Math.max(1, options.maxMemoryEntries ?? 100);
  }

  async get(cacheKey: string): Promise<SvgCacheLookup | undefined> {
    const inMemory = this.memory.get(cacheKey);
    if (inMemory) {
      // Refresh LRU position.
      this.memory.delete(cacheKey);
      this.memory.set(cacheKey, inMemory);
      return { entry: inMemory, layer: "memory" };
    }

    const fromDisk = await this.readFromDisk(cacheKey);
    if (!fromDisk) {
      return undefined;
    }

    this.putInMemory(fromDisk);
    return { entry: fromDisk, layer: "disk" };
  }

  async set(entry: CachedSvgEntry): Promise<void> {
    this.putInMemory(entry);
    await this.writeToDisk(entry);
  }

  getStats(): SvgCacheStats {
    let diskEntries = 0;
    try {
      if (fs.existsSync(this.cacheDir)) {
        const files = fs.readdirSync(this.cacheDir);
        for (const name of files) {
          if (name.endsWith(".svg")) {
            diskEntries += 1;
          }
        }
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

  private putInMemory(entry: CachedSvgEntry): void {
    if (this.memory.has(entry.cacheKey)) {
      this.memory.delete(entry.cacheKey);
    } else if (this.memory.size >= this.maxMemoryEntries) {
      const oldestKey = this.memory.keys().next().value;
      if (oldestKey !== undefined) {
        this.memory.delete(oldestKey);
      }
    }
    this.memory.set(entry.cacheKey, entry);
  }

  private getSvgPath(cacheKey: string): string {
    return path.join(this.cacheDir, `${cacheKey}.svg`);
  }

  private getMetaPath(cacheKey: string): string {
    return path.join(this.cacheDir, `${cacheKey}.meta.json`);
  }

  private async readFromDisk(cacheKey: string): Promise<CachedSvgEntry | undefined> {
    const svgPath = this.getSvgPath(cacheKey);
    const metaPath = this.getMetaPath(cacheKey);
    try {
      const [svg, metaRaw] = await Promise.all([
        fsp.readFile(svgPath, "utf8"),
        fsp.readFile(metaPath, "utf8"),
      ]);
      if (
        !/<svg\b/i.test(svg) ||
        !/<\/svg>/i.test(svg) ||
        !/<(?:path|rect|circle|ellipse|polygon|polyline|line|text)\b/i.test(svg)
      ) {
        return undefined;
      }
      const meta = parseDiskMeta(JSON.parse(metaRaw) as unknown);
      if (!meta || meta.cacheKey !== cacheKey) {
        return undefined;
      }
      const entry: CachedSvgEntry = {
        cacheKey: meta.cacheKey,
        prompt: meta.prompt,
        resolvedPrompt: meta.resolvedPrompt,
        kind: meta.kind,
        model: meta.model,
        createdAt: meta.createdAt,
        svg,
      };
      if (meta.photo !== undefined) {
        entry.photo = meta.photo;
      }
      return entry;
    } catch {
      return undefined;
    }
  }

  private async writeToDisk(entry: CachedSvgEntry): Promise<void> {
    await fsp.mkdir(this.cacheDir, { recursive: true });
    const suffix = `${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const svgPath = this.getSvgPath(entry.cacheKey);
    const metaPath = this.getMetaPath(entry.cacheKey);
    const tmpSvgPath = `${svgPath}.${suffix}.tmp`;
    const tmpMetaPath = `${metaPath}.${suffix}.tmp`;

    const meta: DiskSvgMeta = {
      cacheKey: entry.cacheKey,
      prompt: entry.prompt,
      resolvedPrompt: entry.resolvedPrompt,
      kind: entry.kind,
      model: entry.model,
      createdAt: entry.createdAt,
    };
    if (entry.photo !== undefined) {
      meta.photo = entry.photo;
    }

    try {
      await Promise.all([
        fsp.writeFile(tmpSvgPath, entry.svg, "utf8"),
        fsp.writeFile(tmpMetaPath, JSON.stringify(meta, null, 2), "utf8"),
      ]);
      await Promise.all([
        fsp.rename(tmpSvgPath, svgPath),
        fsp.rename(tmpMetaPath, metaPath),
      ]);
    } catch (error) {
      await Promise.allSettled([
        fsp.unlink(tmpSvgPath),
        fsp.unlink(tmpMetaPath),
      ]);
      throw error;
    }
  }
}
