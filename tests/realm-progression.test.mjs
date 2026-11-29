import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { computeTooltipPlacement } from "../src/floatingTooltip.ts";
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
  isPointInWilderness,
  isTownOverviewLod,
  isWildernessUnlocked,
  isWorldSizeMaxed,
  TOWN_CLEARANCE_GAP,
  TOWN_SIZE_UPGRADE_COSTS,
  TOWN_TIER_DIMENSIONS,
  validateClosedContinentLoop,
  validateNewTownPlacement,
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

  // Folded Parchment upgrade succeeds once a continent is charted
  const foldedUpgrade = getNextCapitalOrWorldUpgrade(state);
  assert.equal(foldedUpgrade?.kind, "folded_parchment");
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
  assert.ok(parchmentSrc.includes("drawFoldedInnerCreases"));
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

  // Smaller town tools are gated at higher zoom tiers while native tier tools remain allowed
  assert.equal(checkPenModeForZoomTier("structure", "world", "continents").allowed, false);
  assert.equal(checkPenModeForZoomTier("road", "world", "continents").allowed, false);
  assert.equal(checkPenModeForZoomTier("continent", "world", "continents").allowed, true);
  assert.equal(checkPenModeForZoomTier("nature", "world", "continents").allowed, true);
  assert.equal(checkPenModeForZoomTier("town", "world", "continents").allowed, true);
  assert.equal(checkPenModeForZoomTier("road", "overview", "wilderness_5x").allowed, true);
  assert.equal(checkPenModeForZoomTier("structure", "overview", "wilderness_5x").allowed, false);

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

  // Deleting a continent removes it and all towns inside it, and promotes a remaining town if Capital was inside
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
  delState.towns.push({
    id: "town-aurelia",
    name: "Eastbrook",
    centerX: 3.7,
    centerY: 0.5,
    sizeTier: 0,
    isCapital: false,
    capitalTier: 0,
    continentId: "cont-b",
    createdAt: 3,
  });

  const delRes = deleteContinentFromState(delState, existingCont.id);
  assert.equal(delRes.ok, true);
  assert.equal(delRes.deletedCapital, true);
  assert.equal(delRes.deletedTowns.length, 1);
  assert.equal(delRes.promotedCapitalTown?.id, "town-aurelia");
  assert.equal(delState.continents.length, 1);
  assert.equal(delState.continents[0]?.id, "cont-b");
  assert.equal(delState.activeContinentId, "cont-b");
  assert.equal(delState.towns.length, 1);
  assert.equal(delState.towns[0]?.isCapital, true);
  assert.equal(delState.towns[0]?.capitalTier, 3);

  // Unified 5-minute-skippable delete confirmation, Town/Continent deletion, Adjust Placement lock, & Spacebar NPC toggle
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
  const delTownRes = deleteTownFromState(townDelState, townDelState.towns[0].id);
  assert.equal(delTownRes.ok, true);
  assert.equal(delTownRes.deletedCapital, true);
  assert.equal(delTownRes.promotedCapitalTown?.id, "town-west");
  assert.equal(townDelState.towns.length, 1);
  assert.equal(townDelState.towns[0]?.isCapital, true);
  assert.equal(townDelState.towns[0]?.capitalTier, 2);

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
});
