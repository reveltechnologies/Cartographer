import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { computeTooltipPlacement } from "../src/floatingTooltip.ts";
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

test("In-game NPC voice system is cleared, new-town housing recruitment, and focused non-capital placement work cleanly", () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const layerSrc = fs.readFileSync(path.resolve(__dirname, "../src/parchmentLayer.ts"), "utf8");

  // 1) Runtime NPC voice system is completely removed from in-game parchment layer
  assert.equal(fs.existsSync(path.resolve(__dirname, "../src/voiceEngine.ts")), false);
  assert.equal(layerSrc.includes("voiceEngine"), false);
  assert.equal(layerSrc.includes("hydrateNpcVoicePack"), false);
  assert.equal(layerSrc.includes("speakLineForNpc"), false);
  assert.equal(layerSrc.includes("npcVoiceBox"), false);
  assert.equal(layerSrc.includes("npcTtsForm"), false);
  assert.equal(layerSrc.includes("checkNpcRoadConversations"), false);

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

