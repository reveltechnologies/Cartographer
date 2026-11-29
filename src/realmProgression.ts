import type { MapScale } from "./inkStyle";
import type { LevelBoundary } from "./mapCamera";
import type { ResourceBundle } from "./progressionEngine";
import type { RoadPoint } from "./roadNetwork";

export type TownSizeTier = 0 | 1 | 2;
export type CapitalUpgradeTier = 0 | 1 | 2 | 3;
export type MapZoomTier = "detail" | "overview" | "world";

export type WorldMapStage =
  | "town_0"
  | "town_1"
  | "town_2"
  | "wilderness_5x"
  | "continents"
  | "folded_parchment"
  | "wooden_table";

export type ParchmentSurfaceMode = "normal" | "folded" | "wooden_table";

export interface WorldRect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  height: number;
}

export interface TownRecord {
  id: string;
  name: string;
  centerX: number;
  centerY: number;
  /** 0 = initial Level-1 town, 1 = after cheap upgrade 1, 2 = max Level-2 town. */
  sizeTier: TownSizeTier;
  isCapital: boolean;
  /** Only tracked on the Main Town / Capital (0..3 before Continent Charter 4th upgrade). */
  capitalTier: CapitalUpgradeTier;
  continentId?: string;
  createdAt: number;
}

export interface ContinentRecord {
  id: string;
  name: string;
  /** Closed smoothed polygon in normalized world coordinates (last point === first point). */
  points: RoadPoint[];
  centroid: { x: number; y: number };
  bounds: WorldRect;
  createdAt: number;
}

export interface RealmUpgradeAction {
  kind:
    | "town_size"
    | "wilderness_5x"
    | "capital_tier"
    | "unlock_continents"
    | "folded_parchment"
    | "wooden_table";
  label: string;
  shortLabel: string;
  description: string;
  cost: ResourceBundle;
  targetTownId?: string;
  requiresContinent?: boolean;
  blockedReason?: string;
}

export interface NewTownPlacementCheck {
  valid: boolean;
  reason?: string;
  conflictingTownId?: string;
  conflictingTownName?: string;
  candidateBaseBounds: WorldRect;
  candidateMaxBounds: WorldRect;
}

export interface ContinentLoopValidation {
  valid: boolean;
  reason?: string;
  points: RoadPoint[];
  centroid: { x: number; y: number };
  bounds: WorldRect;
  area: number;
}

export interface WildernessNatureCheck {
  allowed: boolean;
  warning?: string;
}

export interface RealmProgressionState {
  worldStage: WorldMapStage;
  towns: TownRecord[];
  continents: ContinentRecord[];
  activeContinentId: string | null;
}

/** Zoom threshold below which towns switch to overview LOD (hide NPCs, clear borders, whole-town click). */
export const TOWN_OVERVIEW_ZOOM_THRESHOLD = 0.62;

/** Zoom threshold below which the map enters World-Map / Continent scale mode (once Continents are unlocked). */
export const WORLD_MAP_ZOOM_THRESHOLD = 0.18;

/** Minimum clearance gap (in normalized world units) between two towns' max level-2 footprints. */
export const TOWN_CLEARANCE_GAP = 0.06;

/** Base Level-1 town dimensions plus two cheap town size upgrades (Tier 0 -> Tier 1 -> Tier 2 max). */
export const TOWN_TIER_DIMENSIONS: Readonly<
  Record<TownSizeTier, { width: number; height: number; label: string }>
> = {
  0: { width: 0.92, height: 0.86, label: "Level 1 Town" },
  1: { width: 1.18, height: 1.1, label: "Level 2 Town" },
  2: { width: 1.46, height: 1.36, label: "Max Town" },
};

/** Two low-cost town size upgrades available independently on every town. */
export const TOWN_SIZE_UPGRADE_COSTS: Readonly<Record<1 | 2, ResourceBundle>> = {
  1: { ink: 12, coins: 18, supplies: 6 },
  2: { ink: 18, coins: 28, supplies: 10 },
};

/** Cost to found a new Level-1 town in the wilderness. */
export const FOUND_TOWN_COST: Readonly<ResourceBundle> = {
  ink: 25,
  coins: 40,
  supplies: 15,
};

/** Higher-cost milestone upgrade after both town size upgrades: expands playable map 5x and opens wilderness. */
export const WILDERNESS_5X_UPGRADE_COST: Readonly<ResourceBundle> = {
  ink: 45,
  coins: 75,
  supplies: 30,
};

/** Three higher-cost late-game upgrades on the Main Town / Capital. */
export const CAPITAL_UPGRADE_TIERS: Readonly<
  Record<
    1 | 2 | 3,
    { label: string; description: string; cost: ResourceBundle; bonusStructures: number; bonusNpcs: number }
  >
> = {
  1: {
    label: "Capital Upgrade I · Royal Charter",
    description: "Strengthens the Capital's royal treasury, passive tribute, and realm capacity.",
    cost: { ink: 70, coins: 120, supplies: 45 },
    bonusStructures: 8,
    bonusNpcs: 6,
  },
  2: {
    label: "Capital Upgrade II · Grand Citadel",
    description: "Elevates the Capital into a Grand Citadel with richer tributes and guild quarters.",
    cost: { ink: 110, coins: 190, supplies: 75 },
    bonusStructures: 12,
    bonusNpcs: 8,
  },
  3: {
    label: "Capital Upgrade III · Imperial Seat",
    description: "Crowns the Capital as an Imperial Seat, preparing cartographers to chart continents.",
    cost: { ink: 160, coins: 280, supplies: 110 },
    bonusStructures: 16,
    bonusNpcs: 10,
  },
};

/** 4th Capital upgrade: unlocks closed-loop continent charting. */
export const UNLOCK_CONTINENTS_COST: Readonly<ResourceBundle> = {
  ink: 220,
  coins: 380,
  supplies: 150,
};

/** Cost to chart a new closed-loop continent. */
export const CHART_CONTINENT_COST: Readonly<ResourceBundle> = {
  ink: 35,
  coins: 55,
  supplies: 20,
};

/** Post-continent upgrade revealing folded parchment edges on a grand atlas sheet. */
export const FOLDED_PARCHMENT_UPGRADE_COST: Readonly<ResourceBundle> = {
  ink: 300,
  coins: 520,
  supplies: 210,
};

/** Final upgrade maxing out map size and displaying the parchment resting on a wooden table. */
export const WOODEN_TABLE_UPGRADE_COST: Readonly<ResourceBundle> = {
  ink: 420,
  coins: 750,
  supplies: 300,
};

/** Streamlined ~2-minute Quick Demo costs (3 total world upgrades: Wilderness -> Continents -> Wooden Table). */
export const QUICK_DEMO_TOWN_SIZE_COST: Readonly<ResourceBundle> = {
  ink: 6,
  coins: 8,
  supplies: 3,
};

export const QUICK_DEMO_FOUND_TOWN_COST: Readonly<ResourceBundle> = {
  ink: 8,
  coins: 12,
  supplies: 4,
};

export const QUICK_DEMO_WILDERNESS_UPGRADE_COST: Readonly<ResourceBundle> = {
  ink: 15,
  coins: 20,
  supplies: 8,
};

export const QUICK_DEMO_UNLOCK_CONTINENTS_COST: Readonly<ResourceBundle> = {
  ink: 25,
  coins: 35,
  supplies: 15,
};

export const QUICK_DEMO_CHART_CONTINENT_COST: Readonly<ResourceBundle> = {
  ink: 10,
  coins: 15,
  supplies: 5,
};

export const QUICK_DEMO_WOODEN_TABLE_UPGRADE_COST: Readonly<ResourceBundle> = {
  ink: 35,
  coins: 50,
  supplies: 20,
};

export const WORLD_STAGE_ORDER: ReadonlyArray<WorldMapStage> = [
  "town_0",
  "town_1",
  "town_2",
  "wilderness_5x",
  "continents",
  "folded_parchment",
  "wooden_table",
];

const DEFAULT_NEW_TOWN_NAMES: ReadonlyArray<string> = [
  "Eastbrook",
  "Oakhold",
  "Riverwatch",
  "Millford",
  "Briarvale",
  "Stonebridge",
  "Highmoor",
  "Ashwick",
  "Alderglen",
  "Ravenhurst",
  "Thornfield",
  "Goldcrest",
];

const DEFAULT_CONTINENT_NAMES: ReadonlyArray<string> = [
  "Valoria",
  "Aurelia",
  "Eldermere",
  "Northreach",
  "Solis Isle",
  "Highmark",
  "Cindercoast",
  "Verdant Reach",
];

function makeCenteredWorldBoundary(
  scale: MapScale,
  width: number,
  height: number,
): LevelBoundary {
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  return {
    scale,
    minX: Number((0.5 - halfW).toFixed(4)),
    maxX: Number((0.5 + halfW).toFixed(4)),
    minY: Number((0.5 - halfH).toFixed(4)),
    maxY: Number((0.5 + halfH).toFixed(4)),
    width: Number(width.toFixed(4)),
    height: Number(height.toFixed(4)),
  };
}

/**
 * Exact playable world boundaries for each progression stage.
 * Notice `wilderness_5x` is an exact 5x linear expansion of `town_0` (0.92 * 5 = 4.60, 0.86 * 5 = 4.30).
 */
export const WORLD_STAGE_BOUNDARIES: Readonly<Record<WorldMapStage, LevelBoundary>> = {
  town_0: makeCenteredWorldBoundary("town", 0.92, 0.86),
  town_1: makeCenteredWorldBoundary("town", 1.18, 1.1),
  town_2: makeCenteredWorldBoundary("city", 1.46, 1.36),
  wilderness_5x: makeCenteredWorldBoundary("region", 4.6, 4.3),
  continents: makeCenteredWorldBoundary("continent", 6.4, 5.9),
  folded_parchment: makeCenteredWorldBoundary("continent", 8.2, 7.5),
  wooden_table: makeCenteredWorldBoundary("continent", 10.2, 9.2),
};

export function getWorldStageBoundary(stage: WorldMapStage): LevelBoundary {
  return WORLD_STAGE_BOUNDARIES[stage];
}

export function getMapScaleForWorldStage(stage: WorldMapStage): MapScale {
  return WORLD_STAGE_BOUNDARIES[stage].scale;
}

export function getParchmentSurfaceMode(stage: WorldMapStage): ParchmentSurfaceMode {
  if (stage === "wooden_table") {
    return "wooden_table";
  }
  if (stage === "folded_parchment") {
    return "folded";
  }
  return "normal";
}

export function isWildernessUnlocked(stage: WorldMapStage): boolean {
  return (
    stage === "wilderness_5x" ||
    stage === "continents" ||
    stage === "folded_parchment" ||
    stage === "wooden_table"
  );
}

export function areContinentsUnlocked(stage: WorldMapStage): boolean {
  return (
    stage === "continents" ||
    stage === "folded_parchment" ||
    stage === "wooden_table"
  );
}

export function isWorldSizeMaxed(stage: WorldMapStage): boolean {
  return stage === "wooden_table";
}

export function getWorldStageLabel(stage: WorldMapStage): string {
  switch (stage) {
    case "town_0":
      return "Town · Tier I";
    case "town_1":
      return "Town · Tier II";
    case "town_2":
      return "Max Town";
    case "wilderness_5x":
      return "Wilderness Realm (5×)";
    case "continents":
      return "Continental Chart";
    case "folded_parchment":
      return "Grand Atlas Chart";
    case "wooden_table":
      return "Master's Oak Table (Max)";
  }
}

export const DEFAULT_CAPITAL_TOWN_NAME = "Aldervale";

export function createInitialRealmState(): RealmProgressionState {
  return {
    worldStage: "town_0",
    towns: [
      {
        id: "town-capital",
        name: DEFAULT_CAPITAL_TOWN_NAME,
        centerX: 0.5,
        centerY: 0.5,
        sizeTier: 0,
        isCapital: true,
        capitalTier: 0,
        createdAt: 0,
      },
    ],
    continents: [],
    activeContinentId: null,
  };
}

/** Sandbox mode opens with the entire oak-table atlas and max capital already unlocked. */
export function createSandboxRealmState(): RealmProgressionState {
  return {
    worldStage: "wooden_table",
    towns: [
      {
        id: "town-capital",
        name: DEFAULT_CAPITAL_TOWN_NAME,
        centerX: 0.5,
        centerY: 0.5,
        sizeTier: 2,
        isCapital: true,
        capitalTier: 3,
        createdAt: 0,
      },
    ],
    continents: [],
    activeContinentId: null,
  };
}

export function getCapitalTown(state: Readonly<RealmProgressionState>): TownRecord {
  return state.towns.find((t) => t.isCapital) ?? state.towns[0]!;
}

export function getTownBounds(
  town: Pick<TownRecord, "centerX" | "centerY" | "sizeTier">,
  overrideTier?: TownSizeTier,
): WorldRect {
  const tier = overrideTier ?? town.sizeTier;
  const dims = TOWN_TIER_DIMENSIONS[tier];
  const halfW = dims.width * 0.5;
  const halfH = dims.height * 0.5;
  return {
    minX: Number((town.centerX - halfW).toFixed(4)),
    maxX: Number((town.centerX + halfW).toFixed(4)),
    minY: Number((town.centerY - halfH).toFixed(4)),
    maxY: Number((town.centerY + halfH).toFixed(4)),
    width: dims.width,
    height: dims.height,
  };
}

export function isPointInsideRect(
  x: number,
  y: number,
  rect: Readonly<WorldRect>,
  inset = 0,
): boolean {
  return (
    x >= rect.minX + inset &&
    x <= rect.maxX - inset &&
    y >= rect.minY + inset &&
    y <= rect.maxY - inset
  );
}

export function findTownContainingPoint(
  x: number,
  y: number,
  towns: ReadonlyArray<TownRecord>,
): TownRecord | undefined {
  for (let i = towns.length - 1; i >= 0; i -= 1) {
    const town = towns[i]!;
    if (isPointInsideRect(x, y, getTownBounds(town))) {
      return town;
    }
  }
  return undefined;
}

/**
 * Resolves which town's housing should be displayed in the player HUD based on
 * camera zoom and position:
 * - At Regional (`overview`) or World/Continent (`world`) zoom: returns `undefined` (hide Housing completely).
 * - At Town (`detail`) zoom: returns the specific town the camera is viewing (or `undefined` when over open wilderness).
 */
export function getActiveFocusedTownForCamera(
  cameraCenterX: number,
  cameraCenterY: number,
  zoom: number,
  state: Readonly<RealmProgressionState>,
): TownRecord | undefined {
  if (getMapZoomTier(zoom, state.worldStage) !== "detail") {
    return undefined;
  }
  const direct = findTownContainingPoint(cameraCenterX, cameraCenterY, state.towns);
  if (direct) {
    return direct;
  }
  if (!isWildernessUnlocked(state.worldStage) && state.towns.length === 1) {
    return state.towns[0];
  }
  return undefined;
}

/**
 * Resolves which town should receive a Remembered Building, NPC creation frame,
 * or Ink Pen focus given the player's current camera / target camera view.
 * Never silently falls back to the Capital Town when zoomed into another town.
 */
export function resolveFocusedTownForPlacement(
  cameraCenterX: number,
  cameraCenterY: number,
  zoom: number,
  state: Readonly<RealmProgressionState>,
  selectedTownId?: string | null,
): TownRecord | undefined {
  if (selectedTownId) {
    const selected = state.towns.find((t) => t.id === selectedTownId);
    if (selected) {
      return selected;
    }
  }
  const direct = findTownContainingPoint(cameraCenterX, cameraCenterY, state.towns);
  if (direct) {
    return direct;
  }
  if (getMapZoomTier(zoom, state.worldStage) === "detail" && state.towns.length > 0) {
    const halfViewW = 0.5 / Math.max(0.05, zoom);
    const halfViewH = 0.5 / Math.max(0.05, zoom);
    const viewMinX = cameraCenterX - halfViewW;
    const viewMaxX = cameraCenterX + halfViewW;
    const viewMinY = cameraCenterY - halfViewH;
    const viewMaxY = cameraCenterY + halfViewH;

    let bestTown: TownRecord | undefined;
    let bestDistSq = Number.POSITIVE_INFINITY;
    for (const town of state.towns) {
      const b = getTownBounds(town);
      const intersectsView =
        b.maxX >= viewMinX && b.minX <= viewMaxX && b.maxY >= viewMinY && b.minY <= viewMaxY;
      if (!intersectsView) {
        continue;
      }
      const dx = town.centerX - cameraCenterX;
      const dy = town.centerY - cameraCenterY;
      const dSq = dx * dx + dy * dy;
      if (dSq < bestDistSq) {
        bestDistSq = dSq;
        bestTown = town;
      }
    }
    if (bestTown) {
      return bestTown;
    }
  }
  if (!isWildernessUnlocked(state.worldStage) && state.towns.length === 1) {
    return state.towns[0];
  }
  return undefined;
}

/**
 * Finds the nearest town to a world coordinate (used so NPCs near a non-capital
 * town border stay anchored to that town instead of snapping to the Capital).
 */
export function findNearestTownToPoint(
  x: number,
  y: number,
  towns: ReadonlyArray<TownRecord>,
): TownRecord | undefined {
  let best: TownRecord | undefined;
  let bestDistSq = Number.POSITIVE_INFINITY;
  for (const town of towns) {
    const dx = town.centerX - x;
    const dy = town.centerY - y;
    const dSq = dx * dx + dy * dy;
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      best = town;
    }
  }
  return best;
}

/**
 * Returns true when a placed structure should expose an NPC creation button:
 * in any town that does NOT have a Main Building (such as newly founded towns),
 * every building providing housing (`housingSlots > 0`) exposes NPC creation.
 */
export function shouldShowHousingRecruitButton(
  structure: {
    role: string;
    isMainBuilding?: boolean;
    housingSlots: number;
  },
  ownerTown: Readonly<TownRecord> | undefined,
  townItems: ReadonlyArray<{
    role: string;
    isMainBuilding?: boolean;
  }>,
): boolean {
  if (!ownerTown || structure.role !== "structure" || structure.housingSlots <= 0) {
    return false;
  }
  const hasMainBuilding = townItems.some(
    (item) => item.role === "structure" && Boolean(item.isMainBuilding),
  );
  return !hasMainBuilding;
}

/**
 * Picks a clean open placement coordinate for a Remembered Building or NPC
 * anchored inside the currently focused town (or around the current camera center
 * in wilderness), instead of hardcoding the Capital Town's `(0.5, 0.5)`.
 */
export function pickFocusedCatalogCenter(input: {
  focusedTown?: Readonly<TownRecord>;
  cameraCenterX: number;
  cameraCenterY: number;
  zoom: number;
  boundary: Readonly<WorldRect>;
  catalogOpen: boolean;
  existingSameRoleCount: number;
  occupiedPoints?: ReadonlyArray<{ x: number; y: number }>;
}): { centerX: number; centerY: number } {
  const {
    focusedTown,
    cameraCenterX,
    cameraCenterY,
    zoom,
    boundary,
    catalogOpen,
    existingSameRoleCount,
    occupiedPoints = [],
  } = input;

  const anchorRect: WorldRect = focusedTown
    ? getTownBounds(focusedTown)
    : boundary;
  const insetX = Math.min(anchorRect.width * 0.14, 0.12);
  const insetY = Math.min(anchorRect.height * 0.14, 0.12);
  const minX = anchorRect.minX + insetX;
  const maxX = Math.max(minX, anchorRect.maxX - insetX);
  const minY = anchorRect.minY + insetY;
  const maxY = Math.max(minY, anchorRect.maxY - insetY);

  const clampX = (v: number): number => Math.min(maxX, Math.max(minX, v));
  const clampY = (v: number): number => Math.min(maxY, Math.max(minY, v));

  // Shift slightly left of viewport center when the right-hand catalog folio is open.
  const folioShiftX = catalogOpen ? -0.1 / Math.max(0.45, zoom) : 0;
  const baseX = clampX(
    (focusedTown &&
    isPointInsideRect(cameraCenterX, cameraCenterY, anchorRect)
      ? cameraCenterX
      : focusedTown
        ? focusedTown.centerX
        : cameraCenterX) + folioShiftX,
  );
  const baseY = clampY(
    focusedTown && isPointInsideRect(cameraCenterX, cameraCenterY, anchorRect)
      ? cameraCenterY
      : focusedTown
        ? focusedTown.centerY
        : cameraCenterY,
  );

  const stepX = focusedTown
    ? Math.min(0.22, anchorRect.width * 0.24)
    : Math.min(0.24, 0.18 / Math.max(0.2, zoom));
  const stepY = focusedTown
    ? Math.min(0.2, anchorRect.height * 0.22)
    : Math.min(0.22, 0.16 / Math.max(0.2, zoom));

  const offsets: ReadonlyArray<{ dx: number; dy: number }> = [
    { dx: 0, dy: 0 },
    { dx: -stepX, dy: 0 },
    { dx: stepX * 0.85, dy: -stepY * 0.75 },
    { dx: -stepX * 0.75, dy: stepY * 0.8 },
    { dx: stepX * 0.85, dy: stepY * 0.75 },
    { dx: -stepX * 0.9, dy: -stepY * 0.85 },
    { dx: 0, dy: -stepY },
    { dx: 0, dy: stepY },
  ];

  const minClearSq = 0.13 * 0.13;
  const rotatedStart = existingSameRoleCount % offsets.length;
  for (let i = 0; i < offsets.length; i += 1) {
    const off = offsets[(rotatedStart + i) % offsets.length]!;
    const cx = clampX(baseX + off.dx);
    const cy = clampY(baseY + off.dy);
    const crowded = occupiedPoints.some((pt) => {
      const dx = pt.x - cx;
      const dy = pt.y - cy;
      return dx * dx + dy * dy < minClearSq;
    });
    if (!crowded) {
      return { centerX: cx, centerY: cy };
    }
  }

  return { centerX: baseX, centerY: baseY };
}

export interface TownHousingStats {
  structures: number;
  npcs: number;
  housingUsed: number;
  housingCapacity: number;
}

export function computeTownHousingStats(
  town: Readonly<TownRecord>,
  items: ReadonlyArray<{
    role: string;
    centerX: number;
    centerY: number;
    housingSlots: number;
    housingCost: number;
  }>,
): TownHousingStats {
  const b = getTownBounds(town);
  let structures = 0;
  let npcs = 0;
  let housingUsed = 0;
  let housingCapacity = 0;
  for (const item of items) {
    if (!isPointInsideRect(item.centerX, item.centerY, b)) {
      continue;
    }
    if (item.role === "structure") {
      structures += 1;
      housingCapacity += Math.max(0, item.housingSlots);
    } else if (item.role === "npc") {
      npcs += 1;
      housingUsed += Math.max(1, item.housingCost);
    }
  }
  return { structures, npcs, housingUsed, housingCapacity };
}

export function isPointInWilderness(
  x: number,
  y: number,
  state: Readonly<RealmProgressionState>,
): boolean {
  if (!isWildernessUnlocked(state.worldStage)) {
    return false;
  }
  return findTownContainingPoint(x, y, state.towns) === undefined;
}

export function isRectFullyInsideAnyTown(
  rect: Readonly<WorldRect>,
  towns: ReadonlyArray<TownRecord>,
): TownRecord | undefined {
  for (const town of towns) {
    const b = getTownBounds(town);
    if (
      rect.minX >= b.minX - 0.004 &&
      rect.maxX <= b.maxX + 0.004 &&
      rect.minY >= b.minY - 0.004 &&
      rect.maxY <= b.maxY + 0.004
    ) {
      return town;
    }
  }
  return undefined;
}

export function isTownOverviewLod(
  zoom: number,
  worldStage: WorldMapStage,
): boolean {
  if (!Number.isFinite(zoom)) {
    return false;
  }
  // Activate whole-town overview LOD whenever zoomed out past threshold.
  // Before wilderness unlocks, zooming below threshold is only reachable on larger bounds,
  // so this smoothly engages as soon as the player pulls back to overview zoom.
  return zoom < TOWN_OVERVIEW_ZOOM_THRESHOLD && (isWildernessUnlocked(worldStage) || zoom < 0.56);
}

/**
 * Classifies the camera's active working scale tier so each zoom threshold
 * behaves as its own native canvas:
 * - `"detail"` (Town view): village structures, local roads, NPCs.
 * - `"overview"` (Regional view): wilderness nature, regional highways, founding towns.
 * - `"world"` (Continent / World-Map view): continents, grand mountain ranges/forests/sea features, founding towns.
 */
export function getMapZoomTier(
  zoom: number,
  worldStage: WorldMapStage,
): MapZoomTier {
  if (!isTownOverviewLod(zoom, worldStage)) {
    return "detail";
  }
  if (areContinentsUnlocked(worldStage) && zoom < WORLD_MAP_ZOOM_THRESHOLD) {
    return "world";
  }
  return "overview";
}

/**
 * Resolves the effective map scale to send to Gemini & F13 for a drawing made
 * at the player's current zoom tier — treating zoomed-out views like a fresh
 * Regional or Continent canvas instead of raw town pixels.
 */
export function getEffectivePaintScale(
  zoomTier: MapZoomTier,
  activeScale: MapScale,
): MapScale {
  if (zoomTier === "world") {
    return "continent";
  }
  if (zoomTier === "overview") {
    return "region";
  }
  return activeScale;
}

/**
 * Computes a region's area ratio relative to the *visible viewport* at `zoom`
 * so dragging a comfortable box at Regional or Continent zoom produces the same
 * clean area ratio (0.01..0.85) as dragging in a fresh Town canvas.
 */
export function computeViewportNormalizedAreaRatio(
  worldWidthPx: number,
  worldHeightPx: number,
  stageWidth: number,
  stageHeight: number,
  zoom: number,
): number {
  const safeW = Math.max(1, stageWidth);
  const safeH = Math.max(1, stageHeight);
  const safeZoom = Math.max(0.05, zoom);
  const screenW = worldWidthPx * safeZoom;
  const screenH = worldHeightPx * safeZoom;
  const raw = (screenW * screenH) / (safeW * safeH);
  return Number(Math.min(0.85, Math.max(0.005, raw)).toFixed(4));
}

export function isPointInOpenSea(
  x: number,
  y: number,
  state: Readonly<RealmProgressionState>,
): boolean {
  if (state.continents.length === 0) {
    return false;
  }
  if (findTownContainingPoint(x, y, state.towns) !== undefined) {
    return false;
  }
  return findContinentAtPoint(x, y, state.continents) === undefined;
}

export function getVisiblePenModesForZoomTier(
  zoomTier: MapZoomTier,
  worldStage: WorldMapStage,
): ReadonlyArray<"structure" | "road" | "nature" | "landmark" | "town" | "continent"> {
  // Strictly never show locked Town or Continent pen modes before they are unlocked!
  const canTown = isWildernessUnlocked(worldStage);
  const canContinent = areContinentsUnlocked(worldStage);

  if (zoomTier === "world") {
    return [
      ...(canContinent ? (["continent"] as const) : []),
      "nature",
      "landmark",
      ...(canTown ? (["town"] as const) : []),
    ];
  }
  if (zoomTier === "overview") {
    return [
      "nature",
      "road",
      ...(canTown ? (["town"] as const) : []),
    ];
  }
  // Detail / Town zoom: strictly town-scale tools (zoom out to Regional/World zoom for Founding Towns or Continents)
  return ["structure", "road", "nature", "landmark"];
}

export function checkPenModeForZoomTier(
  penMode: "structure" | "road" | "nature" | "landmark" | "town" | "continent",
  zoomTier: MapZoomTier,
  worldStage: WorldMapStage,
): { allowed: boolean; reason?: string } {
  if (penMode === "town" && !isWildernessUnlocked(worldStage)) {
    return {
      allowed: false,
      reason: "Expand to 5x Wilderness at your Capital before founding new towns.",
    };
  }
  if (penMode === "continent" && !areContinentsUnlocked(worldStage)) {
    return {
      allowed: false,
      reason: "Complete the 4th Capital upgrade (Continent Charter) to chart continents.",
    };
  }
  // Single source of truth: a pen mode is strictly allowed ONLY in zoom tiers where it is offered!
  const allowedModes = getVisiblePenModesForZoomTier(zoomTier, worldStage);
  if (allowedModes.includes(penMode)) {
    return { allowed: true };
  }
  if (zoomTier === "detail") {
    if (penMode === "continent") {
      return {
        allowed: false,
        reason: "Zoom out to World-Map scale to chart continents.",
      };
    }
    if (penMode === "town") {
      return {
        allowed: false,
        reason: "Zoom out to Regional or World-Map scale to found a new town.",
      };
    }
  }
  if (zoomTier === "overview") {
    if (penMode === "structure" || penMode === "landmark") {
      return {
        allowed: false,
        reason:
          "You're at Regional zoom — zoom into a town to build structures or landmarks, or paint Nature, Roads, or found a new Town here.",
      };
    }
    if (penMode === "continent") {
      return {
        allowed: false,
        reason: "Zoom out to World-Map scale to chart continents.",
      };
    }
  }
  if (penMode === "structure") {
    return {
      allowed: false,
      reason:
        "You're at World-Map zoom — zoom into a town to build houses & shops, or paint Continents, Great Natural Features, World Landmarks, or new Towns here.",
    };
  }
  if (penMode === "road") {
    return {
      allowed: false,
      reason:
        "Local roads are hidden at World-Map zoom — zoom into Regional or Town view to lay roads.",
    };
  }
  return {
    allowed: false,
    reason: "This pen mode is not available at the current zoom level.",
  };
}

/**
 * Computes spacing/overlap checks for founding a new Level-1 town as if BOTH
 * every existing town AND the candidate new town are already upgraded to
 * max level-2 size (`sizeTier = 2`), plus a clean clearance buffer.
 */
export interface MoveValidationResult {
  valid: boolean;
  reason?: string;
}

/**
 * Validates moving an existing town to `(nextCenterX, nextCenterY)`:
 * - Must keep its full max level-2 footprint inside `playableBoundary`.
 * - Must keep max level-2 clearance from all other towns.
 * - Cannot leave its owning continent (even at max level-2 size).
 */
export function validateTownMovePlacement(
  town: Readonly<TownRecord>,
  nextCenterX: number,
  nextCenterY: number,
  allTowns: ReadonlyArray<TownRecord>,
  playableBoundary: Readonly<LevelBoundary>,
  continents: ReadonlyArray<ContinentRecord> = [],
  clearanceGap = TOWN_CLEARANCE_GAP,
): MoveValidationResult {
  const candidateMaxBounds = getTownBounds(
    { centerX: nextCenterX, centerY: nextCenterY, sizeTier: 2 },
    2,
  );

  const borderInset = 0.015;
  if (
    candidateMaxBounds.minX < playableBoundary.minX + borderInset ||
    candidateMaxBounds.maxX > playableBoundary.maxX - borderInset ||
    candidateMaxBounds.minY < playableBoundary.minY + borderInset ||
    candidateMaxBounds.maxY > playableBoundary.maxY - borderInset
  ) {
    return {
      valid: false,
      reason: "Town cannot move past the playable map edge.",
    };
  }

  // Strictly keep a town inside its owning continent!
  if (continents.length > 0) {
    const ownerContinent =
      (town.continentId
        ? continents.find((c) => c.id === town.continentId)
        : undefined) ??
      findContinentAtPoint(town.centerX, town.centerY, continents);
    if (ownerContinent) {
      if (!isRectInsideContinent(candidateMaxBounds, ownerContinent)) {
        return {
          valid: false,
          reason: `${town.name} cannot leave ${ownerContinent.name} — keep its full borders inside the continent.`,
        };
      }
    } else {
      // Unattached town (e.g. Capital after its continent was deleted) cannot slice across any continent coastline.
      for (const cont of continents) {
        if (
          rectsOverlapWithPad(candidateMaxBounds, cont.bounds, 0.01) &&
          doesRectIntersectPolygonBoundary(candidateMaxBounds, cont.points)
        ) {
          return {
            valid: false,
            reason: `Cannot straddle ${cont.name}'s coastline.`,
          };
        }
      }
    }
  }

  for (const other of allTowns) {
    if (other.id === town.id) {
      continue;
    }
    const existingMax = getTownBounds(other, 2);
    const overlapsX =
      candidateMaxBounds.minX < existingMax.maxX + clearanceGap &&
      candidateMaxBounds.maxX > existingMax.minX - clearanceGap;
    const overlapsY =
      candidateMaxBounds.minY < existingMax.maxY + clearanceGap &&
      candidateMaxBounds.maxY > existingMax.minY - clearanceGap;
    if (overlapsX && overlapsY) {
      return {
        valid: false,
        reason: `Too close to ${other.name} — maintain full max level-2 clearance.`,
      };
    }
  }

  return { valid: true };
}

/**
 * Validates translating an existing continent by `(dx, dy)`:
 * - Must remain inside `playableBoundary`.
 * - Cannot collide with, overlap, enter, or wrap around any other continent.
 * - Cannot collide with towns located outside this continent.
 */
export function validateContinentMovePlacement(
  continent: Readonly<ContinentRecord>,
  dx: number,
  dy: number,
  allContinents: ReadonlyArray<ContinentRecord>,
  playableBoundary: Readonly<LevelBoundary>,
  outsideTowns: ReadonlyArray<TownRecord> = [],
): MoveValidationResult {
  const movedBounds: WorldRect = {
    minX: continent.bounds.minX + dx,
    maxX: continent.bounds.maxX + dx,
    minY: continent.bounds.minY + dy,
    maxY: continent.bounds.maxY + dy,
    width: continent.bounds.width,
    height: continent.bounds.height,
  };
  const borderInset = 0.02;
  if (
    movedBounds.minX < playableBoundary.minX + borderInset ||
    movedBounds.maxX > playableBoundary.maxX - borderInset ||
    movedBounds.minY < playableBoundary.minY + borderInset ||
    movedBounds.maxY > playableBoundary.maxY - borderInset
  ) {
    return {
      valid: false,
      reason: "Continent cannot move past the playable map edge.",
    };
  }

  const movedRing: RoadPoint[] = continent.points.map((pt) => ({
    x: pt.x + dx,
    y: pt.y + dy,
  }));
  const movedVertices = movedRing.slice(0, -1);
  const movedCentroid = {
    x: continent.centroid.x + dx,
    y: continent.centroid.y + dy,
  };

  for (const other of allContinents) {
    if (other.id === continent.id) {
      continue;
    }
    if (!rectsOverlapWithPad(movedBounds, other.bounds, 0.02)) {
      continue;
    }
    if (
      isPointInsideContinent(movedCentroid.x, movedCentroid.y, other) ||
      isPointInsidePolygonRing(other.centroid.x, other.centroid.y, movedVertices)
    ) {
      return {
        valid: false,
        reason: `Cannot collide with ${other.name} — keep continents separated by open sea.`,
      };
    }
    for (const pt of movedVertices) {
      if (isPointInsideContinent(pt.x, pt.y, other)) {
        return {
          valid: false,
          reason: `Cannot collide with ${other.name} — keep continents separated by open sea.`,
        };
      }
    }
    for (let j = 0; j < other.points.length - 1; j += 1) {
      const ePt = other.points[j]!;
      if (isPointInsidePolygonRing(ePt.x, ePt.y, movedVertices)) {
        return {
          valid: false,
          reason: `Cannot collide with ${other.name} — keep continents separated by open sea.`,
        };
      }
    }
    for (let i = 0; i < movedRing.length - 1; i += 1) {
      const a1 = movedRing[i]!;
      const a2 = movedRing[i + 1]!;
      for (let j = 0; j < other.points.length - 1; j += 1) {
        const b1 = other.points[j]!;
        const b2 = other.points[j + 1]!;
        if (segmentsIntersect2d(a1, a2, b1, b2)) {
          return {
            valid: false,
            reason: `Coastline collides with ${other.name} — keep continents separated.`,
          };
        }
      }
    }
  }

  for (const town of outsideTowns) {
    const townMax = getTownBounds(town, 2);
    if (!rectsOverlapWithPad(movedBounds, townMax, 0.02)) {
      continue;
    }
    if (
      isPointInsidePolygonRing(town.centerX, town.centerY, movedVertices) ||
      doesRectIntersectPolygonBoundary(townMax, movedRing)
    ) {
      return {
        valid: false,
        reason: `Continent cannot collide with ${town.name}.`,
      };
    }
  }

  return { valid: true };
}

export function translateContinentRecord(
  continent: ContinentRecord,
  dx: number,
  dy: number,
): void {
  for (const pt of continent.points) {
    pt.x += dx;
    pt.y += dy;
  }
  continent.centroid.x += dx;
  continent.centroid.y += dy;
  continent.bounds.minX += dx;
  continent.bounds.maxX += dx;
  continent.bounds.minY += dy;
  continent.bounds.maxY += dy;
}

export function validateNewTownPlacement(
  centerX: number,
  centerY: number,
  existingTowns: ReadonlyArray<TownRecord>,
  playableBoundary: Readonly<LevelBoundary>,
  clearanceGap = TOWN_CLEARANCE_GAP,
  continents: ReadonlyArray<ContinentRecord> = [],
): NewTownPlacementCheck {
  const candidateBaseBounds = getTownBounds({ centerX, centerY, sizeTier: 0 }, 0);
  const candidateMaxBounds = getTownBounds({ centerX, centerY, sizeTier: 2 }, 2);

  if (continents.length > 0) {
    const containing = findContinentContainingRect(candidateMaxBounds, continents);
    if (!containing) {
      const centerCont = findContinentAtPoint(centerX, centerY, continents);
      return {
        valid: false,
        reason: centerCont
          ? "Too close to the coastline — towns must stay completely inside a continent even at max level-2 size."
          : "Cannot found a town in the open sea — place it well inside a charted continent.",
        candidateBaseBounds,
        candidateMaxBounds,
      };
    }
  }

  const borderInset = 0.015;
  if (
    candidateMaxBounds.minX < playableBoundary.minX + borderInset ||
    candidateMaxBounds.maxX > playableBoundary.maxX - borderInset ||
    candidateMaxBounds.minY < playableBoundary.minY + borderInset ||
    candidateMaxBounds.maxY > playableBoundary.maxY - borderInset
  ) {
    return {
      valid: false,
      reason:
        "Too close to the map edge — leave room for this town to expand to max level-2 size.",
      candidateBaseBounds,
      candidateMaxBounds,
    };
  }

  for (const town of existingTowns) {
    const existingMax = getTownBounds(town, 2);
    const overlapsX =
      candidateMaxBounds.minX < existingMax.maxX + clearanceGap &&
      candidateMaxBounds.maxX > existingMax.minX - clearanceGap;
    const overlapsY =
      candidateMaxBounds.minY < existingMax.maxY + clearanceGap &&
      candidateMaxBounds.maxY > existingMax.minY - clearanceGap;

    if (overlapsX && overlapsY) {
      return {
        valid: false,
        reason: `Too close to ${town.name} — both towns need full clearance at max level-2 size.`,
        conflictingTownId: town.id,
        conflictingTownName: town.name,
        candidateBaseBounds,
        candidateMaxBounds,
      };
    }
  }

  return {
    valid: true,
    candidateBaseBounds,
    candidateMaxBounds,
  };
}

export function suggestNextTownName(towns: ReadonlyArray<TownRecord>): string {
  const used = new Set(towns.map((t) => t.name.trim().toLowerCase()));
  for (const name of DEFAULT_NEW_TOWN_NAMES) {
    if (!used.has(name.toLowerCase())) {
      return name;
    }
  }
  return `Shire ${towns.length}`;
}

export function suggestNextContinentName(
  continents: ReadonlyArray<ContinentRecord>,
): string {
  const used = new Set(continents.map((c) => c.name.trim().toLowerCase()));
  for (const name of DEFAULT_CONTINENT_NAMES) {
    if (!used.has(name.toLowerCase())) {
      return name;
    }
  }
  return `Continent ${continents.length + 1}`;
}

export function getNextTownSizeUpgrade(
  town: Readonly<TownRecord>,
  quickDemo = false,
): RealmUpgradeAction | null {
  if (town.sizeTier >= 2) {
    return null;
  }
  const nextTier = (town.sizeTier + 1) as 1 | 2;
  const cost = quickDemo ? QUICK_DEMO_TOWN_SIZE_COST : TOWN_SIZE_UPGRADE_COSTS[nextTier];
  const dims = TOWN_TIER_DIMENSIONS[nextTier];
  return {
    kind: "town_size",
    targetTownId: town.id,
    label:
      nextTier === 1
        ? `Expand ${town.name} → Size II`
        : `Expand ${town.name} → Max Size`,
    shortLabel: nextTier === 1 ? "Town Size II" : "Max Town Size",
    description: `Enlarges ${town.name}'s borders to ${dims.label} for more structures and townsfolk.`,
    cost: { ...cost },
  };
}

/**
 * Returns the next available progression upgrade on the Main Town / Capital (or active Continent).
 * Returns `null` once the world reaches `"wooden_table"` (max-size cap) so all world upgrade
 * buttons are cleanly removed while town/continent creation continues.
 */
/** Duration (ms) for optional "don't ask again for 5 minutes" delete/erase confirmation skip. */
export const DELETE_CONFIRM_SUPPRESS_DURATION_MS = 5 * 60 * 1000;

export interface DeleteTownResult {
  ok: boolean;
  town?: TownRecord;
  townBounds?: WorldRect;
  deletedCapital: boolean;
  promotedCapitalTown?: TownRecord;
}

export function deleteTownFromState(
  state: RealmProgressionState,
  townId: string,
): DeleteTownResult {
  const idx = state.towns.findIndex((t) => t.id === townId);
  if (idx < 0) {
    return {
      ok: false,
      deletedCapital: false,
    };
  }
  const town = state.towns[idx]!;
  // The Capital town (home of the Main Building & Ruler) can never be deleted.
  if (town.isCapital) {
    return {
      ok: false,
      town,
      deletedCapital: false,
    };
  }
  const townBounds = getTownBounds(town);
  state.towns.splice(idx, 1);

  return {
    ok: true,
    town,
    townBounds,
    deletedCapital: false,
  };
}

export interface DeleteContinentResult {
  ok: boolean;
  continent?: ContinentRecord;
  deletedTowns: TownRecord[];
  deletedTownBounds: WorldRect[];
  deletedCapital: boolean;
  preservedCapitalTown?: TownRecord;
}

export function deleteContinentFromState(
  state: RealmProgressionState,
  continentId: string,
): DeleteContinentResult {
  const idx = state.continents.findIndex((c) => c.id === continentId);
  if (idx < 0) {
    return {
      ok: false,
      deletedTowns: [],
      deletedTownBounds: [],
      deletedCapital: false,
    };
  }
  const continent = state.continents[idx]!;
  state.continents.splice(idx, 1);

  const deletedTowns: TownRecord[] = [];
  const deletedTownBounds: WorldRect[] = [];
  const remainingTowns: TownRecord[] = [];
  let preservedCapitalTown: TownRecord | undefined;

  for (const town of state.towns) {
    const inside =
      town.continentId === continent.id ||
      isPointInsideContinent(town.centerX, town.centerY, continent);
    if (inside) {
      if (town.isCapital) {
        // Deleting the continent holding the Capital NEVER deletes the Capital town itself!
        delete town.continentId;
        preservedCapitalTown = town;
        remainingTowns.push(town);
      } else {
        deletedTowns.push(town);
        deletedTownBounds.push(getTownBounds(town));
      }
    } else {
      remainingTowns.push(town);
    }
  }

  state.towns = remainingTowns;

  if (state.activeContinentId === continent.id) {
    state.activeContinentId = state.continents[0]?.id ?? null;
  }

  return {
    ok: true,
    continent,
    deletedTowns,
    deletedTownBounds,
    deletedCapital: false,
    ...(preservedCapitalTown ? { preservedCapitalTown } : {}),
  };
}

export function getNextCapitalOrWorldUpgrade(
  state: Readonly<RealmProgressionState>,
  quickDemo = false,
): RealmUpgradeAction | null {
  if (isWorldSizeMaxed(state.worldStage)) {
    return null;
  }

  const capital = state.towns.find((t) => t.isCapital) ?? state.towns[0];

  if (quickDemo) {
    // Quick Demo streamlines the entire realm into 3 fast milestone upgrades (~2 min total):
    // 1) Town -> 5x Wilderness (expands Capital to Max Town + opens Wilderness)
    // 2) 5x Wilderness -> Continents (crowns Imperial Seat + unlocks Continent Charter)
    // 3) Continents -> Master's Wooden Table (after charting 1 Continent)
    if (!isWildernessUnlocked(state.worldStage)) {
      return {
        kind: "wilderness_5x",
        ...(capital ? { targetTownId: capital.id } : {}),
        label: "Expand Realm 5× (Wilderness)",
        shortLabel: "5× Wilderness",
        description:
          "Expands your Capital to max size, widens the map 5×, and opens wilderness nature, roads & new towns.",
        cost: { ...QUICK_DEMO_WILDERNESS_UPGRADE_COST },
      };
    }
    if (state.worldStage === "wilderness_5x") {
      return {
        kind: "unlock_continents",
        ...(capital ? { targetTownId: capital.id } : {}),
        label: "Continent Charter",
        shortLabel: "Unlock Continents",
        description:
          "Elevates your Capital and unlocks closed-loop Continent charting across the realm sea.",
        cost: { ...QUICK_DEMO_UNLOCK_CONTINENTS_COST },
      };
    }
    const hasContinent = state.continents.length > 0;
    return {
      kind: "wooden_table",
      label: "Master's Wooden Table (Finale)",
      shortLabel: "Wooden Table Cap",
      description:
        "Maxes out the grand parchment atlas resting on the cartographer's oak table to complete the Quick Demo.",
      cost: { ...QUICK_DEMO_WOODEN_TABLE_UPGRADE_COST },
      requiresContinent: true,
      ...(hasContinent
        ? {}
        : { blockedReason: "Chart at least 1 closed-loop Continent first." }),
    };
  }

  // Stage 1: First two cheap size upgrades on the starting town.
  if (capital && capital.sizeTier < 2) {
    return getNextTownSizeUpgrade(capital);
  }

  // Stage 2: 5x Wilderness expansion after both town size upgrades.
  if (state.worldStage === "town_2" || state.worldStage === "town_0" || state.worldStage === "town_1") {
    return {
      kind: "wilderness_5x",
      ...(capital ? { targetTownId: capital.id } : {}),
      label: "Expand Realm 5× (Wilderness)",
      shortLabel: "5× Wilderness",
      description:
        "Increases playable map size 5×, zooms out to reveal wild lands, and unlocks roads, wilderness nature & new towns.",
      cost: { ...WILDERNESS_5X_UPGRADE_COST },
    };
  }

  // Stage 3: 3 higher-cost late-game Capital upgrades + 4th Continent Charter upgrade.
  if (state.worldStage === "wilderness_5x") {
    if (capital && capital.capitalTier < 3) {
      const nextTier = (capital.capitalTier + 1) as 1 | 2 | 3;
      const spec = CAPITAL_UPGRADE_TIERS[nextTier];
      return {
        kind: "capital_tier",
        targetTownId: capital.id,
        label: spec.label,
        shortLabel: `Capital ${nextTier}/3`,
        description: spec.description,
        cost: { ...spec.cost },
      };
    }

    return {
      kind: "unlock_continents",
      ...(capital ? { targetTownId: capital.id } : {}),
      label: "Capital Upgrade IV · Continent Charter",
      shortLabel: "Unlock Continents",
      description:
        "Unlocks closed-loop Continent charting using the ink pen path tool and expands the realm sea chart.",
      cost: { ...UNLOCK_CONTINENTS_COST },
    };
  }

  // Stage 4: After Continent progression -> Grand Atlas Chart expansion.
  if (state.worldStage === "continents") {
    const hasContinent = state.continents.length > 0;
    return {
      kind: "folded_parchment",
      label: "Expand Grand Atlas",
      shortLabel: "Grand Atlas",
      description:
        "Expands your playable realm chart across a wider expanse of the master parchment sheet for new continents and seas.",
      cost: { ...FOLDED_PARCHMENT_UPGRADE_COST },
      requiresContinent: true,
      ...(hasContinent
        ? {}
        : { blockedReason: "Chart at least 1 closed-loop Continent first." }),
    };
  }

  // Stage 5: Final upgrade -> Wooden Table max-size cap.
  if (state.worldStage === "folded_parchment") {
    return {
      kind: "wooden_table",
      label: "Master's Wooden Table (Max Size)",
      shortLabel: "Wooden Table Cap",
      description:
        "Maxes out the map sheet resting on the cartographer's oak table. No further map size upgrades after this.",
      cost: { ...WOODEN_TABLE_UPGRADE_COST },
    };
  }

  return null;
}

export function applyTownSizeUpgrade(
  state: RealmProgressionState,
  townId: string,
): { ok: boolean; town?: TownRecord; stageChanged: boolean; reason?: string } {
  const town = state.towns.find((t) => t.id === townId);
  if (!town || town.sizeTier >= 2) {
    return { ok: false, stageChanged: false };
  }
  const nextTier = (town.sizeTier + 1) as TownSizeTier;
  if (state.continents.length > 0) {
    const nextBounds = getTownBounds(town, nextTier);
    const currentContinent = findContinentAtPoint(town.centerX, town.centerY, state.continents);
    if (currentContinent && !isRectInsideContinent(nextBounds, currentContinent)) {
      return {
        ok: false,
        stageChanged: false,
        reason: `Cannot expand ${town.name} — its upgraded border would extend into the open sea outside ${currentContinent.name}.`,
      };
    }
  }
  town.sizeTier = nextTier;

  let stageChanged = false;
  if (town.isCapital && !isWildernessUnlocked(state.worldStage)) {
    const nextStage: WorldMapStage = town.sizeTier === 1 ? "town_1" : "town_2";
    if (state.worldStage !== nextStage) {
      state.worldStage = nextStage;
      stageChanged = true;
    }
  }
  return { ok: true, town, stageChanged };
}

export function applyCapitalOrWorldUpgrade(
  state: RealmProgressionState,
  quickDemo = false,
): { ok: boolean; applied?: RealmUpgradeAction; boundaryExpanded: boolean; reason?: string } {
  const next = getNextCapitalOrWorldUpgrade(state, quickDemo);
  if (!next) {
    return { ok: false, boundaryExpanded: false, reason: "Maximum map size already reached." };
  }
  if (next.blockedReason) {
    return { ok: false, boundaryExpanded: false, reason: next.blockedReason };
  }

  const capital = state.towns.find((t) => t.isCapital) ?? state.towns[0];
  switch (next.kind) {
    case "town_size": {
      if (!capital) {
        return { ok: false, boundaryExpanded: false, reason: "No town to expand." };
      }
      const res = applyTownSizeUpgrade(state, capital.id);
      return { ok: res.ok, applied: next, boundaryExpanded: res.stageChanged };
    }
    case "wilderness_5x":
      if (quickDemo && capital && capital.sizeTier < 2) {
        capital.sizeTier = 2;
      }
      state.worldStage = "wilderness_5x";
      return { ok: true, applied: next, boundaryExpanded: true };
    case "capital_tier":
      if (capital) {
        capital.capitalTier = Math.min(3, capital.capitalTier + 1) as CapitalUpgradeTier;
      }
      return { ok: true, applied: next, boundaryExpanded: false };
    case "unlock_continents":
      if (quickDemo && capital && capital.capitalTier < 3) {
        capital.capitalTier = 3;
      }
      state.worldStage = "continents";
      return { ok: true, applied: next, boundaryExpanded: true };
    case "folded_parchment":
      state.worldStage = "folded_parchment";
      return { ok: true, applied: next, boundaryExpanded: true };
    case "wooden_table":
      state.worldStage = "wooden_table";
      return { ok: true, applied: next, boundaryExpanded: true };
  }
}

export function computePolygonAreaAndCentroid(
  points: ReadonlyArray<RoadPoint>,
): { area: number; centroid: { x: number; y: number }; bounds: WorldRect } {
  if (points.length < 3) {
    const p = points[0] ?? { x: 0.5, y: 0.5 };
    return {
      area: 0,
      centroid: { x: p.x, y: p.y },
      bounds: { minX: p.x, maxX: p.x, minY: p.y, maxY: p.y, width: 0, height: 0 },
    };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const pt of points) {
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;
  }

  let signedArea2 = 0;
  let cx = 0;
  let cy = 0;
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const a = points[i]!;
    const b = points[(i + 1) % n]!;
    const cross = a.x * b.y - b.x * a.y;
    signedArea2 += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }

  const area = Math.abs(signedArea2) * 0.5;
  const centroid =
    Math.abs(signedArea2) > 1e-6
      ? { x: cx / (3 * signedArea2), y: cy / (3 * signedArea2) }
      : { x: (minX + maxX) * 0.5, y: (minY + maxY) * 0.5 };

  return {
    area,
    centroid,
    bounds: {
      minX,
      maxX,
      minY,
      maxY,
      width: Math.max(0, maxX - minX),
      height: Math.max(0, maxY - minY),
    },
  };
}

function computeLoopLength(points: ReadonlyArray<RoadPoint>): number {
  let total = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!;
    const b = points[i]!;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

function smoothAndResampleClosedRing(
  rawPoints: ReadonlyArray<RoadPoint>,
  stepDist: number,
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
): RoadPoint[] {
  const clampVal = (v: number, lo: number, hi: number): number =>
    Math.min(hi, Math.max(lo, v));
  const ring: RoadPoint[] = [];
  for (const pt of rawPoints) {
    const c = {
      x: clampVal(pt.x, bounds.minX, bounds.maxX),
      y: clampVal(pt.y, bounds.minY, bounds.maxY),
    };
    const prev = ring[ring.length - 1];
    if (!prev || Math.hypot(c.x - prev.x, c.y - prev.y) >= 0.006) {
      ring.push(c);
    }
  }
  if (ring.length > 4) {
    const first = ring[0]!;
    const last = ring[ring.length - 1]!;
    if (Math.hypot(last.x - first.x, last.y - first.y) < 0.02) {
      ring.pop();
    }
  }
  if (ring.length < 4) {
    return ring;
  }

  // Three periodic Laplacian smoothing passes so the continent coastline seam has zero pinch.
  let smoothed = ring;
  for (let pass = 0; pass < 3; pass += 1) {
    const n = smoothed.length;
    const next: RoadPoint[] = [];
    for (let i = 0; i < n; i += 1) {
      const prev = smoothed[(i - 1 + n) % n]!;
      const curr = smoothed[i]!;
      const after = smoothed[(i + 1) % n]!;
      next.push({
        x: clampVal(prev.x * 0.25 + curr.x * 0.5 + after.x * 0.25, bounds.minX, bounds.maxX),
        y: clampVal(prev.y * 0.25 + curr.y * 0.5 + after.y * 0.25, bounds.minY, bounds.maxY),
      });
    }
    smoothed = next;
  }

  const closedSource = [...smoothed, { x: smoothed[0]!.x, y: smoothed[0]!.y }];
  const totalLen = computeLoopLength(closedSource);
  if (totalLen < 1e-4) {
    return closedSource;
  }
  const segCount = Math.max(12, Math.min(64, Math.ceil(totalLen / Math.max(0.02, stepDist))));
  const out: RoadPoint[] = [];
  for (let i = 0; i < segCount; i += 1) {
    const targetDist = (i / segCount) * totalLen;
    let accum = 0;
    let picked = closedSource[0]!;
    for (let j = 1; j < closedSource.length; j += 1) {
      const a = closedSource[j - 1]!;
      const b = closedSource[j]!;
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (accum + d >= targetDist || j === closedSource.length - 1) {
        const localT = d > 1e-6 ? Math.min(1, Math.max(0, (targetDist - accum) / d)) : 0;
        picked = { x: a.x + (b.x - a.x) * localT, y: a.y + (b.y - a.y) * localT };
        break;
      }
      accum += d;
    }
    out.push(picked);
  }
  out.push({ x: out[0]!.x, y: out[0]!.y });
  return out;
}

function orientation2d(
  a: Readonly<RoadPoint>,
  b: Readonly<RoadPoint>,
  c: Readonly<RoadPoint>,
): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

function pointOnSegment2d(
  p: Readonly<RoadPoint>,
  a: Readonly<RoadPoint>,
  b: Readonly<RoadPoint>,
  eps = 1e-7,
): boolean {
  return (
    p.x >= Math.min(a.x, b.x) - eps &&
    p.x <= Math.max(a.x, b.x) + eps &&
    p.y >= Math.min(a.y, b.y) - eps &&
    p.y <= Math.max(a.y, b.y) + eps
  );
}

function segmentsIntersect2d(
  a1: Readonly<RoadPoint>,
  a2: Readonly<RoadPoint>,
  b1: Readonly<RoadPoint>,
  b2: Readonly<RoadPoint>,
): boolean {
  const eps = 1e-8;
  const o1 = orientation2d(a1, a2, b1);
  const o2 = orientation2d(a1, a2, b2);
  const o3 = orientation2d(b1, b2, a1);
  const o4 = orientation2d(b1, b2, a2);
  if (o1 * o2 < -eps && o3 * o4 < -eps) {
    return true;
  }
  if (Math.abs(o1) <= eps && pointOnSegment2d(b1, a1, a2)) return true;
  if (Math.abs(o2) <= eps && pointOnSegment2d(b2, a1, a2)) return true;
  if (Math.abs(o3) <= eps && pointOnSegment2d(a1, b1, b2)) return true;
  if (Math.abs(o4) <= eps && pointOnSegment2d(a2, b1, b2)) return true;
  return false;
}

function isPointInsidePolygonRing(
  x: number,
  y: number,
  pts: ReadonlyArray<RoadPoint>,
): boolean {
  const n = pts.length;
  if (n < 3) {
    return false;
  }
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = pts[i]!.x;
    const yi = pts[i]!.y;
    const xj = pts[j]!.x;
    const yj = pts[j]!.y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

function rectsOverlapWithPad(
  a: Readonly<WorldRect>,
  b: Readonly<WorldRect>,
  pad = 0,
): boolean {
  return (
    a.minX <= b.maxX + pad &&
    a.maxX >= b.minX - pad &&
    a.minY <= b.maxY + pad &&
    a.maxY >= b.minY - pad
  );
}

function doesRectIntersectPolygonBoundary(
  rect: Readonly<WorldRect>,
  pts: ReadonlyArray<RoadPoint>,
): boolean {
  const corners: ReadonlyArray<RoadPoint> = [
    { x: rect.minX, y: rect.minY },
    { x: rect.maxX, y: rect.minY },
    { x: rect.maxX, y: rect.maxY },
    { x: rect.minX, y: rect.maxY },
  ];
  const rectEdges: ReadonlyArray<readonly [RoadPoint, RoadPoint]> = [
    [corners[0]!, corners[1]!],
    [corners[1]!, corners[2]!],
    [corners[2]!, corners[3]!],
    [corners[3]!, corners[0]!],
  ];
  for (let i = 0; i < pts.length - 1; i += 1) {
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    for (const [r1, r2] of rectEdges) {
      if (segmentsIntersect2d(p1, p2, r1, r2)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Returns true strictly when EVERY corner, center, and edge of `rect` lies inside
 * the continent polygon with zero coastline intrusion (prevents towns spilling into open sea).
 */
export function isRectInsideContinent(
  rect: Readonly<WorldRect>,
  continent: Readonly<ContinentRecord>,
): boolean {
  if (
    rect.minX < continent.bounds.minX ||
    rect.maxX > continent.bounds.maxX ||
    rect.minY < continent.bounds.minY ||
    rect.maxY > continent.bounds.maxY
  ) {
    return false;
  }
  const cx = (rect.minX + rect.maxX) * 0.5;
  const cy = (rect.minY + rect.maxY) * 0.5;
  const samples: ReadonlyArray<RoadPoint> = [
    { x: cx, y: cy },
    { x: rect.minX, y: rect.minY },
    { x: rect.maxX, y: rect.minY },
    { x: rect.maxX, y: rect.maxY },
    { x: rect.minX, y: rect.maxY },
    { x: cx, y: rect.minY },
    { x: cx, y: rect.maxY },
    { x: rect.minX, y: cy },
    { x: rect.maxX, y: cy },
  ];
  for (const pt of samples) {
    if (!isPointInsideContinent(pt.x, pt.y, continent)) {
      return false;
    }
  }
  if (doesRectIntersectPolygonBoundary(rect, continent.points)) {
    return false;
  }
  return true;
}

export function findContinentContainingRect(
  rect: Readonly<WorldRect>,
  continents: ReadonlyArray<ContinentRecord>,
): ContinentRecord | undefined {
  for (let i = continents.length - 1; i >= 0; i -= 1) {
    const c = continents[i]!;
    if (isRectInsideContinent(rect, c)) {
      return c;
    }
  }
  return undefined;
}

/**
 * Validates that a player-traced continent coastline is properly closed from start to end,
 * encloses enough landmass, does not overlap/nest inside any existing continent, and does not
 * slice through existing towns leaving part of them in open sea.
 */
export function validateClosedContinentLoop(
  rawPoints: ReadonlyArray<RoadPoint>,
  playableBoundary: Readonly<LevelBoundary>,
  existingContinents: ReadonlyArray<ContinentRecord> = [],
  existingTowns: ReadonlyArray<TownRecord> = [],
): ContinentLoopValidation {
  const emptyBounds: WorldRect = {
    minX: 0.5,
    maxX: 0.5,
    minY: 0.5,
    maxY: 0.5,
    width: 0,
    height: 0,
  };
  if (rawPoints.length < 6) {
    return {
      valid: false,
      reason: "Trace a full coastline and bring your pen back to the starting point to close the continent.",
      points: [],
      centroid: { x: 0.5, y: 0.5 },
      bounds: emptyBounds,
      area: 0,
    };
  }

  const totalLen = computeLoopLength(rawPoints);
  const first = rawPoints[0]!;
  const last = rawPoints[rawPoints.length - 1]!;
  const endGap = Math.hypot(last.x - first.x, last.y - first.y);
  // Allow natural hand-drawn closing tolerance on large continent canvases while strictly requiring start-to-end loop closure.
  const closeTolerance = Math.min(0.45, Math.max(0.11, totalLen * 0.14));
  const isClosed = totalLen >= 0.4 && endGap <= closeTolerance;

  if (!isClosed) {
    return {
      valid: false,
      reason: "Continents must be a closed shape — connect the end of your coastline back to the start point.",
      points: [],
      centroid: { x: first.x, y: first.y },
      bounds: emptyBounds,
      area: 0,
    };
  }

  const smoothed = smoothAndResampleClosedRing(
    rawPoints,
    Math.max(0.05, totalLen / 56),
    {
      minX: playableBoundary.minX + 0.02,
      maxX: playableBoundary.maxX - 0.02,
      minY: playableBoundary.minY + 0.02,
      maxY: playableBoundary.maxY - 0.02,
    },
  );

  if (smoothed.length < 6) {
    return {
      valid: false,
      reason: "Continent coastline is too small — trace a wider closed landmass.",
      points: [],
      centroid: { x: first.x, y: first.y },
      bounds: emptyBounds,
      area: 0,
    };
  }

  // Ensure exact start/end closure.
  const closedRing = smoothed.slice();
  closedRing[closedRing.length - 1] = { x: closedRing[0]!.x, y: closedRing[0]!.y };
  const ringVertices = closedRing.slice(0, -1);
  const { area, centroid, bounds } = computePolygonAreaAndCentroid(ringVertices);

  if (area < 0.25 || bounds.width < 0.55 || bounds.height < 0.5) {
    return {
      valid: false,
      reason: "Continent is too small — trace a larger closed landmass to hold towns and wilderness.",
      points: closedRing,
      centroid,
      bounds,
      area,
    };
  }

  // Strictly prevent drawing continents inside each other, wrapping around another continent, or crossing coastlines.
  for (const existing of existingContinents) {
    if (!rectsOverlapWithPad(bounds, existing.bounds, 0.02)) {
      continue;
    }
    const candidateWrapsExisting =
      isPointInsidePolygonRing(existing.centroid.x, existing.centroid.y, ringVertices) &&
      bounds.width >= existing.bounds.width &&
      bounds.height >= existing.bounds.height;
    if (candidateWrapsExisting) {
      return {
        valid: false,
        reason: `Cannot draw a continent around ${existing.name} — keep continents separate.`,
        points: closedRing,
        centroid,
        bounds,
        area,
      };
    }
    if (isPointInsideContinent(centroid.x, centroid.y, existing)) {
      return {
        valid: false,
        reason: `Cannot chart a continent inside ${existing.name} — draw new continents in open sea.`,
        points: closedRing,
        centroid,
        bounds,
        area,
      };
    }
    if (isPointInsidePolygonRing(existing.centroid.x, existing.centroid.y, ringVertices)) {
      return {
        valid: false,
        reason: `Cannot draw a continent around ${existing.name} — keep continents separate.`,
        points: closedRing,
        centroid,
        bounds,
        area,
      };
    }
    for (const pt of ringVertices) {
      if (isPointInsideContinent(pt.x, pt.y, existing)) {
        return {
          valid: false,
          reason: `Coastline enters ${existing.name} — keep continents cleanly separated by sea.`,
          points: closedRing,
          centroid,
          bounds,
          area,
        };
      }
    }
    for (let j = 0; j < existing.points.length - 1; j += 1) {
      const ePt = existing.points[j]!;
      if (isPointInsidePolygonRing(ePt.x, ePt.y, ringVertices)) {
        return {
          valid: false,
          reason: `Coastline overlaps ${existing.name} — keep continents cleanly separated by sea.`,
          points: closedRing,
          centroid,
          bounds,
          area,
        };
      }
    }
    for (let i = 0; i < closedRing.length - 1; i += 1) {
      const a1 = closedRing[i]!;
      const a2 = closedRing[i + 1]!;
      for (let j = 0; j < existing.points.length - 1; j += 1) {
        const b1 = existing.points[j]!;
        const b2 = existing.points[j + 1]!;
        if (segmentsIntersect2d(a1, a2, b1, b2)) {
          return {
            valid: false,
            reason: `Coastline crosses ${existing.name} — chart continents separately without overlapping.`,
            points: closedRing,
            centroid,
            bounds,
            area,
          };
        }
      }
    }
  }

  // Ensure the coastline never cuts through an existing town's max level-2 footprint (leaving half the town in sea).
  for (const town of existingTowns) {
    const townMax = getTownBounds(town, 2);
    if (!rectsOverlapWithPad(bounds, townMax, 0.01)) {
      continue;
    }
    if (doesRectIntersectPolygonBoundary(townMax, closedRing)) {
      return {
        valid: false,
        reason: `Coastline cuts through ${town.name}'s max town borders — enclose ${town.name} completely or stay outside it.`,
        points: closedRing,
        centroid,
        bounds,
        area,
      };
    }
  }

  return {
    valid: true,
    points: closedRing,
    centroid,
    bounds,
    area,
  };
}

/** Ray-casting point-in-polygon check for clicking a continent or locating towns inside a continent. */
export function isPointInsideContinent(
  x: number,
  y: number,
  continent: Readonly<ContinentRecord>,
): boolean {
  if (!isPointInsideRect(x, y, continent.bounds)) {
    return false;
  }
  const pts = continent.points;
  const n = pts.length;
  if (n < 3) {
    return false;
  }
  let inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const xi = pts[i]!.x;
    const yi = pts[i]!.y;
    const xj = pts[j]!.x;
    const yj = pts[j]!.y;
    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) {
      inside = !inside;
    }
  }
  return inside;
}

export function findContinentAtPoint(
  x: number,
  y: number,
  continents: ReadonlyArray<ContinentRecord>,
): ContinentRecord | undefined {
  for (let i = continents.length - 1; i >= 0; i -= 1) {
    const c = continents[i]!;
    if (isPointInsideContinent(x, y, c)) {
      return c;
    }
  }
  return undefined;
}

const WILDERNESS_URBAN_REJECT_RE =
  /\b(tavern|inn|blacksmith|smithy|forge|bakery|cottage|house|home|castle|keep|cathedral|church|market|stall|guildhall|shop|store|warehouse|barracks|manor|palace|university|hospital|factory|skyscraper|mall|office|apartment|bank|prison|jail|theater|arena|stadium)\b/i;

const WILDERNESS_NATURE_ALLOW_RE =
  /\b(tree|oak|pine|birch|willow|forest|woods|woodland|grove|glade|meadow|grass|flower|bush|shrub|hedge|mushroom|fungi|mountain|peak|hill|ridge|cliff|crag|rock|boulder|stone\s*circle|standing\s*stones|cave|cavern|river|stream|brook|creek|lake|pond|spring|waterfall|cascade|swamp|marsh|bog|oasis|island|dune|canyon|valley|volcano|geyser|crystal|enchanted|ancient|ruin|shrine|clearing|log|stump|vine|fern)\b/i;

/**
 * Local fallback validator for wilderness natural features when Gemini is unavailable
 * (complements Gemini's full wilderness suitability evaluation).
 */
export function evaluateWildernessNatureFallback(
  subject: string,
  category?: string,
): WildernessNatureCheck {
  const clean = subject.trim();
  if (!clean) {
    return { allowed: true };
  }
  if (WILDERNESS_URBAN_REJECT_RE.test(clean) && !WILDERNESS_NATURE_ALLOW_RE.test(clean)) {
    return {
      allowed: false,
      warning: `"${clean}" is a town building — place buildings inside a town, or chart natural features (forests, mountains, lakes, groves) in the wilderness.`,
    };
  }
  if (category === "structure" && !WILDERNESS_NATURE_ALLOW_RE.test(clean)) {
    return {
      allowed: false,
      warning: `Wilderness only accepts natural features (trees, mountains, rivers, cliffs, groves). Place "${clean}" inside a town or found a new town first.`,
    };
  }
  return { allowed: true };
}

const SEA_MARITIME_OR_ISLAND_RE =
  /\b(island|isle|islet|atoll|archipelago|reef|shoal|sandbar|ship|galleon|caravel|boat|vessel|fleet|sail|sailing|brig|frigate|sloop|raft|kraken|sea\s*monster|serpent|leviathan|whale|dolphin|shark|mermaid|siren|whirlpool|maelstrom|wave|lighthouse|buoy|wreck|shipwreck|iceberg|sea\s*stack|sea\s*rock|coral|floating)\b/i;

/**
 * Local fallback validator for placements in the open sea outside charted continents.
 * Rejects bare land-only objects (e.g. a plain tree or building floating on water)
 * while permitting maritime subjects OR land features explicitly placed on an island/islet.
 */
export function evaluateSeaPlacementFallback(subject: string): WildernessNatureCheck {
  const clean = subject.trim();
  if (!clean) {
    return { allowed: true };
  }
  if (SEA_MARITIME_OR_ISLAND_RE.test(clean)) {
    return { allowed: true };
  }
  return {
    allowed: false,
    warning: `Open sea cannot hold "${clean}" directly on water — place it inside a continent, or put it on an island (e.g. "${clean} on a small island") or chart a ship/sea creature.`,
  };
}

/**
 * Computes extra structure & NPC capacity bonuses granted by additional towns,
 * town size upgrades, and Capital upgrades so large multi-town realms scale cleanly.
 */
export function computeRealmCapacityBonus(
  state: Readonly<RealmProgressionState>,
): { bonusStructures: number; bonusNpcs: number } {
  let bonusStructures = 0;
  let bonusNpcs = 0;

  for (const town of state.towns) {
    if (!town.isCapital) {
      bonusStructures += 6;
      bonusNpcs += 4;
    }
    bonusStructures += town.sizeTier * 4;
    bonusNpcs += town.sizeTier * 3;
    if (town.isCapital) {
      for (let t = 1; t <= town.capitalTier; t += 1) {
        const tierSpec = CAPITAL_UPGRADE_TIERS[t as 1 | 2 | 3];
        bonusStructures += tierSpec.bonusStructures;
        bonusNpcs += tierSpec.bonusNpcs;
      }
    }
  }

  bonusStructures += state.continents.length * 10;
  bonusNpcs += state.continents.length * 6;

  return { bonusStructures, bonusNpcs };
}

function seededRand(seed: number): () => number {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

export function hashTownSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Builds hand-inked dark sepia perimeter strokes for a town border rectangle
 * (organic dip-pen curves with calligraphic corner ticks — never CSS dashed borders).
 */
export function buildTownBorderSvgPaths(
  bounds: Readonly<WorldRect>,
  stageW: number,
  stageH: number,
  seed: number,
): { perimeterD: string; cornerTicksD: string } {
  const rand = seededRand(seed);
  const left = bounds.minX * stageW;
  const right = bounds.maxX * stageW;
  const top = bounds.minY * stageH;
  const bottom = bounds.maxY * stageH;

  const edges: Array<[number, number, number, number, number, number]> = [
    [left, top, right, top, 0, -1],
    [right, top, right, bottom, 1, 0],
    [right, bottom, left, bottom, 0, 1],
    [left, bottom, left, top, -1, 0],
  ];

  const dashParts: string[] = [];
  const baseDash = 26;
  const baseGap = 11;

  for (const [x0, y0, x1, y1, nx, ny] of edges) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 2) continue;
    const ux = dx / len;
    const uy = dy / len;
    let cursor = -3;
    while (cursor < len + 3) {
      const seg = Math.min(len + 3 - cursor, baseDash * (0.85 + rand() * 0.3));
      const t1 = cursor + seg;
      const tm = cursor + seg * 0.5;
      const bow = (rand() - 0.5) * 2.4;
      const sx = x0 + ux * cursor;
      const sy = y0 + uy * cursor;
      const mx = x0 + ux * tm + nx * bow;
      const my = y0 + uy * tm + ny * bow;
      const ex = x0 + ux * t1;
      const ey = y0 + uy * t1;
      dashParts.push(
        `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
      );
      cursor = t1 + baseGap * (0.85 + rand() * 0.3);
    }
  }

  // Crisp double-inked calligraphic survey corner brackets + tiny survey diamond pips
  const arm = 22;
  const innerArm = 12;
  const cornerTicksD = [
    `M ${(left - 3.5).toFixed(1)} ${(top + arm).toFixed(1)} L ${(left - 3.5).toFixed(1)} ${(top - 3.5).toFixed(1)} L ${(left + arm).toFixed(1)} ${(top - 3.5).toFixed(1)}`,
    `M ${(left + 3.5).toFixed(1)} ${(top + innerArm).toFixed(1)} L ${(left + 3.5).toFixed(1)} ${(top + 3.5).toFixed(1)} L ${(left + innerArm).toFixed(1)} ${(top + 3.5).toFixed(1)}`,
    `M ${(right - arm).toFixed(1)} ${(top - 3.5).toFixed(1)} L ${(right + 3.5).toFixed(1)} ${(top - 3.5).toFixed(1)} L ${(right + 3.5).toFixed(1)} ${(top + arm).toFixed(1)}`,
    `M ${(right - innerArm).toFixed(1)} ${(top + 3.5).toFixed(1)} L ${(right - 3.5).toFixed(1)} ${(top + 3.5).toFixed(1)} L ${(right - 3.5).toFixed(1)} ${(top + innerArm).toFixed(1)}`,
    `M ${(right + 3.5).toFixed(1)} ${(bottom - arm).toFixed(1)} L ${(right + 3.5).toFixed(1)} ${(bottom + 3.5).toFixed(1)} L ${(right - arm).toFixed(1)} ${(bottom + 3.5).toFixed(1)}`,
    `M ${(right - 3.5).toFixed(1)} ${(bottom - innerArm).toFixed(1)} L ${(right - 3.5).toFixed(1)} ${(bottom - 3.5).toFixed(1)} L ${(right - innerArm).toFixed(1)} ${(bottom - 3.5).toFixed(1)}`,
    `M ${(left + arm).toFixed(1)} ${(bottom + 3.5).toFixed(1)} L ${(left - 3.5).toFixed(1)} ${(bottom + 3.5).toFixed(1)} L ${(left - 3.5).toFixed(1)} ${(bottom - arm).toFixed(1)}`,
    `M ${(left + innerArm).toFixed(1)} ${(bottom - 3.5).toFixed(1)} L ${(left + 3.5).toFixed(1)} ${(bottom - 3.5).toFixed(1)} L ${(left + 3.5).toFixed(1)} ${(bottom - innerArm).toFixed(1)}`,
  ].join(" ");

  return { perimeterD: dashParts.join(" "), cornerTicksD };
}

/**
 * Builds rich hand-inked medieval cartography coastline paths:
 * - `outlineD`: organically crinkled dark-sepia dip-pen shoreline
 * - `innerHatchD`: short interior coastal bluff/relief hachure strokes
 * - `rippleD`: primary double coastal water-ripple hatching rings
 * - `rippleOuterD`: delicate third outer sea-ripple whisper ring
 */
export function buildContinentCoastlineSvgPaths(
  continent: Readonly<ContinentRecord>,
  stageW: number,
  stageH: number,
): { outlineD: string; innerHatchD: string; rippleD: string; rippleOuterD: string } {
  const pts = continent.points;
  if (pts.length < 4) {
    return { outlineD: "", innerHatchD: "", rippleD: "", rippleOuterD: "" };
  }
  const n = pts.length - 1; // last === first
  const rand = seededRand(hashTownSeed(continent.id));
  const cx = continent.centroid.x * stageW;
  const cy = continent.centroid.y * stageH;

  // Subdivide coastline with subtle deterministic organic cove/headland crinkles so shapes look truly hand-drawn.
  const pxPts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < n; i += 1) {
    const a = { x: pts[i]!.x * stageW, y: pts[i]!.y * stageH };
    const b = { x: pts[(i + 1) % n]!.x * stageW, y: pts[(i + 1) % n]!.y * stageH };
    pxPts.push(a);
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen > 18) {
      const nx = -dy / segLen;
      const ny = dx / segLen;
      const jitter = (rand() - 0.5) * Math.min(18, segLen * 0.16);
      pxPts.push({
        x: (a.x + b.x) * 0.5 + nx * jitter,
        y: (a.y + b.y) * 0.5 + ny * jitter,
      });
    }
  }

  const m = pxPts.length;
  const outlineParts: string[] = [];
  const start = pxPts[0]!;
  const last = pxPts[m - 1]!;
  outlineParts.push(`M ${((last.x + start.x) * 0.5).toFixed(1)} ${((last.y + start.y) * 0.5).toFixed(1)}`);
  for (let i = 0; i < m; i += 1) {
    const curr = pxPts[i]!;
    const next = pxPts[(i + 1) % m]!;
    outlineParts.push(
      `Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${((curr.x + next.x) * 0.5).toFixed(1)} ${((curr.y + next.y) * 0.5).toFixed(1)}`,
    );
  }
  outlineParts.push("Z");

  // Compute outward unit normals for coastal water-ripple rings and inward relief hachures.
  const innerHatchParts: string[] = [];
  const rippleParts: string[] = [];
  const rippleOuterParts: string[] = [];

  const hatchStep = Math.max(1, Math.floor(m / 72));
  for (let i = 0; i < m; i += hatchStep) {
    const a = pxPts[i]!;
    const b = pxPts[(i + 1) % m]!;
    const tx = b.x - a.x;
    const ty = b.y - a.y;
    const len = Math.hypot(tx, ty);
    if (len < 3) continue;
    let nx = -ty / len;
    let ny = tx / len;
    if ((a.x - cx) * nx + (a.y - cy) * ny < 0) {
      nx = -nx;
      ny = -ny;
    }
    const mx = (a.x + b.x) * 0.5;
    const my = (a.y + b.y) * 0.5;
    const ux = tx / len;
    const uy = ty / len;

    // Fine interior shoreline dip-pen relief ticks
    const tickDepth = 6 + rand() * 8;
    const slant = (rand() - 0.5) * 3.5;
    innerHatchParts.push(
      `M ${(mx - nx * 2.2).toFixed(1)} ${(my - ny * 2.2).toFixed(1)} L ${(mx - nx * tickDepth + ux * slant).toFixed(1)} ${(my - ny * tickDepth + uy * slant).toFixed(1)}`,
    );

    // Three concentric medieval map coastal sea-ripple strokes hugging coves & headlands
    const halfSpan = Math.min(26, Math.max(11, len * 0.52));
    for (const [offset, spanMul, targetArr] of [
      [11, 1.0, rippleParts],
      [21, 0.78, rippleParts],
      [32, 0.54, rippleOuterParts],
    ] as const) {
      if (offset === 32 && i % (hatchStep * 2) !== 0) {
        continue;
      }
      const sp = halfSpan * spanMul;
      const bow = 2.0 + rand() * 1.4;
      const x1 = mx + nx * offset - ux * sp;
      const y1 = my + ny * offset - uy * sp;
      const x2 = mx + nx * (offset + bow);
      const y2 = my + ny * (offset + bow);
      const x3 = mx + nx * offset + ux * sp;
      const y3 = my + ny * offset + uy * sp;
      targetArr.push(
        `M ${x1.toFixed(1)} ${y1.toFixed(1)} Q ${x2.toFixed(1)} ${y2.toFixed(1)} ${x3.toFixed(1)} ${y3.toFixed(1)}`,
      );
    }
  }

  return {
    outlineD: outlineParts.join(" "),
    innerHatchD: innerHatchParts.join(" "),
    rippleD: rippleParts.join(" "),
    rippleOuterD: rippleOuterParts.join(" "),
  };
}
