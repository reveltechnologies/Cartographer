import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { buildInkPrompt } from "../src/inkStyle.ts";
import { computeTooltipPlacement } from "../src/floatingTooltip.ts";
import { computeSpatialVoiceMix } from "../src/voiceEngine.ts";
import {
  createInkPaintingProgress,
  createInkTimingCalibrator,
  estimateInkPaintingDurationSec,
  recordInkPaintingCompletion,
  stepInkPaintingProgress,
} from "../src/inkProgress.ts";
import {
  applyCapitalOrWorldUpgrade,
  applyTownSizeUpgrade,
  areContinentsUnlocked,
  buildContinentCoastlineSvgPaths,
  buildTownBorderSvgPaths,
  checkPenModeForZoomTier,
  computeTownHousingStats,
  computeViewportNormalizedAreaRatio,
  createInitialRealmState,
  DEFAULT_CAPITAL_TOWN_NAME,
  DELETE_CONFIRM_SUPPRESS_DURATION_MS,
  deleteContinentFromState,
  deleteTownFromState,
  evaluateSeaPlacementFallback,
  evaluateWildernessNatureFallback,
  findContinentAtPoint,
  findNearestTownToPoint,
  findTownContainingPoint,
  getActiveFocusedTownForCamera,
  getCapitalTown,
  getEffectivePaintScale,
  getMapZoomTier,
  getNextCapitalOrWorldUpgrade,
  getNextTownSizeUpgrade,
  getParchmentSurfaceMode,
  getTownBounds,
  getVisiblePenModesForZoomTier,
  getWorldStageBoundary,
  isPointInOpenSea,
  isPointInsideRect,
  pickFocusedCatalogCenter,
  resolveFocusedTownForPlacement,
  shouldShowHousingRecruitButton,
  isPointInWilderness,
  isTownOverviewLod,
  isWildernessUnlocked,
  isWorldSizeMaxed,
  TOWN_CLEARANCE_GAP,
  TOWN_SIZE_UPGRADE_COSTS,
  TOWN_TIER_DIMENSIONS,
  translateContinentRecord,
  validateClosedContinentLoop,
  validateContinentMovePlacement,
  validateNewTownPlacement,
  validateTownMovePlacement,
  WILDERNESS_5X_UPGRADE_COST,
} from "../src/realmProgression.ts";

test("two cheap town size upgrades expand town bounds independently and unlock 5x wilderness expansion", () => {
  const state = createInitialRealmState();
  const capital = getCapitalTown(state);

  assert.equal(state.worldStage, "town_0");
  assert.equal(capital.sizeTier, 0);
  assert.equal(isWildernessUnlocked(state.worldStage), false);

  const baseBounds = getWorldStageBoundary("town_0");

  // Upgrade 1 (cheap)
  const up1 = getNextCapitalOrWorldUpgrade(state);
  assert.equal(up1?.kind, "town_size");
  assert.deepEqual(up1?.cost, TOWN_SIZE_UPGRADE_COSTS[1]);
  assert.ok((up1?.cost.coins ?? 9999) < WILDERNESS_5X_UPGRADE_COST.coins);
  const res1 = applyCapitalOrWorldUpgrade(state);
  assert.equal(res1.ok, true);
  assert.equal(capital.sizeTier, 1);
  assert.equal(state.worldStage, "town_1");
  assert.ok(getWorldStageBoundary("town_1").width > baseBounds.width);

  // Upgrade 2 (cheap)
  const up2 = getNextCapitalOrWorldUpgrade(state);
  assert.equal(up2?.kind, "town_size");
  assert.deepEqual(up2?.cost, TOWN_SIZE_UPGRADE_COSTS[2]);
  const res2 = applyCapitalOrWorldUpgrade(state);
  assert.equal(res2.ok, true);
  assert.equal(capital.sizeTier, 2);
  assert.equal(state.worldStage, "town_2");
  assert.ok(getWorldStageBoundary("town_2").width > getWorldStageBoundary("town_1").width);
  assert.equal(getNextTownSizeUpgrade(capital), null);

  // Next milestone: 5x map expansion & wilderness
  const up5x = getNextCapitalOrWorldUpgrade(state);
  assert.equal(up5x?.kind, "wilderness_5x");
  assert.deepEqual(up5x?.cost, WILDERNESS_5X_UPGRADE_COST);
  const res5x = applyCapitalOrWorldUpgrade(state);
  assert.equal(res5x.ok, true);
  assert.equal(res5x.boundaryExpanded, true);
  assert.equal(state.worldStage, "wilderness_5x");
  assert.equal(isWildernessUnlocked(state.worldStage), true);

  // Playable map is an exact 5x linear expansion of initial town dimensions
  const wildBounds = getWorldStageBoundary("wilderness_5x");
  assert.ok(Math.abs(wildBounds.width - baseBounds.width * 5) < 1e-6);
  assert.ok(Math.abs(wildBounds.height - baseBounds.height * 5) < 1e-6);

  // Points inside Capital are not wilderness; points outside Capital are wilderness
  assert.equal(isPointInWilderness(0.5, 0.5, state), false);
  assert.equal(isPointInWilderness(2.1, 0.5, state), true);

  // Wilderness accepts natural features and rejects urban town buildings
  assert.equal(evaluateWildernessNatureFallback("ancient oak forest", "nature").allowed, true);
  assert.equal(evaluateWildernessNatureFallback("waterfall cliff", "nature").allowed, true);
  const badBuilding = evaluateWildernessNatureFallback("medieval tavern", "structure");
  assert.equal(badBuilding.allowed, false);
  assert.ok(badBuilding.warning && badBuilding.warning.length > 10);
});

test("founding new level-1 towns enforces max level-2 clearance math for both existing and candidate towns", () => {
  const state = createInitialRealmState();
  // Advance to 5x wilderness
  applyCapitalOrWorldUpgrade(state);
  applyCapitalOrWorldUpgrade(state);
  applyCapitalOrWorldUpgrade(state);
  const wildBounds = getWorldStageBoundary(state.worldStage);

  // Even if Capital were still level 0, clearance checks expand BOTH to max level-2 size
  const level0Capital = { ...getCapitalTown(state), sizeTier: 0 };
  const maxW = TOWN_TIER_DIMENSIONS[2].width;

  // Placing right outside level-0 width (0.92 + 0.1 = 1.02 away) would NOT overlap level-0,
  // but DOES overlap when both are expanded to max level-2 (1.46 + gap 0.08 = 1.54 required!)
  const tooClose = validateNewTownPlacement(
    0.5 + 1.12,
    0.5,
    [level0Capital],
    wildBounds,
  );
  assert.equal(tooClose.valid, false);
  assert.equal(tooClose.conflictingTownName, DEFAULT_CAPITAL_TOWN_NAME);
  assert.ok(tooClose.reason?.includes("max level-2"));

  // Placing cleanly beyond max level-2 width + clearance gap succeeds
  const safeOffset = maxW + TOWN_CLEARANCE_GAP + 0.02;
  const validSpot = validateNewTownPlacement(
    0.5 + safeOffset,
    0.5,
    [level0Capital],
    wildBounds,
  );
  assert.equal(validSpot.valid, true);

  // Placing too close to the outer playable map edge (so max level-2 would clip) is rejected
  const nearEdge = validateNewTownPlacement(
    wildBounds.maxX - 0.3,
    0.5,
    [level0Capital],
    wildBounds,
  );
  assert.equal(nearEdge.valid, false);

  // Newly founded level-1 town tracks its own independent 2 size upgrades
  const newTown = {
    id: "town-eastbrook",
    name: "Eastbrook",
    centerX: 0.5 + safeOffset,
    centerY: 0.5,
    sizeTier: 0,
    isCapital: false,
    capitalTier: 0,
    createdAt: 1,
  };
  state.towns.push(newTown);
  assert.equal(findTownContainingPoint(newTown.centerX, newTown.centerY, state.towns)?.id, "town-eastbrook");

  const tUp1 = applyTownSizeUpgrade(state, newTown.id);
  assert.equal(tUp1.ok, true);
  assert.equal(newTown.sizeTier, 1);
  assert.equal(getTownBounds(newTown).width, TOWN_TIER_DIMENSIONS[1].width);

  const tUp2 = applyTownSizeUpgrade(state, newTown.id);
  assert.equal(tUp2.ok, true);
  assert.equal(newTown.sizeTier, 2);
  assert.equal(getTownBounds(newTown).width, TOWN_TIER_DIMENSIONS[2].width);
  assert.equal(getNextTownSizeUpgrade(newTown), null);
});

test("Capital 3 upgrades -> 4th Continent Charter -> closed-loop continents -> Folded Parchment -> Wooden Table cap", () => {
  const state = createInitialRealmState();
  // Town 1 -> Town 2 -> 5x Wilderness
  for (let i = 0; i < 3; i += 1) {
    assert.equal(applyCapitalOrWorldUpgrade(state).ok, true);
  }
  assert.equal(state.worldStage, "wilderness_5x");

  // 3 late-game Capital upgrades
  for (let tier = 1; tier <= 3; tier += 1) {
    const next = getNextCapitalOrWorldUpgrade(state);
    assert.equal(next?.kind, "capital_tier");
    assert.equal(applyCapitalOrWorldUpgrade(state).ok, true);
    assert.equal(getCapitalTown(state).capitalTier, tier);
  }

  // 4th Capital upgrade unlocks Continents
  const upContinent = getNextCapitalOrWorldUpgrade(state);
  assert.equal(upContinent?.kind, "unlock_continents");
  assert.equal(applyCapitalOrWorldUpgrade(state).ok, true);
  assert.equal(state.worldStage, "continents");
  assert.equal(areContinentsUnlocked(state.worldStage), true);

  // Folded parchment requires charting at least 1 closed-loop continent first
  const blockedFolded = getNextCapitalOrWorldUpgrade(state);
  assert.equal(blockedFolded?.kind, "folded_parchment");
  assert.ok(blockedFolded?.blockedReason);
  assert.equal(applyCapitalOrWorldUpgrade(state).ok, false);

  const contBounds = getWorldStageBoundary("continents");

  // Open unclosed coastline MUST fail closed-loop validation
  const openLine = [
    { x: -1.2, y: -0.8 },
    { x: -0.4, y: -1.1 },
    { x: 0.4, y: -0.9 },
    { x: 1.0, y: -0.2 },
    { x: 0.9, y: 0.6 },
    { x: 0.2, y: 1.1 },
  ];
  const openRes = validateClosedContinentLoop(openLine, contBounds);
  assert.equal(openRes.valid, false);
  assert.ok(openRes.reason?.toLowerCase().includes("closed"));

  // Closed loop around a large landmass succeeds and is clickable via point-in-polygon
  const closedRing = [];
  for (let i = 0; i <= 16; i += 1) {
    const a = (i / 16) * Math.PI * 2;
    closedRing.push({ x: 0.5 + Math.cos(a) * 1.4, y: 0.5 + Math.sin(a) * 1.2 });
  }
  const closedRes = validateClosedContinentLoop(closedRing, contBounds);
  assert.equal(closedRes.valid, true);
  assert.ok(closedRes.area > 1.0);

  const continent = {
    id: "cont-valoria",
    name: "Valoria",
    points: closedRes.points,
    centroid: closedRes.centroid,
    bounds: closedRes.bounds,
    createdAt: 10,
  };
  state.continents.push(continent);
  state.activeContinentId = continent.id;

  assert.equal(findContinentAtPoint(0.5, 0.5, state.continents)?.id, "cont-valoria");
  assert.equal(findContinentAtPoint(2.9, 2.9, state.continents), undefined);

  const coastPaths = buildContinentCoastlineSvgPaths(continent, 1280, 800);
  assert.ok(coastPaths.outlineD.endsWith("Z"));
  assert.ok(coastPaths.rippleD.includes("Q"));

  // Grand Atlas upgrade succeeds once a continent is charted (no folding look/name)
  const foldedUpgrade = getNextCapitalOrWorldUpgrade(state);
  assert.equal(foldedUpgrade?.kind, "folded_parchment");
  assert.equal(foldedUpgrade?.label, "Expand Grand Atlas");
  assert.equal(foldedUpgrade?.shortLabel, "Grand Atlas");
  assert.equal(foldedUpgrade?.blockedReason, undefined);
  assert.equal(applyCapitalOrWorldUpgrade(state).ok, true);
  assert.equal(state.worldStage, "folded_parchment");
  assert.equal(getParchmentSurfaceMode(state.worldStage), "folded");

  // Final upgrade -> Wooden Table max-size cap
  const tableUpgrade = getNextCapitalOrWorldUpgrade(state);
  assert.equal(tableUpgrade?.kind, "wooden_table");
  assert.equal(applyCapitalOrWorldUpgrade(state).ok, true);
  assert.equal(state.worldStage, "wooden_table");
  assert.equal(getParchmentSurfaceMode(state.worldStage), "wooden_table");
  assert.equal(isWorldSizeMaxed(state.worldStage), true);

  // No further world/scale upgrades exist once maxed
  assert.equal(getNextCapitalOrWorldUpgrade(state), null);
  assert.equal(applyCapitalOrWorldUpgrade(state).ok, false);
});

test("zoom-out town LOD, hand-inked town borders, and UI wiring preserve all gameplay contracts", () => {
  assert.equal(isTownOverviewLod(0.45, "wilderness_5x"), true);
  assert.equal(isTownOverviewLod(0.85, "wilderness_5x"), false);

  const townPaths = buildTownBorderSvgPaths(
    getTownBounds({ centerX: 0.5, centerY: 0.5, sizeTier: 1 }),
    1280,
    800,
    777,
  );
  assert.ok(townPaths.perimeterD.includes(" Q "));
  assert.ok(townPaths.cornerTicksD.includes(" L "));

  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const layerSrc = fs.readFileSync(path.resolve(__dirname, "../src/parchmentLayer.ts"), "utf8");
  const parchmentSrc = fs.readFileSync(path.resolve(__dirname, "../src/parchment.ts"), "utf8");
  const cssSrc = fs.readFileSync(path.resolve(__dirname, "../src/style.css"), "utf8");

  assert.ok(layerSrc.includes("parchment-towns-layer"));
  assert.ok(layerSrc.includes("parchment-continents-layer"));
  assert.ok(layerSrc.includes("executeTownOrWorldUpgrade"));
  assert.ok(layerSrc.includes("validateNewTownPlacement"));
  assert.ok(layerSrc.includes("validateClosedContinentLoop"));
  assert.ok(layerSrc.includes("isPointInOpenSea"));
  assert.equal(parchmentSrc.includes("drawFoldedInnerCreases"), false);
  assert.equal(parchmentSrc.includes("drawSingleAtlasFoldCrease"), false);
  assert.ok(parchmentSrc.includes("getOrCreateWoodTableTile"));
  assert.ok(cssSrc.includes('[data-town-overview="true"]'));
  assert.ok(cssSrc.includes(".parchment-realm-confirm-card[hidden]"));
  assert.ok(cssSrc.includes(".parchment-realm-dock[hidden]"));

  // Zoom-tier native canvas behavior: each zoom tier acts as its own working scale
  assert.equal(getMapZoomTier(1.2, "continents"), "detail");
  assert.equal(getMapZoomTier(0.45, "continents"), "overview");
  assert.equal(getMapZoomTier(0.14, "continents"), "world");

  assert.equal(getEffectivePaintScale("detail", "town"), "town");
  assert.equal(getEffectivePaintScale("overview", "town"), "region");
  assert.equal(getEffectivePaintScale("world", "town"), "continent");

  // Dragging a 200x150 screen-px box at 0.12 world zoom (1667x1250 world px) normalizes to ~3% viewport area, not >100%!
  const worldArea = computeViewportNormalizedAreaRatio(1667, 1250, 1280, 800, 0.12);
  assert.ok(worldArea > 0.02 && worldArea < 0.05);

  // Smaller/wrong-tier tools are strictly blocked at every zoom tier (matching visible pen modes 1:1)
  assert.equal(checkPenModeForZoomTier("structure", "world", "continents").allowed, false);
  assert.equal(checkPenModeForZoomTier("road", "world", "continents").allowed, false);
  assert.equal(checkPenModeForZoomTier("continent", "world", "continents").allowed, true);
  assert.equal(checkPenModeForZoomTier("nature", "world", "continents").allowed, true);
  assert.equal(checkPenModeForZoomTier("town", "world", "continents").allowed, true);
  assert.equal(checkPenModeForZoomTier("road", "overview", "wilderness_5x").allowed, true);
  assert.equal(checkPenModeForZoomTier("structure", "overview", "wilderness_5x").allowed, false);
  assert.equal(checkPenModeForZoomTier("continent", "overview", "continents").allowed, false);
  assert.equal(checkPenModeForZoomTier("continent", "detail", "continents").allowed, false);
  assert.equal(checkPenModeForZoomTier("town", "detail", "continents").allowed, false);

  // Open sea prompt explicitly tells F13/Espresso to float on open ocean water with NO solid ground surface
  const seaPrompt = buildInkPrompt({
    subject: "medieval galleon ship",
    scale: "continent",
    category: "landmark",
    placementZone: "sea",
  });
  assert.equal(seaPrompt.kind, "drawing");
  assert.match(seaPrompt.prompt, /open medieval ocean water/i);
  assert.match(seaPrompt.prompt, /NO solid ground/i);

  // Dynamic Ink Pen categories hide irrelevant modes per zoom tier
  assert.equal(getVisiblePenModesForZoomTier("world", "continents").includes("structure"), false);
  assert.equal(getVisiblePenModesForZoomTier("world", "continents").includes("continent"), true);
  assert.equal(getVisiblePenModesForZoomTier("detail", "continents").includes("structure"), true);

  // Open sea validation rejects bare trees on water while allowing trees on islands or ships
  assert.equal(evaluateSeaPlacementFallback("oak tree").allowed, false);
  assert.equal(evaluateSeaPlacementFallback("tree on a small island").allowed, true);
  assert.equal(evaluateSeaPlacementFallback("medieval galleon ship").allowed, true);
  assert.equal(evaluateSeaPlacementFallback("sea serpent").allowed, true);

  // Check open-sea detection outside charted continents
  const seaState = createInitialRealmState();
  seaState.continents.push({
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
  assert.equal(isPointInOpenSea(0.5, 0.5, seaState), false);
  assert.equal(isPointInOpenSea(2.2, 2.2, seaState), true);
  assert.equal(layerSrc.includes("placementZone,"), true);

  // Locked pen modes (Town & Continent) are strictly hidden and disallowed before unlock
  assert.equal(getVisiblePenModesForZoomTier("detail", "town_0").includes("town"), false);
  assert.equal(getVisiblePenModesForZoomTier("detail", "town_0").includes("continent"), false);
  assert.equal(getVisiblePenModesForZoomTier("overview", "wilderness_5x").includes("town"), true);
  assert.equal(getVisiblePenModesForZoomTier("overview", "wilderness_5x").includes("continent"), false);
  assert.equal(getVisiblePenModesForZoomTier("world", "wilderness_5x").includes("continent"), false);
  assert.equal(checkPenModeForZoomTier("town", "detail", "town_2").allowed, false);
  assert.equal(checkPenModeForZoomTier("continent", "overview", "wilderness_5x").allowed, false);

  // World-Map UI uses warm parchment background bubbles ONLY when dark oak table is visible (never inverted white)
  assert.equal(cssSrc.includes("filter: invert(0.84)"), false);
  assert.ok(cssSrc.includes('[data-ui-bubbles="true"] .parchment-resource-hud'));
  assert.ok(cssSrc.includes('[data-ui-bubbles="true"] .parchment-dock-btn'));
  assert.ok(cssSrc.includes('[data-ui-bubbles="true"] .fullscreen-btn'));

  // World-Map zoom tier never triggers early before continents unlock or above 0.18 zoom
  assert.equal(getMapZoomTier(0.22, "wilderness_5x"), "overview");
  assert.equal(getMapZoomTier(0.14, "wilderness_5x"), "overview");
  assert.equal(getMapZoomTier(0.22, "continents"), "overview");
  assert.equal(getMapZoomTier(0.14, "continents"), "world");

  // Zoom-tier visual hierarchy: big structures from smaller zoom visible as non-editable visuals
  assert.ok(cssSrc.includes('[data-map-lod="overview"] .parchment-item[data-role="structure"][data-scale-tier="detail"][data-main-building="true"]'));
  assert.ok(cssSrc.includes('[data-map-lod="overview"] .parchment-item[data-role="structure"][data-scale-tier="detail"][data-main-building="false"][data-landmark-size="major"]'));
  assert.ok(cssSrc.includes('[data-map-lod="world"] .parchment-item[data-role="structure"][data-scale-tier="overview"][data-landmark-size="major"]'));

  // Zoom-aware empty space clicks & continent-priority at World zoom
  assert.ok(cssSrc.includes('[data-map-lod="world"][data-tool="select"] .parchment-continent-group'));
  assert.ok(cssSrc.includes('[data-map-lod="world"][data-has-continents="true"] .parchment-town-world-pin'));
  assert.ok(layerSrc.includes('clickZoomTier === "world"'));

  // Full-size UI at full zoom-out, anchored road ink pen, fast trace-only continent draw, Name Town quest, & ghost cleanup
  assert.ok(cssSrc.includes('[data-map-lod="world"] .parchment-action-dock'));
  assert.ok(layerSrc.includes("pendingRoad?.generating"));
  assert.ok(layerSrc.includes("scheduleContinentTraceRender"));
  assert.ok(layerSrc.includes("fullSheetBoundsPx"));
  assert.ok(layerSrc.includes('"name-town"'));

  // Town-clamped drag & inline rename wiring for Continent, Town, Main Building, Structures & NPCs
  assert.ok(layerSrc.includes("dragState.ownerTown"));
  assert.ok(layerSrc.includes("pendingPreview.ownerTown"));
  assert.ok(layerSrc.includes('itemRenameBtn.addEventListener("click"'));
  assert.ok(layerSrc.includes('townDockRenameBtn.addEventListener("click"'));
  assert.ok(layerSrc.includes('continentDockRenameBtn.addEventListener("click"'));
  assert.ok(cssSrc.includes(".parchment-inline-rename-form"));

  // Continents cannot be drawn inside each other, wrapping each other, or crossing coastlines
  const contBounds = getWorldStageBoundary("wooden_table");
  const makeCircleRing = (cx, cy, rx, ry) => {
    const pts = [];
    for (let i = 0; i <= 20; i += 1) {
      const a = (i / 20) * Math.PI * 2;
      pts.push({ x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry });
    }
    return pts;
  };
  const outerRes = validateClosedContinentLoop(makeCircleRing(0.5, 0.5, 2.0, 1.8), contBounds);
  assert.equal(outerRes.valid, true);
  const existingCont = {
    id: "cont-a",
    name: "Valoria",
    points: outerRes.points,
    centroid: outerRes.centroid,
    bounds: outerRes.bounds,
    createdAt: 1,
  };
  // Nested continent inside existing continent is rejected
  const nestedRes = validateClosedContinentLoop(
    makeCircleRing(0.5, 0.5, 0.7, 0.6),
    contBounds,
    [existingCont],
  );
  assert.equal(nestedRes.valid, false);
  assert.match(nestedRes.reason ?? "", /inside Valoria/i);
  // Wrapping continent around existing continent is rejected
  const wrapRes = validateClosedContinentLoop(
    makeCircleRing(0.5, 0.5, 2.8, 2.5),
    contBounds,
    [existingCont],
  );
  assert.equal(wrapRes.valid, false);
  assert.match(wrapRes.reason ?? "", /around Valoria/i);
  // Crossing/overlapping continent is rejected
  const crossRes = validateClosedContinentLoop(
    makeCircleRing(2.2, 0.5, 1.0, 0.9),
    contBounds,
    [existingCont],
  );
  assert.equal(crossRes.valid, false);
  // Disjoint continent in open sea succeeds
  const disjointRes = validateClosedContinentLoop(
    makeCircleRing(3.7, 0.5, 0.85, 0.8),
    contBounds,
    [existingCont],
  );
  assert.equal(disjointRes.valid, true);

  // Towns MUST fit completely inside a continent at max level-2 size (center on land near shore is rejected!)
  const nearShoreTown = validateNewTownPlacement(
    0.5 + 1.65, // inside radius 2.0, but max level-2 halfWidth (0.73) spills to 2.38 > 2.0 (into sea!)
    0.5,
    [],
    contBounds,
    undefined,
    [existingCont],
  );
  assert.equal(nearShoreTown.valid, false);
  assert.match(nearShoreTown.reason ?? "", /coastline|completely inside/i);

  // Town well inland where full max level-2 rectangle fits inside the continent succeeds
  const inlandTown = validateNewTownPlacement(
    0.5,
    0.5,
    [],
    contBounds,
    undefined,
    [existingCont],
  );
  assert.equal(inlandTown.valid, true);

  // Deleting the continent holding the Capital preserves the Capital town while deleting non-capital towns inside it
  const delState = createInitialRealmState();
  delState.worldStage = "wooden_table";
  delState.continents.push(
    existingCont,
    {
      id: "cont-b",
      name: "Aurelia",
      points: disjointRes.points,
      centroid: disjointRes.centroid,
      bounds: disjointRes.bounds,
      createdAt: 2,
    },
  );
  delState.activeContinentId = existingCont.id;
  delState.towns[0].continentId = existingCont.id;
  delState.towns[0].capitalTier = 3;
  delState.towns.push(
    {
      id: "town-valoria-sub",
      name: "Northkeep",
      centerX: 1.0,
      centerY: 0.5,
      sizeTier: 0,
      isCapital: false,
      capitalTier: 0,
      continentId: existingCont.id,
      createdAt: 2,
    },
    {
      id: "town-aurelia",
      name: "Eastbrook",
      centerX: 3.7,
      centerY: 0.5,
      sizeTier: 0,
      isCapital: false,
      capitalTier: 0,
      continentId: "cont-b",
      createdAt: 3,
    },
  );

  const delRes = deleteContinentFromState(delState, existingCont.id);
  assert.equal(delRes.ok, true);
  assert.equal(delRes.deletedCapital, false);
  assert.equal(delRes.preservedCapitalTown?.id, delState.towns[0]?.id);
  assert.equal(delRes.deletedTowns.length, 1);
  assert.equal(delRes.deletedTowns[0]?.id, "town-valoria-sub");
  assert.equal(delState.continents.length, 1);
  assert.equal(delState.continents[0]?.id, "cont-b");
  assert.equal(delState.activeContinentId, "cont-b");
  assert.equal(delState.towns.length, 2);
  assert.equal(delState.towns[0]?.isCapital, true);
  assert.equal(delState.towns[0]?.continentId, undefined);
  assert.equal(delState.towns[0]?.capitalTier, 3);

  // Capital town can NEVER be deleted directly; non-capital towns CAN be deleted
  assert.equal(DELETE_CONFIRM_SUPPRESS_DURATION_MS, 5 * 60 * 1000);
  const townDelState = createInitialRealmState();
  townDelState.worldStage = "wilderness_5x";
  townDelState.towns[0].capitalTier = 2;
  townDelState.towns.push({
    id: "town-west",
    name: "Westbrook",
    centerX: 2.2,
    centerY: 0.5,
    sizeTier: 0,
    isCapital: false,
    capitalTier: 0,
    createdAt: 2,
  });
  const blockedCapDel = deleteTownFromState(townDelState, townDelState.towns[0].id);
  assert.equal(blockedCapDel.ok, false);
  assert.equal(townDelState.towns.length, 2);

  const okSubDel = deleteTownFromState(townDelState, "town-west");
  assert.equal(okSubDel.ok, true);
  assert.equal(townDelState.towns.length, 1);
  assert.equal(townDelState.towns[0]?.isCapital, true);

  assert.ok(layerSrc.includes("continentDockDeleteBtn"));
  assert.ok(layerSrc.includes("townDockDeleteBtn"));
  assert.ok(layerSrc.includes("confirmEraseContinent"));
  assert.ok(layerSrc.includes("confirmEraseTown"));
  assert.ok(layerSrc.includes("executeDeleteContinent"));
  assert.ok(layerSrc.includes("executeDeleteTown"));
  assert.ok(layerSrc.includes("requestDeleteWithConfirmation"));
  assert.ok(layerSrc.includes("DELETE_CONFIRM_SUPPRESS_DURATION_MS"));
  assert.ok(layerSrc.includes("if (adjustingItemId !== itemId)"));
  assert.ok(layerSrc.includes('event.code === "Space"'));
  assert.ok(cssSrc.includes(".parchment-delete-confirm-card"));
  assert.ok(cssSrc.includes('[data-town-overview="true"][data-tool="erase"] .parchment-town-hit'));

  // Floating tooltip portal replaces glitchy CSS ::after tooltips, flips near edges, and clamps inside viewport
  assert.equal(cssSrc.includes("[data-tooltip]::after"), false);
  assert.ok(cssSrc.includes(".parchment-floating-tooltip"));
  assert.ok(cssSrc.includes("background-color: #f6ecd2;"));
  const topEdgeTip = computeTooltipPlacement({
    anchorRect: { left: 1220, top: 12, right: 1260, bottom: 48, width: 40, height: 36 },
    tipWidth: 220,
    tipHeight: 36,
    viewportWidth: 1280,
    viewportHeight: 800,
    preferredPos: "top",
  });
  assert.equal(topEdgeTip.resolvedSide, "bottom");
  assert.ok(topEdgeTip.left >= 8 && topEdgeTip.left + 220 <= 1280 - 8);
  assert.ok(topEdgeTip.top >= 48);

  // Ink Pen tooltip clears cleanly above the open selectable modes submenu so it never blocks mode buttons
  const penTip = computeTooltipPlacement({
    anchorRect: { left: 610, top: 728, right: 666, bottom: 784, width: 56, height: 56 },
    clearAboveRect: { top: 660, bottom: 716 },
    minClearAbovePx: 70,
    tipWidth: 260,
    tipHeight: 36,
    viewportWidth: 1280,
    viewportHeight: 800,
    preferredPos: "top",
  });
  assert.equal(penTip.resolvedSide, "top");
  assert.ok(penTip.top + 36 <= 660 - 8);
  assert.ok(layerSrc.includes('drawToolBtn.dataset["tooltipClearAbove"] = "parchment-pen-submenu"'));

  // Continent & town borders stay bold and clearly visible at World/Continent zoom
  assert.ok(cssSrc.includes('[data-map-lod="world"] .parchment-continent-outline'));
  assert.ok(cssSrc.includes("stroke-width: 4.8px;"));
  assert.ok(cssSrc.includes('[data-map-lod="world"] .parchment-town-border'));
  assert.ok(cssSrc.includes("stroke-width: 2.2px;"));

  // Per-town Housing switches by focused town at Town zoom and disappears at Regional/World zoom
  const housingState = createInitialRealmState();
  housingState.worldStage = "continents";
  const town1 = housingState.towns[0];
  const town2 = {
    id: "town-2",
    name: "Eastbrook",
    centerX: 2.4,
    centerY: 0.5,
    sizeTier: 0,
    isCapital: false,
    capitalTier: 0,
    createdAt: 2,
  };
  housingState.towns.push(town2);

  assert.equal(getActiveFocusedTownForCamera(0.5, 0.5, 1.2, housingState)?.id, town1.id);
  assert.equal(getActiveFocusedTownForCamera(2.4, 0.5, 1.2, housingState)?.id, town2.id);
  assert.equal(getActiveFocusedTownForCamera(1.45, 0.5, 1.2, housingState), undefined);
  assert.equal(getActiveFocusedTownForCamera(0.5, 0.5, 0.45, housingState), undefined);
  assert.equal(getActiveFocusedTownForCamera(0.5, 0.5, 0.14, housingState), undefined);

  const mockItems = [
    { role: "structure", centerX: 0.5, centerY: 0.5, housingSlots: 4, housingCost: 0 },
    { role: "npc", centerX: 0.55, centerY: 0.52, housingSlots: 0, housingCost: 1 },
    { role: "npc", centerX: 0.45, centerY: 0.48, housingSlots: 0, housingCost: 1 },
    { role: "structure", centerX: 2.4, centerY: 0.5, housingSlots: 2, housingCost: 0 },
    { role: "npc", centerX: 2.42, centerY: 0.51, housingSlots: 0, housingCost: 1 },
  ];
  const t1Housing = computeTownHousingStats(town1, mockItems);
  const t2Housing = computeTownHousingStats(town2, mockItems);
  assert.equal(t1Housing.housingUsed, 2);
  assert.equal(t1Housing.housingCapacity, 4);
  assert.equal(t2Housing.housingUsed, 1);
  assert.equal(t2Housing.housingCapacity, 2);
  assert.ok(cssSrc.includes(".parchment-res-counter[hidden]"));
  assert.ok(layerSrc.includes("syncHousingCounterHud()"));

  // Adaptive Ink Painting Progress Bar: starts at 20s for Main Building and adapts dynamically to live Espresso API latency
  const calibrator = createInkTimingCalibrator(20);
  assert.equal(estimateInkPaintingDurationSec(0.08, "structure", calibrator, true), 20);

  // Fast Espresso response (8s) lowers subsequent estimates dynamically
  recordInkPaintingCompletion(calibrator, 8000, { cached: false });
  const fasterSec = estimateInkPaintingDurationSec(0.08, "structure", calibrator);
  assert.ok(fasterSec < 16);

  // Cache hits do NOT skew the adaptive baseline
  const beforeCache = calibrator.baselineSec;
  recordInkPaintingCompletion(calibrator, 50, { cached: true });
  assert.equal(calibrator.baselineSec, beforeCache);

  // Slow Espresso response (45s) lifts subsequent estimates upward to match API pace
  recordInkPaintingCompletion(calibrator, 45000, { cached: false });
  recordInkPaintingCompletion(calibrator, 48000, { cached: false });
  const slowerSec = estimateInkPaintingDurationSec(0.12, "structure", calibrator);
  assert.ok(slowerSec > 30);

  const prog = createInkPaintingProgress({
    nowMs: 1000,
    sizeRatio: 0.08,
    kind: "structure",
    baseLabel: "Inking Royal Keep…",
    calibrator: createInkTimingCalibrator(20),
    isMainBuilding: true,
  });
  assert.equal(prog.baseDurationMs, 20000);
  const midSnap = stepInkPaintingProgress(prog, 1000 + prog.baseDurationMs * 0.5);
  assert.equal(midSnap.isMishapActive, false);
  assert.equal(midSnap.noteText, "Inking Royal Keep…");
  assert.ok(midSnap.progress > 0.35 && midSnap.progress < 0.7);

  // Overtime past initial estimate triggers "Ink spilled! +Xs" and extends target duration smoothly
  const overtimeSnap = stepInkPaintingProgress(prog, 1000 + prog.baseDurationMs + 100);
  assert.equal(overtimeSnap.mishapTriggered, true);
  assert.equal(overtimeSnap.isMishapActive, true);
  assert.match(overtimeSnap.noteText, /Ink spilled! \+\d+s/i);
  assert.ok(prog.targetDurationMs > prog.baseDurationMs);
  assert.ok(overtimeSnap.remainingSeconds >= 4);

  assert.ok(layerSrc.includes("parchment-ink-progress-hud"));
  assert.ok(layerSrc.includes("recordInkPaintingCompletion"));
  assert.ok(cssSrc.includes(".parchment-ink-progress-track"));

  // Main Building & Ruler are strictly undeletable, redraw for free, and preserve all stats/values
  assert.ok(layerSrc.includes("if (!item || item.isMainBuilding || item.isRuler)"));
  assert.ok(layerSrc.includes("removeBtn.hidden = isQuestGatedAction || isProtectedStarter;"));
  assert.ok(layerSrc.includes("isFreeStarterRedraw = item.isRuler"));
  assert.ok(layerSrc.includes("isMainBuildingRedraw = targetItem.isMainBuilding"));
  assert.ok(layerSrc.includes("isProtectedStarterRedraw = target.isMainBuilding || target.isRuler"));
  assert.ok(cssSrc.includes('[data-protected="true"]'));

  // Ready-to-finish countdown never cuts short early, triggers zero extra mishaps, and completes cleanly at 100%
  const readyProg = createInkPaintingProgress({
    nowMs: 5000,
    sizeRatio: 0.08,
    kind: "structure",
    baseLabel: "Inking Bakery…",
    calibrator: createInkTimingCalibrator(20),
    isMainBuilding: true,
  });
  readyProg.readyToFinish = true;
  const nearEnd = stepInkPaintingProgress(readyProg, 5000 + 19800);
  assert.equal(nearEnd.mishapTriggered, false);
  assert.equal(nearEnd.completed, false);
  const finishedSnap = stepInkPaintingProgress(readyProg, 5000 + 20050);
  assert.equal(finishedSnap.mishapTriggered, false);
  assert.equal(finishedSnap.completed, true);
  assert.equal(finishedSnap.progress, 1);
  assert.equal(finishedSnap.remainingSeconds, 0);

  // Parchment-anchored progress HUD, crisp non-black favorite star button, & strict pen-mode catalog filtering
  assert.ok(layerSrc.includes("waitForInkProgressCompletion"));
  assert.ok(layerSrc.includes("createFavStarSvg"));
  assert.ok(layerSrc.includes("getCatalogEntriesForCurrentMode"));
  assert.ok(cssSrc.includes(".parchment-fav-star-svg"));
  assert.ok(cssSrc.includes(".parchment-catalog-fav-btn:hover:not(:disabled)"));

  // Adjusting town position strictly keeps towns inside their continent; adjusting continent position strictly prevents colliding with other continents
  const moveBounds = getWorldStageBoundary("wooden_table");
  const contA = {
    id: "cont-move-a",
    name: "Valoria",
    points: outerRes.points.map((p) => ({ ...p })),
    centroid: { ...outerRes.centroid },
    bounds: { ...outerRes.bounds },
    createdAt: 1,
  };
  const contB = {
    id: "cont-move-b",
    name: "Aurelia",
    points: disjointRes.points.map((p) => ({ ...p })),
    centroid: { ...disjointRes.centroid },
    bounds: { ...disjointRes.bounds },
    createdAt: 2,
  };
  const movableTown = {
    id: "town-move-1",
    name: "Aldervale",
    centerX: 0.5,
    centerY: 0.5,
    sizeTier: 0,
    isCapital: true,
    capitalTier: 0,
    continentId: contA.id,
    createdAt: 1,
  };
  // Moving slightly inside Valoria succeeds
  assert.equal(
    validateTownMovePlacement(movableTown, 0.75, 0.55, [movableTown], moveBounds, [contA, contB]).valid,
    true,
  );
  // Moving near/past Valoria's shoreline so max level-2 spills out fails
  assert.equal(
    validateTownMovePlacement(movableTown, 2.2, 0.5, [movableTown], moveBounds, [contA, contB]).valid,
    false,
  );
  // Moving continent B cleanly further away in open sea succeeds
  assert.equal(
    validateContinentMovePlacement(contB, 0.2, 0.3, [contA, contB], moveBounds, [movableTown]).valid,
    true,
  );
  // Moving continent B left into continent A collides and is rejected
  assert.equal(
    validateContinentMovePlacement(contB, -1.6, 0, [contA, contB], moveBounds, [movableTown]).valid,
    false,
  );
  const oldCx = contB.centroid.x;
  translateContinentRecord(contB, 0.25, -0.15);
  assert.ok(Math.abs(contB.centroid.x - (oldCx + 0.25)) < 1e-6);

  assert.ok(layerSrc.includes("townDockMoveBtn"));
  assert.ok(layerSrc.includes("continentDockMoveBtn"));
  assert.ok(layerSrc.includes("startTownMoveDrag"));
  assert.ok(layerSrc.includes("startContinentMoveDrag"));

  // Spatial Gradium NPC voice attenuation: silent when invisible/offscreen/inside/zoomed out; low town crowd; loud close-up
  const hiddenNpcMix = computeSpatialVoiceMix({
    npcScreenX: 640,
    npcScreenY: 400,
    stageWidth: 1280,
    stageHeight: 800,
    cameraZoom: 1.8,
    isVisible: false,
  });
  assert.equal(hiddenNpcMix.audible, false);
  assert.equal(hiddenNpcMix.gain, 0);

  const zoomedOutMix = computeSpatialVoiceMix({
    npcScreenX: 640,
    npcScreenY: 400,
    stageWidth: 1280,
    stageHeight: 800,
    cameraZoom: 0.45,
    isVisible: true,
  });
  assert.equal(zoomedOutMix.audible, false);
  assert.equal(zoomedOutMix.gain, 0);

  const offscreenMix = computeSpatialVoiceMix({
    npcScreenX: 1800,
    npcScreenY: 400,
    stageWidth: 1280,
    stageHeight: 800,
    cameraZoom: 1.6,
    isVisible: true,
  });
  assert.equal(offscreenMix.audible, false);
  assert.equal(offscreenMix.gain, 0);

  const townCrowdMix = computeSpatialVoiceMix({
    npcScreenX: 640,
    npcScreenY: 400,
    stageWidth: 1280,
    stageHeight: 800,
    cameraZoom: 0.88,
    isVisible: true,
  });
  const closeFollowMix = computeSpatialVoiceMix({
    npcScreenX: 640,
    npcScreenY: 400,
    stageWidth: 1280,
    stageHeight: 800,
    cameraZoom: 1.9,
    isVisible: true,
  });
  assert.equal(townCrowdMix.audible, true);
  assert.equal(closeFollowMix.audible, true);
  assert.ok(townCrowdMix.gain > 0.08 && townCrowdMix.gain < 0.45);
  assert.ok(closeFollowMix.gain > 0.8);
  assert.ok(closeFollowMix.lowpassHz > townCrowdMix.lowpassHz);

  assert.ok(layerSrc.includes("hydrateNpcVoicePack"));
  assert.ok(layerSrc.includes("checkNpcRoadConversations"));
  assert.ok(layerSrc.includes("npcTtsForm"));
  assert.ok(cssSrc.includes(".parchment-npc-speech-bubble"));
});

test("NPC voice removal, new-town housing recruitment, and focused non-capital placement work cleanly", () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const layerSrc = fs.readFileSync(path.resolve(__dirname, "../src/parchmentLayer.ts"), "utf8");

  // 1) Removing Gradium voice from an NPC via dropdown option or clear button
  assert.ok(layerSrc.includes('const NPC_VOICE_NONE_VALUE = "__none__";'));
  assert.ok(layerSrc.includes("No Voice (Gradium Off)"));
  assert.ok(layerSrc.includes("npcVoiceClearBtn"));
  assert.ok(layerSrc.includes("removeVoiceFromNpc"));
  assert.ok(layerSrc.includes("item.voiceDisabled"));

  // 2) New towns without a Main Building expose Recruit NPC on every housing-providing building
  const state = createInitialRealmState();
  state.worldStage = "wilderness_5x";
  const capital = getCapitalTown(state);
  const newTown = {
    id: "town-oakridge",
    name: "Oakridge",
    centerX: 2.3,
    centerY: -0.6,
    sizeTier: 0,
    isCapital: false,
    capitalTier: 0,
    createdAt: 5,
  };
  state.towns.push(newTown);

  const capitalItems = [
    { role: "structure", isMainBuilding: true, housingSlots: 4 },
    { role: "structure", isMainBuilding: false, housingSlots: 2 },
  ];
  const newTownItems = [
    { role: "structure", isMainBuilding: false, housingSlots: 2 },
    { role: "structure", isMainBuilding: false, housingSlots: 0 },
  ];

  // Capital town has a Main Building -> regular cottages don't duplicate the Main Castle's button
  assert.equal(shouldShowHousingRecruitButton(capitalItems[1], capital, capitalItems), false);
  // New town has NO Main Building -> housing building DOES show Recruit NPC; non-housing does NOT
  assert.equal(shouldShowHousingRecruitButton(newTownItems[0], newTown, newTownItems), true);
  assert.equal(shouldShowHousingRecruitButton(newTownItems[1], newTown, newTownItems), false);
  // Wilderness building (no owner town) never shows Recruit NPC
  assert.equal(shouldShowHousingRecruitButton(newTownItems[0], undefined, []), false);

  assert.ok(layerSrc.includes("buildingRecruitNpcBtn"));
  assert.ok(layerSrc.includes("buildingInspectorRecruitBtn"));

  // 3) Zooming to a non-capital town places Remembered Buildings & focuses Ink Pen inside that town, never Capital
  const focused = resolveFocusedTownForPlacement(2.3, -0.6, 1.15, state);
  assert.equal(focused?.id, "town-oakridge");
  const edgeFocused = resolveFocusedTownForPlacement(1.72, -0.6, 1.0, state);
  assert.equal(edgeFocused?.id, "town-oakridge");
  assert.equal(findNearestTownToPoint(2.0, -0.5, state.towns)?.id, "town-oakridge");

  const worldBounds = getWorldStageBoundary("wilderness_5x");
  const placedCenter = pickFocusedCatalogCenter({
    focusedTown: newTown,
    cameraCenterX: 2.3,
    cameraCenterY: -0.6,
    zoom: 1.15,
    boundary: worldBounds,
    catalogOpen: true,
    existingSameRoleCount: 0,
    occupiedPoints: [],
  });
  const newTownBounds = getTownBounds(newTown);
  const capitalBounds = getTownBounds(capital);
  assert.equal(
    isPointInsideRect(placedCenter.centerX, placedCenter.centerY, newTownBounds),
    true,
    "Remembered building must spawn inside the zoomed non-capital town",
  );
  assert.equal(
    isPointInsideRect(placedCenter.centerX, placedCenter.centerY, capitalBounds),
    false,
    "Remembered building must NEVER spawn on the Capital town when zoomed to another town",
  );
});

