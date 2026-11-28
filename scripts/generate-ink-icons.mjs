import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadServerConfig } from "../build/electron/api/env.js";
import {
  ESPRESSO_RATE_LIMIT_PER_SECOND,
  ESPRESSO_RATE_LIMIT_WINDOW_MS,
  EspressoClient,
} from "../build/electron/api/espressoClient.js";
import { ensureInkIconsOnDisk } from "../build/electron/api/inkIconGenerator.js";
import { SlidingWindowRateLimiter } from "../build/electron/api/rateLimiter.js";
import { SvgPromptCache } from "../build/electron/api/svgCache.js";
import { sanitizeSvgMarkup } from "../src/svgSanitizer.ts";
import { INK_ICON_DIR_RELATIVE, INK_UI_ICONS } from "../src/uiIcons.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

async function main() {
  const force = process.argv.includes("--force");
  const env = loadServerConfig({ cwd: projectRoot });
  const outputDir = path.join(projectRoot, INK_ICON_DIR_RELATIVE);

  if (!env.espressoApiKey) {
    console.error(
      "[generate-ink-icons] ESPRESSO_API_KEY is missing in .env; keeping fallback icons.",
    );
    process.exitCode = 1;
    return;
  }

  const cache = new SvgPromptCache({ cacheDir: env.cacheDir });
  const rateLimiter = new SlidingWindowRateLimiter({
    maxRequests: ESPRESSO_RATE_LIMIT_PER_SECOND,
    windowMs: ESPRESSO_RATE_LIMIT_WINDOW_MS,
  });
  const espressoClient = new EspressoClient({
    apiKey: env.espressoApiKey,
    baseUrl: env.espressoBaseUrl,
    cache,
    rateLimiter,
  });

  console.log(
    `[generate-ink-icons] Checking ${INK_UI_ICONS.length} ink icons in ${outputDir} (force=${force})…`,
  );

  const results = await ensureInkIconsOnDisk({
    icons: INK_UI_ICONS,
    outputDir,
    espressoClient,
    force,
    sanitizeSvg: (rawSvg) =>
      sanitizeSvgMarkup(rawSvg, {
        monochromeInk: true,
        strokeScale: 1.25,
        tightSquareCrop: true,
        iconMode: true,
      }).svg,
  });

  let failures = 0;
  for (const item of results) {
    if (item.status === "existing") {
      console.log(`  ✓ ${item.id}: already on disk (skipped F13)`);
    } else if (item.status === "generated") {
      console.log(`  ✓ ${item.id}: generated via F13 (cache=${item.cacheLayer}) → ${path.basename(item.filePath)}`);
    } else {
      failures += 1;
      console.error(`  ✗ ${item.id}: FAILED — ${item.error}`);
    }
  }

  if (failures > 0) {
    process.exitCode = 1;
  }
}

await main();
