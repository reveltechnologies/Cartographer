import type {
  DraftedNpcSpec,
  EvaluateNpcFitRequest,
  EvaluateNpcFitResult,
  NpcActionType,
  NpcStepFitVerdict,
  RegionCreationCategory,
  StructureAnchors,
  StructureConversionSpec,
  StructureEconomySpec,
  StructureSizeCategory,
} from "./apiTypes";
import type { MapScale } from "./inkStyle";

export interface ResourceBundle {
  ink: number;
  coins: number;
  supplies: number;
}

export interface SettlementCounts {
  structures: number;
  npcs: number;
  maps: number;
  housingUsed?: number;
  housingCapacity?: number;
}

export interface ScaleRule {
  id: MapScale;
  label: string;
  order: number;
  maxStructures: number;
  maxNpcs: number;
  requiredStructures: number;
  requiredNpcs: number;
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
  consumed?: ResourceBundle;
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
  "city",
  "district",
  "region",
  "continent",
];

export const STARTING_RESOURCES: Readonly<ResourceBundle> = {
  ink: 50,
  coins: 65,
  supplies: 25,
};

export const NPC_SPAWN_COST: Readonly<ResourceBundle> = {
  ink: 8,
  coins: 15,
  supplies: 0,
};

export const REDRAW_COST: Readonly<ResourceBundle> = {
  ink: 4,
  coins: 0,
  supplies: 0,
};

/** Opening quest rewards summing cleanly to STARTING_RESOURCES (50 Ink, 65 Coins, 25 Food). */
export const QUEST_PAN_REWARD: Readonly<ResourceBundle> = {
  ink: 15,
  coins: 20,
  supplies: 8,
};

export const QUEST_ZOOM_REWARD: Readonly<ResourceBundle> = {
  ink: 15,
  coins: 15,
  supplies: 7,
};

export const QUEST_CASTLE_REWARD: Readonly<ResourceBundle> = {
  ink: 10,
  coins: 15,
  supplies: 5,
};

/** Resource reward granted upon completing Quest 4 (Create a Ruler / King or Queen). */
export const QUEST_RULER_REWARD: Readonly<ResourceBundle> = {
  ink: 10,
  coins: 15,
  supplies: 5,
};

/** Interval (ms) between passive core-resource tribute ticks from the Main Castle. */
export const MAIN_CASTLE_PASSIVE_INTERVAL_MS = 6000;

/** Quick Demo (~2-minute playthrough) tuning: lower costs, faster passive tribute & boosted yields. */
export const QUICK_DEMO_STARTING_RESOURCES: Readonly<ResourceBundle> = {
  ink: 25,
  coins: 35,
  supplies: 15,
};

export const QUICK_DEMO_NPC_SPAWN_COST: Readonly<ResourceBundle> = {
  ink: 3,
  coins: 5,
  supplies: 0,
};

export const QUICK_DEMO_REDRAW_COST: Readonly<ResourceBundle> = {
  ink: 2,
  coins: 0,
  supplies: 0,
};

export const QUICK_DEMO_PASSIVE_INTERVAL_MS = 3500;

export function scaleCostForQuickDemo(
  cost: Readonly<ResourceBundle>,
): ResourceBundle {
  return {
    ink: cost.ink > 0 ? Math.max(2, Math.round(cost.ink * 0.4)) : 0,
    coins: cost.coins > 0 ? Math.max(2, Math.round(cost.coins * 0.4)) : 0,
    supplies: cost.supplies > 0 ? Math.max(1, Math.round(cost.supplies * 0.4)) : 0,
  };
}

export function scaleYieldForQuickDemo(
  reward: Readonly<ResourceBundle>,
  multiplier = 2,
): ResourceBundle {
  return {
    ink: Math.round(reward.ink * multiplier),
    coins: Math.round(reward.coins * multiplier),
    supplies: Math.round(reward.supplies * multiplier),
  };
}

/**
 * Computes the passive core-resource yield generated over time by the Main Castle
 * so the player never gets permanently stuck at zero resources.
 */
export function computeMainCastlePassiveYield(
  scale: MapScale,
  capitalTier = 0,
): ResourceBundle {
  const tierBonus = Math.max(0, Math.min(3, Math.floor(capitalTier)));
  let base: ResourceBundle;
  switch (scale) {
    case "city":
      base = { ink: 2, coins: 3, supplies: 3 };
      break;
    case "district":
      base = { ink: 2, coins: 4, supplies: 3 };
      break;
    case "region":
      base = { ink: 3, coins: 5, supplies: 4 };
      break;
    case "continent":
      base = { ink: 4, coins: 6, supplies: 5 };
      break;
    case "town":
    default:
      base = { ink: 1, coins: 2, supplies: 2 };
      break;
  }
  if (tierBonus <= 0) {
    return base;
  }
  return {
    ink: base.ink + tierBonus * 2,
    coins: base.coins + tierBonus * 4,
    supplies: base.supplies + tierBonus * 2,
  };
}

export const SCALE_RULES: Readonly<Record<MapScale, ScaleRule>> = {
  town: {
    id: "town",
    label: "Town",
    order: 0,
    maxStructures: 6,
    maxNpcs: 4,
    requiredStructures: 0,
    requiredNpcs: 0,
    unlockCost: { ink: 0, coins: 0, supplies: 0 },
    drawCost: { ink: 10, coins: 12, supplies: 0 },
  },
  city: {
    id: "city",
    label: "City",
    order: 1,
    maxStructures: 14,
    maxNpcs: 10,
    requiredStructures: 2,
    requiredNpcs: 1,
    unlockCost: { ink: 20, coins: 35, supplies: 15 },
    drawCost: { ink: 14, coins: 20, supplies: 8 },
  },
  district: {
    id: "district",
    label: "District",
    order: 2,
    maxStructures: 18,
    maxNpcs: 12,
    requiredStructures: 4,
    requiredNpcs: 2,
    unlockCost: { ink: 28, coins: 50, supplies: 22 },
    drawCost: { ink: 16, coins: 24, supplies: 12 },
  },
  region: {
    id: "region",
    label: "Region",
    order: 3,
    maxStructures: 24,
    maxNpcs: 16,
    requiredStructures: 6,
    requiredNpcs: 3,
    unlockCost: { ink: 40, coins: 75, supplies: 32 },
    drawCost: { ink: 22, coins: 32, supplies: 18 },
  },
  continent: {
    id: "continent",
    label: "Continent",
    order: 4,
    maxStructures: 36,
    maxNpcs: 24,
    requiredStructures: 8,
    requiredNpcs: 4,
    unlockCost: { ink: 60, coins: 120, supplies: 52 },
    drawCost: { ink: 35, coins: 50, supplies: 30 },
  },
};

export function clampNonNegativeBundle(
  bundle: Partial<Readonly<ResourceBundle>> | undefined,
): ResourceBundle {
  const num = (v: number | undefined): number =>
    typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.round(v)) : 0;
  return {
    ink: num(bundle?.ink),
    coins: num(bundle?.coins),
    supplies: num(bundle?.supplies),
  };
}

/**
 * Computes the positive-only delta cost between a prior structure and a revised
 * structure, clamping every resource component to >= 0 so erasing/shrinking
 * never yields negative costs or free refunds.
 */
export function computeDeltaCost(
  previousCost: Readonly<ResourceBundle>,
  revisedCost: Readonly<ResourceBundle>,
  minInkCost = 0,
): ResourceBundle {
  return {
    ink: Math.max(
      Math.max(0, Math.round(minInkCost)),
      Math.round(revisedCost.ink - previousCost.ink),
    ),
    coins: Math.max(0, Math.round(revisedCost.coins - previousCost.coins)),
    supplies: Math.max(0, Math.round(revisedCost.supplies - previousCost.supplies)),
  };
}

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
    missing.push(`${cost.supplies - resources.supplies} Food`);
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
      message: `Not enough resources (need ${deficit} more). Let NPCs complete loop steps to gather more.`,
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
  maxStructures: number;
  maxNpcs: number;
} {
  const highestScale = getHighestUnlockedScale(state);
  const rule = SCALE_RULES[highestScale];
  return {
    highestScale,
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
        "No housing slots available (0/0). Draw a cottage, home, or inn first to house NPCs.",
    };
  }
  return {
    allowed: false,
    message: `Housing full (${safeUsed}/${safeCap}). Draw a dwelling or expand a shelter via Redraw for more housing.`,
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

const PURE_DWELLING_RE =
  /\b(house|home|cottage|cabin|hut|homestead|dwelling|manor|villa|residence|dormitory|quarters|hostel|barracks)\b/i;

const HOSPITALITY_CONVERTER_RE =
  /\b(tavern|inn|alehouse|pub|tea\s*house|bathhouse|restaurant|feast\s*hall|lodge)\b/i;

const FOOD_PRODUCER_RE =
  /\b(farm|orchard|mill|windmill|watermill|bakery|baker|granary|garden|fish(?:ery|ing)?|dock|pier|well|grove|forest|woods|berry|pasture|barn|apiary|vineyard|tree|trees|oak|pond|lake|river|spring)\b/i;

const WORKSHOP_CONVERTER_RE =
  /\b(blacksmith|smithy|forge|foundry|carpenter|sawmill|tannery|weaver|potter|brewery|armory|jeweler|tailor|cobbler|workshop)\b/i;

const MARKET_TRADE_RE =
  /\b(market|stall|bazaar|shop|merchant|bank|guild|guildhall|harbor|port|trading\s*post)\b/i;

const INK_LORE_RE =
  /\b(library|chapel|church|abbey|temple|shrine|tower|watchtower|gate|academy|scribe|scriptorium|alchemist|apothecary|lighthouse|observatory|lantern|magical|arcane|crystal|portal|astrolabe)\b/i;

const RESTABLE_STRUCTURE_RE =
  /\b(house|home|cottage|cabin|hut|homestead|dwelling|manor|villa|residence|dormitory|quarters|hostel|tavern|inn|alehouse|pub|lodge|garden|park|meadow|glade|shrine|chapel|tea\s*house|bathhouse|bench|campfire|bonfire|keep|stronghold|castle|hall|palace|citadel)\b/i;

const PASSIVE_NON_WORK_ACTIONS: ReadonlySet<NpcActionType> = new Set([
  "rest",
  "wait",
  "move_to",
]);

const RULER_ROLE_RE =
  /\b(king|queen|ruler|monarch|sovereign|emperor|empress|lord|lady|duke|duchess|prince|princess|steward|regent|chancellor|baron|baroness|jarl|mayor)\b/i;

const OFF_THEME_MODERN_RE =
  /\b(skyscraper|high-?rise|parking\s+garage|parking\s+lot|gas\s+station|petrol\s+station|nuclear\s+(?:plant|reactor|missile|bomb)|power\s+plant|fighter\s+jet|airplane|aeroplane|helicopter|spaceship|starship|space\s+station|ufo|alien\s+saucer|astronaut|assault\s+rifle|machine\s+gun|sniper\s+rifle|handgun|pistol|bazooka|missile|tank\b|cyberpunk|neon\s+(?:mall|city|club|sign)|shopping\s+mall|supermarket|drive-?thru|fast\s+food|mcdonald|starbucks|smartphone|iphone|android\s+phone|laptop|desktop\s+computer|server\s+rack|data\s+center|internet|wi-?fi|television|microwave|refrigerator|washing\s+machine|sports\s+car|race\s+car|suv\b|pickup\s+truck|semi\s+truck|motorcycle|highway|freeway|subway\s+station|airport|rocket\s+launcher|laser\s+(?:gun|cannon|sword)|mecha|cyborg|android\s+robot|skibidi|meme\s+lord)\b/i;

const MEDIEVAL_FANTASY_OR_TINKERER_ALLOW_RE =
  /\b(medieval|fairy|faerie|pixie|elf|elven|dwarf|dwarven|goblin|orc|dragon|wizard|witch|mage|alchemist|enchanted|magic|magical|arcane|rune|potion|crystal|golem|clockwork|tinker|tinkerer|inventor|natural\s+philosopher|brass\s+coil|lightning\s+tower|tesla|alchemical)\b/i;

/**
 * Evaluates whether a player prompt fits Cartographer's medieval-era theme
 * (allowing medieval fantasy such as fairies/magic and occasional eccentric
 * medieval tinkerers/inventors, while rejecting clearly modern/sci-fi/absurd items).
 */
export function evaluateMedievalThemeGuardrail(text: string): {
  allowed: boolean;
  warning?: string;
} {
  const clean = text.trim();
  if (!clean) {
    return { allowed: true };
  }
  const modernMatch = OFF_THEME_MODERN_RE.exec(clean);
  if (modernMatch) {
    const offending = modernMatch[0];
    return {
      allowed: false,
      warning: `Outside the medieval realm: "${offending}" does not fit this medieval parchment. Try a medieval building, fantasy landmark, or medieval-era craftsperson instead.`,
    };
  }
  // Reject obvious keyboard-smash nonsense (e.g. "asdfghjklzxcv" with no vowels/spaces).
  if (
    clean.length >= 10 &&
    !/\s/.test(clean) &&
    !/[aeiouy]/i.test(clean) &&
    !MEDIEVAL_FANTASY_OR_TINKERER_ALLOW_RE.test(clean)
  ) {
    return {
      allowed: false,
      warning:
        "That request does not read like a medieval structure, landmark, or character. Describe a clear medieval or medieval-fantasy subject.",
    };
  }
  return { allowed: true };
}

/**
 * Infers a common-sense relative map scale multiplier for a structure or NPC,
 * honoring explicit size modifiers ("giant", "colossal", "tiny", "miniature").
 */
export function inferRecommendedScale(
  subject: string,
  kind: "structure" | "npc",
  scale: MapScale = "town",
): number {
  const text = subject.trim().toLowerCase();

  // Explicit size modifiers always shift scale clearly.
  const isColossal = /\b(colossal|gigantic|massive|enormous|towering|titan|behemoth|mega)\b/i.test(
    text,
  );
  const isGiant = /\b(giant|huge|immense|grand|great|monumental|vast)\b/i.test(text);
  const isLarge = /\b(large|big|tall|broad|sprawling|mighty)\b/i.test(text);
  const isTiny = /\b(tiny|miniature|mini|wee|petite|micro|little|pocket|pixie|fairy|faerie|sprite|mouse|frog|cat|bird|squirrel)\b/i.test(
    text,
  );
  const isSmall = /\b(small|modest|humble|compact|narrow|short|young|child|halfling|gnome|goblin)\b/i.test(
    text,
  );

  if (kind === "npc") {
    let base = 0.72; // Standard human medieval villager proportioned cleanly to buildings
    if (/\b(dragon|ogre|troll|golem|ent|treant)\b/i.test(text)) {
      base = 1.25;
    } else if (/\b(mounted|horse|warhorse|knight\s+on|rider|carriage|cart)\b/i.test(text)) {
      base = 0.96;
    } else if (RULER_ROLE_RE.test(text)) {
      base = 0.78;
    }

    if (isColossal) return Math.min(2.0, Number((base * 2.35).toFixed(2)));
    if (isGiant) return Math.min(1.85, Number((base * 2.05).toFixed(2)));
    if (isLarge) return Math.min(1.35, Number((base * 1.32).toFixed(2)));
    if (isTiny) return Math.max(0.36, Number((base * 0.6).toFixed(2)));
    if (isSmall) return Math.max(0.52, Number((base * 0.8).toFixed(2)));
    return Number(base.toFixed(2));
  }

  // Structures, landmarks, and nature: common-sense map hierarchy.
  let base = 1.0;
  if (
    /\b(castle|citadel|fortress|cathedral|palace|stronghold|monastery|abbey)\b/i.test(
      text,
    )
  ) {
    base = 1.42;
  } else if (/\b(keep|royal\s+hall|town\s+hall|guildhall|manor|inn|tavern|windmill|mill|barn|granary|church|chapel|library|observatory)\b/i.test(text)) {
    base = 1.18;
  } else if (
    /\b(well|signpost|lamppost|lantern|campfire|bonfire|bench|statue|barrel|crate|cart|mushroom|flower|bush|shrub|rock|boulder|shrine|stall)\b/i.test(
      text,
    )
  ) {
    base = 0.66;
  } else if (/\b(cottage|hut|cabin|house|home|bakery|blacksmith|smithy|forge|shop|tree|oak|pine|willow|pond)\b/i.test(text)) {
    base = 0.96;
  }

  const scaleAdjust = scale === "city" ? 1.05 : scale === "district" ? 1.06 : 1.0;
  let result = base * scaleAdjust;
  if (isColossal) result *= 1.65;
  else if (isGiant) result *= 1.48;
  else if (isLarge) result *= 1.22;
  else if (isTiny) result *= 0.56;
  else if (isSmall) result *= 0.78;

  return Number(Math.max(0.45, Math.min(2.2, result)).toFixed(2));
}

/**
 * Generates clean 2D front-elevation positional anchors (door, workSpot, restSpot)
 * in normalized [0..1] artwork coordinates.
 */
export function defaultStructureAnchors(
  subject: string,
  concealsInside: boolean,
  category: RegionCreationCategory,
): StructureAnchors {
  const clean = subject.trim().toLowerCase();
  if (concealsInside || category === "structure") {
    return {
      door: { x: 0.5, y: 0.86 },
      workSpot: { x: 0.5, y: 0.88 },
      restSpot: { x: 0.82, y: 0.88 },
    };
  }
  if (/\b(well|fountain|campfire|bonfire|pond|spring|statue)\b/i.test(clean)) {
    return {
      door: { x: 0.5, y: 0.84 },
      workSpot: { x: 0.5, y: 0.84 },
      restSpot: { x: 0.74, y: 0.84 },
    };
  }
  return {
    door: { x: 0.5, y: 0.85 },
    workSpot: { x: 0.5, y: 0.85 },
    restSpot: { x: 0.76, y: 0.86 },
  };
}

export const MAIN_BUILDING_RULER_ROLES: ReadonlyArray<string> = [
  "king",
  "queen",
  "ruler",
  "monarch",
  "sovereign",
  "lord",
  "lady",
  "steward",
  "chancellor",
  "mayor",
];

/**
 * Enforces Cartographer's founding Main Building guarantees so the player
 * always receives >= +1 of every core resource (Ink, Coins, Food/Supplies),
 * initial housing for the Ruler + early folk, rest support, and affordable founding cost.
 */
export function enforceMainBuildingSpec(
  spec: StructureEconomySpec,
  subject = "Royal Keep",
): StructureEconomySpec {
  const mergedRoles = Array.from(
    new Set([
      ...MAIN_BUILDING_RULER_ROLES,
      ...(spec.workRoles ?? []),
    ]),
  ).slice(0, 10);

  const visitYield: ResourceBundle = {
    ink: Math.max(1, spec.visitYield.ink || 2),
    coins: Math.max(1, spec.visitYield.coins || 3),
    supplies: Math.max(1, spec.visitYield.supplies || 2),
  };

  // Keep the founding Main Building affordable within STARTING_RESOURCES while leaving room for the King/Ruler.
  const cost: ResourceBundle = {
    ink: Math.min(20, Math.max(8, spec.cost.ink)),
    coins: Math.min(25, Math.max(10, spec.cost.coins)),
    supplies: Math.min(10, Math.max(0, spec.cost.supplies)),
  };

  const housingSlots = Math.max(2, spec.housingSlots);
  const anchors =
    spec.anchors?.door
      ? spec.anchors
      : defaultStructureAnchors(subject, true, "structure");

  return {
    ...spec,
    cost,
    housingSlots,
    visitYield,
    workRoles: mergedRoles,
    supportsRest: true,
    concealsInside: true,
    isMainBuilding: true,
    recommendedScale: Math.max(1.15, spec.recommendedScale ?? 1.3),
    anchors,
    summary:
      spec.summary && /\+\d/.test(spec.summary)
        ? spec.summary
        : `Main Building (+${housingSlots} housing · +${visitYield.ink} Ink +${visitYield.coins}c +${visitYield.supplies} Food)`,
  };
}

/**
 * Enforces Cartographer's founding King/Ruler guarantees so the Ruler governs
 * the Main Building productively, rests there cleanly, stays affordable at map start,
 * and consumes only 1 Food/loop so the founding realm is always net-positive.
 */
export function enforceRulerNpcSpec(
  draft: DraftedNpcSpec,
  mainBuildingName = "Royal Keep",
): DraftedNpcSpec {
  const targetBuilding = mainBuildingName.trim() || "Royal Keep";
  const cost: ResourceBundle = {
    ink: Math.min(12, Math.max(6, draft.cost.ink)),
    coins: Math.min(18, Math.max(10, draft.cost.coins)),
    supplies: Math.min(4, Math.max(0, draft.cost.supplies)),
  };

  const existingSteps = draft.loop.steps.slice();
  const hasWorkStep = existingSteps.some(
    (s) => s.action !== "rest" && s.action !== "wait" && s.action !== "move_to",
  );
  const hasRestStep = existingSteps.some((s) => s.action === "rest");

  const finalSteps =
    hasWorkStep && hasRestStep
      ? existingSteps
      : [
          {
            id: "step_1",
            order: 1,
            action: "interact" as NpcActionType,
            target: targetBuilding,
            summary: `Govern from ${targetBuilding}`,
            durationTicks: 8,
            entersInterior: true,
          },
          {
            id: "step_2",
            order: 2,
            action: "rest" as NpcActionType,
            target: targetBuilding,
            summary: `Rest in ${targetBuilding}`,
            durationTicks: 6,
            entersInterior: true,
          },
        ];

  return {
    ...draft,
    cost,
    housingCost: 1,
    foodUpkeep: 1,
    canWork: true,
    grantsWorkYield: true,
    isRuler: true,
    recommendedScale: draft.recommendedScale ?? inferRecommendedScale(draft.role || "king", "npc"),
    loop: {
      ...draft.loop,
      canWork: true,
      grantsWorkYield: true,
      steps: finalSteps,
      summary:
        draft.loop.summary?.trim() ||
        `${draft.npcName} governs and rests at ${targetBuilding}.`,
    },
  };
}

export type FoundingStage = "need_main_building" | "need_ruler" | "founded";

export function getFoundingStage(
  items: ReadonlyArray<{
    role: "map" | "structure" | "npc";
    isMainBuilding?: boolean;
    isRuler?: boolean;
  }>,
): FoundingStage {
  const hasMainBuilding = items.some(
    (i) => i.role === "structure" && Boolean(i.isMainBuilding),
  );
  if (!hasMainBuilding) {
    return "need_main_building";
  }
  const hasRuler = items.some((i) => i.role === "npc" && Boolean(i.isRuler));
  if (!hasRuler) {
    return "need_ruler";
  }
  return "founded";
}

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
 * Deterministic, specialized, size-and-scale-aware fallback structure economy
 * evaluator used whenever Gemini is offline or unavailable.
 * Avoids cheap do-everything buildings: homes shelter without paying work yields,
 * farms/mills produce food, taverns convert food->coins for patrons, smithies convert
 * supplies->coins for fitted workers, and lore landmarks produce Ink.
 */
const FALLBACK_NATURE_RE =
  /\b(tree|trees|oak|pine|willow|forest|woods|grove|bush|flower|vine|mushroom|pond|lake|waterfall|river|rock|boulder|cliff|garden|orchard|spring|cave)\b/i;

const FALLBACK_BUILDING_RE =
  /\b(building|house|treehouse|shop|workshop|smithy|forge|hall|cottage|tower|mill|windmill|chapel|church|abbey|barn|stable|warehouse|shed|hut|cabin|manor|citadel|castle|keep|inn|tavern|lighthouse|library|guildhall|watchtower|bakery|brewery|blacksmith|carpenter|apothecary|alchemist|market|farm|home)\b/i;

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
  isMainBuilding?: boolean;
}): StructureEconomySpec {
  const subject = input.subject.trim() || "creation";
  const themeCheck = evaluateMedievalThemeGuardrail(subject);
  const areaRatio = Number.isFinite(input.regionAreaRatio)
    ? Math.max(0.01, Math.min(0.6, input.regionAreaRatio!))
    : 0.06;
  const sizeCategory = classifyRegionSize(areaRatio);
  const category: RegionCreationCategory =
    input.category ?? inferFallbackCategory(subject);
  const concealsInside =
    category === "structure" &&
    doesStructureConcealInside(subject, input.role ?? "structure");
  const recommendedScale = inferRecommendedScale(subject, "structure", input.scale);
  const anchors = defaultStructureAnchors(subject, concealsInside, category);

  const sizeMultiplier =
    sizeCategory === "grand"
      ? 1.7
      : sizeCategory === "large"
        ? 1.35
        : sizeCategory === "medium"
          ? 1.1
          : 0.85;

  const baseScaleCost = SCALE_RULES[input.scale].drawCost;
  const scaleFactor = 1 + SCALE_RULES[input.scale].order * 0.25;
  const cost: ResourceBundle = {
    ink: Math.max(6, Math.round(baseScaleCost.ink * sizeMultiplier)),
    coins: Math.max(6, Math.round(Math.max(10, baseScaleCost.coins) * sizeMultiplier)),
    supplies:
      baseScaleCost.supplies > 0 || sizeCategory === "large" || sizeCategory === "grand"
        ? Math.max(4, Math.round(Math.max(5, baseScaleCost.supplies) * sizeMultiplier))
        : 0,
  };

  let housingSlots = 0;
  let visitYield: ResourceBundle = { ink: 0, coins: 0, supplies: 0 };
  let conversion: StructureConversionSpec | undefined;
  let workRoles: string[] = [];
  let supportsRest = RESTABLE_STRUCTURE_RE.test(subject);

  const isHospitality = HOSPITALITY_CONVERTER_RE.test(subject);
  const isPureDwelling =
    !isHospitality &&
    input.role !== "map" &&
    category === "structure" &&
    PURE_DWELLING_RE.test(subject);
  const isWorkshopConverter = !isPureDwelling && !isHospitality && WORKSHOP_CONVERTER_RE.test(subject);
  const isFoodProducer = !isPureDwelling && !isHospitality && FOOD_PRODUCER_RE.test(subject);
  const isMarket = !isPureDwelling && !isHospitality && MARKET_TRADE_RE.test(subject);
  const isInkLore = !isPureDwelling && !isHospitality && INK_LORE_RE.test(subject);

  if (isPureDwelling) {
    const sizeSlots =
      sizeCategory === "grand"
        ? 4
        : sizeCategory === "large"
          ? 3
          : sizeCategory === "medium"
            ? 2
            : 1;
    housingSlots = sizeSlots;
    supportsRest = true;
    visitYield = { ink: 0, coins: 0, supplies: 0 };
    workRoles = [];
  } else if (isHospitality) {
    // Hospitality converts Food -> Coins for patrons and provides modest lodging at a higher cost.
    housingSlots = sizeCategory === "grand" ? 3 : sizeCategory === "large" ? 2 : 1;
    cost.coins = Math.round(cost.coins * 1.35);
    cost.supplies = Math.max(6, cost.supplies + 4);
    supportsRest = true;
    const foodIn = sizeCategory === "large" || sizeCategory === "grand" ? 4 : 3;
    const coinOut = Math.round(foodIn * 3 * scaleFactor);
    conversion = {
      input: { ink: 0, coins: 0, supplies: foodIn },
      output: { ink: 0, coins: coinOut, supplies: 0 },
      trigger: "patron",
      description: `${foodIn} Food → ${coinOut}c (patrons)`,
    };
    workRoles = ["tavern keeper", "innkeeper", "bartender", "cook"];
  } else if (isWorkshopConverter) {
    supportsRest = false;
    const matIn = sizeCategory === "large" || sizeCategory === "grand" ? 3 : 2;
    const coinOut = Math.round(matIn * 4 * scaleFactor);
    conversion = {
      input: { ink: 0, coins: 0, supplies: matIn },
      output: { ink: 0, coins: coinOut, supplies: 0 },
      trigger: "worker",
      description: `${matIn} Food/Mat → ${coinOut}c (craft)`,
    };
    workRoles = [subject.toLowerCase(), "blacksmith", "smith", "artisan", "craftsman"];
  } else if (isFoodProducer) {
    const foodOut = Math.max(4, Math.round(5 * sizeMultiplier * scaleFactor));
    visitYield = { ink: 0, coins: 0, supplies: foodOut };
    if (isInkLore) {
      visitYield.ink = Math.max(2, Math.round(3 * scaleFactor));
    }
    workRoles = ["farmer", "baker", "miller", "gatherer", "gardener", "fisher", "woodcutter"];
  } else if (isInkLore) {
    const inkOut = Math.max(3, Math.round(4 * sizeMultiplier * scaleFactor));
    visitYield = { ink: inkOut, coins: 0, supplies: 0 };
    workRoles = ["scribe", "scholar", "alchemist", "guard", "keeper", "herbalist", "watchman"];
  } else if (isMarket) {
    const coinOut = Math.max(5, Math.round(6 * sizeMultiplier * scaleFactor));
    visitYield = { ink: 0, coins: coinOut, supplies: 0 };
    supportsRest = false;
    workRoles = ["merchant", "trader", "baker", "vendor", "shopkeeper", "traveler"];
  } else {
    // Generic custom creation: modest single-resource focus without free housing.
    visitYield = {
      ink: Math.max(2, Math.round(3 * scaleFactor)),
      coins: 0,
      supplies: 0,
    };
    workRoles = ["townsfolk", "worker", "traveler", "guard"];
  }

  const sizeLabel = sizeCategory.charAt(0).toUpperCase() + sizeCategory.slice(1);
  const roleDesc = conversion
    ? conversion.description
    : housingSlots > 0
      ? `+${housingSlots} housing · rest (no work yield)`
      : visitYield.supplies > 0
        ? `produces +${visitYield.supplies} Food`
        : visitYield.coins > 0
          ? `yields +${visitYield.coins}c`
          : visitYield.ink > 0
            ? `yields +${visitYield.ink} Ink`
            : "scenic landmark";

  const baseSpec: StructureEconomySpec = {
    cost,
    housingSlots,
    visitYield,
    ...(conversion !== undefined ? { conversion } : {}),
    workRoles,
    supportsRest,
    sizeCategory,
    recommendedScale,
    anchors,
    themeAllowed: themeCheck.allowed,
    ...(themeCheck.warning !== undefined ? { themeWarning: themeCheck.warning } : {}),
    category,
    concealsInside,
    summary: `${sizeLabel} ${subject} · ${roleDesc}`,
  };

  return input.isMainBuilding
    ? enforceMainBuildingSpec(baseSpec, subject)
    : baseSpec;
}

/**
 * Deterministic fallback structure redraw evaluator used when Gemini is offline.
 * Strictly clamps deltaCost >= 0 so erasures never produce free refunds.
 */
export function computeFallbackStructureRedraw(input: {
  previousSubject: string;
  previousCost: Readonly<ResourceBundle>;
  editText?: string;
  scale: MapScale;
  regionAreaRatio?: number;
  role?: "map" | "structure";
}): {
  evaluation: StructureEconomySpec;
  deltaCost: ResourceBundle;
  changeSummary: string;
} {
  const revisedSubject =
    input.editText?.trim() || input.previousSubject.trim() || "Revised Structure";
  const evaluation = computeFallbackStructureEconomy({
    subject: revisedSubject,
    scale: input.scale,
    ...(input.regionAreaRatio !== undefined
      ? { regionAreaRatio: input.regionAreaRatio }
      : {}),
    ...(input.role !== undefined ? { role: input.role } : {}),
  });
  const deltaCost = computeDeltaCost(
    input.previousCost,
    evaluation.cost,
    REDRAW_COST.ink,
  );
  const changeSummary = input.editText?.trim()
    ? `Revised ${input.previousSubject}: ${input.editText.trim()}`
    : `Re-inked ${input.previousSubject}`;
  return { evaluation, deltaCost, changeSummary };
}

/**
 * Deterministic fallback NPC draft used when Gemini is offline or unavailable.
 */
export function computeFallbackNpcDraft(input: {
  prompt?: string;
  hasReferenceImage?: boolean;
  landmarkNames?: ReadonlyArray<string>;
  isRuler?: boolean;
  mainBuildingName?: string;
}): DraftedNpcSpec {
  const clean =
    (input.prompt ?? "").trim().replace(/\s+/g, " ") ||
    (input.isRuler
      ? "medieval king"
      : input.hasReferenceImage
        ? "sketched villager"
        : "town villager");
  const themeCheck = evaluateMedievalThemeGuardrail(clean);
  const words = clean.split(" ");
  const role = clean.length <= 32 ? clean : words.slice(0, 4).join(" ");
  const roleTitle = role.charAt(0).toUpperCase() + role.slice(1);
  const nonWorking = input.isRuler ? false : isNonWorkingNpcRole(clean);
  const canWork = !nonWorking;
  const grantsWorkYield = !nonWorking;
  const recommendedScale = inferRecommendedScale(clean, "npc");
  const isSkilled =
    !nonWorking &&
    /\b(blacksmith|alchemist|knight|mage|wizard|captain|merchant|master|scholar|jeweler|armorer|apothecary)\b/i.test(
      clean,
    );

  const targets =
    input.landmarkNames && input.landmarkNames.length > 0
      ? input.landmarkNames.slice(0, 3)
      : ["Town Square", "Cottage", "Tavern"];
  const primaryTarget = targets[0] ?? "Town Square";
  const restTarget =
    targets.find((t) => RESTABLE_STRUCTURE_RE.test(t)) ??
    targets[1] ??
    targets[0] ??
    "Cottage";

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

  const foodUpkeep = nonWorking ? 1 : isSkilled ? 3 : 2;

  const draft: DraftedNpcSpec = {
    npcName,
    role,
    appearance: nonWorking
      ? `full-body playful medieval ${role} from boots to head`
      : `full-body medieval ${role} from boots to head`,
    cost: nonWorking
      ? { ink: 6, coins: 8, supplies: 0 }
      : isSkilled
        ? { ink: 10, coins: 22, supplies: 4 }
        : { ...NPC_SPAWN_COST },
    housingCost: 1,
    foodUpkeep,
    canWork,
    grantsWorkYield,
    recommendedScale,
    themeAllowed: themeCheck.allowed,
    ...(themeCheck.warning !== undefined ? { themeWarning: themeCheck.warning } : {}),
    loop: {
      npcName,
      role,
      summary: nonWorking
        ? `${npcName} wanders, jokes near ${primaryTarget}, and rests at ${restTarget}.`
        : `${roleTitle} works at ${primaryTarget} and rests at ${restTarget}.`,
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
              summary: `Tell jokes near ${primaryTarget}`,
              durationTicks: 7,
              entersInterior: false,
            },
            {
              id: "step_2",
              order: 2,
              action: "rest",
              target: restTarget,
              summary: `Nap at ${restTarget}`,
              durationTicks: 6,
              entersInterior: doesStructureConcealInside(restTarget),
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
              action: "rest",
              target: restTarget,
              summary: `Rest at ${restTarget}`,
              durationTicks: 6,
              entersInterior: doesStructureConcealInside(restTarget),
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
        ? `full-body playful medieval ${role} from boots to head`
        : `full-body medieval ${role} from boots to head`,
    },
  };

  return input.isRuler
    ? enforceRulerNpcSpec(draft, input.mainBuildingName ?? primaryTarget)
    : draft;
}

export function checkPlacementCapacity(
  state: Readonly<ProgressionState>,
  role: "map" | "structure" | "npc",
  counts: Readonly<SettlementCounts>,
  neededHousingSlots = 1,
  bonusLimits?: { bonusStructures?: number; bonusNpcs?: number },
): { allowed: true } | { allowed: false; message: string } {
  if (state.sandboxMode || role === "map") {
    return { allowed: true };
  }
  const baseLimits = getActiveLimits(state);
  const maxStructures =
    baseLimits.maxStructures + Math.max(0, bonusLimits?.bonusStructures ?? 0);
  const maxNpcs =
    baseLimits.maxNpcs + Math.max(0, bonusLimits?.bonusNpcs ?? 0);
  const nextScale = MAP_SCALE_ORDER[SCALE_RULES[baseLimits.highestScale].order + 1];
  const expandHint = nextScale
    ? ` Upgrade your Town or Capital to increase capacity.`
    : "";

  if (role === "structure" && counts.structures >= maxStructures) {
    return {
      allowed: false,
      message: `${SCALE_RULES[baseLimits.highestScale].label} structure capacity reached (${counts.structures}/${maxStructures}).${expandHint}`,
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
    if (counts.npcs >= maxNpcs) {
      return {
        allowed: false,
        message: `${SCALE_RULES[baseLimits.highestScale].label} NPC capacity reached (${counts.npcs}/${maxNpcs}).${expandHint}`,
      };
    }
  }
  return { allowed: true };
}

const ROLE_WORKPLACE_FAMILIES: ReadonlyArray<{
  rolePattern: RegExp;
  structurePattern: RegExp;
}> = [
  {
    rolePattern: /\b(blacksmith|smith|armorer|farrier|metalworker)\b/i,
    structurePattern: /\b(blacksmith|smithy|forge|foundry|anvil|armory|workshop)\b/i,
  },
  {
    rolePattern: /\b(baker|pastry|cook|chef|miller)\b/i,
    structurePattern: /\b(bakery|oven|mill|windmill|watermill|kitchen|tavern|inn|market|stall)\b/i,
  },
  {
    rolePattern: /\b(farmer|harvester|gardener|herbalist|forager|gatherer|woodcutter|fisher|fisherman)\b/i,
    structurePattern: /\b(farm|orchard|garden|mill|windmill|grove|forest|woods|tree|pond|lake|river|dock|pier|well|pasture|barn|vineyard)\b/i,
  },
  {
    rolePattern: /\b(tavern|innkeeper|bartender|brewer|host|server|barmaid)\b/i,
    structurePattern: /\b(tavern|inn|alehouse|pub|brewery|lodge|feast|tea\s*house)\b/i,
  },
  {
    rolePattern: /\b(guard|watch|watchman|soldier|knight|sentinel|scout|lantern)\b/i,
    structurePattern: /\b(gate|tower|watchtower|wall|barracks|keep|castle|lantern|bridge|square|lane|plaza|harbor|dock)\b/i,
  },
  {
    rolePattern: /\b(merchant|trader|vendor|shopkeeper|peddler|traveler|banker)\b/i,
    structurePattern: /\b(market|stall|bazaar|shop|bank|guild|harbor|port|dock|tavern|inn|trading)\b/i,
  },
  {
    rolePattern: /\b(scribe|scholar|librarian|alchemist|apothecary|mage|wizard|priest|monk|astronomer|healer)\b/i,
    structurePattern: /\b(library|scriptorium|academy|alchemist|apothecary|chapel|church|abbey|temple|shrine|observatory|tower|magical|crystal|portal|garden)\b/i,
  },
  {
    rolePattern: /\b(king|queen|ruler|monarch|sovereign|lord|lady|steward|regent|chancellor|mayor|baron|duke|prince|princess)\b/i,
    structurePattern: /\b(keep|stronghold|hall|castle|palace|manor|citadel|throne|court|main)\b/i,
  },
  {
    rolePattern: /\b(carpenter|mason|builder|tailor|weaver|cobbler|potter|tanner|artisan|craftsman)\b/i,
    structurePattern: /\b(workshop|carpenter|sawmill|mill|tannery|weaver|potter|guild|shop|market|stall|quarry)\b/i,
  },
];

function doesRoleFitStructureFallback(
  npcRole: string,
  structure: EvaluateNpcFitRequest["structures"][number],
): boolean {
  if (!structure.hasWorkYield && !structure.hasWorkerConversion) {
    return false;
  }
  const roleLower = npcRole.trim().toLowerCase();
  const structText = `${structure.label} ${structure.subject} ${structure.summary ?? ""}`.toLowerCase();

  // Explicit Gemini-provided workRoles match first
  if (structure.workRoles && structure.workRoles.length > 0) {
    for (const allowedRole of structure.workRoles) {
      const r = allowedRole.trim().toLowerCase();
      if (!r) continue;
      if (roleLower.includes(r) || r.includes(roleLower)) {
        return true;
      }
      const roleTokens = roleLower.split(/\s+/).filter((t) => t.length >= 3);
      if (roleTokens.some((tok) => r.includes(tok))) {
        return true;
      }
    }
  }

  // Direct overlap between role words and structure name
  const roleWords = roleLower.split(/\s+/).filter((t) => t.length >= 4);
  if (roleWords.some((w) => structText.includes(w))) {
    return true;
  }

  // Check logical occupation -> workplace families
  let matchedAnyFamily = false;
  for (const family of ROLE_WORKPLACE_FAMILIES) {
    if (family.rolePattern.test(roleLower)) {
      matchedAnyFamily = true;
      if (family.structurePattern.test(structText)) {
        return true;
      }
    }
  }
  if (matchedAnyFamily) {
    return false;
  }

  // Unclassified generic villager fits general food/market/workshop workplaces (never pure shelters).
  return !PURE_DWELLING_RE.test(structText);
}

/**
 * Immediate deterministic fallback for common-sense NPC work fit and rest
 * readiness, used right away on topology changes and whenever Gemini is offline.
 */
export function computeFallbackNpcFit(
  request: EvaluateNpcFitRequest,
): EvaluateNpcFitResult {
  const workableStructureIds: string[] = [];
  if (request.canWork) {
    for (const s of request.structures) {
      if (doesRoleFitStructureFallback(request.role, s)) {
        workableStructureIds.push(s.id);
      }
    }
  }
  const workableSet = new Set(workableStructureIds);

  const matchStructureForTarget = (
    target: string,
  ): EvaluateNpcFitRequest["structures"][number] | undefined => {
    const clean = target.trim().toLowerCase();
    if (!clean) return undefined;
    for (const s of request.structures) {
      const l = s.label.trim().toLowerCase();
      const subj = s.subject.trim().toLowerCase();
      if (clean === l || clean === subj || (subj.length >= 3 && clean.includes(subj)) || (clean.length >= 3 && subj.includes(clean))) {
        return s;
      }
    }
    return undefined;
  };

  const stepVerdicts: NpcStepFitVerdict[] = [];
  let hasWorkingStep = false;
  let hasRestStep = false;

  for (const step of request.steps) {
    const isRest =
      step.action === "rest" || /\b(rest|sleep|nap|slumber|relax)\b/i.test(step.summary);
    if (isRest) {
      hasRestStep = true;
    }

    const matched = matchStructureForTarget(step.target);
    const isPassive = PASSIVE_NON_WORK_ACTIONS.has(step.action);
    const fitsWork =
      request.canWork &&
      !isPassive &&
      matched !== undefined &&
      workableSet.has(matched.id);

    if (fitsWork) {
      hasWorkingStep = true;
    }

    let reason: string | undefined;
    if (request.canWork && !isPassive && !fitsWork) {
      if (!matched) {
        reason = `No "${step.target}" drawn on parchment.`;
      } else if (!matched.hasWorkYield && !matched.hasWorkerConversion) {
        reason = `"${matched.label}" provides shelter/rest, not work yields.`;
      } else {
        reason = `${request.role} does not logically work at "${matched.label}".`;
      }
    }

    stepVerdicts.push({
      order: step.order,
      ...(matched !== undefined ? { structureId: matched.id } : {}),
      fitsWork,
      ...(reason !== undefined ? { reason } : {}),
    });
  }

  const canWorkNow = !request.canWork
    ? true
    : workableStructureIds.length > 0 && hasWorkingStep;

  let workIssue: string | undefined;
  if (request.canWork && !canWorkNow) {
    if (workableStructureIds.length === 0) {
      workIssue = `Cannot work: No structure on the map fits ${request.npcName} (${request.role}).`;
    } else {
      workIssue = `Cannot work: ${request.npcName}'s loop has no work step targeting a matching workplace.`;
    }
  }

  const hasRestPlace = request.structures.some(
    (s) => s.supportsRest === true || s.housingSlots > 0,
  );
  const canRestNow = hasRestStep && hasRestPlace;
  let restIssue: string | undefined;
  if (!hasRestStep) {
    restIssue = `Cannot rest: No Rest step in ${request.npcName}'s behavior loop.`;
  } else if (!hasRestPlace) {
    restIssue = `Cannot rest: No shelter, home, or resting place available on the parchment.`;
  }

  return {
    workableStructureIds,
    canWorkNow,
    ...(workIssue !== undefined ? { workIssue } : {}),
    canRestNow,
    ...(restIssue !== undefined ? { restIssue } : {}),
    stepVerdicts,
    model: "fallback",
    evaluatedAt: new Date().toISOString(),
  };
}

/**
 * Deducts an NPC's per-cycle food upkeep from supplies (Food & Supplies).
 * Returns whether the NPC was fed (in Sandbox mode, upkeep always succeeds free).
 */
export function applyNpcFoodUpkeep(
  state: ProgressionState,
  foodUpkeep: number,
): { paid: boolean; consumed: number } {
  const safeUpkeep = Math.max(0, Math.round(foodUpkeep));
  if (safeUpkeep <= 0 || state.sandboxMode) {
    return { paid: true, consumed: 0 };
  }
  if (state.resources.supplies >= safeUpkeep) {
    state.resources.supplies -= safeUpkeep;
    return { paid: true, consumed: safeUpkeep };
  }
  return { paid: false, consumed: 0 };
}

export interface ResolveNpcStepEconomyInput {
  state: ProgressionState;
  action: NpcActionType;
  canWork: boolean;
  grantsWorkYield: boolean;
  isHungry?: boolean;
  fitsWork: boolean;
  structure?: {
    visitYield?: Readonly<ResourceBundle>;
    conversion?: Readonly<StructureConversionSpec>;
  };
}

/**
 * Resolves the economic effect of an NPC completing one behavior step:
 * 1. Resting/waiting/staying at a home/shelter NEVER pays direct work yields.
 * 2. Patron resource conversions (e.g. Tavern: 3 Food -> 9 Coins) can trigger
 *    when ANY NPC visits/rests there as a patron if input resources are available.
 * 3. Worker conversions & direct work yields require a fitted, fed working NPC
 *    performing an active work action at a matching structure.
 */
export function resolveNpcStepEconomy(
  input: ResolveNpcStepEconomyInput,
): ActivityReward {
  const { state, action, canWork, grantsWorkYield, isHungry, fitsWork, structure } =
    input;
  const zero: ActivityReward = {
    resources: { ink: 0, coins: 0, supplies: 0 },
    renown: 0,
    reason: "no_yield",
  };

  if (!structure) {
    return zero;
  }

  const isPassive = PASSIVE_NON_WORK_ACTIONS.has(action);
  const conv = structure.conversion;

  // 1) Check patron conversion (can trigger even on rest/interact or for playful patrons!).
  if (conv && (conv.trigger === "patron" || conv.trigger === "any")) {
    const canRunPatron =
      action === "rest" ||
      action === "interact" ||
      action === "trade" ||
      action === "wait" ||
      (conv.trigger === "any" && fitsWork);
    if (canRunPatron) {
      const inp = clampNonNegativeBundle(conv.input);
      const out = clampNonNegativeBundle(conv.output);
      if (state.sandboxMode || canAfford(state.resources, inp)) {
        if (!state.sandboxMode) {
          state.resources.ink -= inp.ink;
          state.resources.coins -= inp.coins;
          state.resources.supplies -= inp.supplies;
        }
        grantResources(state, out, 2);
        return {
          resources: out,
          consumed: state.sandboxMode ? { ink: 0, coins: 0, supplies: 0 } : inp,
          renown: 2,
          reason: "patron_conversion",
        };
      }
      return { ...zero, reason: "conversion_missing_input" };
    }
  }

  // 2) Passive actions (rest/wait/move_to) NEVER grant direct work yields.
  if (isPassive) {
    return { ...zero, reason: "rest_no_work_yield" };
  }

  // 3) Working actions require a working, fed, logically fitted NPC.
  if (!canWork || !grantsWorkYield) {
    return { ...zero, reason: "non_working" };
  }
  if (isHungry) {
    return { ...zero, reason: "hungry" };
  }
  if (!fitsWork) {
    return { ...zero, reason: "poor_work_fit" };
  }

  // 4) Worker conversion (e.g. Blacksmith: 2 Supplies -> 8 Coins).
  if (conv && (conv.trigger === "worker" || conv.trigger === "any")) {
    const inp = clampNonNegativeBundle(conv.input);
    const out = clampNonNegativeBundle(conv.output);
    if (state.sandboxMode || canAfford(state.resources, inp)) {
      if (!state.sandboxMode) {
        state.resources.ink -= inp.ink;
        state.resources.coins -= inp.coins;
        state.resources.supplies -= inp.supplies;
      }
      grantResources(state, out, 2);
      return {
        resources: out,
        consumed: state.sandboxMode ? { ink: 0, coins: 0, supplies: 0 } : inp,
        renown: 2,
        reason: "worker_conversion",
      };
    }
    return { ...zero, reason: "conversion_missing_input" };
  }

  // 5) Direct work visitYield (e.g. Farm -> +6 Food, Library -> +4 Ink, Market -> +6 Coins).
  const y = clampNonNegativeBundle(structure.visitYield);
  if (y.ink <= 0 && y.coins <= 0 && y.supplies <= 0) {
    return { ...zero, reason: "shelter_zero_yield" };
  }
  grantResources(state, y, 2);
  return {
    resources: y,
    renown: 2,
    reason: action,
  };
}

/**
 * Pure helper computing direct work yield for a single step without mutating state.
 * Resting/waiting, non-working NPCs, and unfitted placements always yield 0.
 */
export function computeNpcStepReward(
  action: NpcActionType,
  structureVisitYield?: Readonly<ResourceBundle>,
  options?: { canWork?: boolean; grantsWorkYield?: boolean; fitsWork?: boolean; isHungry?: boolean },
): ActivityReward {
  if (PASSIVE_NON_WORK_ACTIONS.has(action)) {
    return {
      resources: { ink: 0, coins: 0, supplies: 0 },
      renown: 0,
      reason: "rest_no_work_yield",
    };
  }
  if (options?.canWork === false || options?.grantsWorkYield === false) {
    return {
      resources: { ink: 0, coins: 0, supplies: 0 },
      renown: 0,
      reason: "non_working",
    };
  }
  if (options?.isHungry) {
    return {
      resources: { ink: 0, coins: 0, supplies: 0 },
      renown: 0,
      reason: "hungry",
    };
  }
  if (options?.fitsWork === false || !structureVisitYield) {
    return {
      resources: { ink: 0, coins: 0, supplies: 0 },
      renown: 0,
      reason: "poor_work_fit",
    };
  }
  const y = clampNonNegativeBundle(structureVisitYield);
  if (y.ink <= 0 && y.coins <= 0 && y.supplies <= 0) {
    return {
      resources: { ink: 0, coins: 0, supplies: 0 },
      renown: 0,
      reason: "shelter_zero_yield",
    };
  }
  return {
    resources: y,
    renown: 2,
    reason: action,
  };
}

export function computePlacementReward(
  role: "map" | "structure" | "npc",
  scale: MapScale,
): ActivityReward {
  const scaleBonus = SCALE_RULES[scale].order * 4;
  if (role === "structure") {
    return {
      resources: { ink: 0, coins: 0, supplies: 0 },
      renown: 8 + scaleBonus,
      reason: "structure_placed",
    };
  }
  if (role === "map") {
    return {
      resources: { ink: 0, coins: 0, supplies: 0 },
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
