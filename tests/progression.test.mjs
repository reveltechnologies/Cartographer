import assert from "node:assert/strict";
import test from "node:test";

import {
  advanceNpcRuntime,
  createNpcRuntime,
} from "../src/npcLoopEngine.ts";
import {
  checkHousingCapacity,
  checkPlacementCapacity,
  checkUpgradeEligibility,
  computeFallbackNpcDraft,
  computeFallbackStructureEconomy,
  computeNpcStepReward,
  computePlacementReward,
  computeUpgradeReward,
  createInitialProgressionState,
  doesStructureConcealInside,
  evaluateScaleUnlock,
  getActiveLimits,
  grantResources,
  isNonWorkingNpcRole,
  NPC_SPAWN_COST,
  REDRAW_COST,
  refundResources,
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
  assert.equal(state.resources.ink, 5);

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

test("NPC step rewards vary by action and scale up when visiting upgraded structures", () => {
  const tradeT1 = computeNpcStepReward("trade", 1);
  const tradeT3 = computeNpcStepReward("trade", 3);
  const gatherT1 = computeNpcStepReward("gather", 1);

  assert.ok(tradeT1.resources.coins > gatherT1.resources.coins);
  assert.ok(gatherT1.resources.supplies > tradeT1.resources.supplies);
  assert.ok(tradeT3.resources.coins > tradeT1.resources.coins);
  assert.ok(tradeT3.renown > tradeT1.renown);

  const placeBonus = computePlacementReward("structure", "town");
  assert.ok(placeBonus.resources.supplies > 0);
  assert.ok(placeBonus.renown > 0);

  const upgradeBonus = computeUpgradeReward(2);
  assert.ok(upgradeBonus.resources.ink > 0);
  assert.ok(upgradeBonus.renown > 0);
});

test("map-scale expansion unlocks District -> Region -> Continent, raising tier caps and placement capacity", () => {
  const state = createInitialProgressionState();
  assert.deepEqual(getActiveLimits(state), {
    highestScale: "town",
    maxTier: 2,
    maxStructures: 6,
    maxNpcs: 4,
  });

  // Town scale caps upgrades at Tier 2; Tier 3 is blocked until District unlocks
  const t3Blocked = checkUpgradeEligibility(state, 3);
  assert.equal(t3Blocked.allowed, false);
  if (!t3Blocked.allowed) {
    assert.ok(t3Blocked.message.includes("District"));
  }

  // Town capacity check rejects 7th structure
  const atCap = checkPlacementCapacity(state, "structure", {
    structures: 6,
    npcs: 1,
    maps: 0,
    highestStructureTier: 2,
  });
  assert.equal(atCap.allowed, false);
  if (!atCap.allowed) {
    assert.ok(atCap.message.includes("6/6"));
  }

  // Cannot skip directly to Region before unlocking District
  const skipRegion = evaluateScaleUnlock(state, "region", {
    structures: 5,
    npcs: 3,
    maps: 0,
    highestStructureTier: 2,
  });
  assert.equal(skipRegion.canUnlockNow, false);
  assert.ok(skipRegion.missingReason?.includes("District"));

  // Meet District milestones (2 structures, 1 NPC) and unlock
  const districtCounts = {
    structures: 2,
    npcs: 1,
    maps: 0,
    highestStructureTier: 1,
  };
  const evalDistrict = evaluateScaleUnlock(state, "district", districtCounts);
  assert.equal(evalDistrict.canUnlockNow, true);

  const unlockDistrict = unlockMapScale(state, "district", districtCounts);
  assert.equal(unlockDistrict.ok, true);
  assert.deepEqual(getActiveLimits(state), {
    highestScale: "district",
    maxTier: 3,
    maxStructures: 12,
    maxNpcs: 8,
  });

  // Now Tier 3 upgrades are eligible once affordable
  grantResources(state, { ink: 50, coins: 100, supplies: 50 });
  const t3Allowed = checkUpgradeEligibility(state, 3);
  assert.equal(t3Allowed.allowed, true);

  // Unlock Region and Continent sequentially
  grantResources(state, { ink: 200, coins: 400, supplies: 200 });
  const unlockRegion = unlockMapScale(state, "region", {
    structures: SCALE_RULES.region.requiredStructures,
    npcs: SCALE_RULES.region.requiredNpcs,
    maps: 0,
    highestStructureTier: SCALE_RULES.region.requiredHighestTier,
  });
  assert.equal(unlockRegion.ok, true);
  assert.equal(getActiveLimits(state).maxTier, 4);

  const unlockContinent = unlockMapScale(state, "continent", {
    structures: SCALE_RULES.continent.requiredStructures,
    npcs: SCALE_RULES.continent.requiredNpcs,
    maps: 0,
    highestStructureTier: SCALE_RULES.continent.requiredHighestTier,
  });
  assert.equal(unlockContinent.ok, true);
  assert.equal(getActiveLimits(state).maxTier, 5);
  assert.equal(getActiveLimits(state).maxStructures, 32);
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
    highestStructureTier: 1,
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
    highestStructureTier: 1,
    housingUsed: 1,
    housingCapacity: 3,
  });
  assert.equal(openCheck.allowed, true);

  // Larger tavern costs more, grants more housing, and yields more than a small tavern
  const smallTavern = computeFallbackStructureEconomy({
    subject: "tavern",
    scale: "town",
    tier: 1,
    regionAreaRatio: 0.025,
  });
  const largeTavern = computeFallbackStructureEconomy({
    subject: "tavern",
    scale: "town",
    tier: 1,
    regionAreaRatio: 0.14,
  });
  const well = computeFallbackStructureEconomy({
    subject: "stone well",
    scale: "town",
    tier: 1,
    regionAreaRatio: 0.03,
  });

  assert.equal(smallTavern.sizeCategory, "small");
  assert.equal(largeTavern.sizeCategory, "large");
  assert.ok(largeTavern.cost.coins > smallTavern.cost.coins);
  assert.ok(largeTavern.housingSlots > smallTavern.housingSlots);
  assert.ok(largeTavern.visitYield.coins > smallTavern.visitYield.coins);
  assert.equal(well.housingSlots, 0);

  // NPC visiting a structure with evaluated visitYield earns that structure's yield
  const visitReward = computeNpcStepReward("trade", 1, largeTavern.visitYield);
  assert.ok(visitReward.resources.coins >= largeTavern.visitYield.coins);
  assert.ok(visitReward.resources.supplies >= largeTavern.visitYield.supplies);

  // Fallback NPC draft produces a clean loop referencing drawn landmarks
  const draft = computeFallbackNpcDraft({
    prompt: "tavern keeper",
    landmarkNames: ["Tavern", "Stone Well"],
  });
  assert.equal(draft.housingCost, 1);
  assert.ok(draft.cost.ink > 0 && draft.cost.coins > 0);
  assert.equal(draft.canWork, true);
  assert.equal(draft.grantsWorkYield, true);
  assert.ok(draft.loop.steps.length >= 2);
  assert.equal(draft.loop.steps[0]?.target, "Tavern");
});

test("Structure interior concealment and non-working playful NPCs (e.g. Joker/Bard) never grant building yields", () => {
  // Enclosed buildings conceal NPCs inside; open-air landmarks do not
  assert.equal(doesStructureConcealInside("tavern"), true);
  assert.equal(doesStructureConcealInside("blacksmith"), true);
  assert.equal(doesStructureConcealInside("home"), true);
  assert.equal(doesStructureConcealInside("stone well"), false);
  assert.equal(doesStructureConcealInside("cobblestone lane"), false);
  assert.equal(doesStructureConcealInside("market stall"), false);

  const tavernEcon = computeFallbackStructureEconomy({
    subject: "tavern",
    scale: "town",
    tier: 1,
    regionAreaRatio: 0.1,
  });
  const wellEcon = computeFallbackStructureEconomy({
    subject: "stone well",
    scale: "town",
    tier: 1,
    regionAreaRatio: 0.04,
  });
  assert.equal(tavernEcon.concealsInside, true);
  assert.equal(wellEcon.concealsInside, false);

  // Playful/whimsical roles are detected as non-working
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
  assert.equal(jokerDraft.loop.canWork, false);
  assert.equal(jokerDraft.loop.grantsWorkYield, false);

  // Even when a non-working NPC visits a high-yield T3 building, reward MUST be strictly zero!
  const blockedYield = computeNpcStepReward(
    "trade",
    3,
    tavernEcon.visitYield,
    { canWork: false, grantsWorkYield: false },
  );
  assert.deepEqual(blockedYield.resources, { ink: 0, coins: 0, supplies: 0 });
  assert.equal(blockedYield.renown, 0);
  assert.equal(blockedYield.reason, "non_working");

  // Working NPC visiting the exact same building earns full yield
  const workingYield = computeNpcStepReward(
    "trade",
    3,
    tavernEcon.visitYield,
    { canWork: true, grantsWorkYield: true },
  );
  assert.ok(workingYield.resources.coins >= tavernEcon.visitYield.coins);
  assert.ok(workingYield.renown > 0);
});
