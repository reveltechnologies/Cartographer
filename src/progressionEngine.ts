import type {
  DraftedNpcSpec,
  NpcActionType,
  RegionCreationCategory,
  StructureEconomySpec,
  StructureSizeCategory,
} from "./apiTypes";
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
  housingUsed?: number;
  housingCapacity?: number;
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

export function checkHousingCapacity(
  state: Readonly<ProgressionState>,
  housingUsed: number,
  housingCapacity: number,
  neededSlots = 1,
): { allowed: true } | { allowed: false; message: string } {
  if (state.sandboxMode) {
    return { allowed: true };
  }
  const safeUsed = Math.max(0, Math.round(housingUsed));
  const safeCap = Math.max(0, Math.round(housingCapacity));
  const safeNeed = Math.max(1, Math.round(neededSlots));
  if (safeUsed + safeNeed <= safeCap) {
    return { allowed: true };
  }
  if (safeCap === 0) {
    return {
      allowed: false,
      message:
        "No housing slots available (0/0). Draw a tavern, cottage, or workshop first to house NPCs.",
    };
  }
  return {
    allowed: false,
    message: `Housing full (${safeUsed}/${safeCap}). Draw a larger dwelling or upgrade a building for more housing.`,
  };
}

export function classifyRegionSize(regionAreaRatio: number): StructureSizeCategory {
  const safe = Number.isFinite(regionAreaRatio) ? regionAreaRatio : 0.06;
  if (safe >= 0.16) {
    return "grand";
  }
  if (safe >= 0.085) {
    return "large";
  }
  if (safe >= 0.038) {
    return "medium";
  }
  return "small";
}

const NON_HABITABLE_LANDMARK_RE =
  /\b(well|fountain|lane|road|street|alley|path|bridge|wall|gate|statue|monument|obelisk|signpost|plaza|square|courtyard|dock|pier|garden|park|tree|trees|oak|pine|willow|forest|grove|bush|flower|mushroom|pond|lake|waterfall|river|rock|boulder|cliff|crystal|lantern|bonfire|campfire|portal|altar)\b/i;

const OPEN_AIR_LANDMARK_RE =
  /\b(well|fountain|lane|road|street|alley|path|bridge|wall|gate|arch|statue|monument|obelisk|signpost|plaza|square|courtyard|dock|pier|garden|park|stall|market stall|tree|trees|oak|pine|willow|forest|grove|bush|flower|mushroom|pond|lake|waterfall|river|rock|boulder|cliff|crystal|lantern|bonfire|campfire|portal|altar)\b/i;

const NON_WORKING_NPC_ROLE_RE =
  /\b(joker|jester|fool|clown|bard|minstrel|troubadour|entertainer|wanderer|loafer|idler|stroller|singer|dancer|poet|dreamer|beggar|drifter|cat|dog|pet|stray)\b/i;

const HIGH_HOUSING_RE =
  /\b(tavern|inn|lodge|manor|hall|guildhall|castle|keep|citadel|house|home|cottage|homestead|barracks|abbey|hostel|villa)\b/i;

const CRAFT_SUPPLY_RE =
  /\b(blacksmith|smithy|forge|bakery|baker|mill|windmill|watermill|farm|granary|carpenter|sawmill|tannery|butcher|weaver|potter|mine|quarry|woodcutter|warehouse|stables?)\b/i;

const TRADE_COIN_RE =
  /\b(tavern|inn|market|stall|bazaar|shop|merchant|bank|guild|harbor|port|dock|brewery|alehouse|jeweler|tailor)\b/i;

const INK_LORE_RE =
  /\b(library|chapel|church|abbey|temple|shrine|tower|watchtower|gate|academy|scribe|alchemist|apothecary|lighthouse|observatory)\b/i;

/**
 * Returns true if the given role/prompt describes a whimsical, playful, or idle
 * NPC that should never generate economic yields from buildings.
 */
export function isNonWorkingNpcRole(roleOrPrompt: string): boolean {
  return NON_WORKING_NPC_ROLE_RE.test(roleOrPrompt.trim());
}

/**
 * Returns true if a drawn structure is an enclosed building with an interior
 * that conceals NPCs when they step inside (vs open-air landmarks like wells or lanes).
 */
export function doesStructureConcealInside(
  subject: string,
  role: "map" | "structure" = "structure",
): boolean {
  if (role === "map") {
    return false;
  }
  const clean = subject.trim();
  if (!clean) {
    return true;
  }
  return !OPEN_AIR_LANDMARK_RE.test(clean);
}

/**
 * Deterministic, size-and-scale-aware fallback structure economy evaluator used
 * whenever Gemini is offline, unconfigured, or returns an error.
 */
const FALLBACK_NATURE_RE =
  /\b(tree|trees|oak|pine|willow|forest|woods|grove|bush|flower|vine|mushroom|pond|lake|waterfall|river|rock|boulder|cliff|garden|orchard|spring|cave)\b/i;

const FALLBACK_BUILDING_RE =
  /\b(building|house|treehouse|shop|workshop|smithy|forge|hall|cottage|tower|mill|windmill|chapel|church|abbey|barn|stable|warehouse|shed|hut|cabin|manor|citadel|castle|keep|inn|tavern|lighthouse|library|guildhall|watchtower|bakery|brewery|blacksmith|carpenter|apothecary|alchemist|market)\b/i;

function inferFallbackCategory(subject: string): RegionCreationCategory {
  if (FALLBACK_BUILDING_RE.test(subject)) {
    return "structure";
  }
  if (FALLBACK_NATURE_RE.test(subject)) {
    return "nature";
  }
  if (NON_HABITABLE_LANDMARK_RE.test(subject)) {
    return "landmark";
  }
  return "creative";
}

export function computeFallbackStructureEconomy(input: {
  subject: string;
  scale: MapScale;
  tier?: number;
  regionAreaRatio?: number;
  role?: "map" | "structure";
  category?: RegionCreationCategory;
}): StructureEconomySpec {
  const subject = input.subject.trim() || "creation";
  const tier = Math.max(1, Math.min(MAX_STRUCTURE_TIER, Math.round(input.tier ?? 1)));
  const areaRatio = Number.isFinite(input.regionAreaRatio)
    ? Math.max(0.01, Math.min(0.6, input.regionAreaRatio!))
    : 0.06;
  const sizeCategory = classifyRegionSize(areaRatio);
  const category: RegionCreationCategory =
    input.category ?? inferFallbackCategory(subject);
  const concealsInside =
    category === "structure" &&
    doesStructureConcealInside(subject, input.role ?? "structure");

  const sizeMultiplier =
    sizeCategory === "grand"
      ? 1.75
      : sizeCategory === "large"
        ? 1.4
        : sizeCategory === "medium"
          ? 1.15
          : 0.9;

  const baseScaleCost = SCALE_RULES[input.scale].drawCost;
  const tierFactor = 1 + (tier - 1) * 0.45;
  const cost: ResourceBundle = {
    ink: Math.max(5, Math.round(baseScaleCost.ink * sizeMultiplier * tierFactor)),
    coins: Math.max(
      5,
      Math.round(Math.max(8, baseScaleCost.coins) * sizeMultiplier * tierFactor),
    ),
    supplies:
      baseScaleCost.supplies > 0 || sizeCategory === "large" || sizeCategory === "grand" || tier > 1
        ? Math.max(
            4,
            Math.round(
              Math.max(4, baseScaleCost.supplies) * sizeMultiplier * tierFactor,
            ),
          )
        : 0,
  };

  let housingSlots = 0;
  if (
    input.role !== "map" &&
    category === "structure" &&
    !NON_HABITABLE_LANDMARK_RE.test(subject)
  ) {
    const baseHousing = HIGH_HOUSING_RE.test(subject) ? 2 : 1;
    const sizeBonus =
      sizeCategory === "grand"
        ? 3
        : sizeCategory === "large"
          ? 2
          : sizeCategory === "medium"
            ? 1
            : 0;
    housingSlots = Math.min(8, baseHousing + sizeBonus + (tier - 1));
  }

  const yieldScale = sizeMultiplier * (1 + (tier - 1) * 0.35 + SCALE_RULES[input.scale].order * 0.25);
  let baseInk = 3;
  let baseCoins = 5;
  let baseSupplies = 4;

  if (TRADE_COIN_RE.test(subject)) {
    baseCoins += 5;
    baseInk += 1;
  }
  if (CRAFT_SUPPLY_RE.test(subject)) {
    baseSupplies += 5;
    baseCoins += 2;
  }
  if (INK_LORE_RE.test(subject)) {
    baseInk += 4;
    baseCoins += 1;
  }

  const visitYield: ResourceBundle = {
    ink: Math.max(1, Math.round(baseInk * yieldScale)),
    coins: Math.max(2, Math.round(baseCoins * yieldScale)),
    supplies: Math.max(1, Math.round(baseSupplies * yieldScale)),
  };

  const sizeLabel = sizeCategory.charAt(0).toUpperCase() + sizeCategory.slice(1);
  const housingText =
    housingSlots > 0
      ? `+${housingSlots} housing`
      : category === "nature"
        ? "nature feature (0 housing)"
        : category === "creative"
          ? "creative landmark (0 housing)"
          : "landmark (0 housing)";

  return {
    cost,
    housingSlots,
    visitYield,
    sizeCategory,
    category,
    concealsInside,
    summary: `${sizeLabel} ${subject} · ${housingText}`,
  };
}

/**
 * Deterministic fallback NPC draft used when Gemini is offline or unavailable.
 */
export function computeFallbackNpcDraft(input: {
  prompt?: string;
  hasReferenceImage?: boolean;
  landmarkNames?: ReadonlyArray<string>;
}): DraftedNpcSpec {
  const clean =
    (input.prompt ?? "").trim().replace(/\s+/g, " ") ||
    (input.hasReferenceImage ? "sketched villager" : "town villager");
  const words = clean.split(" ");
  const role = clean.length <= 32 ? clean : words.slice(0, 4).join(" ");
  const roleTitle = role.charAt(0).toUpperCase() + role.slice(1);
  const nonWorking = isNonWorkingNpcRole(clean);
  const canWork = !nonWorking;
  const grantsWorkYield = !nonWorking;
  const isSkilled =
    !nonWorking &&
    /\b(blacksmith|alchemist|knight|mage|wizard|captain|merchant|master|scholar|jeweler|armorer|apothecary)\b/i.test(
      clean,
    );

  const targets =
    input.landmarkNames && input.landmarkNames.length > 0
      ? input.landmarkNames.slice(0, 3)
      : ["Town Square", "Tavern", "Stone Well"];
  const primaryTarget = targets[0] ?? "Town Square";
  const secondaryTarget = targets[1] ?? targets[0] ?? "Market Stall";

  const primaryAction: NpcActionType = nonWorking
    ? "interact"
    : /\b(guard|watch|knight|patrol|scout)\b/i.test(clean)
      ? "patrol"
      : /\b(smith|baker|carpenter|crafter|weaver|brewer|alchemist)\b/i.test(clean)
        ? "craft"
        : /\b(merchant|trader|tavern|innkeeper|keeper|peddler)\b/i.test(clean)
          ? "trade"
          : "gather";

  const npcName = nonWorking
    ? /\bjoker|jester|fool|clown\b/i.test(clean)
      ? "Pip"
      : roleTitle.split(" ")[0] || "Pip"
    : roleTitle.split(" ")[0] || "Alden";

  return {
    npcName,
    role,
    appearance: nonWorking
      ? `playful medieval ${role}`
      : `medieval ${role}`,
    cost: nonWorking
      ? { ink: 6, coins: 8, supplies: 0 }
      : isSkilled
        ? { ink: 10, coins: 22, supplies: 4 }
        : { ...NPC_SPAWN_COST },
    housingCost: 1,
    canWork,
    grantsWorkYield,
    loop: {
      npcName,
      role,
      summary: nonWorking
        ? `${npcName} wanders, sings, and tells jokes around ${primaryTarget} and ${secondaryTarget}.`
        : `${roleTitle} tends duties between ${primaryTarget} and ${secondaryTarget}.`,
      loopMode: "repeat",
      tickScale: "game_minutes",
      canWork,
      grantsWorkYield,
      steps: nonWorking
        ? [
            {
              id: "step_1",
              order: 1,
              action: "interact",
              target: primaryTarget,
              summary: `Tell jokes and juggle near ${primaryTarget}`,
              durationTicks: 7,
              entersInterior: false,
            },
            {
              id: "step_2",
              order: 2,
              action: "wait",
              target: secondaryTarget,
              summary: `Sing a silly tune by ${secondaryTarget}`,
              durationTicks: 6,
              entersInterior: false,
            },
          ]
        : [
            {
              id: "step_1",
              order: 1,
              action: primaryAction,
              target: primaryTarget,
              summary: `Work at ${primaryTarget}`,
              durationTicks: 8,
              entersInterior: doesStructureConcealInside(primaryTarget),
            },
            {
              id: "step_2",
              order: 2,
              action: "interact",
              target: secondaryTarget,
              summary: `Visit ${secondaryTarget}`,
              durationTicks: 6,
              entersInterior: doesStructureConcealInside(secondaryTarget),
            },
          ],
      reactions: [
        {
          trigger: "New visitor",
          response: nonWorking
            ? `Crack a playful riddle near ${primaryTarget}`
            : `Greet travelers near ${primaryTarget}`,
          priority: "normal",
        },
      ],
      drawingPromptSuggestion: nonWorking
        ? `playful medieval ${role}`
        : `medieval ${role}`,
    },
  };
}

export function checkPlacementCapacity(
  state: Readonly<ProgressionState>,
  role: "map" | "structure" | "npc",
  counts: Readonly<SettlementCounts>,
  neededHousingSlots = 1,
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
  if (role === "npc") {
    if (counts.housingCapacity !== undefined) {
      const housingUsed = counts.housingUsed ?? counts.npcs;
      const housingCheck = checkHousingCapacity(
        state,
        housingUsed,
        counts.housingCapacity,
        neededHousingSlots,
      );
      if (!housingCheck.allowed) {
        return housingCheck;
      }
    }
    if (counts.npcs >= limits.maxNpcs) {
      return {
        allowed: false,
        message: `${SCALE_RULES[limits.highestScale].label} NPC capacity reached (${counts.npcs}/${limits.maxNpcs}).${expandHint}`,
      };
    }
  }
  return { allowed: true };
}

export function checkUpgradeEligibility(
  state: Readonly<ProgressionState>,
  targetTier: number,
  customCost?: Readonly<ResourceBundle>,
):
  | { allowed: true; cost: ResourceBundle }
  | { allowed: false; message: string; cost: ResourceBundle } {
  const cost = customCost ? { ...customCost } : getUpgradeCost(targetTier);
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
 * Non-working / playful NPCs (`canWork === false` or `grantsWorkYield === false`)
 * NEVER earn economic yields from buildings or actions.
 */
export function computeNpcStepReward(
  action: NpcActionType,
  matchedStructureTier = 1,
  structureVisitYield?: Readonly<ResourceBundle>,
  options?: { canWork?: boolean; grantsWorkYield?: boolean },
): ActivityReward {
  if (options?.canWork === false || options?.grantsWorkYield === false) {
    return {
      resources: { ink: 0, coins: 0, supplies: 0 },
      renown: 0,
      reason: "non_working",
    };
  }

  const tierBonus = Math.max(0, matchedStructureTier - 1);

  if (structureVisitYield) {
    const actionBonusInk = action === "patrol" || action === "guard" ? 2 : 0;
    const actionBonusCoins = action === "trade" || action === "interact" ? 3 : 0;
    const actionBonusSupplies = action === "gather" || action === "craft" ? 3 : 0;
    return {
      resources: {
        ink: Math.max(0, Math.round(structureVisitYield.ink + actionBonusInk)),
        coins: Math.max(0, Math.round(structureVisitYield.coins + actionBonusCoins)),
        supplies: Math.max(
          0,
          Math.round(structureVisitYield.supplies + actionBonusSupplies),
        ),
      },
      renown: 2 + tierBonus,
      reason: action,
    };
  }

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
