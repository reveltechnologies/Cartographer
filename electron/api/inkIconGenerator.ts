import fs from "node:fs";
import path from "node:path";

import type { EspressoClient } from "./espressoClient.js";

export interface InkIconGenerationSpec {
  id: string;
  filename: string;
  prompt: string;
}

export interface InkIconGenerationItemResult {
  id: string;
  filePath: string;
  status: "existing" | "generated" | "failed";
  cacheLayer?: "memory" | "disk" | "none";
  error?: string;
}

export interface EnsureInkIconsOptions {
  icons: ReadonlyArray<InkIconGenerationSpec>;
  outputDir: string;
  espressoClient: Pick<EspressoClient, "generateDrawing">;
  sanitizeSvg?: (rawSvg: string) => string;
  force?: boolean;
}

function isValidLocalSvgFile(filePath: string): boolean {
  try {
    const content = fs.readFileSync(filePath, "utf8");
    return /<svg\b/i.test(content) && /<\/svg>/i.test(content);
  } catch {
    return false;
  }
}

/**
 * Generates hand-inked UI & resource icons once via F13 Espresso (respecting
 * its 2 req/s rate limit, cache, and max_retries: 0) and writes them to local
 * SVG files on disk. Subsequent runs skip any icon that already exists locally.
 */
export async function ensureInkIconsOnDisk(
  options: EnsureInkIconsOptions,
): Promise<InkIconGenerationItemResult[]> {
  fs.mkdirSync(options.outputDir, { recursive: true });

  const results: InkIconGenerationItemResult[] = [];
  for (const icon of options.icons) {
    const filePath = path.join(options.outputDir, icon.filename);

    if (!options.force && isValidLocalSvgFile(filePath)) {
      results.push({
        id: icon.id,
        filePath,
        status: "existing",
      });
      continue;
    }

    try {
      const drawn = await options.espressoClient.generateDrawing({
        prompt: icon.prompt,
        kind: "drawing",
      });

      const finalSvg = options.sanitizeSvg
        ? options.sanitizeSvg(drawn.svg)
        : drawn.svg;

      const tmpPath = `${filePath}.${process.pid}.tmp`;
      fs.writeFileSync(tmpPath, finalSvg, "utf8");
      fs.renameSync(tmpPath, filePath);

      results.push({
        id: icon.id,
        filePath,
        status: "generated",
        cacheLayer: drawn.cacheLayer,
      });
    } catch (error) {
      results.push({
        id: icon.id,
        filePath,
        status: "failed",
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return results;
}
