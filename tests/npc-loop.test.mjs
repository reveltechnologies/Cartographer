import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { buildInkPrompt, TOWN_NPC_PRESETS } from "../src/inkStyle.ts";
import {
  buildRoadInkDetails,
  computeRoadCost,
  findRoadFollowingPath,
  inferRoadStyleKind,
  simplifyAndResampleRoadPath,
} from "../src/roadNetwork.ts";
import {
  addNpcLoopStep,
  advanceNpcRuntime,
  buildFallbackNormalizedStep,
  buildMapContextFromLandmarks,
  createNpcRuntime,
  detectOverlappingFrontItems,
  formatCompactStepSummary,
  getCurrentNpcStep,
  removeNpcLoopStep,
  resolveStepTargetPosition,
  restartNpcRuntime,
  retargetNpcRuntime,
  shouldStepEnterInterior,
  stepNpcToNext,
  triggerNpcReaction,
  updateNpcLoopStep,
} from "../src/npcLoopEngine.ts";

function makeSampleLoop(loopMode = "repeat") {
  return {
    npcName: "Bram",
    role: "tavern keeper",
    summary: "Tends tavern and fetches well water.",
    loopMode,
    tickScale: "game_minutes",
    steps: [
      {
        id: "s1",
        order: 1,
        action: "patrol",
        target: "Tavern",
        summary: "Sweep the tavern porch",
        durationTicks: 5,
      },
      {
        id: "s2",
        order: 2,
        action: "gather",
        target: "Stone Well",
        summary: "Draw fresh water",
        durationTicks: 5,
      },
      {
        id: "s3",
        order: 3,
        action: "interact",
        target: "The Forge",
        summary: "Borrow an iron poker",
        durationTicks: 5,
      },
    ],
    reactions: [
      {
        trigger: "Rowdy patron",
        response: "Restore order at the bar",
        priority: "high",
      },
    ],
    drawingPromptSuggestion: "medieval tavern keeper wiping a wooden mug",
  };
}

test("TOWN_NPC_PRESETS produce clean monochrome ink NPC prompts", () => {
  assert.ok(TOWN_NPC_PRESETS.length >= 4);
  for (const preset of TOWN_NPC_PRESETS) {
    const built = buildInkPrompt({
      subject: preset.appearance,
      scale: "town",
      kind: "npc",
    });
    assert.equal(built.kind, "npc");
    assert.ok(built.prompt.includes("dip pen black ink"));
    assert.equal(built.prompt.includes("medieval medieval"), false);
  }
});

test("resolveStepTargetPosition matches placed structures (including synonyms) and builds mapContext", () => {
  const landmarks = [
    {
      id: "struct-1",
      subject: "tavern",
      label: "Tavern (T2 · Sturdy)",
      role: "structure",
      centerX: 0.25,
      centerY: 0.35,
    },
    {
      id: "struct-2",
      subject: "blacksmith",
      label: "Blacksmith",
      role: "structure",
      centerX: 0.72,
      centerY: 0.42,
    },
  ];

  const context = buildMapContextFromLandmarks(landmarks);
  assert.equal(context, "Drawn landmarks on parchment: Tavern, Blacksmith");

  // Direct substring match
  const tavernPos = resolveStepTargetPosition("Tavern", 0, 0.5, 0.5, landmarks);
  assert.equal(tavernPos.matchedLandmarkId, "struct-1");
  assert.ok(Math.abs(tavernPos.x - 0.25) < 0.08);
  assert.ok(Math.abs(tavernPos.y - 0.35) < 0.1);

  // Synonym match ("The Forge" -> "blacksmith")
  const forgePos = resolveStepTargetPosition("The Forge", 2, 0.5, 0.5, landmarks);
  assert.equal(forgePos.matchedLandmarkId, "struct-2");
  assert.equal(forgePos.resolvedLabel, "Blacksmith");

  // Unmatched target produces deterministic in-bounds waypoint
  const wp1 = resolveStepTargetPosition("North Dock", 1, 0.5, 0.5, landmarks);
  const wp2 = resolveStepTargetPosition("North Dock", 1, 0.5, 0.5, landmarks);
  assert.equal(wp1.matchedLandmarkId, undefined);
  assert.deepEqual(wp1, wp2);
  assert.ok(wp1.x >= 0.14 && wp1.x <= 0.86);
  assert.ok(wp1.y >= 0.18 && wp1.y <= 0.82);
});

test("advanceNpcRuntime smoothly moves NPCs between steps and loops in repeat, ping_pong, and once modes", () => {
  const landmarks = [
    {
      id: "tavern",
      subject: "tavern",
      label: "Tavern",
      role: "structure",
      centerX: 0.2,
      centerY: 0.3,
    },
    {
      id: "well",
      subject: "stone well",
      label: "Stone Well",
      role: "structure",
      centerX: 0.8,
      centerY: 0.7,
    },
  ];

  const rt = createNpcRuntime(
    makeSampleLoop("repeat"),
    "Sweep tavern then fetch well water",
    0.5,
    0.5,
    landmarks,
    true,
  );
  assert.equal(rt.status, "playing");
  assert.equal(rt.stepIndex, 0);
  assert.equal(rt.phase, "moving");

  // Advance partway through movement and verify position interpolates toward target.
  let x = 0.5;
  let y = 0.5;
  const mid = advanceNpcRuntime(rt, 350, x, y, landmarks);
  assert.notEqual(mid.x, x);
  assert.notEqual(mid.y, y);
  x = mid.x;
  y = mid.y;

  // Keep advancing until step 0 finishes and transitions to step 1.
  let transitioned = false;
  for (let i = 0; i < 40; i += 1) {
    const res = advanceNpcRuntime(rt, 250, x, y, landmarks);
    x = res.x;
    y = res.y;
    if (rt.stepIndex === 1) {
      transitioned = true;
      break;
    }
  }
  assert.equal(transitioned, true);
  assert.equal(getCurrentNpcStep(rt).target, "Stone Well");

  // Verify ping_pong bounces 0 -> 1 -> 2 -> 1 -> 0
  const pp = createNpcRuntime(makeSampleLoop("ping_pong"), "test", 0.5, 0.5, landmarks, false);
  const visited = [pp.stepIndex];
  for (let i = 0; i < 4; i += 1) {
    stepNpcToNext(pp, pp.targetX, pp.targetY, landmarks);
    visited.push(pp.stepIndex);
  }
  assert.deepEqual(visited, [0, 1, 2, 1, 0]);

  // Verify once completes cleanly and restarts on replay
  const once = createNpcRuntime(makeSampleLoop("once"), "test", 0.5, 0.5, landmarks, true);
  stepNpcToNext(once, once.targetX, once.targetY, landmarks); // 1
  stepNpcToNext(once, once.targetX, once.targetY, landmarks); // 2
  const end = stepNpcToNext(once, once.targetX, once.targetY, landmarks);
  assert.equal(end.completed, true);
  assert.equal(once.status, "completed");

  restartNpcRuntime(once, once.targetX, once.targetY, landmarks);
  assert.equal(once.status, "playing");
  assert.equal(once.stepIndex, 0);
});

test("triggerNpcReaction temporarily pauses step progress and retargetNpcRuntime adapts to new structures", () => {
  const rt = createNpcRuntime(makeSampleLoop("repeat"), "test", 0.5, 0.5, [], true);
  assert.equal(rt.matchedLandmarkId, undefined);

  // Add a newly drawn tavern and retarget
  const newLandmarks = [
    {
      id: "new-tavern",
      subject: "tavern",
      label: "Tavern",
      role: "structure",
      centerX: 0.3,
      centerY: 0.4,
    },
  ];
  retargetNpcRuntime(rt, 0.5, 0.5, newLandmarks);
  assert.equal(rt.matchedLandmarkId, "new-tavern");

  // Trigger reaction and confirm movement pauses while reaction counts down
  const reaction = triggerNpcReaction(rt, 0, 800);
  assert.ok(reaction);
  assert.equal(rt.activeReaction?.trigger, "Rowdy patron");

  const during = advanceNpcRuntime(rt, 400, 0.5, 0.5, newLandmarks);
  assert.equal(during.x, 0.5);
  assert.equal(during.y, 0.5);
  assert.ok(rt.activeReaction !== undefined);

  const after = advanceNpcRuntime(rt, 450, 0.5, 0.5, newLandmarks);
  assert.equal(after.reactionChanged, true);
  assert.equal(rt.activeReaction, undefined);
});

test("per-step ladder editing updates a single step smoothly, resolves numbered outdoor landmarks, and detects interior vs garden", () => {
  const landmarks = [
    {
      id: "home-a",
      subject: "home",
      label: "Home",
      role: "structure",
      centerX: 0.2,
      centerY: 0.3,
      concealsInside: true,
    },
    {
      id: "home-b",
      subject: "home",
      label: "Home",
      role: "structure",
      centerX: 0.75,
      centerY: 0.62,
      concealsInside: true,
    },
    {
      id: "tavern-1",
      subject: "tavern",
      label: "Tavern",
      role: "structure",
      centerX: 0.45,
      centerY: 0.4,
      concealsInside: true,
    },
  ];

  // Duplicate structures receive numbered display names in mapContext
  const ctx = buildMapContextFromLandmarks(landmarks);
  assert.equal(ctx, "Drawn landmarks on parchment: Home 1, Home 2, Tavern");

  const rt = createNpcRuntime(makeSampleLoop("repeat"), "test", 0.5, 0.5, landmarks, true);
  assert.equal(rt.stepIndex, 0);

  // Edit step 1 (unrelated to currently active step 0) -> must NOT reset stepIndex or step 0!
  const gardenStep = buildFallbackNormalizedStep({
    npcName: "Bram",
    role: "tavern keeper",
    stepIndex: 1,
    currentStep: rt.loop.steps[1],
    editText: "stay at the garden of home 2",
  });
  assert.equal(gardenStep.action, "wait");
  assert.equal(gardenStep.entersInterior, false);

  const prevStep0 = rt.loop.steps[0];
  const prevStep2 = rt.loop.steps[2];
  const updated = updateNpcLoopStep(rt, 1, gardenStep, 0.5, 0.5, landmarks);
  assert.equal(updated, true);
  assert.equal(rt.stepIndex, 0);
  assert.deepEqual(rt.loop.steps[0], prevStep0);
  assert.deepEqual(rt.loop.steps[2], prevStep2);
  assert.equal(rt.loop.steps[1]?.target, "garden of home 2");

  // Resolve "garden of home 2" -> matches Home 2 specifically and stays outside (not concealed!)
  const resolvedGarden = resolveStepTargetPosition(
    gardenStep.target,
    1,
    0.5,
    0.5,
    landmarks,
  );
  assert.equal(resolvedGarden.matchedLandmarkId, "home-b");
  assert.equal(shouldStepEnterInterior(gardenStep, true), false);

  // Indoor step at concealing Tavern -> enters interior
  assert.equal(
    shouldStepEnterInterior(
      {
        action: "trade",
        target: "Tavern",
        summary: "Tend the tavern bar",
      },
      true,
    ),
    true,
  );
  // Open-air structure (concealsInside: false) -> never conceals
  assert.equal(
    shouldStepEnterInterior(
      {
        action: "gather",
        target: "Stone Well",
        summary: "Draw water",
      },
      false,
    ),
    false,
  );

  // Add & remove individual steps without resetting active stepIndex
  const addedIdx = addNpcLoopStep(rt, {
    id: "s4",
    order: 4,
    action: "rest",
    target: "Home 1",
    summary: "Nap at Home 1",
    durationTicks: 6,
    entersInterior: true,
  });
  assert.equal(addedIdx, 3);
  assert.equal(rt.loop.steps.length, 4);
  assert.equal(rt.stepIndex, 0);

  assert.equal(removeNpcLoopStep(rt, 3, 0.5, 0.5, landmarks), true);
  assert.equal(rt.loop.steps.length, 3);
  assert.equal(rt.stepIndex, 0);
});

test("detectOverlappingFrontItems identifies frontmost overlapping object and skips hidden interior NPCs", () => {
  const hits = detectOverlappingFrontItems([
    { id: "map-1", role: "map", order: 1, x: 0, y: 0, width: 800, height: 600, visible: true },
    { id: "tavern", role: "structure", order: 2, x: 100, y: 100, width: 180, height: 140, visible: true },
    { id: "bakery", role: "structure", order: 3, x: 200, y: 120, width: 180, height: 140, visible: true },
    { id: "npc-outside", role: "npc", order: 4, x: 150, y: 140, width: 70, height: 80, visible: true },
    { id: "npc-inside", role: "npc", order: 5, x: 140, y: 130, width: 70, height: 80, visible: false },
  ]);

  // Background map and hidden interior NPC are ignored.
  assert.equal(hits.some((h) => h.backId === "map-1" || h.frontId === "map-1"), false);
  assert.equal(hits.some((h) => h.backId === "npc-inside" || h.frontId === "npc-inside"), false);

  // Structure vs structure -> higher order (bakery) is in front.
  assert.ok(hits.some((h) => h.backId === "tavern" && h.frontId === "bakery"));
  // Structure vs NPC -> NPC is in front of tavern.
  assert.ok(hits.some((h) => h.backId === "tavern" && h.frontId === "npc-outside"));

  // Compact step summary trims verbose multi-clause prose into concise game-like cues.
  const compact = formatCompactStepSummary(
    {
      action: "interact",
      target: "Tavern",
      summary:
        "Struts along the tavern porch ringing bells and juggling turnip stubs to gather an audience.",
    },
    32,
  );
  assert.ok(compact.length <= 32);
  assert.ok(compact.endsWith("…"));
  assert.equal(
    formatCompactStepSummary(
      { action: "wait", target: "Garden", summary: "Stay in garden." },
      32,
    ),
    "Stay in garden",
  );
});

test("advanceNpcRuntime never teleports to the next target for a single frame on step transition", () => {
  const landmarks = [
    {
      id: "keep",
      subject: "royal keep",
      label: "Royal Keep",
      role: "structure",
      centerX: 0.2,
      centerY: 0.3,
      widthRatio: 0.2,
      heightRatio: 0.2,
      anchors: { door: { x: 0.5, y: 0.85 } },
    },
    {
      id: "well",
      subject: "stone well",
      label: "Stone Well",
      role: "structure",
      centerX: 0.82,
      centerY: 0.72,
      widthRatio: 0.1,
      heightRatio: 0.1,
      anchors: { door: { x: 0.5, y: 0.84 } },
    },
  ];

  const loop = {
    npcName: "Aldric",
    role: "king",
    summary: "Visits keep then well",
    loopMode: "repeat",
    tickScale: "game_minutes",
    steps: [
      { id: "s1", order: 1, action: "interact", target: "Royal Keep", summary: "Govern keep", durationTicks: 2 },
      { id: "s2", order: 2, action: "gather", target: "Stone Well", summary: "Visit well", durationTicks: 2 },
    ],
    reactions: [],
    drawingPromptSuggestion: "medieval king",
  };

  const rt = createNpcRuntime(loop, "test", 0.2, 0.37, landmarks, true);
  // Advance until the NPC arrives at step 0 and enters acting phase.
  let x = 0.2;
  let y = 0.37;
  for (let i = 0; i < 30 && rt.phase === "moving"; i += 1) {
    const r = advanceNpcRuntime(rt, 120, x, y, landmarks);
    x = r.x;
    y = r.y;
  }
  assert.equal(rt.phase, "acting");
  const keepDoorX = x;
  const keepDoorY = y;

  // Step through acting until step 0 finishes and transitions to step 1 (Stone Well at ~0.82, 0.75).
  let transitionRes;
  for (let i = 0; i < 40; i += 1) {
    const r = advanceNpcRuntime(rt, 100, x, y, landmarks);
    if (rt.stepIndex === 1) {
      transitionRes = r;
      break;
    }
    x = r.x;
    y = r.y;
  }
  assert.ok(transitionRes, "Expected step transition to occur");
  assert.equal(rt.phase, "moving");
  // CRITICAL: On the exact transition frame, NPC MUST remain at its actual current coordinates
  // (keepDoorX, keepDoorY) — NEVER jumping to Stone Well's targetX/targetY!
  assert.ok(Math.abs(transitionRes.x - keepDoorX) < 1e-6);
  assert.ok(Math.abs(transitionRes.y - keepDoorY) < 1e-6);
  assert.ok(Math.hypot(rt.targetX - keepDoorX, rt.targetY - keepDoorY) > 0.4);

  // Subsequent frame smoothly advances from keepDoorX/Y toward Stone Well without jumping back.
  const nextFrame = advanceNpcRuntime(rt, 100, transitionRes.x, transitionRes.y, landmarks);
  assert.ok(nextFrame.x > keepDoorX && nextFrame.x < rt.targetX);
  assert.ok(nextFrame.y > keepDoorY && nextFrame.y < rt.targetY);
});

test("resolveStepTargetPosition routes NPCs directly to Gemini-defined structural door & restSpot anchors", () => {
  const landmarks = [
    {
      id: "offcenter-tavern",
      subject: "tavern",
      label: "Tavern",
      role: "structure",
      centerX: 0.4,
      centerY: 0.5,
      widthRatio: 0.2,
      heightRatio: 0.2,
      concealsInside: true,
      anchors: {
        door: { x: 0.25, y: 0.88 },
        restSpot: { x: 0.85, y: 0.9 },
      },
    },
  ];

  // Door anchor: centerX + (0.25 - 0.5) * 0.2 = 0.35; centerY + (0.88 - 0.5) * 0.2 = 0.576
  const doorPos = resolveStepTargetPosition("Tavern", 0, 0.5, 0.5, landmarks, "interact");
  assert.equal(doorPos.matchedLandmarkId, "offcenter-tavern");
  assert.ok(Math.abs(doorPos.x - 0.35) < 1e-6);
  assert.ok(Math.abs(doorPos.y - 0.576) < 1e-6);

  // Repeated step indices still target the exact same doorway (no random scatter!)
  const doorPosStep4 = resolveStepTargetPosition("Tavern", 4, 0.5, 0.5, landmarks, "rest");
  assert.equal(doorPosStep4.x, doorPos.x);
  assert.equal(doorPosStep4.y, doorPos.y);

  // Outdoor garden step targets restSpot: centerX + (0.85 - 0.5) * 0.2 = 0.47; centerY + (0.9 - 0.5) * 0.2 = 0.58
  const gardenPos = resolveStepTargetPosition("Garden of Tavern", 1, 0.5, 0.5, landmarks, "wait");
  assert.equal(gardenPos.matchedLandmarkId, "offcenter-tavern");
  assert.ok(Math.abs(gardenPos.x - 0.47) < 1e-6);
  assert.ok(Math.abs(gardenPos.y - 0.58) < 1e-6);
});

test("out-of-food hunger state makes NPCs stand still without progressing productive steps until fed", () => {
  const landmarks = [
    {
      id: "tavern",
      subject: "tavern",
      label: "Tavern",
      role: "structure",
      centerX: 0.22,
      centerY: 0.32,
    },
    {
      id: "well",
      subject: "stone well",
      label: "Stone Well",
      role: "structure",
      centerX: 0.8,
      centerY: 0.7,
    },
  ];
  const rt = createNpcRuntime(makeSampleLoop("repeat"), "test", 0.5, 0.5, landmarks, true);
  assert.equal(rt.phase, "moving");

  // While starving (isHungry: true), NPC stands still and never advances or completes steps.
  let x = 0.5;
  let y = 0.5;
  for (let i = 0; i < 25; i += 1) {
    const res = advanceNpcRuntime(rt, 250, x, y, landmarks, { isHungry: true });
    assert.equal(res.x, 0.5);
    assert.equal(res.y, 0.5);
    assert.equal(res.stepChanged, false);
    assert.equal(res.completedStep, undefined);
  }
  assert.equal(rt.stepIndex, 0);
  assert.equal(rt.moveElapsedMs, 0);

  // Once food recovers (isHungry: false), NPC resumes walking smoothly.
  const resumed = advanceNpcRuntime(rt, 300, x, y, landmarks, { isHungry: false });
  assert.notEqual(resumed.x, 0.5);
  assert.notEqual(resumed.y, 0.5);
});

test("road network infers styles, builds smooth ink geometry, and routes NPCs along curved & intersecting roads", () => {
  assert.equal(inferRoadStyleKind("dirty road"), "dirt");
  assert.equal(inferRoadStyleKind("cobblestone road"), "cobblestone");
  assert.equal(inferRoadStyleKind("red carpet road"), "royal_carpet");
  assert.equal(inferRoadStyleKind("timber boardwalk"), "plank");
  assert.equal(inferRoadStyleKind("flagstone lane"), "stone");
  assert.equal(inferRoadStyleKind("enchanted moss mosaic"), "custom");

  // Curved arc road connecting left (0.2, 0.5) to right (0.8, 0.5) by arching up to y=0.2
  const rawArc = [
    { x: 0.2, y: 0.5 },
    { x: 0.35, y: 0.25 },
    { x: 0.5, y: 0.2 },
    { x: 0.65, y: 0.25 },
    { x: 0.8, y: 0.5 },
  ];
  const resampled = simplifyAndResampleRoadPath(rawArc, 0.05);
  assert.ok(resampled.length >= 6);
  assert.ok(Math.abs(resampled[0].x - 0.2) < 1e-6);
  assert.ok(Math.abs(resampled[resampled.length - 1].x - 0.8) < 1e-6);

  const costDirt = computeRoadCost(resampled, "dirt");
  const costCarpet = computeRoadCost(resampled, "royal_carpet");
  assert.ok(costDirt.ink > 0);
  assert.ok(costCarpet.coins > costDirt.coins);

  const details = buildRoadInkDetails(
    {
      id: "r-1",
      label: "Red Carpet Road",
      prompt: "red carpet road",
      styleKind: "royal_carpet",
      points: resampled,
      widthRatio: 0.028,
      cost: costCarpet,
      summary: "Royal carpet",
      createdAt: 0,
    },
    1000,
    700,
  );
  assert.ok(details.centerD.includes("Q "));
  assert.ok(details.leftRailD.length > 0 && details.rightRailD.length > 0);
  assert.ok(details.innerLeftD && details.innerRightD);
  assert.ok(details.texturePaths.length > 0);

  // NPC pathfinding follows the curved road instead of walking straight across y=0.5!
  const routed = findRoadFollowingPath({ x: 0.2, y: 0.52 }, { x: 0.8, y: 0.52 }, [
    { points: resampled },
  ]);
  assert.equal(routed.usedRoad, true);
  assert.ok(routed.waypoints.length >= 4);
  const minY = Math.min(...routed.waypoints.map((p) => p.y));
  assert.ok(minY < 0.32, `Expected NPC road route to curve upward along road, got minY=${minY}`);

  // Intersecting roads bridge across junctions cleanly
  const verticalRoad = simplifyAndResampleRoadPath([
    { x: 0.5, y: 0.15 },
    { x: 0.5, y: 0.82 },
  ]);
  const crossRoute = findRoadFollowingPath({ x: 0.2, y: 0.5 }, { x: 0.5, y: 0.8 }, [
    { points: resampled },
    { points: verticalRoad },
  ]);
  assert.equal(crossRoute.usedRoad, true);
  assert.ok(crossRoute.waypoints.length >= 4);

  // Fallback to direct path when no roads exist
  const direct = findRoadFollowingPath({ x: 0.2, y: 0.5 }, { x: 0.8, y: 0.5 }, []);
  assert.equal(direct.usedRoad, false);
  assert.equal(direct.waypoints.length, 2);

  // Integration with advanceNpcRuntime: NPC follows the curved road waypoints mid-journey
  const landmarks = [
    {
      id: "east-tavern",
      subject: "tavern",
      label: "Tavern",
      role: "structure",
      centerX: 0.8,
      centerY: 0.5,
      widthRatio: 0.1,
      heightRatio: 0.1,
      anchors: { door: { x: 0.5, y: 0.5 } },
    },
  ];
  const roadResolver = (from, target) =>
    findRoadFollowingPath(from, target, [{ points: resampled }]).waypoints;
  const rt = createNpcRuntime(
    {
      npcName: "Maren",
      role: "baker",
      summary: "Walks road to tavern",
      loopMode: "repeat",
      tickScale: "game_minutes",
      steps: [
        { id: "s1", order: 1, action: "trade", target: "Tavern", summary: "Deliver bread", durationTicks: 5 },
      ],
      reactions: [],
      drawingPromptSuggestion: "medieval baker",
    },
    "Walks road",
    0.2,
    0.5,
    landmarks,
    true,
    roadResolver,
  );
  assert.ok(rt.waypoints.length >= 4);
  let curX = 0.2;
  let curY = 0.5;
  while (rt.moveElapsedMs < rt.moveDurationMs * 0.5 && rt.phase === "moving") {
    const step = advanceNpcRuntime(rt, 100, curX, curY, landmarks, {
      resolvePath: roadResolver,
    });
    curX = step.x;
    curY = step.y;
  }
  assert.ok(curY < 0.34, `Expected NPC midpoint along curved road (y < 0.34), got y=${curY}`);
});

test("Cartographer UI contract: removes tactical NPC trails & step-skip exploit, exposes circular castle/pen controls", () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const layerSrc = fs.readFileSync(path.resolve(__dirname, "../src/parchmentLayer.ts"), "utf8");
  const cssSrc = fs.readFileSync(path.resolve(__dirname, "../src/style.css"), "utf8");

  // 1. No NPC navigation line / destination circle markers
  assert.equal(layerSrc.includes("npcTrailSvg"), false);
  assert.equal(cssSrc.includes("parchment-npc-trail"), false);

  // 2. No manual step-skipping exploit (Pause/Play retained)
  assert.equal(layerSrc.includes("stepNpcLoop"), false);
  assert.equal(layerSrc.includes("globalStepBtn"), false);
  assert.equal(layerSrc.includes("npcStepBtn"), false);
  assert.ok(layerSrc.includes("toggleNpcLoopPlayback"));

  // 4. Circular Main Castle buttons + lightweight building inspection
  assert.ok(layerSrc.includes('castleUpgradeBtn.dataset["action"] = "castle-upgrade"'));
  assert.ok(layerSrc.includes('castleRosterBtn.dataset["action"] = "castle-roster"'));
  assert.ok(layerSrc.includes('buildingInspectBtn.dataset["action"] = "building-inspect"'));
  assert.ok(layerSrc.includes("parchment-building-sheet"));

  // 5. Ink pen circular sub-menu (Structure default, Road, Nature, Landmark)
  assert.ok(layerSrc.includes("parchment-pen-submenu"));
  assert.ok(layerSrc.includes("parchment-road-controls"));
  assert.ok(layerSrc.includes("parchment-roads-layer"));
});


