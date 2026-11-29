import fs from "node:fs";
import path from "node:path";

export const DEFAULT_ESPRESSO_BASE_URL =
  "https://ls-espresso-openai-yezmxbhcwq-ew.a.run.app/v1";
export const DEFAULT_GEMINI_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta";
export const DEFAULT_GEMINI_MODEL = "gemini-3.8-flash";
export const DEFAULT_GRADIUM_BASE_URL = "https://api.gradium.ai/api";
export const DEFAULT_HTTP_PORT = 3000;

export interface ServerConfig {
  espressoApiKey: string;
  geminiApiKey: string;
  gradiumApiKey?: string;
  espressoBaseUrl: string;
  geminiBaseUrl: string;
  geminiModel: string;
  gradiumBaseUrl?: string;
  port: number;
  cacheDir: string;
  audioCacheDir?: string;
  envFilePath: string | undefined;
}

export interface LoadEnvOptions {
  cwd?: string;
  envPath?: string;
  targetEnv?: Record<string, string | undefined>;
  override?: boolean;
}

function unquoteEnvValue(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length >= 2) {
    const first = trimmed[0];
    const last = trimmed[trimmed.length - 1];
    if (first === '"' && last === '"') {
      return trimmed
        .slice(1, -1)
        .replace(/\\n/g, "\n")
        .replace(/\\r/g, "\r")
        .replace(/\\t/g, "\t")
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, "\\");
    }
    if (first === "'" && last === "'") {
      return trimmed.slice(1, -1);
    }
  }

  // Strip trailing inline comments for unquoted values (`KEY=val # comment`).
  const commentIndex = trimmed.search(/\s+#/);
  return commentIndex >= 0 ? trimmed.slice(0, commentIndex).trim() : trimmed;
}

export function parseDotEnv(content: string): Record<string, string> {
  const parsed: Record<string, string> = {};
  const lines = content.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const withoutExport = line.startsWith("export ") ? line.slice(7).trim() : line;
    const eqIndex = withoutExport.indexOf("=");
    if (eqIndex <= 0) {
      continue;
    }

    const key = withoutExport.slice(0, eqIndex).trim();
    if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key)) {
      continue;
    }

    const rawValue = withoutExport.slice(eqIndex + 1);
    parsed[key] = unquoteEnvValue(rawValue);
  }

  return parsed;
}

export function loadDotEnvFile(options: LoadEnvOptions = {}): string | undefined {
  const cwd = options.cwd ?? process.cwd();
  const envPath = options.envPath ?? path.join(cwd, ".env");
  const targetEnv = options.targetEnv ?? process.env;
  const override = options.override ?? false;

  if (!fs.existsSync(envPath)) {
    return undefined;
  }

  const content = fs.readFileSync(envPath, "utf8");
  const parsed = parseDotEnv(content);

  for (const [key, value] of Object.entries(parsed)) {
    const existing = targetEnv[key];
    if (override || existing === undefined || existing === "") {
      targetEnv[key] = value;
    }
  }

  return envPath;
}

function isPlaceholderKey(value: string): boolean {
  const normalized = value.trim();
  return (
    normalized.length === 0 ||
    /^your_[a-z0-9_]+_here$/i.test(normalized) ||
    /^replace_me/i.test(normalized)
  );
}

function parsePort(raw: string | undefined): number {
  if (!raw) {
    return DEFAULT_HTTP_PORT;
  }
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < 1 || parsed > 65535) {
    return DEFAULT_HTTP_PORT;
  }
  return parsed;
}

export function loadServerConfig(options: {
  cwd?: string;
  envPath?: string;
  cacheDir?: string;
  env?: Record<string, string | undefined>;
} = {}): ServerConfig {
  const cwd = options.cwd ?? process.cwd();
  const targetEnv = options.env ?? process.env;
  const loadOpts: LoadEnvOptions = { cwd, targetEnv };
  if (options.envPath !== undefined) {
    loadOpts.envPath = options.envPath;
  }
  const loadedPath = loadDotEnvFile(loadOpts);

  const rawEspresso = (targetEnv["ESPRESSO_API_KEY"] ?? "").trim();
  const rawGemini = (targetEnv["GEMINI_API_KEY"] ?? "").trim();
  const rawGradium = (targetEnv["GRADIUM_API_KEY"] ?? "").trim();

  const espressoApiKey = isPlaceholderKey(rawEspresso) ? "" : rawEspresso;
  const geminiApiKey = isPlaceholderKey(rawGemini) ? "" : rawGemini;
  const gradiumApiKey = isPlaceholderKey(rawGradium) ? "" : rawGradium;

  const espressoBaseUrl = (
    targetEnv["ESPRESSO_BASE_URL"]?.trim() || DEFAULT_ESPRESSO_BASE_URL
  ).replace(/\/+$/, "");

  const geminiBaseUrl = (
    targetEnv["GEMINI_BASE_URL"]?.trim() || DEFAULT_GEMINI_BASE_URL
  ).replace(/\/+$/, "");

  const gradiumBaseUrl = (
    targetEnv["GRADIUM_BASE_URL"]?.trim() || DEFAULT_GRADIUM_BASE_URL
  ).replace(/\/+$/, "");

  const geminiModel = targetEnv["GEMINI_MODEL"]?.trim() || DEFAULT_GEMINI_MODEL;
  const port = parsePort(targetEnv["PORT"]);
  const cacheDir =
    options.cacheDir ??
    targetEnv["CARTOGRAPHER_CACHE_DIR"]?.trim() ??
    path.join(cwd, ".cache", "svg");
  const audioCacheDir =
    targetEnv["CARTOGRAPHER_AUDIO_CACHE_DIR"]?.trim() ??
    path.join(path.dirname(cacheDir), "audio");

  return {
    espressoApiKey,
    geminiApiKey,
    gradiumApiKey,
    espressoBaseUrl,
    geminiBaseUrl,
    geminiModel,
    gradiumBaseUrl,
    port,
    cacheDir,
    audioCacheDir,
    envFilePath: loadedPath,
  };
}

/** Strips any known secret values before returning errors or logging messages. */
export function redactSecrets(
  text: string,
  secrets: ReadonlyArray<string | undefined>,
): string {
  let result = text;
  for (const secret of secrets) {
    if (!secret || secret.length < 4) {
      continue;
    }
    result = result.split(secret).join("[REDACTED]");
  }
  result = result.replace(/Bearer\s+[A-Za-z0-9._~+/=-]{8,}/gi, "Bearer [REDACTED]");
  return result;
}
