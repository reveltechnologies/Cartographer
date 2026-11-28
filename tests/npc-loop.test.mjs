import assert from "node:assert/strict";
import test from "node:test";

import { buildInkPrompt, TOWN_NPC_PRESETS } from "../src/inkStyle.ts";
import {
  advanceNpcRuntime,
  buildMapContextFromLandmarks,
  createNpcRuntime,
  getCurrentNpcStep,
  resolveStepTargetPosition,
  restartNpcRuntime,
  retargetNpcRuntime,
  stepNpcToNext,
  triggerNpcReaction,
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
  assert.equal(context, "Drawn landmarks on parchment: tavern, blacksmith");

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
