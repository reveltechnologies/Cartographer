import type { NpcActionType } from "./apiTypes";
import type { MapScale } from "./inkStyle";

const MAX_STRUCTURE_TIER = 5;

export interface ResourceBundle {
  ink: number;
  coins: number;
  supplies: number;
}

export interface SettlementCounts {
  structures: number;
  npcs: number;
  maps: number;
  highestStructureTier: number;
}

export interface ScaleRule {
  id: MapScale;
  label: string;
  order: number;
  maxTier: number;
  maxStructures: number;
  maxNpcs: number;
  requiredStructures: number;
  requiredNpcs: number;
  requiredHighestTier: number;
  unlockCost: ResourceBundle;
  drawCost: ResourceBundle;
}

export interface ProgressionState {
  resources: ResourceBundle;
  unlockedScales: MapScale[];
  renown: number;
  stepsCompleted: number;
  sandboxMode: boolean;
}

export interface ActivityReward {
  resources: ResourceBundle;
  renown: number;
  reason: string;
}

export interface ScaleUnlockEvaluation {
  scale: MapScale;
  unlocked: boolean;
  milestonesMet: boolean;
  affordable: boolean;
  canUnlockNow: boolean;
  cost: ResourceBundle;
  missingReason?: string;
}

export const MAP_SCALE_ORDER: ReadonlyArray<MapScale> = [
  "town",
  "district",
  "region",
  "continent",
];

export const STARTING_RESOURCES: Readonly<ResourceBundle> = {
  ink: 60,
  coins: 80,
  supplies: 40,
};

export const NPC_SPAWN_COST: Readonly<ResourceBundle> = {
  ink: 8,
  coins: 15,
  supplies: 0,
};

export const REDRAW_COST: Readonly<ResourceBundle> = {
  ink: 5,
  coins: 0,
  supplies: 0,
};

export const SCALE_RULES: Readonly<Record<MapScale, ScaleRule>> = {
  town: {
    id: "town",
    label: "Town",
    order: 0,
    maxTier: 2,
    maxStructures: 6,
    maxNpcs: 4,
    requiredStructures: 0,
    requiredNpcs: 0,
    requiredHighestTier: 0,
    unlockCost: { ink: 0, coins: 0, supplies: 0 },
    drawCost: { ink: 10, coins: 10, supplies: 0 },
  },
  district: {
    id: "district",
    label: "District",
    order: 1,
    maxTier: 3,
    maxStructures: 12,
    maxNpcs: 8,
    requiredStructures: 2,
    requiredNpcs: 1,
    requiredHighestTier: 1,
    unlockCost: { ink: 20, coins: 35, supplies: 15 },
    drawCost: { ink: 15, coins: 20, supplies: 10 },
  },
  region: {
    id: "region",
    label: "Region",
    order: 2,
    maxTier: 4,
    maxStructures: 20,
    maxNpcs: 12,
    requiredStructures: 4,
    requiredNpcs: 2,
    requiredHighestTier: 2,
    unlockCost: { ink: 35, coins: 65, supplies: 30 },
    drawCost: { ink: 22, coins: 30, supplies: 18 },
  },
  continent: {
    id: "continent",
    label: "Continent",
    order: 3,
    maxTier: MAX_STRUCTURE_TIER,
    maxStructures: 32,
    maxNpcs: 20,
    requiredStructures: 6,
    requiredNpcs: 3,
    requiredHighestTier: 3,
    unlockCost: { ink: 55, coins: 110, supplies: 50 },
    drawCost: { ink: 35, coins: 50, supplies: 30 },
  },
};

export function createInitialProgressionState(
  overrides: {
    resources?: Partial<ResourceBundle>;
    unlockedScales?: ReadonlyArray<MapScale>;
    sandboxMode?: boolean;
  } = {},
): ProgressionState {
  const scales: MapScale[] = overrides.unlockedScales
    ? Array.from(new Set<MapScale>(["town", ...overrides.unlockedScales]))
    : ["town"];

  return {
    resources: {
      ink: overrides.resources?.ink ?? STARTING_RESOURCES.ink,
      coins: overrides.resources?.coins ?? STARTING_RESOURCES.coins,
      supplies: overrides.resources?.supplies ?? STARTING_RESOURCES.supplies,
    },
    unlockedScales: scales,
    renown: 0,
    stepsCompleted: 0,
    sandboxMode: overrides.sandboxMode ?? false,
  };
}

export function getUpgradeCost(targetTier: number): ResourceBundle {
  const clamped = Math.max(2, Math.min(MAX_STRUCTURE_TIER, Math.round(targetTier)));
  switch (clamped) {
    case 2:
      return { ink: 10, coins: 25, supplies: 10 };
    case 3:
      return { ink: 16, coins: 45, supplies: 20 };
    case 4:
      return { ink: 24, coins: 75, supplies: 35 };
    case 5:
    default:
      return { ink: 34, coins: 115, supplies: 55 };
  }
}

export function getDrawCost(scale: MapScale): ResourceBundle {
  return { ...SCALE_RULES[scale].drawCost };
}

export function canAfford(
  resources: Readonly<ResourceBundle>,
  cost: Readonly<ResourceBundle>,
): boolean {
  return (
    resources.ink >= cost.ink &&
    resources.coins >= cost.coins &&
    resources.supplies >= cost.supplies
  );
}

export function formatCostShort(cost: Readonly<ResourceBundle>): string {
  const parts: string[] = [];
  if (cost.ink > 0) parts.push(`${cost.ink} Ink`);
  if (cost.coins > 0) parts.push(`${cost.coins}c`);
  if (cost.supplies > 0) parts.push(`${cost.supplies}s`);
  return parts.length > 0 ? parts.join(" · ") : "Free";
}

export function formatRewardShort(reward: Readonly<ResourceBundle>): string {
  const parts: string[] = [];
  if (reward.ink > 0) parts.push(`+${reward.ink} Ink`);
  if (reward.coins > 0) parts.push(`+${reward.coins}c`);
  if (reward.supplies > 0) parts.push(`+${reward.supplies}s`);
  return parts.join(" ");
}

export function formatMissingResources(
  resources: Readonly<ResourceBundle>,
  cost: Readonly<ResourceBundle>,
): string {
  const missing: string[] = [];
  if (resources.ink < cost.ink) {
    missing.push(`${cost.ink - resources.ink} Ink`);
  }
  if (resources.coins < cost.coins) {
    missing.push(`${cost.coins - resources.coins} Coins`);
  }
  if (resources.supplies < cost.supplies) {
    missing.push(`${cost.supplies - resources.supplies} Supplies`);
  }
  return missing.join(", ");
}

export function spendResources(
  state: ProgressionState,
  cost: Readonly<ResourceBundle>,
): { ok: true } | { ok: false; message: string } {
  if (state.sandboxMode) {
    return { ok: true };
  }
  if (!canAfford(state.resources, cost)) {
    const deficit = formatMissingResources(state.resources, cost);
    return {
      ok: false,
      message: `Not enough resources (need ${deficit} more). Let NPCs complete loop steps or enable Dev Sandbox in API Test.`,
    };
  }
  state.resources.ink -= cost.ink;
  state.resources.coins -= cost.coins;
  state.resources.supplies -= cost.supplies;
  return { ok: true };
}

export function refundResources(
  state: ProgressionState,
  cost: Readonly<ResourceBundle>,
): void {
  if (state.sandboxMode) {
    return;
  }
  state.resources.ink += cost.ink;
  state.resources.coins += cost.coins;
  state.resources.supplies += cost.supplies;
}

export function grantResources(
  state: ProgressionState,
  delta: Partial<Readonly<ResourceBundle>>,
  renownDelta = 0,
): void {
  state.resources.ink = Math.max(0, state.resources.ink + (delta.ink ?? 0));
  state.resources.coins = Math.max(0, state.resources.coins + (delta.coins ?? 0));
  state.resources.supplies = Math.max(
    0,
    state.resources.supplies + (delta.supplies ?? 0),
  );
  if (renownDelta > 0) {
    state.renown += renownDelta;
  }
}

export function isScaleUnlocked(
  state: Readonly<ProgressionState>,
  scale: MapScale,
): boolean {
  return state.sandboxMode || state.unlockedScales.includes(scale);
}

export function getHighestUnlockedScale(
  state: Readonly<ProgressionState>,
): MapScale {
  if (state.sandboxMode) {
    return "continent";
  }
  let highest: MapScale = "town";
  let highestOrder = 0;
  for (const scale of state.unlockedScales) {
    const order = SCALE_RULES[scale].order;
    if (order > highestOrder) {
      highestOrder = order;
      highest = scale;
    }
  }
  return highest;
}

export function getActiveLimits(state: Readonly<ProgressionState>): {
  highestScale: MapScale;
  maxTier: number;
  maxStructures: number;
  maxNpcs: number;
} {
  const highestScale = getHighestUnlockedScale(state);
  const rule = SCALE_RULES[highestScale];
  return {
    highestScale,
    maxTier: rule.maxTier,
    maxStructures: rule.maxStructures,
    maxNpcs: rule.maxNpcs,
  };
}

export function evaluateScaleUnlock(
  state: Readonly<ProgressionState>,
  targetScale: MapScale,
  counts: Readonly<SettlementCounts>,
): ScaleUnlockEvaluation {
  const rule = SCALE_RULES[targetScale];
  const unlocked = isScaleUnlocked(state, targetScale);
  if (unlocked) {
    return {
      scale: targetScale,
      unlocked: true,
      milestonesMet: true,
      affordable: true,
      canUnlockNow: false,
      cost: { ...rule.unlockCost },
    };
  }

  // Require the immediately preceding scale to be unlocked first.
  const prevScale = MAP_SCALE_ORDER[rule.order - 1];
  if (prevScale && !isScaleUnlocked(state, prevScale)) {
    return {
      scale: targetScale,
      unlocked: false,
      milestonesMet: false,
      affordable: canAfford(state.resources, rule.unlockCost),
      canUnlockNow: false,
      cost: { ...rule.unlockCost },
      missingReason: `Expand to ${SCALE_RULES[prevScale].label} scale first before charting ${rule.label}.`,
    };
  }

  const gaps: string[] = [];
  if (counts.structures < rule.requiredStructures) {
    gaps.push(`${counts.structures}/${rule.requiredStructures} structures`);
  }
  if (counts.npcs < rule.requiredNpcs) {
    gaps.push(`${counts.npcs}/${rule.requiredNpcs} NPCs`);
  }
  if (counts.highestStructureTier < rule.requiredHighestTier) {
    gaps.push(`a Tier ${rule.requiredHighestTier} structure`);
  }

  const milestonesMet = gaps.length === 0;
  const affordable = canAfford(state.resources, rule.unlockCost);

  if (!milestonesMet) {
    return {
      scale: targetScale,
      unlocked: false,
      milestonesMet: false,
      affordable,
      canUnlockNow: false,
      cost: { ...rule.unlockCost },
      missingReason: `${rule.label} scale requires ${gaps.join(", ")} (charter: ${formatCostShort(rule.unlockCost)}).`,
    };
  }

  if (!affordable) {
    return {
      scale: targetScale,
      unlocked: false,
      milestonesMet: true,
      affordable: false,
      canUnlockNow: false,
      cost: { ...rule.unlockCost },
      missingReason: `${rule.label} charter needs ${formatMissingResources(state.resources, rule.unlockCost)} more (${formatCostShort(rule.unlockCost)}).`,
    };
  }

  return {
    scale: targetScale,
    unlocked: false,
    milestonesMet: true,
    affordable: true,
    canUnlockNow: true,
    cost: { ...rule.unlockCost },
  };
}

export function unlockMapScale(
  state: ProgressionState,
  targetScale: MapScale,
  counts: Readonly<SettlementCounts>,
): { ok: true; alreadyUnlocked: boolean } | { ok: false; message: string } {
  const evaluation = evaluateScaleUnlock(state, targetScale, counts);
  if (evaluation.unlocked) {
    return { ok: true, alreadyUnlocked: true };
  }
  if (!evaluation.canUnlockNow) {
    return {
      ok: false,
      message: evaluation.missingReason ?? `Cannot unlock ${targetScale} scale yet.`,
    };
  }

  const spent = spendResources(state, evaluation.cost);
  if (!spent.ok) {
    return spent;
  }

  if (!state.unlockedScales.includes(targetScale)) {
    state.unlockedScales.push(targetScale);
  }
  state.renown += 20 * SCALE_RULES[targetScale].order;
  return { ok: true, alreadyUnlocked: false };
}

export function checkPlacementCapacity(
  state: Readonly<ProgressionState>,
  role: "map" | "structure" | "npc",
  counts: Readonly<SettlementCounts>,
): { allowed: true } | { allowed: false; message: string } {
  if (state.sandboxMode || role === "map") {
    return { allowed: true };
  }
  const limits = getActiveLimits(state);
  const nextScale = MAP_SCALE_ORDER[SCALE_RULES[limits.highestScale].order + 1];
  const expandHint = nextScale
    ? ` Expand to ${SCALE_RULES[nextScale].label} scale to increase capacity.`
    : "";

  if (role === "structure" && counts.structures >= limits.maxStructures) {
    return {
      allowed: false,
      message: `${SCALE_RULES[limits.highestScale].label} structure capacity reached (${counts.structures}/${limits.maxStructures}).${expandHint}`,
    };
  }
  if (role === "npc" && counts.npcs >= limits.maxNpcs) {
    return {
      allowed: false,
      message: `${SCALE_RULES[limits.highestScale].label} NPC capacity reached (${counts.npcs}/${limits.maxNpcs}).${expandHint}`,
    };
  }
  return { allowed: true };
}

export function checkUpgradeEligibility(
  state: Readonly<ProgressionState>,
  targetTier: number,
):
  | { allowed: true; cost: ResourceBundle }
  | { allowed: false; message: string; cost: ResourceBundle } {
  const cost = getUpgradeCost(targetTier);
  const limits = getActiveLimits(state);
  if (!state.sandboxMode && targetTier > limits.maxTier) {
    const requiredScale = MAP_SCALE_ORDER.find(
      (scale) => SCALE_RULES[scale].maxTier >= targetTier,
    );
    const scaleName = requiredScale ? SCALE_RULES[requiredScale].label : "higher";
    return {
      allowed: false,
      cost,
      message: `Tier ${targetTier} upgrades unlock at ${scaleName} scale (current cap: T${limits.maxTier}).`,
    };
  }
  if (!state.sandboxMode && !canAfford(state.resources, cost)) {
    return {
      allowed: false,
      cost,
      message: `Need ${formatMissingResources(state.resources, cost)} more to upgrade to Tier ${targetTier} (${formatCostShort(cost)}).`,
    };
  }
  return { allowed: true, cost };
}

/**
 * Computes resources earned when an NPC completes a behavior loop step.
 * Visiting upgraded structures boosts the payout so town upgrades feel tangible.
 */
export function computeNpcStepReward(
  action: NpcActionType,
  matchedStructureTier = 1,
): ActivityReward {
  const tierBonus = Math.max(0, matchedStructureTier - 1);
  let ink = 3;
  let coins = 5;
  let supplies = 3;

  switch (action) {
    case "trade":
      ink = 3;
      coins = 12 + tierBonus * 4;
      supplies = 2;
      break;
    case "interact":
      ink = 4;
      coins = 9 + tierBonus * 3;
      supplies = 3;
      break;
    case "gather":
      ink = 2;
      coins = 4;
      supplies = 10 + tierBonus * 4;
      break;
    case "craft":
      ink = 3;
      coins = 7 + tierBonus * 3;
      supplies = 8 + tierBonus * 3;
      break;
    case "patrol":
    case "guard":
      ink = 6 + tierBonus * 2;
      coins = 6 + tierBonus * 2;
      supplies = 2;
      break;
    case "move_to":
    case "wait":
    case "rest":
    case "custom":
    default:
      ink = 4 + tierBonus;
      coins = 4 + tierBonus;
      supplies = 4 + tierBonus;
      break;
  }

  return {
    resources: { ink, coins, supplies },
    renown: 2 + tierBonus,
    reason: action,
  };
}

export function computePlacementReward(
  role: "map" | "structure" | "npc",
  scale: MapScale,
): ActivityReward {
  if (role === "structure") {
    const scaleBonus = SCALE_RULES[scale].order * 4;
    return {
      resources: { ink: 0, coins: 0, supplies: 5 + scaleBonus },
      renown: 8 + scaleBonus,
      reason: "structure_placed",
    };
  }
  if (role === "map") {
    const scaleBonus = SCALE_RULES[scale].order * 5;
    return {
      resources: { ink: 5 + scaleBonus, coins: 0, supplies: 5 },
      renown: 10 + scaleBonus,
      reason: "map_charted",
    };
  }
  return {
    resources: { ink: 0, coins: 0, supplies: 0 },
    renown: 5,
    reason: "npc_recruited",
  };
}

export function computeUpgradeReward(newTier: number): ActivityReward {
  const safeTier = Math.max(2, Math.min(MAX_STRUCTURE_TIER, Math.round(newTier)));
  return {
    resources: { ink: 4 * safeTier, coins: 0, supplies: 0 },
    renown: 10 * safeTier,
    reason: `upgrade_t${safeTier}`,
  };
}
