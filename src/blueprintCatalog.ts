import type {
  CompiledNpcLoop,
  NormalizedPoint,
  RegionCreationCategory,
  StructureAnchors,
  StructureConversionSpec,
  StructureSizeCategory,
} from "./apiTypes";
import type { MapScale } from "./inkStyle";
import type { ResourceBundle } from "./progressionEngine";
import type { InkIconId } from "./uiIcons";

export type BlueprintKind = "structure" | "npc";
export type BlueprintLayerRole = "map" | "structure" | "npc";

export const FALLBACK_CATALOG_CATEGORY = "Other" as const;
export const CATALOG_ALL_FILTER = "__all__" as const;
export const CATALOG_FAVORITES_FILTER = "__favorites__" as const;
export const DEFAULT_CATALOG_STORAGE_KEY = "cartographer.blueprintCatalog.v1" as const;

/**
 * Returns true for unique starter entities (the founding Main Castle and the
 * starting King/Ruler) that must NEVER be remembered in the reusable catalogs.
 */
export function isStarterUniqueBlueprint(entry: {
  isMainBuilding?: boolean;
  isRuler?: boolean;
}): boolean {
  return Boolean(entry.isMainBuilding || entry.isRuler);
}

export type FoundingBlockStage = "need_main_building" | "need_ruler" | "founded";

/**
 * Remembered builds/NPCs must never be opened or applied while placing the
 * founding Main Building or crowning the starting Ruler.
 */
export function isRememberedCatalogBlockedForFounding(
  kind: BlueprintKind,
  foundingStage: FoundingBlockStage,
): boolean {
  if (kind === "structure" && foundingStage === "need_main_building") {
    return true;
  }
  if (kind === "npc" && foundingStage === "need_ruler") {
    return true;
  }
  return false;
}

const MAX_DEFAULT_ENTRIES = 60;

export interface BlueprintEntry {
  id: string;
  signature: string;
  kind: BlueprintKind;
  role: BlueprintLayerRole;
  label: string;
  subject: string;
  npcRole?: string;
  scaleLevel: MapScale;
  tier: number;
  rawSvg: string;
  cacheKey?: string;
  aspectRatio: number;
  regionBounds?: { widthRatio: number; heightRatio: number };
  regionAreaRatio: number;
  cost: ResourceBundle;
  housingSlots: number;
  housingCost: number;
  foodUpkeep?: number;
  visitYield?: ResourceBundle;
  conversion?: StructureConversionSpec;
  workRoles?: string[];
  supportsRest?: boolean;
  sizeCategory?: StructureSizeCategory;
  recommendedScale?: number;
  anchors?: StructureAnchors;
  isMainBuilding?: boolean;
  isRuler?: boolean;
  creationCategory?: RegionCreationCategory;
  drawingPrompt?: string;
  concealsInside: boolean;
  canWork: boolean;
  grantsWorkYield: boolean;
  summary?: string;
  loop?: CompiledNpcLoop;
  loopInstruction?: string;
  catalogCategory: string;
  categorySource: "gemini" | "fallback";
  favorite: boolean;
  createdAt: number;
  lastUsedAt: number;
}

export interface RememberBlueprintInput {
  kind: BlueprintKind;
  role: BlueprintLayerRole;
  label: string;
  subject: string;
  npcRole?: string;
  scaleLevel: MapScale;
  tier: number;
  rawSvg: string;
  cacheKey?: string;
  aspectRatio: number;
  regionBounds?: { widthRatio: number; heightRatio: number };
  regionAreaRatio: number;
  cost: ResourceBundle;
  housingSlots: number;
  housingCost: number;
  foodUpkeep?: number;
  visitYield?: ResourceBundle;
  conversion?: StructureConversionSpec;
  workRoles?: string[];
  supportsRest?: boolean;
  sizeCategory?: StructureSizeCategory;
  recommendedScale?: number;
  anchors?: StructureAnchors;
  isMainBuilding?: boolean;
  isRuler?: boolean;
  creationCategory?: RegionCreationCategory;
  drawingPrompt?: string;
  concealsInside: boolean;
  canWork: boolean;
  grantsWorkYield: boolean;
  summary?: string;
  loop?: CompiledNpcLoop;
  loopInstruction?: string;
  catalogCategory?: string;
  categorySource?: "gemini" | "fallback";
}

export interface CatalogFilterOptions {
  kind?: BlueprintKind;
  category?: string;
  query?: string;
}

export interface CatalogCategorySummary {
  id: string;
  label: string;
  count: number;
  /** Raw SVG of the first remembered blueprint in this category (reused as icon). */
  iconPreviewSvg?: string;
  /** Existing hand-inked UI icon fallback (never generates new icons). */
  fallbackIconId: InkIconId;
  isVirtual?: boolean;
}

export interface BlueprintStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface BlueprintCatalogStoreOptions {
  storageKey?: string;
  storage?: BlueprintStorageLike | null;
  maxEntries?: number;
}

export type BlueprintCatalogListener = (
  entries: ReadonlyArray<BlueprintEntry>,
) => void;

export interface BlueprintCatalogStore {
  getAll(): ReadonlyArray<BlueprintEntry>;
  getByKind(kind: BlueprintKind): ReadonlyArray<BlueprintEntry>;
  getById(id: string): BlueprintEntry | undefined;
  getDynamicCategories(kind?: BlueprintKind): string[];
  remember(input: RememberBlueprintInput): BlueprintEntry | undefined;
  toggleFavorite(id: string): BlueprintEntry | undefined;
  updateCategory(
    id: string,
    category: string,
    source?: "gemini" | "fallback",
  ): BlueprintEntry | undefined;
  updateAnchors(id: string, anchors: StructureAnchors): BlueprintEntry | undefined;
  markUsed(id: string): BlueprintEntry | undefined;
  remove(id: string): boolean;
  clear(): void;
  subscribe(listener: BlueprintCatalogListener): () => void;
}

const GENERIC_CATEGORY_TOKENS = new Set([
  "",
  "other",
  "others",
  "unknown",
  "none",
  "n/a",
  "na",
  "null",
  "undefined",
  "misc",
  "miscellaneous",
  "general",
  "default",
  "uncategorized",
  "all",
  "favorites",
  "favourite",
  "favourites",
]);

function hashString(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

/**
 * Normalizes a Gemini-assigned catalog category into a concise 1-2 word Title Case
 * shelf label, falling back cleanly to `"Other"` whenever classification is missing,
 * ambiguous, or malformed. Case-insensitively reuses matching existing categories.
 */
export function normalizeCatalogCategory(
  raw: string | undefined | null,
  existingCategories: ReadonlyArray<string> = [],
): string {
  if (typeof raw !== "string") {
    return FALLBACK_CATALOG_CATEGORY;
  }
  const stripped = raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^A-Za-z0-9&\-\s/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!stripped) {
    return FALLBACK_CATALOG_CATEGORY;
  }

  const lower = stripped.toLowerCase();
  if (GENERIC_CATEGORY_TOKENS.has(lower)) {
    return FALLBACK_CATALOG_CATEGORY;
  }

  const words = stripped.split(" ").filter(Boolean).slice(0, 2);
  if (words.length === 0) {
    return FALLBACK_CATALOG_CATEGORY;
  }

  const formatted = words
    .map((word) => {
      if (word.toUpperCase() === "NPC" || word.toUpperCase() === "NPCS") {
        return word.toUpperCase() === "NPCS" ? "NPCs" : "NPC";
      }
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(" ")
    .slice(0, 24)
    .trim();

  if (!formatted || GENERIC_CATEGORY_TOKENS.has(formatted.toLowerCase())) {
    return FALLBACK_CATALOG_CATEGORY;
  }

  const matchExisting = existingCategories.find(
    (existing) => existing.toLowerCase() === formatted.toLowerCase(),
  );
  return matchExisting ?? formatted;
}

/**
 * Selects an existing hand-inked UI icon from `uiIcons.ts` for a catalog category.
 * Used only when a category has no remembered artwork preview (never generates new icons).
 */
export function pickExistingIconForCategory(
  categoryLabel: string,
  sampleEntry?: Pick<BlueprintEntry, "kind" | "role" | "housingSlots" | "creationCategory">,
): InkIconId {
  const lower = categoryLabel.trim().toLowerCase();
  if (/\b(npcs?|folk|townsfolk|villagers?|artisans?|guards?|entertainers?|travelers?|characters?|people)\b/.test(lower)) {
    return "tool-npc";
  }
  if (/\b(houses?|housing|homes?|dwellings?|inns?|taverns?|cottages?|civic|halls?|quarters?)\b/.test(lower)) {
    return "res-housing";
  }
  if (/\b(workshops?|crafts?|farms?|mills?|forges?|guilds?|suppl(?:y|ies)|industry|trade|storage)\b/.test(lower)) {
    return "res-supplies";
  }
  if (/\b(markets?|shops?|merchants?|banks?|treasury|coins?|commerce|bazaars?)\b/.test(lower)) {
    return "res-coins";
  }
  if (/\b(landmarks?|maps?|regions?|districts?|forts?|fortifications?|castles?|towers?|defense|walls?|gates?|roads?|bridges?|harbors?|docks?)\b/.test(lower)) {
    return "tool-scale";
  }
  if (sampleEntry) {
    if (sampleEntry.kind === "npc" || sampleEntry.role === "npc") {
      return "tool-npc";
    }
    if (sampleEntry.role === "map" || sampleEntry.creationCategory === "landmark") {
      return "tool-scale";
    }
    if (sampleEntry.housingSlots > 0) {
      return "res-housing";
    }
  }
  return "res-ink";
}

export function computeBlueprintSignature(input: {
  kind: BlueprintKind;
  role: BlueprintLayerRole;
  label: string;
  subject: string;
  npcRole?: string;
  scaleLevel: MapScale;
  tier: number;
  rawSvg: string;
  cacheKey?: string;
}): string {
  const artKey = input.cacheKey?.trim() || hashString(input.rawSvg.slice(0, 4096) + String(input.rawSvg.length));
  const core = [
    input.kind,
    input.role,
    input.scaleLevel,
    `t${input.tier}`,
    input.label.trim().toLowerCase(),
    (input.npcRole ?? "").trim().toLowerCase(),
    artKey,
  ].join("|");
  return `bp-${hashString(core)}`;
}

export function buildCategorySummaries(
  entries: ReadonlyArray<BlueprintEntry>,
): CatalogCategorySummary[] {
  const favCount = entries.reduce((acc, e) => acc + (e.favorite ? 1 : 0), 0);
  const byCategory = new Map<string, BlueprintEntry[]>();

  for (const entry of entries) {
    const cat = normalizeCatalogCategory(entry.catalogCategory);
    const list = byCategory.get(cat);
    if (list) {
      list.push(entry);
    } else {
      byCategory.set(cat, [entry]);
    }
  }

  const dynamicNames = Array.from(byCategory.keys()).sort((a, b) => {
    if (a === FALLBACK_CATALOG_CATEGORY && b !== FALLBACK_CATALOG_CATEGORY) {
      return 1;
    }
    if (b === FALLBACK_CATALOG_CATEGORY && a !== FALLBACK_CATALOG_CATEGORY) {
      return -1;
    }
    const countDiff = (byCategory.get(b)?.length ?? 0) - (byCategory.get(a)?.length ?? 0);
    if (countDiff !== 0) {
      return countDiff;
    }
    return a.localeCompare(b);
  });

  const allIconId: InkIconId =
    entries.length > 0 && entries.every((entry) => entry.kind === "npc")
      ? "tool-npc"
      : "res-ink";

  const summaries: CatalogCategorySummary[] = [
    {
      id: CATALOG_ALL_FILTER,
      label: "All",
      count: entries.length,
      fallbackIconId: allIconId,
      isVirtual: true,
    },
  ];

  // Hide the Favorites category whenever its count is 0.
  if (favCount > 0) {
    summaries.push({
      id: CATALOG_FAVORITES_FILTER,
      label: "Favorites",
      count: favCount,
      fallbackIconId: "res-coins",
      isVirtual: true,
    });
  }

  for (const catName of dynamicNames) {
    const items = byCategory.get(catName) ?? [];
    const first = items[0];
    summaries.push({
      id: catName,
      label: catName,
      count: items.length,
      ...(first?.rawSvg ? { iconPreviewSvg: first.rawSvg } : {}),
      fallbackIconId: pickExistingIconForCategory(catName, first),
    });
  }

  return summaries;
}

export function filterBlueprints(
  entries: ReadonlyArray<BlueprintEntry>,
  options: CatalogFilterOptions = {},
): BlueprintEntry[] {
  const kind = options.kind;
  const category = options.category ?? CATALOG_ALL_FILTER;
  const query = (options.query ?? "").trim().toLowerCase();
  const terms = query ? query.split(/\s+/).filter(Boolean) : [];

  const filtered = entries.filter((entry) => {
    if (kind !== undefined && entry.kind !== kind) {
      return false;
    }
    if (category === CATALOG_FAVORITES_FILTER) {
      if (!entry.favorite) {
        return false;
      }
    } else if (category !== CATALOG_ALL_FILTER) {
      if (entry.catalogCategory.toLowerCase() !== category.toLowerCase()) {
        return false;
      }
    }

    if (terms.length === 0) {
      return true;
    }

    const haystack = [
      entry.label,
      entry.subject,
      entry.npcRole ?? "",
      entry.catalogCategory,
      entry.kind,
      entry.role,
      entry.scaleLevel,
      `t${entry.tier}`,
      entry.sizeCategory ?? "",
      entry.creationCategory ?? "",
      entry.summary ?? "",
      entry.loop?.summary ?? "",
      entry.concealsInside ? "enclosed interior" : "open-air outdoor",
      entry.kind === "npc"
        ? entry.canWork && entry.grantsWorkYield
          ? "working worker"
          : "playful non-working no yield"
        : entry.housingSlots > 0
          ? "housing shelter"
          : "",
    ]
      .join(" ")
      .toLowerCase();

    return terms.every((term) => haystack.includes(term));
  });

  // Keep Favorites subtly lifted when browsing All/Search, then most recently used.
  return filtered.sort((a, b) => {
    if (category === CATALOG_ALL_FILTER && query === "" && a.favorite !== b.favorite) {
      return a.favorite ? -1 : 1;
    }
    return b.lastUsedAt - a.lastUsedAt || b.createdAt - a.createdAt;
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseBundle(raw: unknown): ResourceBundle {
  if (!isRecord(raw)) {
    return { ink: 0, coins: 0, supplies: 0 };
  }
  const num = (v: unknown): number =>
    typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : 0;
  return {
    ink: num(raw["ink"]),
    coins: num(raw["coins"]),
    supplies: num(raw["supplies"]),
  };
}

function parseAnchorPoint(raw: unknown): NormalizedPoint | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const x = raw["x"];
  const y = raw["y"];
  if (typeof x !== "number" || !Number.isFinite(x) || typeof y !== "number" || !Number.isFinite(y)) {
    return undefined;
  }
  return {
    x: Math.max(0.05, Math.min(0.95, x)),
    y: Math.max(0.05, Math.min(0.98, y)),
  };
}

function parseAnchors(raw: unknown): StructureAnchors | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const door = parseAnchorPoint(raw["door"]);
  const workSpot = parseAnchorPoint(raw["workSpot"]);
  const restSpot = parseAnchorPoint(raw["restSpot"]);
  if (!door && !workSpot && !restSpot) {
    return undefined;
  }
  const anchors: StructureAnchors = {};
  if (door) anchors.door = door;
  if (workSpot) anchors.workSpot = workSpot;
  if (restSpot) anchors.restSpot = restSpot;
  return anchors;
}

function parsePersistedEntry(raw: unknown): BlueprintEntry | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const id = typeof raw["id"] === "string" && raw["id"].trim() ? raw["id"].trim() : undefined;
  const rawSvg =
    typeof raw["rawSvg"] === "string" && /<svg\b/i.test(raw["rawSvg"]) && /<\/svg>/i.test(raw["rawSvg"])
      ? raw["rawSvg"]
      : undefined;
  const label =
    typeof raw["label"] === "string" && raw["label"].trim()
      ? raw["label"].trim()
      : undefined;
  if (!id || !rawSvg || !label) {
    return undefined;
  }
  // Never load or retain unique starter entities (Main Castle / starting King/Ruler) in catalogs.
  if (raw["isMainBuilding"] === true || raw["isRuler"] === true) {
    return undefined;
  }

  const kind: BlueprintKind = raw["kind"] === "npc" ? "npc" : "structure";
  const rawRole = raw["role"];
  const role: BlueprintLayerRole =
    rawRole === "map" || rawRole === "npc" || rawRole === "structure"
      ? rawRole
      : kind === "npc"
        ? "npc"
        : "structure";
  const rawScale = raw["scaleLevel"];
  const scaleLevel: MapScale =
    rawScale === "city" ||
    rawScale === "district" ||
    rawScale === "region" ||
    rawScale === "continent"
      ? rawScale
      : "town";
  const tier =
    typeof raw["tier"] === "number" && Number.isFinite(raw["tier"])
      ? Math.max(1, Math.min(5, Math.round(raw["tier"])))
      : 1;
  const subject =
    typeof raw["subject"] === "string" && raw["subject"].trim()
      ? raw["subject"].trim()
      : label;
  const aspectRatio =
    typeof raw["aspectRatio"] === "number" &&
    Number.isFinite(raw["aspectRatio"]) &&
    raw["aspectRatio"] > 0.05 &&
    raw["aspectRatio"] < 20
      ? raw["aspectRatio"]
      : 1;
  const regionAreaRatio =
    typeof raw["regionAreaRatio"] === "number" &&
    Number.isFinite(raw["regionAreaRatio"]) &&
    raw["regionAreaRatio"] > 0
      ? Math.min(1, raw["regionAreaRatio"])
      : 0.06;

  const entry: BlueprintEntry = {
    id,
    signature:
      typeof raw["signature"] === "string" && raw["signature"].trim()
        ? raw["signature"].trim()
        : computeBlueprintSignature({
            kind,
            role,
            label,
            subject,
            scaleLevel,
            tier,
            rawSvg,
          }),
    kind,
    role,
    label,
    subject,
    scaleLevel,
    tier,
    rawSvg,
    aspectRatio,
    regionAreaRatio,
    cost: parseBundle(raw["cost"]),
    housingSlots:
      typeof raw["housingSlots"] === "number" && Number.isFinite(raw["housingSlots"])
        ? Math.max(0, Math.round(raw["housingSlots"]))
        : 0,
    housingCost:
      typeof raw["housingCost"] === "number" && Number.isFinite(raw["housingCost"])
        ? Math.max(0, Math.round(raw["housingCost"]))
        : kind === "npc"
          ? 1
          : 0,
    concealsInside: Boolean(raw["concealsInside"]),
    canWork: raw["canWork"] === undefined ? true : Boolean(raw["canWork"]),
    grantsWorkYield:
      raw["grantsWorkYield"] === undefined ? true : Boolean(raw["grantsWorkYield"]),
    catalogCategory: normalizeCatalogCategory(
      typeof raw["catalogCategory"] === "string" ? raw["catalogCategory"] : undefined,
    ),
    categorySource: raw["categorySource"] === "gemini" ? "gemini" : "fallback",
    favorite: Boolean(raw["favorite"]),
    createdAt:
      typeof raw["createdAt"] === "number" && Number.isFinite(raw["createdAt"])
        ? raw["createdAt"]
        : Date.now(),
    lastUsedAt:
      typeof raw["lastUsedAt"] === "number" && Number.isFinite(raw["lastUsedAt"])
        ? raw["lastUsedAt"]
        : Date.now(),
  };

  if (typeof raw["npcRole"] === "string" && raw["npcRole"].trim()) {
    entry.npcRole = raw["npcRole"].trim();
  }
  if (typeof raw["cacheKey"] === "string" && raw["cacheKey"].trim()) {
    entry.cacheKey = raw["cacheKey"].trim();
  }
  if (isRecord(raw["regionBounds"])) {
    const wr = raw["regionBounds"]["widthRatio"];
    const hr = raw["regionBounds"]["heightRatio"];
    if (
      typeof wr === "number" &&
      typeof hr === "number" &&
      Number.isFinite(wr) &&
      Number.isFinite(hr) &&
      wr > 0 &&
      hr > 0
    ) {
      entry.regionBounds = { widthRatio: wr, heightRatio: hr };
    }
  }
  if (typeof raw["foodUpkeep"] === "number" && Number.isFinite(raw["foodUpkeep"])) {
    entry.foodUpkeep = Math.max(0, Math.min(6, Math.round(raw["foodUpkeep"])));
  } else if (kind === "npc") {
    entry.foodUpkeep = entry.canWork ? 2 : 1;
  }
  if (isRecord(raw["visitYield"])) {
    entry.visitYield = parseBundle(raw["visitYield"]);
  }
  if (isRecord(raw["conversion"])) {
    const c = raw["conversion"];
    const t = c["trigger"];
    const inp = parseBundle(c["input"]);
    const out = parseBundle(c["output"]);
    if (
      (inp.ink > 0 || inp.coins > 0 || inp.supplies > 0) &&
      (out.ink > 0 || out.coins > 0 || out.supplies > 0)
    ) {
      entry.conversion = {
        input: inp,
        output: out,
        trigger: t === "patron" || t === "worker" || t === "any" ? t : "worker",
        description:
          typeof c["description"] === "string" ? c["description"].trim() : "",
      };
    }
  }
  if (Array.isArray(raw["workRoles"])) {
    const roles = raw["workRoles"]
      .filter((r): r is string => typeof r === "string" && r.trim().length > 0)
      .map((r) => r.trim())
      .slice(0, 6);
    if (roles.length > 0) {
      entry.workRoles = roles;
    }
  }
  if (typeof raw["supportsRest"] === "boolean") {
    entry.supportsRest = raw["supportsRest"];
  }
  const rawSize = raw["sizeCategory"];
  if (
    rawSize === "small" ||
    rawSize === "medium" ||
    rawSize === "large" ||
    rawSize === "grand"
  ) {
    entry.sizeCategory = rawSize;
  }
  if (
    typeof raw["recommendedScale"] === "number" &&
    Number.isFinite(raw["recommendedScale"]) &&
    raw["recommendedScale"] > 0.2 &&
    raw["recommendedScale"] < 4
  ) {
    entry.recommendedScale = raw["recommendedScale"];
  }
  const parsedAnchors = parseAnchors(raw["anchors"]);
  if (parsedAnchors) {
    entry.anchors = parsedAnchors;
  }
  if (raw["isMainBuilding"] === true) {
    entry.isMainBuilding = true;
  }
  if (raw["isRuler"] === true) {
    entry.isRuler = true;
  }
  const rawCreation = raw["creationCategory"];
  if (
    rawCreation === "nature" ||
    rawCreation === "structure" ||
    rawCreation === "landmark" ||
    rawCreation === "creative"
  ) {
    entry.creationCategory = rawCreation;
  }
  if (typeof raw["drawingPrompt"] === "string" && raw["drawingPrompt"].trim()) {
    entry.drawingPrompt = raw["drawingPrompt"].trim();
  }
  if (typeof raw["summary"] === "string" && raw["summary"].trim()) {
    entry.summary = raw["summary"].trim();
  }
  if (isRecord(raw["loop"]) && Array.isArray(raw["loop"]["steps"])) {
    entry.loop = raw["loop"] as unknown as CompiledNpcLoop;
  }
  if (typeof raw["loopInstruction"] === "string" && raw["loopInstruction"].trim()) {
    entry.loopInstruction = raw["loopInstruction"].trim();
  }
  return entry;
}

function getDefaultBrowserStorage(): BlueprintStorageLike | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createBlueprintCatalogStore(
  options: BlueprintCatalogStoreOptions = {},
): BlueprintCatalogStore {
  const storageKey = options.storageKey ?? DEFAULT_CATALOG_STORAGE_KEY;
  const storage =
    options.storage !== undefined ? options.storage : getDefaultBrowserStorage();
  const maxEntries = Math.max(8, options.maxEntries ?? MAX_DEFAULT_ENTRIES);

  let entries: BlueprintEntry[] = [];
  const listeners = new Set<BlueprintCatalogListener>();

  // Load persisted entries safely on startup.
  if (storage) {
    try {
      const rawText = storage.getItem(storageKey);
      if (rawText) {
        const parsed = JSON.parse(rawText) as unknown;
        const arr = Array.isArray(parsed)
          ? parsed
          : isRecord(parsed) && Array.isArray(parsed["entries"])
            ? parsed["entries"]
            : [];
        const loaded: BlueprintEntry[] = [];
        const seenIds = new Set<string>();
        for (const item of arr) {
          const entry = parsePersistedEntry(item);
          if (entry && !seenIds.has(entry.id)) {
            seenIds.add(entry.id);
            loaded.push(entry);
          }
        }
        entries = loaded.slice(0, maxEntries);
      }
    } catch {
      entries = [];
    }
  }

  const persist = (): void => {
    if (!storage) {
      return;
    }
    const payload = () =>
      JSON.stringify({
        v: 1,
        entries,
      });

    try {
      storage.setItem(storageKey, payload());
    } catch {
      // Gracefully trim oldest non-favorite entries on localStorage quota errors.
      while (entries.length > 1) {
        let victimIdx = -1;
        for (let i = entries.length - 1; i >= 0; i -= 1) {
          if (!entries[i]?.favorite) {
            victimIdx = i;
            break;
          }
        }
        if (victimIdx < 0) {
          victimIdx = entries.length - 1;
        }
        entries.splice(victimIdx, 1);
        try {
          storage.setItem(storageKey, payload());
          return;
        } catch {
          // Continue trimming until storage accepts the payload.
        }
      }
    }
  };

  const emit = (): void => {
    const snapshot = entries.slice();
    for (const listener of listeners) {
      listener(snapshot);
    }
  };

  const getByKind = (kind: BlueprintKind): ReadonlyArray<BlueprintEntry> =>
    entries.filter((entry) => entry.kind === kind);

  const getDynamicCategories = (kind?: BlueprintKind): string[] => {
    const set = new Set<string>();
    for (const entry of entries) {
      if (kind !== undefined && entry.kind !== kind) {
        continue;
      }
      if (entry.catalogCategory && entry.catalogCategory !== FALLBACK_CATALOG_CATEGORY) {
        set.add(entry.catalogCategory);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  };

  const remember = (input: RememberBlueprintInput): BlueprintEntry | undefined => {
    if (isStarterUniqueBlueprint(input)) {
      return undefined;
    }
    const now = Date.now();
    const signature = computeBlueprintSignature(input);
    const existingIdx = entries.findIndex((e) => e.signature === signature);
    const existing = existingIdx >= 0 ? entries[existingIdx] : undefined;
    const dynamicCats = getDynamicCategories(input.kind);

    const normalizedCat = input.catalogCategory
      ? normalizeCatalogCategory(input.catalogCategory, dynamicCats)
      : existing?.catalogCategory ?? FALLBACK_CATALOG_CATEGORY;
    const categorySource: "gemini" | "fallback" =
      input.categorySource === "gemini" && normalizedCat !== FALLBACK_CATALOG_CATEGORY
        ? "gemini"
        : existing?.categorySource === "gemini" &&
            normalizedCat === existing.catalogCategory
          ? "gemini"
          : "fallback";

    const nextEntry: BlueprintEntry = {
      id: existing?.id ?? `${signature}-${now.toString(36)}`,
      signature,
      kind: input.kind,
      role: input.role,
      label: input.label.trim() || "Creation",
      subject: input.subject.trim() || input.label.trim() || "Creation",
      ...(input.npcRole !== undefined ? { npcRole: input.npcRole } : {}),
      scaleLevel: input.scaleLevel,
      tier: Math.max(1, Math.min(5, Math.round(input.tier))),
      rawSvg: input.rawSvg,
      ...(input.cacheKey !== undefined ? { cacheKey: input.cacheKey } : {}),
      aspectRatio:
        Number.isFinite(input.aspectRatio) && input.aspectRatio > 0
          ? input.aspectRatio
          : 1,
      ...(input.regionBounds !== undefined
        ? { regionBounds: { ...input.regionBounds } }
        : {}),
      regionAreaRatio:
        Number.isFinite(input.regionAreaRatio) && input.regionAreaRatio > 0
          ? input.regionAreaRatio
          : 0.06,
      cost: { ...input.cost },
      housingSlots: Math.max(0, Math.round(input.housingSlots)),
      housingCost: Math.max(0, Math.round(input.housingCost)),
      ...(input.foodUpkeep !== undefined
        ? { foodUpkeep: Math.max(0, Math.min(6, Math.round(input.foodUpkeep))) }
        : {}),
      ...(input.visitYield !== undefined
        ? { visitYield: { ...input.visitYield } }
        : {}),
      ...(input.conversion !== undefined
        ? {
            conversion: {
              input: { ...input.conversion.input },
              output: { ...input.conversion.output },
              trigger: input.conversion.trigger,
              description: input.conversion.description,
            },
          }
        : {}),
      ...(input.workRoles !== undefined
        ? { workRoles: [...input.workRoles] }
        : {}),
      ...(input.supportsRest !== undefined
        ? { supportsRest: input.supportsRest }
        : {}),
      ...(input.sizeCategory !== undefined ? { sizeCategory: input.sizeCategory } : {}),
      ...(input.recommendedScale !== undefined
        ? { recommendedScale: input.recommendedScale }
        : existing?.recommendedScale !== undefined
          ? { recommendedScale: existing.recommendedScale }
          : {}),
      ...(input.anchors !== undefined
        ? { anchors: input.anchors }
        : existing?.anchors !== undefined
          ? { anchors: existing.anchors }
          : {}),
      ...(input.isMainBuilding ? { isMainBuilding: true } : {}),
      ...(input.isRuler ? { isRuler: true } : {}),
      ...(input.creationCategory !== undefined
        ? { creationCategory: input.creationCategory }
        : {}),
      ...(input.drawingPrompt !== undefined
        ? { drawingPrompt: input.drawingPrompt }
        : {}),
      concealsInside: input.concealsInside,
      canWork: input.canWork,
      grantsWorkYield: input.grantsWorkYield,
      ...(input.summary !== undefined ? { summary: input.summary } : {}),
      ...(input.loop !== undefined
        ? { loop: JSON.parse(JSON.stringify(input.loop)) as CompiledNpcLoop }
        : {}),
      ...(input.loopInstruction !== undefined
        ? { loopInstruction: input.loopInstruction }
        : {}),
      catalogCategory: normalizedCat,
      categorySource,
      favorite: existing?.favorite ?? false,
      createdAt: existing?.createdAt ?? now,
      lastUsedAt: now,
    };

    if (existingIdx >= 0) {
      entries.splice(existingIdx, 1);
    }
    entries.unshift(nextEntry);

    // Enforce bounded catalog size without evicting Favorites when possible.
    while (entries.length > maxEntries) {
      let victimIdx = -1;
      for (let i = entries.length - 1; i >= 0; i -= 1) {
        if (!entries[i]?.favorite) {
          victimIdx = i;
          break;
        }
      }
      entries.splice(victimIdx >= 0 ? victimIdx : entries.length - 1, 1);
    }

    persist();
    emit();
    return nextEntry;
  };

  const toggleFavorite = (id: string): BlueprintEntry | undefined => {
    const target = entries.find((e) => e.id === id);
    if (!target) {
      return undefined;
    }
    target.favorite = !target.favorite;
    persist();
    emit();
    return target;
  };

  const updateCategory = (
    id: string,
    category: string,
    source: "gemini" | "fallback" = "gemini",
  ): BlueprintEntry | undefined => {
    const target = entries.find((e) => e.id === id);
    if (!target) {
      return undefined;
    }
    const normalized = normalizeCatalogCategory(
      category,
      getDynamicCategories(target.kind),
    );
    const nextSource: "gemini" | "fallback" =
      source === "gemini" && normalized !== FALLBACK_CATALOG_CATEGORY
        ? "gemini"
        : "fallback";
    if (target.catalogCategory === normalized && target.categorySource === nextSource) {
      return target;
    }
    target.catalogCategory = normalized;
    target.categorySource = nextSource;
    persist();
    emit();
    return target;
  };

  const updateAnchors = (
    id: string,
    anchors: StructureAnchors,
  ): BlueprintEntry | undefined => {
    const target = entries.find((e) => e.id === id);
    if (!target) {
      return undefined;
    }
    target.anchors = anchors;
    persist();
    emit();
    return target;
  };

  const markUsed = (id: string): BlueprintEntry | undefined => {
    const target = entries.find((e) => e.id === id);
    if (!target) {
      return undefined;
    }
    target.lastUsedAt = Date.now();
    persist();
    emit();
    return target;
  };

  const remove = (id: string): boolean => {
    const idx = entries.findIndex((e) => e.id === id);
    if (idx < 0) {
      return false;
    }
    entries.splice(idx, 1);
    persist();
    emit();
    return true;
  };

  const clear = (): void => {
    if (entries.length === 0) {
      return;
    }
    entries = [];
    persist();
    emit();
  };

  const subscribe = (listener: BlueprintCatalogListener): (() => void) => {
    listeners.add(listener);
    listener(entries.slice());
    return () => {
      listeners.delete(listener);
    };
  };

  return {
    getAll: () => entries.slice(),
    getByKind,
    getById: (id) => entries.find((e) => e.id === id),
    getDynamicCategories,
    remember,
    toggleFavorite,
    updateCategory,
    updateAnchors,
    markUsed,
    remove,
    clear,
    subscribe,
  };
}
