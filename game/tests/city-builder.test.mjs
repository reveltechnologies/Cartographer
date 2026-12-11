import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { stripTypeScriptTypes } from "node:module";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const outDir = fs.mkdtempSync(path.join(os.tmpdir(), "cartographer-city-"));
const done = new Set();

function transpile(name) {
  if (done.has(name)) return;
  done.add(name);
  const source = fs.readFileSync(path.join(root, "src", `${name}.ts`), "utf8");
  const js = stripTypeScriptTypes(source, { mode: "strip" }).replace(/from "\.\/([A-Za-z0-9_]+)"/g, (_m, dep) => {
    if (fs.existsSync(path.join(root, "src", `${dep}.ts`))) transpile(dep);
    return `from "./${dep}.mjs"`;
  });
  fs.writeFileSync(path.join(outDir, `${name}.mjs`), js);
}

transpile("cityBuilderCatalog");
const {
  CITY_BUILDER_TABS,
  CURATED_CITY_ASSETS,
  MAX_CONSTRUCTION_LEVEL,
  MAX_NPC_LEVEL,
  compileLocalNpcLoop,
  computeNpcUpgradePlan,
  computeStructureUpgradePlan,
  filterCityCatalogItems,
  getNpcRankModifiers,
  getNpcRankTitle,
} = await import(pathToFileURL(path.join(outDir, "cityBuilderCatalog.mjs")).href);

test("every curated city asset exists on disk and every tab has items", () => {
  assert.ok(CURATED_CITY_ASSETS.length >= 60);
  for (const item of CURATED_CITY_ASSETS) {
    assert.ok(
      fs.existsSync(path.join(root, "public", item.spec.publicRelativePath)),
      `missing ${item.spec.publicRelativePath}`,
    );
  }
  for (const tab of CITY_BUILDER_TABS) {
    assert.ok(filterCityCatalogItems({ tab: tab.id }).length > 0, `empty tab ${tab.id}`);
  }
});

test("founding stages restrict the catalog", () => {
  const keeps = filterCityCatalogItems({ tab: "housing", foundingStage: "need_main_building" });
  assert.ok(keeps.length > 0 && keeps.every((i) => i.isMainBuilding));
  const rulers = filterCityCatalogItems({ tab: "housing", foundingStage: "need_ruler" });
  assert.ok(rulers.length > 0 && rulers.every((i) => i.tab === "npcs"));
});

test("structure upgrades stop at the max level", () => {
  const base = { label: "Cottage", scale: 1, cost: { ink: 4, coins: 10, supplies: 2 }, housingSlots: 2 };
  let tier = 1;
  let plan;
  let guard = 0;
  while ((plan = computeStructureUpgradePlan({ ...base, tier })) && guard++ < 20) {
    tier = plan.nextTier;
  }
  assert.equal(tier, MAX_CONSTRUCTION_LEVEL);
});

test("npc promotions grow rank modifiers up to the max level", () => {
  assert.ok(getNpcRankModifiers(MAX_NPC_LEVEL).speedMultiplier > getNpcRankModifiers(1).speedMultiplier);
  assert.notEqual(getNpcRankTitle(1), getNpcRankTitle(MAX_NPC_LEVEL));
  assert.ok(computeNpcUpgradePlan({ label: "Bob", tier: 1, foodUpkeep: 1 }));
  assert.equal(computeNpcUpgradePlan({ label: "Bob", tier: MAX_NPC_LEVEL, foodUpkeep: 1 }), null);
});

test("local npc routines compile without any AI", () => {
  const loop = compileLocalNpcLoop({
    npcName: "Bob",
    npcRole: "farmer",
    canWork: true,
    grantsWorkYield: true,
    townStructures: [],
  });
  assert.ok(loop.steps.length >= 1);
});

test("AI clients, sketch pad, and legacy AI modules are gone while the main menu stays", () => {
  for (const rel of [
    "src/apiClient.ts",
    "src/sketchPad.ts",
    "src/devTestPanel.ts",
    "src/blueprintCatalog.ts",
    "src/inkProgress.ts",
    "src/activeInkPen.ts",
    "electron/api",
  ]) {
    assert.equal(fs.existsSync(path.join(root, rel)), false, `${rel} should be deleted`);
  }
  const walk = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)],
    );
  const forbiddenRe = /gemini|espresso|\bf13\b|RemovedHook|createRegionSketchPad|sketchPad|inkProgress|activeInkPen|blueprintCatalog/i;
  for (const file of [...walk(path.join(root, "src")), ...walk(path.join(root, "electron"))]) {
    if (!/\.(ts|cts)$/.test(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    assert.equal(forbiddenRe.test(text), false, `Found legacy AI reference in ${file}`);
  }
  assert.ok(fs.existsSync(path.join(root, "src/mainMenu.ts")));
});
