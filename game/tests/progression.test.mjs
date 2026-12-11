import assert from "node:assert/strict";
import test from "node:test";

import {
  advanceNpcRuntime,
  createNpcRuntime,
} from "../src/npcLoopEngine.ts";
import {
  applyNpcFoodUpkeep,
  checkHousingCapacity,
  checkPlacementCapacity,
  clampNonNegativeBundle,
  computeDeltaCost,
  computeFallbackNpcDraft,
  computeFallbackNpcFit,
  computeFallbackStructureEconomy,
  computeFallbackStructureRedraw,
  computeNpcStepReward,
  computePlacementReward,
  createInitialProgressionState,
  defaultStructureAnchors,
  doesStructureConcealInside,
  enforceMainBuildingSpec,
  enforceRulerNpcSpec,
  evaluateMedievalThemeGuardrail,
  evaluateScaleUnlock,
  getActiveLimits,
  getFoundingStage,
  grantResources,
  inferRecommendedScale,
  isNonWorkingNpcRole,
  NPC_SPAWN_COST,
  REDRAW_COST,
  refundResources,
  resolveNpcStepEconomy,
  SCALE_RULES,
  spendResources,
  unlockMapScale,
} from "../src/progressionEngine.ts";

test("spendResources enforces treasury limits, supports refunding on failure, and bypasses costs in sandboxMode", () => {
  const state = createInitialProgressionState({
    resources: { ink: 10, coins: 10, supplies: 5 },
  });

  // Affordable redraw
  const okRedraw = spendResources(state, REDRAW_COST);
  assert.equal(okRedraw.ok, true);
  assert.equal(state.resources.ink, 10 - REDRAW_COST.ink);

  // Refund restores ink
  refundResources(state, REDRAW_COST);
  assert.equal(state.resources.ink, 10);

  // Insufficient coins for NPC spawn (needs 15 coins, only has 10)
  const denied = spendResources(state, NPC_SPAWN_COST);
  assert.equal(denied.ok, false);
  if (!denied.ok) {
    assert.ok(denied.message.includes("5 Coins"));
  }
  assert.equal(state.resources.ink, 10);
  assert.equal(state.resources.coins, 10);

  // Sandbox mode allows spending without deducting resources
  state.sandboxMode = true;
  const sandboxOk = spendResources(state, { ink: 999, coins: 999, supplies: 999 });
  assert.equal(sandboxOk.ok, true);
  assert.equal(state.resources.ink, 10);
});

test("rebalanced structures specialize, resting at homes pays 0 work yield, and patron/worker conversions consume inputs", () => {
  // Cottage gives housing + rest and STRICTLY zero work yield
  const cottage = computeFallbackStructureEconomy({
    subject: "cottage",
    scale: "town",
    regionAreaRatio: 0.05,
  });
  assert.ok(cottage.housingSlots >= 2);
  assert.equal(cottage.supportsRest, true);
  assert.deepEqual(cottage.visitYield, { ink: 0, coins: 0, supplies: 0 });
  assert.equal(cottage.conversion, undefined);

  // Farm produces Food/Supplies with 0 housing
  const farm = computeFallbackStructureEconomy({
    subject: "wheat farm",
    scale: "town",
    regionAreaRatio: 0.08,
  });
  assert.equal(farm.housingSlots, 0);
  assert.ok(farm.visitYield.supplies >= 4);
  assert.equal(farm.visitYield.coins, 0);

  // Tavern has patron conversion (Food -> Coins), modest lodging, and rest support
  const tavern = computeFallbackStructureEconomy({
    subject: "tavern",
    scale: "town",
    regionAreaRatio: 0.09,
  });
  assert.ok(tavern.housingSlots >= 1);
  assert.equal(tavern.supportsRest, true);
  assert.ok(tavern.conversion);
  assert.equal(tavern.conversion?.trigger, "patron");
  assert.ok((tavern.conversion?.input.supplies ?? 0) > 0);
  assert.ok((tavern.conversion?.output.coins ?? 0) > 0);

  // Blacksmith has worker conversion (Supplies -> Coins) and 0 housing
  const blacksmith = computeFallbackStructureEconomy({
    subject: "blacksmith",
    scale: "town",
    regionAreaRatio: 0.06,
  });
  assert.equal(blacksmith.housingSlots, 0);
  assert.equal(blacksmith.supportsRest, false);
  assert.equal(blacksmith.conversion?.trigger, "worker");

  // Resting or staying at a home NEVER pays work yields
  const state = createInitialProgressionState({
    resources: { ink: 20, coins: 20, supplies: 10 },
  });
  const restAtHome = resolveNpcStepEconomy({
    state,
    action: "rest",
    canWork: true,
    grantsWorkYield: true,
    fitsWork: true,
    structure: { visitYield: farm.visitYield },
  });
  assert.deepEqual(restAtHome.resources, { ink: 0, coins: 0, supplies: 0 });
  assert.equal(restAtHome.reason, "rest_no_work_yield");

  // Patron visiting/resting at Tavern consumes Food and produces Coins (even for non-working NPC!)
  const suppliesBefore = state.resources.supplies;
  const coinsBefore = state.resources.coins;
  const patronRest = resolveNpcStepEconomy({
    state,
    action: "rest",
    canWork: false,
    grantsWorkYield: false,
    fitsWork: false,
    structure: { conversion: tavern.conversion },
  });
  assert.equal(patronRest.reason, "patron_conversion");
  assert.equal(
    state.resources.supplies,
    suppliesBefore - (tavern.conversion?.input.supplies ?? 0),
  );
  assert.equal(
    state.resources.coins,
    coinsBefore + (tavern.conversion?.output.coins ?? 0),
  );

  // If food runs out, patron conversion does NOT generate free coins
  state.resources.supplies = 0;
  const coinsBeforeDry = state.resources.coins;
  const dryPatron = resolveNpcStepEconomy({
    state,
    action: "rest",
    canWork: true,
    grantsWorkYield: true,
    fitsWork: true,
    structure: { conversion: tavern.conversion },
  });
  assert.equal(dryPatron.reason, "conversion_missing_input");
  assert.equal(state.resources.coins, coinsBeforeDry);

  // Placement no longer hands out free supplies
  const placeBonus = computePlacementReward("structure", "town");
  assert.deepEqual(placeBonus.resources, { ink: 0, coins: 0, supplies: 0 });
  assert.ok(placeBonus.renown > 0);
});

test("map-scale expansion unlocks Town -> City -> District -> Region -> Continent without structure tier gates", () => {
  const state = createInitialProgressionState();
  assert.deepEqual(getActiveLimits(state), {
    highestScale: "town",
    maxStructures: 6,
    maxNpcs: 4,
  });

  // Town capacity check rejects 7th structure
  const atCap = checkPlacementCapacity(state, "structure", {
    structures: 6,
    npcs: 1,
    maps: 0,
  });
  assert.equal(atCap.allowed, false);
  if (!atCap.allowed) {
    assert.ok(atCap.message.includes("6/6"));
  }

  // Cannot skip directly to District before unlocking City
  const skipDistrict = evaluateScaleUnlock(state, "district", {
    structures: 5,
    npcs: 3,
    maps: 0,
  });
  assert.equal(skipDistrict.canUnlockNow, false);
  assert.ok(skipDistrict.missingReason?.includes("City"));

  // Meet City milestones (2 structures, 1 NPC) and upgrade Town -> City
  const cityCounts = {
    structures: 2,
    npcs: 1,
    maps: 0,
  };
  const evalCity = evaluateScaleUnlock(state, "city", cityCounts);
  assert.equal(evalCity.canUnlockNow, true);

  const unlockCity = unlockMapScale(state, "city", cityCounts);
  assert.equal(unlockCity.ok, true);
  assert.deepEqual(getActiveLimits(state), {
    highestScale: "city",
    maxStructures: 14,
    maxNpcs: 10,
  });

  // Unlock District, Region, and Continent sequentially
  grantResources(state, { ink: 250, coins: 500, supplies: 250 });
  const unlockDistrict = unlockMapScale(state, "district", {
    structures: SCALE_RULES.district.requiredStructures,
    npcs: SCALE_RULES.district.requiredNpcs,
    maps: 0,
  });
  assert.equal(unlockDistrict.ok, true);
  assert.equal(getActiveLimits(state).maxStructures, 18);

  const unlockRegion = unlockMapScale(state, "region", {
    structures: SCALE_RULES.region.requiredStructures,
    npcs: SCALE_RULES.region.requiredNpcs,
    maps: 0,
  });
  assert.equal(unlockRegion.ok, true);
  assert.equal(getActiveLimits(state).maxStructures, 24);

  const unlockContinent = unlockMapScale(state, "continent", {
    structures: SCALE_RULES.continent.requiredStructures,
    npcs: SCALE_RULES.continent.requiredNpcs,
    maps: 0,
  });
  assert.equal(unlockContinent.ok, true);
  assert.equal(getActiveLimits(state).maxStructures, 36);
});

test("advanceNpcRuntime emits completedStep with matchedLandmarkId when an acting step finishes", () => {
  const landmarks = [
    {
      id: "tavern-1",
      subject: "tavern",
      label: "Tavern (T2 · Sturdy)",
      role: "structure",
      centerX: 0.5,
      centerY: 0.5,
    },
  ];
  const loop = {
    npcName: "Bram",
    role: "tavern keeper",
    summary: "Tends the tavern.",
    loopMode: "repeat",
    tickScale: "game_minutes",
    steps: [
      {
        id: "s1",
        order: 1,
        action: "trade",
        target: "Tavern",
        summary: "Serve ale",
        durationTicks: 1,
      },
      {
        id: "s2",
        order: 2,
        action: "gather",
        target: "Well",
        summary: "Fetch water",
        durationTicks: 1,
      },
    ],
    reactions: [],
    drawingPromptSuggestion: "medieval tavern keeper",
  };

  const rt = createNpcRuntime(loop, "Serve ale", 0.5, 0.5, landmarks, true);
  let x = 0.5;
  let y = 0.5;
  let completed;
  for (let i = 0; i < 20; i += 1) {
    const res = advanceNpcRuntime(rt, 250, x, y, landmarks);
    x = res.x;
    y = res.y;
    if (res.completedStep) {
      completed = res.completedStep;
      break;
    }
  }

  assert.ok(completed);
  assert.equal(completed.step.action, "trade");
  assert.equal(completed.matchedLandmarkId, "tavern-1");
});

test("Housing capacity blocks NPC creation when full, scales with structure size, and structure visitYield drives NPC rewards", () => {
  const state = createInitialProgressionState();

  // Blocked when housing is 0/0
  const noHousing = checkHousingCapacity(state, 0, 0, 1);
  assert.equal(noHousing.allowed, false);
  if (!noHousing.allowed) {
    assert.ok(noHousing.message.includes("0/0"));
  }

  // Blocked via checkPlacementCapacity when housingCapacity is full
  const fullCheck = checkPlacementCapacity(state, "npc", {
    structures: 1,
    npcs: 2,
    maps: 0,
    housingUsed: 2,
    housingCapacity: 2,
  });
  assert.equal(fullCheck.allowed, false);
  if (!fullCheck.allowed) {
    assert.ok(fullCheck.message.includes("2/2"));
  }

  // Allowed when a slot is open
  const openCheck = checkPlacementCapacity(state, "npc", {
    structures: 1,
    npcs: 1,
    maps: 0,
    housingUsed: 1,
    housingCapacity: 3,
  });
  assert.equal(openCheck.allowed, true);

  // Larger cottage costs more and grants more housing than a small cottage, with 0 work yield
  const smallCottage = computeFallbackStructureEconomy({
    subject: "cottage",
    scale: "town",
    regionAreaRatio: 0.025,
  });
  const largeCottage = computeFallbackStructureEconomy({
    subject: "cottage",
    scale: "town",
    regionAreaRatio: 0.14,
  });
  const farm = computeFallbackStructureEconomy({
    subject: "wheat farm",
    scale: "town",
    regionAreaRatio: 0.08,
  });

  assert.equal(smallCottage.sizeCategory, "small");
  assert.equal(largeCottage.sizeCategory, "large");
  assert.ok(largeCottage.cost.coins > smallCottage.cost.coins);
  assert.ok(largeCottage.housingSlots > smallCottage.housingSlots);
  assert.deepEqual(largeCottage.visitYield, { ink: 0, coins: 0, supplies: 0 });
  assert.equal(farm.housingSlots, 0);

  // Working fitted NPC visiting a food producer earns its yield
  const visitReward = computeNpcStepReward("gather", farm.visitYield, {
    canWork: true,
    grantsWorkYield: true,
    fitsWork: true,
  });
  assert.equal(visitReward.resources.supplies, farm.visitYield.supplies);

  // Unfitted NPC earns 0 work yield
  const unfittedReward = computeNpcStepReward("gather", farm.visitYield, {
    canWork: true,
    grantsWorkYield: true,
    fitsWork: false,
  });
  assert.deepEqual(unfittedReward.resources, { ink: 0, coins: 0, supplies: 0 });

  // Fallback NPC draft assigns scaled foodUpkeep and includes a rest step
  const draft = computeFallbackNpcDraft({
    prompt: "farmer",
    landmarkNames: ["Wheat Farm", "Cottage"],
  });
  assert.equal(draft.housingCost, 1);
  assert.equal(draft.foodUpkeep, 2);
  assert.equal(draft.canWork, true);
  assert.equal(draft.grantsWorkYield, true);
  assert.ok(draft.loop.steps.some((s) => s.action === "rest"));

  const skilledDraft = computeFallbackNpcDraft({
    prompt: "master blacksmith",
    landmarkNames: ["Blacksmith", "Cottage"],
  });
  assert.equal(skilledDraft.foodUpkeep, 3);
});

test("NPC food upkeep, common-sense work/rest fit, and Redraw delta cost clamping (>= 0)", () => {
  // Food upkeep deducts supplies cleanly and blocks when short
  const state = createInitialProgressionState({
    resources: { ink: 20, coins: 20, supplies: 3 },
  });
  const fed = applyNpcFoodUpkeep(state, 2);
  assert.deepEqual(fed, { paid: true, consumed: 2 });
  assert.equal(state.resources.supplies, 1);

  const hungry = applyNpcFoodUpkeep(state, 2);
  assert.deepEqual(hungry, { paid: false, consumed: 0 });
  assert.equal(state.resources.supplies, 1);

  // Sandbox mode bypasses food upkeep
  state.sandboxMode = true;
  assert.deepEqual(applyNpcFoodUpkeep(state, 5), { paid: true, consumed: 0 });
  state.sandboxMode = false;

  // Common-sense NPC work fit & rest status evaluation
  const blacksmithNoForge = computeFallbackNpcFit({
    npcName: "Orin",
    role: "blacksmith",
    canWork: true,
    steps: [
      { order: 1, action: "craft", target: "Cottage", summary: "Forge iron" },
      { order: 2, action: "rest", target: "Cottage", summary: "Sleep at cottage" },
    ],
    structures: [
      {
        id: "s-cottage",
        label: "Cottage",
        subject: "cottage",
        housingSlots: 2,
        concealsInside: true,
        supportsRest: true,
        hasWorkYield: false,
        hasPatronConversion: false,
        hasWorkerConversion: false,
      },
    ],
  });
  assert.equal(blacksmithNoForge.canWorkNow, false);
  assert.ok(blacksmithNoForge.workIssue);
  assert.equal(blacksmithNoForge.canRestNow, true);

  // Adding a Forge fixes work fit; removing the rest step triggers restIssue
  const blacksmithNoRest = computeFallbackNpcFit({
    npcName: "Orin",
    role: "blacksmith",
    canWork: true,
    steps: [
      { order: 1, action: "craft", target: "Blacksmith", summary: "Forge blades" },
    ],
    structures: [
      {
        id: "s-cottage",
        label: "Cottage",
        subject: "cottage",
        housingSlots: 2,
        concealsInside: true,
        supportsRest: true,
        hasWorkYield: false,
        hasPatronConversion: false,
        hasWorkerConversion: false,
      },
      {
        id: "s-forge",
        label: "Blacksmith",
        subject: "blacksmith",
        housingSlots: 0,
        concealsInside: true,
        supportsRest: false,
        hasWorkYield: false,
        hasPatronConversion: false,
        hasWorkerConversion: true,
        workRoles: ["blacksmith", "smith"],
      },
    ],
  });
  assert.equal(blacksmithNoRest.canWorkNow, true);
  assert.equal(blacksmithNoRest.canRestNow, false);
  assert.ok(blacksmithNoRest.restIssue);

  // Redraw delta cost is STRICTLY clamped >= 0 even when downsizing/erasing parts
  assert.deepEqual(
    clampNonNegativeBundle({ ink: -5, coins: -12, supplies: 4 }),
    { ink: 0, coins: 0, supplies: 4 },
  );
  const shrinkDelta = computeDeltaCost(
    { ink: 25, coins: 40, supplies: 15 },
    { ink: 8, coins: 10, supplies: 0 },
    3,
  );
  assert.deepEqual(shrinkDelta, { ink: 3, coins: 0, supplies: 0 });

  const redrawShrink = computeFallbackStructureRedraw({
    previousSubject: "grand tavern",
    previousCost: { ink: 30, coins: 60, supplies: 20 },
    editText: "small cottage",
    scale: "town",
    regionAreaRatio: 0.02,
  });
  assert.ok(redrawShrink.deltaCost.ink >= 0);
  assert.equal(redrawShrink.deltaCost.coins, 0);
  assert.equal(redrawShrink.deltaCost.supplies, 0);
});

test("Structure interior concealment and non-working playful NPCs (e.g. Joker/Bard) never grant building yields", () => {
  // Enclosed buildings conceal NPCs inside; open-air landmarks do not
  assert.equal(doesStructureConcealInside("tavern"), true);
  assert.equal(doesStructureConcealInside("blacksmith"), true);
  assert.equal(doesStructureConcealInside("home"), true);
  assert.equal(doesStructureConcealInside("stone well"), false);
  assert.equal(doesStructureConcealInside("cobblestone lane"), false);
  assert.equal(doesStructureConcealInside("market stall"), false);

  const farmEcon = computeFallbackStructureEconomy({
    subject: "wheat farm",
    scale: "town",
    regionAreaRatio: 0.1,
  });
  const wellEcon = computeFallbackStructureEconomy({
    subject: "stone well",
    scale: "town",
    regionAreaRatio: 0.04,
  });
  assert.equal(wellEcon.concealsInside, false);

  // Playful/whimsical roles are detected as non-working with minimal foodUpkeep = 1
  assert.equal(isNonWorkingNpcRole("town joker"), true);
  assert.equal(isNonWorkingNpcRole("wandering bard"), true);
  assert.equal(isNonWorkingNpcRole("tavern keeper"), false);
  assert.equal(isNonWorkingNpcRole("blacksmith"), false);

  const jokerDraft = computeFallbackNpcDraft({
    prompt: "town joker who wanders, sings, and tells jokes",
    landmarkNames: ["Tavern", "Stone Well"],
  });
  assert.equal(jokerDraft.canWork, false);
  assert.equal(jokerDraft.grantsWorkYield, false);
  assert.equal(jokerDraft.foodUpkeep, 1);

  // Even when a non-working NPC visits a producing farm, direct work reward MUST be strictly zero!
  const blockedYield = computeNpcStepReward("gather", farmEcon.visitYield, {
    canWork: false,
    grantsWorkYield: false,
    fitsWork: true,
  });
  assert.deepEqual(blockedYield.resources, { ink: 0, coins: 0, supplies: 0 });
  assert.equal(blockedYield.renown, 0);
  assert.equal(blockedYield.reason, "non_working");

  // Working fitted NPC visiting the exact same farm earns full yield
  const workingYield = computeNpcStepReward("gather", farmEcon.visitYield, {
    canWork: true,
    grantsWorkYield: true,
    fitsWork: true,
  });
  assert.equal(workingYield.resources.supplies, farmEcon.visitYield.supplies);
  assert.ok(workingYield.renown > 0);
});

test("Medieval theme guardrail, common-sense sizing, and Main Building + King/Ruler opening flow", () => {
  // Medieval theme allows authentic medieval, medieval fantasy, and eccentric medieval tinkerers
  assert.equal(evaluateMedievalThemeGuardrail("Royal Stone Keep").allowed, true);
  assert.equal(evaluateMedievalThemeGuardrail("woodland fairy with glowing wings").allowed, true);
  assert.equal(evaluateMedievalThemeGuardrail("medieval Tesla brass-coil inventor").allowed, true);

  // Rejects clearly modern / sci-fi / absurd off-theme requests with a clear warning
  const skyscraper = evaluateMedievalThemeGuardrail("glass skyscraper office tower");
  assert.equal(skyscraper.allowed, false);
  assert.ok(skyscraper.warning && skyscraper.warning.length > 10);

  const jet = evaluateMedievalThemeGuardrail("fighter jet on runway");
  assert.equal(jet.allowed, false);

  const smartphone = evaluateMedievalThemeGuardrail("ceo holding a smartphone");
  assert.equal(smartphone.allowed, false);

  // Common-sense sizing respects scale hierarchy and explicit size modifiers ("tiny", "giant")
  const tinyFairy = inferRecommendedScale("tiny woodland fairy", "npc");
  const humanBaker = inferRecommendedScale("medieval baker", "npc");
  const giantKnight = inferRecommendedScale("giant stone golem", "npc");
  assert.ok(tinyFairy < humanBaker);
  assert.ok(humanBaker < giantKnight);

  const wellScale = inferRecommendedScale("stone well", "structure");
  const cottageScale = inferRecommendedScale("cottage", "structure");
  const keepScale = inferRecommendedScale("royal keep", "structure");
  const giantTreeScale = inferRecommendedScale("giant ancient oak", "structure");
  assert.ok(wellScale < cottageScale);
  assert.ok(cottageScale < keepScale);
  assert.ok(keepScale < giantTreeScale);

  // Founding stages progress: need_main_building -> need_ruler -> founded
  assert.equal(getFoundingStage([]), "need_main_building");
  assert.equal(
    getFoundingStage([{ role: "structure", isMainBuilding: true }]),
    "need_ruler",
  );
  assert.equal(
    getFoundingStage([
      { role: "structure", isMainBuilding: true },
      { role: "npc", isRuler: true },
    ]),
    "founded",
  );

  // Main Building guarantees >= +1 to ALL 3 core resources, >= 2 housing, rest support, and door anchor
  const rawCottage = computeFallbackStructureEconomy({
    subject: "humble hall",
    scale: "town",
    regionAreaRatio: 0.08,
  });
  const mainBldg = enforceMainBuildingSpec(rawCottage, "Royal Keep");
  assert.equal(mainBldg.isMainBuilding, true);
  assert.ok(mainBldg.visitYield.ink >= 1);
  assert.ok(mainBldg.visitYield.coins >= 1);
  assert.ok(mainBldg.visitYield.supplies >= 1);
  assert.ok(mainBldg.housingSlots >= 2);
  assert.equal(mainBldg.supportsRest, true);
  assert.ok(mainBldg.anchors?.door);

  // Founding Ruler guarantees productive governance + rest at Main Building and fits cleanly
  const rulerDraft = enforceRulerNpcSpec(
    computeFallbackNpcDraft({
      prompt: "Medieval King",
      landmarkNames: ["Royal Keep"],
      isRuler: true,
      mainBuildingName: "Royal Keep",
    }),
    "Royal Keep",
  );
  assert.equal(rulerDraft.isRuler, true);
  assert.equal(rulerDraft.canWork, true);
  assert.equal(rulerDraft.grantsWorkYield, true);
  assert.equal(rulerDraft.foodUpkeep, 1);

  const rulerFit = computeFallbackNpcFit({
    npcName: rulerDraft.npcName,
    role: rulerDraft.role,
    canWork: rulerDraft.canWork,
    steps: rulerDraft.loop.steps.map((s) => ({
      order: s.order,
      action: s.action,
      target: s.target,
      summary: s.summary,
    })),
    structures: [
      {
        id: "main-keep",
        label: "Royal Keep",
        subject: "royal keep",
        housingSlots: mainBldg.housingSlots,
        concealsInside: true,
        supportsRest: true,
        hasWorkYield: true,
        hasPatronConversion: false,
        hasWorkerConversion: false,
        workRoles: mainBldg.workRoles ?? [],
      },
    ],
  });
  assert.equal(rulerFit.canWorkNow, true);
  assert.equal(rulerFit.canRestNow, true);
  assert.ok(defaultStructureAnchors("tavern", true, "structure").door);
});

