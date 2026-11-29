import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  MAIN_MENU_MODES,
  MAIN_MENU_TITLE_TEXT,
  MENU_NPC_GLOBAL_CHAT_COOLDOWN_MS,
  MENU_NPC_PER_ACTOR_COOLDOWN_MS,
  PREBUILT_NPCS,
  PREBUILT_ROADS,
  PREBUILT_STRUCTURES,
} from "../src/mainMenuData.ts";
import {
  scaleCostForQuickDemo,
  scaleYieldForQuickDemo,
} from "../src/progressionEngine.ts";
import {
  applyCapitalOrWorldUpgrade,
  createInitialRealmState,
  createSandboxRealmState,
  getNextCapitalOrWorldUpgrade,
  isWorldSizeMaxed,
} from "../src/realmProgression.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

test("Main Menu title uses bold default serif font ('Cartographer') and old title letter SVGs are deleted", () => {
  assert.equal(MAIN_MENU_TITLE_TEXT, "Cartographer");
  const lettersDir = path.join(projectRoot, "public", "assets", "menu", "letters");
  assert.equal(fs.existsSync(lettersDir), false, "Old F13 title letter SVGs folder should be deleted");
});

test("MAIN_MENU_MODES enables Campaign, Sandbox, and Quick Demo with descriptive tooltips", () => {
  assert.deepEqual(
    MAIN_MENU_MODES.map((m) => m.label),
    ["Campaign", "Sandbox", "Quick Demo"],
  );
  assert.deepEqual(
    MAIN_MENU_MODES.map((m) => m.implemented),
    [true, true, true],
  );
  for (const mode of MAIN_MENU_MODES) {
    assert.ok(mode.tooltip.length > 20, `Tooltip too short for ${mode.label}`);
  }
});

test("Main Menu diorama is zoomed in, has more trees than structures, keeps roads and UI clear, and enforces high NPC cooldowns", () => {
  const treeCount = PREBUILT_STRUCTURES.filter((s) => s.kind === "tree").length;
  const buildingCount = PREBUILT_STRUCTURES.filter((s) => s.kind === "structure").length;
  assert.ok(
    treeCount > buildingCount,
    `Expected more trees than structures, got ${treeCount} trees vs ${buildingCount} structures`,
  );
  assert.ok(
    PREBUILT_STRUCTURES.length <= 14,
    `Expected zoomed-in uncluttered diorama (<=14 items), got ${PREBUILT_STRUCTURES.length}`,
  );
  assert.equal(PREBUILT_NPCS.length, 4, "Should keep exactly 4 wandering NPCs");
  assert.ok(
    MENU_NPC_GLOBAL_CHAT_COOLDOWN_MS >= 20_000,
    "Global NPC chat cooldown should be high (>=20s)",
  );
  assert.ok(
    MENU_NPC_PER_ACTOR_COOLDOWN_MS >= 30_000,
    "Per-NPC speech cooldown should be high (>=30s)",
  );

  // Verify zero items sit on the cobblestone road band (y in [0.74, 0.86]) or under Title / Center Buttons UI
  assert.equal(PREBUILT_ROADS.length, 1);
  for (const item of PREBUILT_STRUCTURES) {
    assert.equal(
      item.y >= 0.74 && item.y <= 0.86,
      false,
      `${item.id} must not be placed on the road (y=${item.y})`,
    );
    const underTitle = item.x >= 0.24 && item.x <= 0.76 && item.y <= 0.24;
    assert.equal(underTitle, false, `${item.id} must not sit under the title UI`);
    const underButtons = item.x >= 0.34 && item.x <= 0.66 && item.y >= 0.32 && item.y <= 0.68;
    assert.equal(underButtons, false, `${item.id} must not sit under the centered mode buttons`);
  }

  const uniqueSvgPaths = new Set([
    ...PREBUILT_STRUCTURES.map((s) => s.assetPath),
    ...PREBUILT_NPCS.map((n) => n.assetPath),
  ]);
  for (const relPath of uniqueSvgPaths) {
    assert.ok(relPath.startsWith("./assets/menu/prebuilt/"));
    const filePath = path.join(projectRoot, "public", relPath.slice(2));
    assert.equal(fs.existsSync(filePath), true, `Missing prebuilt SVG: ${relPath}`);
    const svg = fs.readFileSync(filePath, "utf8");
    assert.ok(svg.includes("<svg") && svg.includes("</svg>"));
    assert.ok(
      svg.includes('data-cartographer-cutout="true"'),
      `Expected front-object cutout halo in ${relPath}`,
    );
  }

  const uniqueVoicePaths = new Set(
    PREBUILT_NPCS.flatMap((npc) => [npc.greetVoicePath, npc.replyVoicePath]),
  );
  assert.ok(uniqueVoicePaths.size >= 5);
  for (const relPath of uniqueVoicePaths) {
    assert.ok(relPath.startsWith("./assets/menu/voices/"));
    const filePath = path.join(projectRoot, "public", relPath.slice(2));
    assert.equal(fs.existsSync(filePath), true, `Missing prebuilt voice clip: ${relPath}`);
    assert.ok(fs.statSync(filePath).size > 200);
  }
});

test("Sandbox mode unlocks full oak-table atlas immediately and Quick Demo completes realm progression in 3 fast upgrades", () => {
  const sandboxRealm = createSandboxRealmState();
  assert.equal(sandboxRealm.worldStage, "wooden_table");
  assert.equal(isWorldSizeMaxed(sandboxRealm.worldStage), true);
  assert.equal(sandboxRealm.towns[0]?.sizeTier, 2);
  assert.equal(sandboxRealm.towns[0]?.capitalTier, 3);

  const demoRealm = createInitialRealmState();
  // 1) Town -> 5x Wilderness (skips town size I/II)
  const up1 = getNextCapitalOrWorldUpgrade(demoRealm, true);
  assert.equal(up1?.kind, "wilderness_5x");
  assert.ok(up1 && up1.cost.ink <= 20);
  assert.equal(applyCapitalOrWorldUpgrade(demoRealm, true).ok, true);
  assert.equal(demoRealm.worldStage, "wilderness_5x");
  assert.equal(demoRealm.towns[0]?.sizeTier, 2);

  // 2) 5x Wilderness -> Continents (skips Capital 1/2/3)
  const up2 = getNextCapitalOrWorldUpgrade(demoRealm, true);
  assert.equal(up2?.kind, "unlock_continents");
  assert.equal(applyCapitalOrWorldUpgrade(demoRealm, true).ok, true);
  assert.equal(demoRealm.worldStage, "continents");

  // 3) Continents -> Wooden Table (blocked until 1 continent is charted, then finishes immediately!)
  const up3Blocked = getNextCapitalOrWorldUpgrade(demoRealm, true);
  assert.equal(up3Blocked?.kind, "wooden_table");
  assert.ok(up3Blocked?.blockedReason);

  demoRealm.continents.push({
    id: "c1",
    name: "Valoria",
    points: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 },
      { x: 0, y: 0 },
    ],
    centroid: { x: 0.5, y: 0.5 },
    bounds: { minX: 0, maxX: 1, minY: 0, maxY: 1, width: 1, height: 1 },
    createdAt: 1,
  });
  const up3Ready = getNextCapitalOrWorldUpgrade(demoRealm, true);
  assert.equal(up3Ready?.kind, "wooden_table");
  assert.equal(up3Ready?.blockedReason, undefined);
  assert.equal(applyCapitalOrWorldUpgrade(demoRealm, true).ok, true);
  assert.equal(demoRealm.worldStage, "wooden_table");
  assert.equal(getNextCapitalOrWorldUpgrade(demoRealm, true), null);

  const discounted = scaleCostForQuickDemo({ ink: 20, coins: 30, supplies: 10 });
  assert.ok(discounted.ink < 20 && discounted.coins < 30 && discounted.supplies < 10);
  const boosted = scaleYieldForQuickDemo({ ink: 2, coins: 4, supplies: 2 }, 2);
  assert.deepEqual(boosted, { ink: 4, coins: 8, supplies: 4 });
});

test("Main Menu CSS blends directly onto #parchment-canvas without stacking-context z-index, centers buttons, and applies cutout halos", () => {
  const css = fs.readFileSync(path.join(projectRoot, "src", "style.css"), "utf8");
  const inkLayerMatch = /\.main-menu-ink-layer\s*\{([^}]*)\}/s.exec(css);
  assert.ok(inkLayerMatch, "Missing .main-menu-ink-layer CSS block");
  assert.match(inkLayerMatch[1], /mix-blend-mode:\s*multiply/);
  assert.doesNotMatch(
    inkLayerMatch[1],
    /\bz-index\s*:/,
    ".main-menu-ink-layer must omit z-index so multiply blends directly onto #parchment-canvas",
  );

  assert.match(css, /\.main-menu-title\s*\{[^}]*font-weight:\s*900/s);
  assert.match(css, /\.main-menu-title\s*\{[^}]*filter:\s*url\(#main-menu-front-cutout\)/s);
  assert.match(css, /\.main-menu-nav\s*\{[^}]*top:\s*50%[^}]*left:\s*50%[^}]*translate\(-50%,\s*-50%\)/s);
  assert.match(css, /\.main-menu-btn\s*\{[^}]*filter:\s*url\(#main-menu-front-cutout\)/s);
  assert.match(css, /\.main-menu-sound-btn\s*\{[^}]*filter:\s*url\(#main-menu-front-cutout\)/s);
  assert.match(css, /\.main-menu-btn::before\s*\{[^}]*background-image:\s*url\("data:image\/svg\+xml/s);
  assert.match(css, /\.main-menu-btn:hover::before/);
});

test("Campaign removes API Test cheat panel from boot entry point", () => {
  const mainTs = fs.readFileSync(path.join(projectRoot, "src", "main.ts"), "utf8");
  assert.doesNotMatch(mainTs, /setupDevTestPanel/);
  assert.doesNotMatch(mainTs, /devTestPanel/);
});
