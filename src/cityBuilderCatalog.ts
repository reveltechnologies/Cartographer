import type {
  CompiledNpcLoop,
  NpcLoopStep,
  RegionCreationCategory,
  StructureAnchors,
  StructureConversionSpec,
  StructureSizeCategory,
} from "./apiTypes";
import { buildFallbackNormalizedStep, type ParchmentLandmark } from "./npcLoopEngine";
import { ALL_PREBUILT_ASSETS, type PrebuiltAssetSpec } from "./prebuiltLibrary";
import {
  clampNonNegativeBundle,
  computeFallbackStructureEconomy,
  defaultStructureAnchors,
  doesStructureConcealInside,
  enforceMainBuildingSpec,
  enforceRulerNpcSpec,
  scaleCostForQuickDemo,
  type FoundingStage,
  type ResourceBundle,
} from "./progressionEngine";
import type { RoadStyleKind } from "./roadNetwork";

export type BuildTabId =
  | "keeps"
  | "housing"
  | "food"
  | "industry"
  | "civic"
  | "roads"
  | "landmarks"
  | "nature"
  | "sea"
  | "npcs";

export interface CityBuilderTab {
  id: BuildTabId;
  label: string;
  iconPath: string;
  placementKind: "structure" | "road" | "npc";
  defaultZone: "town" | "wilderness" | "sea";
}

export const CITY_BUILDER_TABS: ReadonlyArray<CityBuilderTab> = [
  { id: "keeps", label: "Keeps & Halls", iconPath: "./assets/library/icons/cat-royal.svg", placementKind: "structure", defaultZone: "town" },
  { id: "housing", label: "Housing", iconPath: "./assets/library/icons/cat-housing.svg", placementKind: "structure", defaultZone: "town" },
  { id: "food", label: "Food & Farms", iconPath: "./assets/library/icons/cat-food.svg", placementKind: "structure", defaultZone: "town" },
  { id: "industry", label: "Workshops & Trade", iconPath: "./assets/library/icons/cat-workshops.svg", placementKind: "structure", defaultZone: "town" },
  { id: "civic", label: "Defense & Lore", iconPath: "./assets/library/icons/cat-defense.svg", placementKind: "structure", defaultZone: "town" },
  { id: "roads", label: "Roads", iconPath: "./assets/library/icons/cat-roads.svg", placementKind: "road", defaultZone: "town" },
  { id: "landmarks", label: "Props & Bridges", iconPath: "./assets/library/icons/cat-landmarks.svg", placementKind: "structure", defaultZone: "wilderness" },
  { id: "nature", label: "Nature & Terrain", iconPath: "./assets/library/icons/cat-nature.svg", placementKind: "structure", defaultZone: "wilderness" },
  { id: "sea", label: "Ships & Sea", iconPath: "./assets/library/icons/cat-harbor.svg", placementKind: "structure", defaultZone: "sea" },
  { id: "npcs", label: "Townsfolk", iconPath: "./assets/library/icons/cat-npcs.svg", placementKind: "npc", defaultZone: "town" },
];

export const MAX_CONSTRUCTION_LEVEL = 5;
export const MAX_NPC_LEVEL = 4;

export interface CityCatalogItem {
  id: string;
  tab: BuildTabId;
  spec: PrebuiltAssetSpec;
  role: "structure" | "npc";
  cost: ResourceBundle;
  housingSlots: number;
  housingCost: number;
  foodUpkeep: number;
  visitYield: ResourceBundle;
  conversion?: StructureConversionSpec;
  workRoles: string[];
  supportsRest: boolean;
  concealsInside: boolean;
  sizeCategory: StructureSizeCategory;
  recommendedScale: number;
  anchors: StructureAnchors;
  isMainBuilding: boolean;
  isRuler: boolean;
  canWork: boolean;
  grantsWorkYield: boolean;
  creationCategory: RegionCreationCategory;
  roadStyleKind?: RoadStyleKind;
}

const CURATED_TAB_IDS: Readonly<Record<BuildTabId, ReadonlyArray<string>>> = {
  keeps: [
    "keep-wooden-motte",
    "lords-manor",
    "keep-stone-tower",
    "town-hall",
    "nordic-mead-hall",
    "keep-royal-castle",
    "guildhall-grand",
    "keep-grand-citadel",
    "keep-imperial-palace",
  ],
  housing: [
    "peasant-hut",
    "forester-cabin",
    "shepherd-croft",
    "fisherman-shack",
    "timber-cottage",
    "stone-cottage",
    "thatched-longhouse",
    "flower-cottage",
    "merchant-townhouse",
    "row-houses",
    "noble-villa",
    "tenement-hall",
  ],
  food: [
    "wheat-farm",
    "apiary-hives",
    "windmill-timber",
    "bakery",
    "granary",
    "dairy-barn",
    "orchard-house",
    "butcher-shop",
    "cheese-creamery",
    "watermill",
    "windmill-stone",
    "vineyard-press",
  ],
  industry: [
    "market-stall-produce",
    "market-stall-cloth",
    "blacksmith-forge",
    "carpenter-workshop",
    "sawmill",
    "stone-mason",
    "quarry-works",
    "mine-entrance",
    "tannery",
    "tailor-weaver",
    "pottery-kiln",
    "tavern-inn",
    "brewery-alehouse",
    "smeltery-foundry",
    "merchant-warehouse",
    "grand-coaching-inn",
    "grand-market-hall",
    "bank-treasury",
  ],
  civic: [
    "watchtower-wood",
    "palisade-wall",
    "stone-wall-segment",
    "archery-range",
    "stable-knight",
    "village-chapel",
    "alchemist-lab",
    "herbalist-greenhouse",
    "harbor-dockhouse",
    "posthouse-courier",
    "watchtower-stone",
    "town-gatehouse",
    "barracks",
    "armory-smithy",
    "abbey-monastery",
    "scribe-library",
    "hospital-infirmary",
    "lighthouse",
    "shipyard-drydock",
    "wizard-tower",
    "university-college",
    "fortress-bastion",
    "clock-tower-grand",
    "grand-cathedral",
  ],
  roads: [
    "road-swatch-dirt",
    "road-swatch-cobblestone",
    "road-swatch-flagstone",
    "road-swatch-plank",
    "road-swatch-brick",
    "road-swatch-stepping-stones",
    "road-swatch-gravel",
    "road-swatch-royal-carpet",
    "road-swatch-marble",
    "road-swatch-mosaic",
  ],
  landmarks: [
    "well-stone",
    "fountain-tiered",
    "bridge-wooden-plank",
    "bridge-covered",
    "bridge-stone-arch",
    "bridge-drawbridge",
    "statue-knight",
    "obelisk-ancient",
    "stone-circle",
    "gazebo-pavilion",
    "sundial-plaza",
    "shrine-roadside",
    "notice-board",
    "signpost-crossroads",
    "lamppost-iron",
    "campfire-tent",
    "wagon-covered",
  ],
  nature: [
    "tree-oak",
    "tree-pine",
    "tree-pine-cluster",
    "tree-birch",
    "tree-willow",
    "tree-apple",
    "tree-cherry-blossom",
    "tree-autumn-grove",
    "tree-giant-elder",
    "wheat-patch",
    "vegetable-garden",
    "flowers-meadow",
    "pond-lily",
    "river-bend-stream",
    "waterfall-cliff",
    "rolling-hills",
    "mountain-peak",
    "mountain-range",
    "rock-outcrop",
    "herd-sheep",
    "deer-stag",
    "pasture-cow",
  ],
  sea: [
    "ship-rowboat",
    "ship-fishing-cutter",
    "ship-coastal-ferry",
    "ship-cog",
    "ship-longship",
    "ship-caravel",
    "ship-pirate-brig",
    "ship-galleon",
    "sea-compass-rose",
    "sea-buoy-beacon",
    "sea-rocks-shoal",
    "sea-dolphin-pod",
    "sea-whale",
    "sea-serpent",
    "sea-kraken",
  ],
  npcs: [
    "npc-king",
    "npc-queen",
    "npc-cartographer",
    "npc-noble-lord",
    "npc-steward",
    "npc-farmer",
    "npc-baker",
    "npc-miller",
    "npc-shepherd",
    "npc-fisherman",
    "npc-woodcutter",
    "npc-miner",
    "npc-blacksmith",
    "npc-carpenter",
    "npc-stonemason",
    "npc-tailor",
    "npc-potter",
    "npc-brewer",
    "npc-tavernkeeper",
    "npc-merchant",
    "npc-healer",
    "npc-scribe",
    "npc-alchemist",
    "npc-herbalist",
    "npc-monk",
    "npc-scholar",
    "npc-wizard",
    "npc-guard",
    "npc-archer",
    "npc-scout",
    "npc-knight",
    "npc-mounted-knight",
    "npc-bard",
    "npc-jester",
    "npc-villager-woman",
    "npc-villager-man",
    "npc-traveler",
  ],
};

const ASSET_BY_ID = new Map<string, PrebuiltAssetSpec>(
  ALL_PREBUILT_ASSETS.map((a) => [a.id, a]),
);

const STARTER_KEEP_OVERRIDES: Readonly<Record<string, ResourceBundle>> = {
  "keep-wooden-motte": { ink: 14, coins: 20, supplies: 5 },
  "lords-manor": { ink: 18, coins: 24, supplies: 6 },
  "keep-stone-tower": { ink: 22, coins: 30, supplies: 8 },
};

const RULER_NPC_IDS = new Set([
  "npc-king",
  "npc-queen",
  "npc-cartographer",
  "npc-noble-lord",
]);

function buildCatalogItem(tab: BuildTabId, spec: PrebuiltAssetSpec): CityCatalogItem {
  if (spec.group === "npc") {
    const isRuler = Boolean(spec.isRuler);
    const baseCost = isRuler
      ? { ink: 8, coins: 12, supplies: 0 }
      : clampNonNegativeBundle(spec.cost ?? { ink: 8, coins: 15, supplies: 0 });
    return {
      id: spec.id,
      tab,
      spec,
      role: "npc",
      cost: baseCost,
      housingSlots: 0,
      housingCost: spec.housingCost ?? 1,
      foodUpkeep: spec.foodUpkeep ?? (isRuler ? 2 : spec.canWork === false ? 1 : 2),
      visitYield: { ink: 0, coins: 0, supplies: 0 },
      workRoles: [],
      supportsRest: false,
      concealsInside: false,
      sizeCategory: "small",
      recommendedScale: spec.recommendedScale ?? 0.72,
      anchors: {},
      isMainBuilding: false,
      isRuler,
      canWork: spec.canWork ?? true,
      grantsWorkYield: spec.grantsWorkYield ?? (spec.canWork ?? true),
      creationCategory: "creative",
    };
  }

  const fallback = computeFallbackStructureEconomy({
    subject: spec.name,
    scale: spec.scale ?? "town",
    isMainBuilding: Boolean(spec.isMainBuilding),
    role: "structure",
  });
  const isMainBuilding = Boolean(spec.isMainBuilding);
  const baseEval = isMainBuilding
    ? enforceMainBuildingSpec(fallback, spec.name)
    : fallback;

  const starterOverride = STARTER_KEEP_OVERRIDES[spec.id];
  const cost = starterOverride
    ? { ...starterOverride }
    : clampNonNegativeBundle(spec.cost ?? baseEval.cost);

  const housingSlots = isMainBuilding
    ? Math.max(4, spec.housingSlots ?? baseEval.housingSlots)
    : spec.housingSlots ?? baseEval.housingSlots;

  const visitYield = clampNonNegativeBundle(spec.visitYield ?? baseEval.visitYield);
  const concealsInside =
    tab === "sea" || tab === "nature" || tab === "roads"
      ? false
      : spec.concealsInside ?? baseEval.concealsInside;
  const supportsRest =
    tab === "sea" || tab === "nature" || tab === "roads"
      ? false
      : spec.supportsRest ?? baseEval.supportsRest ?? housingSlots > 0;
  const sizeCategory = spec.sizeCategory ?? baseEval.sizeCategory;
  const anchors = defaultStructureAnchors(spec.id, concealsInside, "structure");

  return {
    id: spec.id,
    tab,
    spec,
    role: "structure",
    cost,
    housingSlots,
    housingCost: 0,
    foodUpkeep: 0,
    visitYield,
    ...(baseEval.conversion ? { conversion: baseEval.conversion } : {}),
    workRoles: spec.workRoles ? [...spec.workRoles] : baseEval.workRoles ?? [],
    supportsRest,
    concealsInside,
    sizeCategory,
    recommendedScale: spec.recommendedScale ?? baseEval.recommendedScale ?? 1,
    anchors,
    isMainBuilding,
    isRuler: false,
    canWork: true,
    grantsWorkYield: true,
    creationCategory: spec.category ?? "structure",
    ...(spec.roadStyleKind ? { roadStyleKind: spec.roadStyleKind } : {}),
  };
}

export const CURATED_CITY_ASSETS: ReadonlyArray<CityCatalogItem> = (() => {
  const list: CityCatalogItem[] = [];
  for (const tab of CITY_BUILDER_TABS) {
    const ids = CURATED_TAB_IDS[tab.id];
    for (const id of ids) {
      const spec = ASSET_BY_ID.get(id);
      if (spec) {
        list.push(buildCatalogItem(tab.id, spec));
      }
    }
  }
  return list;
})();

const CITY_CATALOG_BY_ID = new Map<string, CityCatalogItem>(
  CURATED_CITY_ASSETS.map((item) => [item.id, item]),
);

export function getCityCatalogItemById(id: string): CityCatalogItem | undefined {
  return CITY_CATALOG_BY_ID.get(id);
}

export function filterCityCatalogItems(options: {
  tab: BuildTabId;
  query?: string;
  foundingStage?: FoundingStage;
  favoritesOnly?: boolean;
  favoriteIds?: ReadonlySet<string>;
}): CityCatalogItem[] {
  if (options.foundingStage === "need_main_building") {
    return CURATED_CITY_ASSETS.filter(
      (item) => item.tab === "keeps" && item.isMainBuilding,
    );
  }
  if (options.foundingStage === "need_ruler") {
    return CURATED_CITY_ASSETS.filter(
      (item) => item.tab === "npcs" && (item.isRuler || RULER_NPC_IDS.has(item.id)),
    );
  }

  const q = (options.query ?? "").trim().toLowerCase();
  if (options.favoritesOnly) {
    const favs = options.favoriteIds ?? new Set<string>();
    return CURATED_CITY_ASSETS.filter(
      (item) =>
        favs.has(item.id) &&
        (!q ||
          item.spec.name.toLowerCase().includes(q) ||
          item.spec.subcategory.toLowerCase().includes(q) ||
          item.spec.summary.toLowerCase().includes(q)),
    );
  }

  if (q.length > 0) {
    return CURATED_CITY_ASSETS.filter(
      (item) =>
        item.spec.name.toLowerCase().includes(q) ||
        item.spec.subcategory.toLowerCase().includes(q) ||
        item.spec.summary.toLowerCase().includes(q) ||
        (item.spec.npcRole ?? "").toLowerCase().includes(q),
    );
  }

  return CURATED_CITY_ASSETS.filter((item) => item.tab === options.tab);
}

export const STRUCTURE_UPGRADE_CHAINS: ReadonlyArray<ReadonlyArray<string>> = [
  ["peasant-hut", "timber-cottage", "flower-cottage", "merchant-townhouse", "noble-villa"],
  ["forester-cabin", "stone-cottage", "thatched-longhouse", "row-houses", "tenement-hall"],
  ["windmill-timber", "windmill-stone", "watermill"],
  ["wheat-farm", "dairy-barn", "orchard-house", "vineyard-press"],
  ["blacksmith-forge", "smeltery-foundry", "armory-smithy"],
  ["market-stall-produce", "market-stall-cloth", "merchant-warehouse", "grand-market-hall", "bank-treasury"],
  ["tavern-inn", "brewery-alehouse", "grand-coaching-inn"],
  ["watchtower-wood", "watchtower-stone", "town-gatehouse", "fortress-bastion"],
  ["palisade-wall", "stone-wall-segment"],
  ["village-chapel", "abbey-monastery", "grand-cathedral"],
  ["alchemist-lab", "scribe-library", "wizard-tower", "university-college"],
  ["well-stone", "fountain-tiered"],
  ["bridge-wooden-plank", "bridge-covered", "bridge-stone-arch", "bridge-drawbridge"],
  ["ship-rowboat", "ship-fishing-cutter", "ship-cog", "ship-caravel", "ship-galleon"],
  ["keep-wooden-motte", "keep-stone-tower", "keep-royal-castle", "keep-grand-citadel", "keep-imperial-palace"],
];

export const NPC_UPGRADE_CHAINS: ReadonlyArray<ReadonlyArray<string>> = [
  ["npc-guard", "npc-knight", "npc-mounted-knight"],
  ["npc-herbalist", "npc-alchemist", "npc-wizard"],
  ["npc-scribe", "npc-scholar", "npc-cartographer"],
];

function findNextInChain(
  chains: ReadonlyArray<ReadonlyArray<string>>,
  assetId: string | undefined,
): CityCatalogItem | undefined {
  if (!assetId) {
    return undefined;
  }
  for (const chain of chains) {
    const idx = chain.indexOf(assetId);
    if (idx >= 0 && idx + 1 < chain.length) {
      const nextId = chain[idx + 1]!;
      return getCityCatalogItemById(nextId);
    }
  }
  return undefined;
}

export interface StructureUpgradePlan {
  nextTier: number;
  nextAssetSpec?: PrebuiltAssetSpec;
  nextLabel: string;
  nextHousingSlots: number;
  nextVisitYield: ResourceBundle;
  nextConversion?: StructureConversionSpec;
  nextScale: number;
  cost: ResourceBundle;
  summary: string;
}

export function computeStructureUpgradePlan(
  item: {
    assetId?: string;
    label: string;
    tier: number;
    scale: number;
    cost: Readonly<ResourceBundle>;
    housingSlots: number;
    visitYield?: Readonly<ResourceBundle>;
    conversion?: Readonly<StructureConversionSpec>;
    isMainBuilding?: boolean;
  },
  quickDemo = false,
): StructureUpgradePlan | null {
  const currentTier = Math.max(1, Math.round(item.tier));
  if (currentTier >= MAX_CONSTRUCTION_LEVEL) {
    return null;
  }
  const nextTier = currentTier + 1;
  const nextChainItem = findNextInChain(STRUCTURE_UPGRADE_CHAINS, item.assetId);

  const curYield = clampNonNegativeBundle(item.visitYield);
  const nextVisitYield: ResourceBundle = nextChainItem
    ? {
        ink: Math.max(curYield.ink + 1, nextChainItem.visitYield.ink),
        coins: Math.max(curYield.coins + (curYield.coins > 0 ? 2 : 1), nextChainItem.visitYield.coins),
        supplies: Math.max(curYield.supplies + (curYield.supplies > 0 ? 1 : 0), nextChainItem.visitYield.supplies),
      }
    : {
        ink: curYield.ink > 0 ? curYield.ink + 2 : 1,
        coins: curYield.coins > 0 ? curYield.coins + 3 : 2,
        supplies: curYield.supplies > 0 ? curYield.supplies + 2 : 0,
      };

  const nextHousingSlots =
    item.housingSlots > 0
      ? Math.max(
          item.housingSlots + 1,
          nextChainItem ? nextChainItem.housingSlots : item.housingSlots + 2,
        )
      : nextChainItem && nextChainItem.housingSlots > 0
        ? nextChainItem.housingSlots
        : 0;

  let nextConversion: StructureConversionSpec | undefined;
  if (item.conversion) {
    nextConversion = {
      input: { ...item.conversion.input },
      output: {
        ink: item.conversion.output.ink > 0 ? item.conversion.output.ink + 2 : 0,
        coins: item.conversion.output.coins > 0 ? item.conversion.output.coins + 3 : 0,
        supplies: item.conversion.output.supplies > 0 ? item.conversion.output.supplies + 2 : 0,
      },
      trigger: item.conversion.trigger,
      description: item.conversion.description,
    };
  }

  const baseCost: ResourceBundle = {
    ink: Math.max(8, Math.round((item.cost.ink || 10) * (0.65 + currentTier * 0.25))),
    coins: Math.max(12, Math.round((item.cost.coins || 14) * (0.75 + currentTier * 0.28))),
    supplies: Math.max(2, Math.round((item.cost.supplies || 4) * (0.6 + currentTier * 0.2))),
  };
  const cost = quickDemo ? scaleCostForQuickDemo(baseCost) : baseCost;
  const baseLabel = item.label.replace(/\s*\(Lv\.\s*\d+\)$/i, "").trim();
  const nextLabel = nextChainItem
    ? nextChainItem.spec.name
    : `${baseLabel} (Lv. ${nextTier})`;

  const bonuses: string[] = [];
  if (nextHousingSlots > item.housingSlots) {
    bonuses.push(`+${nextHousingSlots - item.housingSlots} Housing`);
  }
  const yieldGain =
    nextVisitYield.ink - curYield.ink + (nextVisitYield.coins - curYield.coins) + (nextVisitYield.supplies - curYield.supplies);
  if (yieldGain > 0) {
    bonuses.push(`+${yieldGain} Yield`);
  }

  return {
    nextTier,
    ...(nextChainItem ? { nextAssetSpec: nextChainItem.spec } : {}),
    nextLabel,
    nextHousingSlots,
    nextVisitYield,
    ...(nextConversion ? { nextConversion } : {}),
    nextScale: Number(Math.min(1.85, item.scale * 1.05).toFixed(3)),
    cost,
    summary: `Upgrade to Lv. ${nextTier}${bonuses.length > 0 ? ` (${bonuses.join(", ")})` : ""}`,
  };
}

export function getNpcRankTitle(tier: number, isRuler = false): string {
  const clamped = Math.max(1, Math.min(MAX_NPC_LEVEL, Math.round(tier)));
  if (isRuler) {
    return ["Sovereign", "High Sovereign", "Grand Monarch", "Imperial Monarch"][clamped - 1] ?? "Sovereign";
  }
  return ["Apprentice", "Journeyman", "Master", "Grandmaster"][clamped - 1] ?? "Apprentice";
}

export function getNpcRankModifiers(tier: number): {
  speedMultiplier: number;
  bonusYield: number;
  upkeepDiscount: number;
} {
  const clamped = Math.max(1, Math.min(MAX_NPC_LEVEL, Math.round(tier)));
  return {
    speedMultiplier: 1 + (clamped - 1) * 0.16,
    bonusYield: clamped - 1,
    upkeepDiscount: clamped >= 4 ? 1 : 0,
  };
}

export interface NpcUpgradePlan {
  nextTier: number;
  rankTitle: string;
  nextAssetSpec?: PrebuiltAssetSpec;
  nextLabel: string;
  nextNpcRole: string;
  nextFoodUpkeep: number;
  speedMultiplier: number;
  bonusYield: number;
  cost: ResourceBundle;
  summary: string;
}

export function computeNpcUpgradePlan(
  item: {
    assetId?: string;
    label: string;
    npcRole?: string;
    tier: number;
    foodUpkeep: number;
    isRuler?: boolean;
  },
  quickDemo = false,
): NpcUpgradePlan | null {
  const currentTier = Math.max(1, Math.round(item.tier));
  if (currentTier >= MAX_NPC_LEVEL) {
    return null;
  }
  const nextTier = currentTier + 1;
  const rankTitle = getNpcRankTitle(nextTier, Boolean(item.isRuler));
  const mods = getNpcRankModifiers(nextTier);
  const nextChainItem = findNextInChain(NPC_UPGRADE_CHAINS, item.assetId);

  const baseCost: ResourceBundle = {
    ink: 4 + currentTier * 3,
    coins: 10 + currentTier * 8,
    supplies: 2 + currentTier * 2,
  };
  const cost = quickDemo ? scaleCostForQuickDemo(baseCost) : baseCost;
  const nextFoodUpkeep = Math.max(1, item.foodUpkeep - (mods.upkeepDiscount > 0 ? 1 : 0));

  return {
    nextTier,
    rankTitle,
    ...(nextChainItem ? { nextAssetSpec: nextChainItem.spec } : {}),
    nextLabel: nextChainItem ? nextChainItem.spec.name : item.label,
    nextNpcRole: nextChainItem?.spec.npcRole ?? item.npcRole ?? "townsfolk",
    nextFoodUpkeep,
    speedMultiplier: mods.speedMultiplier,
    bonusYield: mods.bonusYield,
    cost,
    summary: `Promote to ${rankTitle} (Lv. ${nextTier}: +${Math.round((mods.speedMultiplier - 1) * 100)}% speed, +${mods.bonusYield} yield)`,
  };
}

function matchWorkplaceForRole(
  npcRole: string,
  structures: ReadonlyArray<ParchmentLandmark>,
): ParchmentLandmark | undefined {
  const roleLower = npcRole.toLowerCase();
  for (const s of structures) {
    if (s.workRoles?.some((wr) => roleLower.includes(wr.toLowerCase()) || wr.toLowerCase().includes(roleLower))) {
      return s;
    }
  }
  const keywords = roleLower.split(/\s+/).filter((w) => w.length >= 4);
  for (const s of structures) {
    const text = `${s.label} ${s.subject}`.toLowerCase();
    if (keywords.some((kw) => text.includes(kw))) {
      return s;
    }
  }
  return structures.find((s) => !s.isMainBuilding) ?? structures[0];
}

export function compileLocalNpcLoop(options: {
  npcName: string;
  npcRole: string;
  canWork: boolean;
  grantsWorkYield: boolean;
  isRuler?: boolean;
  customInstruction?: string;
  townStructures: ReadonlyArray<ParchmentLandmark>;
}): CompiledNpcLoop {
  const cleanName = options.npcName.trim() || "Villager";
  const cleanRole = options.npcRole.trim() || "townsfolk";
  const structures = options.townStructures.filter((s) => s.role === "structure");
  const restStructure =
    structures.find((s) => s.supportsRest || (s.housingSlots ?? 0) > 0) ??
    structures[0];
  const restTarget = restStructure?.label || "Main Keep";

  const custom = (options.customInstruction ?? "").trim();
  if (custom.length > 0) {
    const clauses = custom
      .split(/\s*(?:,|;|->|\bthen\b|\band then\b)\s*/i)
      .map((c) => c.trim())
      .filter((c) => c.length > 0)
      .slice(0, 6);
    if (clauses.length > 0) {
      const steps: NpcLoopStep[] = clauses.map((clause, idx) =>
        buildFallbackNormalizedStep({
          npcName: cleanName,
          role: cleanRole,
          stepIndex: idx,
          editText: clause,
          mapContext: structures.map((s) => s.label).join(", "),
        }),
      );
      return {
        npcName: cleanName,
        role: cleanRole,
        summary: `${cleanName} follows: ${custom}`,
        loopMode: "repeat",
        tickScale: "game_minutes",
        canWork: options.canWork,
        grantsWorkYield: options.grantsWorkYield,
        steps,
        reactions: [
          {
            trigger: "Town bell",
            response: `Pause and wave near ${steps[0]?.target ?? restTarget}`,
            priority: "normal",
          },
        ],
        drawingPromptSuggestion: cleanRole,
      };
    }
  }

  if (options.isRuler) {
    const mainTarget = structures.find((s) => s.isMainBuilding)?.label ?? restTarget;
    const baseLoop: CompiledNpcLoop = {
      npcName: cleanName,
      role: cleanRole,
      summary: `${cleanName} governs from ${mainTarget} and inspects the town.`,
      loopMode: "repeat",
      tickScale: "game_minutes",
      canWork: true,
      grantsWorkYield: true,
      steps: [
        {
          id: "step_1",
          order: 1,
          action: "guard",
          target: mainTarget,
          summary: `Hold court at ${mainTarget}`,
          durationTicks: 8,
          entersInterior: true,
        },
        {
          id: "step_2",
          order: 2,
          action: "patrol",
          target: structures[1]?.label ?? mainTarget,
          summary: "Inspect town streets",
          durationTicks: 6,
          entersInterior: false,
        },
        {
          id: "step_3",
          order: 3,
          action: "rest",
          target: mainTarget,
          summary: `Rest inside ${mainTarget}`,
          durationTicks: 6,
          entersInterior: true,
        },
      ],
      reactions: [
        {
          trigger: "New building",
          response: `Inspect and bless ${mainTarget}`,
          priority: "high",
        },
      ],
      drawingPromptSuggestion: cleanRole,
    };
    const enforced = enforceRulerNpcSpec(
      {
        npcName: cleanName,
        role: cleanRole,
        appearance: cleanRole,
        cost: { ink: 8, coins: 12, supplies: 0 },
        housingCost: 1,
        foodUpkeep: 2,
        canWork: true,
        grantsWorkYield: true,
        isRuler: true,
        loop: baseLoop,
      },
      mainTarget,
    );
    return enforced.loop;
  }

  const workStructure = matchWorkplaceForRole(cleanRole, structures);
  const workTarget = workStructure?.label ?? "Town Square";
  const workAction = !options.canWork
    ? "interact"
    : /\b(guard|knight|archer|scout|watch)\b/i.test(cleanRole)
      ? "patrol"
      : /\b(blacksmith|baker|carpenter|mason|tailor|potter|brewer|alchemist|miller)\b/i.test(cleanRole)
        ? "craft"
        : /\b(merchant|tavern|innkeeper|peddler)\b/i.test(cleanRole)
          ? "trade"
          : "gather";

  const steps: NpcLoopStep[] = [
    {
      id: "step_1",
      order: 1,
      action: workAction,
      target: workTarget,
      summary: options.canWork ? `Work at ${workTarget}` : `Entertain near ${workTarget}`,
      durationTicks: 8,
      entersInterior: options.canWork && doesStructureConcealInside(workTarget),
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
  ];

  return {
    npcName: cleanName,
    role: cleanRole,
    summary: `${cleanName} (${cleanRole}) tends ${workTarget} and rests at ${restTarget}.`,
    loopMode: "repeat",
    tickScale: "game_minutes",
    canWork: options.canWork,
    grantsWorkYield: options.grantsWorkYield,
    steps,
    reactions: [
      {
        trigger: "Neighbor nearby",
        response: `Greet townsfolk near ${workTarget}`,
        priority: "normal",
      },
    ],
    drawingPromptSuggestion: cleanRole,
  };
}
