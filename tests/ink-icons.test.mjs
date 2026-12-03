import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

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
