import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { ensureInkIconsOnDisk } from "../build/electron/api/inkIconGenerator.js";
import { sanitizeSvgMarkup } from "../src/svgSanitizer.ts";
import { getInkIconDefinition, INK_UI_ICONS } from "../src/uiIcons.ts";

test("INK_UI_ICONS defines resource, fullscreen, and bottom dock tool icons with local paths and calligraphic fallbacks", () => {
  const requiredIds = [
    "res-ink",
    "res-coins",
    "res-supplies",
    "res-housing",
    "tool-select",
    "tool-draw",
    "tool-erase",
    "tool-npc",
    "tool-scale",
    "tool-fullscreen-enter",
    "tool-fullscreen-exit",
    "pen-structure",
    "pen-road",
    "pen-nature",
    "pen-landmark",
    "pen-town",
    "pen-continent",
    "action-city-upgrade",
    "action-inspect",
    "action-locate",
    "action-rename",
    "status-no-work",
    "status-no-rest",
    "status-hungry",
    "badge-crown",
    "badge-star",
    "badge-playful",
  ];
  for (const id of requiredIds) {
    const def = getInkIconDefinition(id);
    assert.ok(def.assetPath.startsWith("./assets/ink-icons/"));
    assert.ok(def.assetPath.endsWith(".svg"));
    assert.ok(def.prompt.includes("calligraphic dip pen"));
    assert.ok(def.fallbackSvg.includes("<svg"));
    assert.ok(def.fallbackSvg.includes("</svg>"));
  }
  assert.equal(INK_UI_ICONS.length, requiredIds.length);
});

test("ensureInkIconsOnDisk generates missing icons once via Espresso and skips F13 on subsequent runs", async () => {
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "cartographer-icons-"));
  try {
    let espressoCalls = 0;
    const mockEspresso = {
      async generateDrawing(req) {
        espressoCalls += 1;
        return {
          svg: `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 200 200"><path d="M20 20 L180 180" fill="#555555" stroke="none"/></svg>`,
          prompt: req.prompt,
          resolvedPrompt: req.prompt,
          kind: "drawing",
          cacheKey: `mock-${espressoCalls}`,
          cached: false,
          cacheLayer: "none",
          model: "espresso",
          createdAt: new Date().toISOString(),
        };
      },
    };

    const specs = INK_UI_ICONS.slice(0, 3);

    // First run: generates all 3 icons and saves sanitized SVGs to disk.
    const first = await ensureInkIconsOnDisk({
      icons: specs,
      outputDir: tempDir,
      espressoClient: mockEspresso,
      sanitizeSvg: (raw) =>
        sanitizeSvgMarkup(raw, { monochromeInk: true, tightSquareCrop: true }).svg,
    });
    assert.equal(espressoCalls, 3);
    assert.deepEqual(
      first.map((r) => r.status),
      ["generated", "generated", "generated"],
    );

    for (const item of first) {
      assert.equal(fs.existsSync(item.filePath), true);
      const saved = fs.readFileSync(item.filePath, "utf8");
      assert.ok(saved.includes('data-cartographer-ink-defs="true"'));
    }

    // Second run: all files exist on disk, so F13 is NOT called again!
    const second = await ensureInkIconsOnDisk({
      icons: specs,
      outputDir: tempDir,
      espressoClient: mockEspresso,
      sanitizeSvg: (raw) =>
        sanitizeSvgMarkup(raw, { monochromeInk: true, tightSquareCrop: true }).svg,
    });
    assert.equal(espressoCalls, 3);
    assert.deepEqual(
      second.map((r) => r.status),
      ["existing", "existing", "existing"],
    );
  } finally {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});
