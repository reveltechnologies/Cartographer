import type { DrawingKind, RegionCreationCategory } from "./apiTypes";

export type MapScale = "town" | "city" | "district" | "region" | "continent";

export const MAP_SCALES: ReadonlyArray<{
  id: MapScale;
  label: string;
  placeholder: string;
  hint: string;
}> = [
  {
    id: "town",
    label: "Town",
    placeholder: "e.g. tavern, blacksmith, market stall, well, town gate, lane...",
    hint: "Small-town scale: draw buildings, wells, stalls, gates, and lanes",
  },
  {
    id: "city",
    label: "City",
    placeholder: "e.g. guildhall, cathedral, grand market, stone walls, university, townhouses...",
    hint: "Medieval city scale: draw grand guilds, markets, cathedrals, plazas, and civic halls",
  },
  {
    id: "district",
    label: "District",
    placeholder: "e.g. harbor quarter, market square, timber mill yard, chapel block...",
    hint: "District scale: draw clustered blocks, squares, docks, and courtyards",
  },
  {
    id: "region",
    label: "Region",
    placeholder: "e.g. river valley with bridge and forest, coastal bay with lighthouse...",
    hint: "Region scale: expand outward into valleys, roads, rivers, and shires",
  },
  {
    id: "continent",
    label: "Continent",
    placeholder: "e.g. northern archipelago with mountain spine, kingdom peninsula...",
    hint: "Continent scale: chart coastlines, mountain ranges, and realm borders",
  },
];

export const TOWN_PROMPT_SUGGESTIONS: ReadonlyArray<string> = [
  "tavern",
  "blacksmith",
  "market stall",
  "stone well",
  "town gate",
  "cobblestone lane",
];

export const MAIN_BUILDING_SUGGESTIONS: ReadonlyArray<string> = [
  "Royal Keep",
  "Town Hall",
  "Stone Stronghold",
  "Lord's Manor",
];

export const RULER_NPC_SUGGESTIONS: ReadonlyArray<string> = [
  "Medieval King",
  "Medieval Queen",
  "Lord Steward",
  "High Sovereign",
];

export interface TownNpcPreset {
  id: string;
  name: string;
  role: string;
  appearance: string;
  defaultRoutine: string;
  canWork?: boolean;
}

export const TOWN_NPC_PRESETS: ReadonlyArray<TownNpcPreset> = [
  {
    id: "tavern-keeper",
    name: "Bram",
    role: "tavern keeper",
    appearance: "medieval tavern keeper wiping a wooden mug",
    defaultRoutine:
      "Sweep the tavern porch, fetch water at the stone well, tend the tavern bar, then rest by the hearth.",
    canWork: true,
  },
  {
    id: "baker",
    name: "Maren",
    role: "baker",
    appearance: "medieval town baker carrying a basket of bread",
    defaultRoutine:
      "Bake loaves at the bakery, deliver bread to the market stall, chat by the stone well, and return to rest.",
    canWork: true,
  },
  {
    id: "guard",
    name: "Garrick",
    role: "town guard",
    appearance: "medieval town guard holding a halberd and lantern",
    defaultRoutine:
      "Stand watch at the town gate, patrol along the cobblestone lane past the blacksmith and tavern, then report back to the gate.",
    canWork: true,
  },
  {
    id: "traveler",
    name: "Sera",
    role: "traveler",
    appearance: "cloaked medieval traveler with a walking staff and pack",
    defaultRoutine:
      "Arrive at the town gate, trade trinkets at the market stall, inspect horseshoes at the blacksmith, and rest at the tavern.",
    canWork: true,
  },
  {
    id: "joker",
    name: "Pip",
    role: "town joker",
    appearance: "medieval town jester in a belled cap juggling wooden balls",
    defaultRoutine:
      "Skip through the town square, tell jokes outside the tavern, sing playful ditties by the stone well, and nap in the garden.",
    canWork: false,
  },
];

export const MIN_STRUCTURE_TIER = 1;
export const MAX_STRUCTURE_TIER = 5;

export interface TierDescriptor {
  tier: number;
  title: string;
  architecturalDetail: string;
}

const TIER_DESCRIPTORS: ReadonlyArray<TierDescriptor> = [
  {
    tier: 1,
    title: "Modest",
    architecturalDetail: "small modest medieval",
  },
  {
    tier: 2,
    title: "Sturdy",
    architecturalDetail: "two-story timber-framed medieval",
  },
  {
    tier: 3,
    title: "Prosperous",
    architecturalDetail: "large stone and timber medieval guild",
  },
  {
    tier: 4,
    title: "Grand",
    architecturalDetail: "grand fortified stone medieval",
  },
  {
    tier: 5,
    title: "Masterwork",
    architecturalDetail: "ornate monumental medieval citadel",
  },
];

// Concise bold calligraphic dip-pen ink phrasing that F13 Espresso draws cleanly without tripping 422;
// svgSanitizer.ts additionally converts painted fills into open parchment cores,
// varied-weight bold dip-pen outlines, architectural corner overshoots, organic nib texture, and airy pen hatching.
export const STRICT_2D_FRONT_VIEW_GUARDRAIL =
  "strictly flat 2D orthographic front-facing elevation view, straight-on frontal silhouette, zero 3D angle, no diagonal perspective, no isometric tilt, no vanishing point depth, no distant foreshortening";

export const NPC_FULL_BODY_FRAMING_GUARDRAIL =
  "full-body standing character shown completely from boots and feet at the bottom to head at the top, entire legs and shoes clearly visible, strictly flat 2D straight-on front-facing view, zero 3D angle, no isometric tilt, no distant foreshortening, not a bust, not waist-up, not cropped";

const STRUCTURE_NO_PEOPLE_GUARDRAIL =
  `empty uninhabited medieval architectural building exterior map landmark only, roof walls and doorway, ${STRICT_2D_FRONT_VIEW_GUARDRAIL}, strictly no people, no humans, no characters, no sitting workers, no figures, no portraits`;

const NATURE_NO_BUILDING_GUARDRAIL =
  `pure medieval natural organic scenery subject only, ${STRICT_2D_FRONT_VIEW_GUARDRAIL}, strictly uninhabited, no people, no humans, no characters, no portraits`;

const LANDMARK_NO_PEOPLE_GUARDRAIL =
  `isolated outdoor medieval map landmark or prop only, ${STRICT_2D_FRONT_VIEW_GUARDRAIL}, strictly no people, no humans, no characters, no sitting workers, no portraits`;

const CREATIVE_FAITHFUL_GUARDRAIL =
  `faithful hand-drawn medieval fantasy illustration of this exact subject only, ${STRICT_2D_FRONT_VIEW_GUARDRAIL}, strictly uninhabited, no people, no humans, no characters, no portraits`;

const STRUCTURE_INK_STYLE_SUFFIX =
  "bold hand-inked dip pen black ink architectural illustration, thick and thin nib linework, crisp dark outlines, open unshaded white interiors, clear gaps between lines, sparse curved ink hatching, no faint pencil lines, no solid black fills, no grey shading";

const ORGANIC_INK_STYLE_SUFFIX =
  "bold hand-inked dip pen black ink illustration, thick and thin nib linework, crisp dark outlines, open unshaded white interiors, clear gaps between lines, sparse curved ink hatching, no faint pencil lines, no solid black fills, no grey shading";

const NPC_INK_STYLE_SUFFIX =
  "bold hand-inked dip pen black ink illustration, expressive thick and thin nib outlines, open unshaded white interior, clear gaps between lines, sparse curved pen hatching, no faint pencil lines, no solid black fills, no grey shading";

const CREATIVE_SUBJECT_PATTERN =
  /\b(floating|flying|portal|hourglass|astrolabe|orrery|airship|clockwork|celestial|arcane|enchanted|levitating|ethereal|constellation|teleporter|dimensional)\b/i;

const NATURE_SUBJECT_PATTERN =
  /\b(tree|trees|oak|pine|willow|birch|elder|sapling|forest|woods|grove|bush|shrub|hedge|flower|flowers|blossom|vine|vines|ivy|mushroom|mushrooms|toadstool|fungus|pond|lake|waterfall|cascade|spring|geyser|river|stream|brook|rock|rocks|boulder|boulders|cliff|crag|mountain|hill|hillock|meadow|glade|clearing|cave|cavern|crystal|crystals|garden|orchard|reef|swamp|marsh|oasis|volcano|island)\b/i;

const ARCHITECTURAL_PLACE_EXPANSIONS: ReadonlyArray<{
  pattern: RegExp;
  replacement: string;
}> = [
  {
    pattern: /^(?:town\s+)?(?:blacksmith|blacksmith'?s)$/i,
    replacement:
      "blacksmith forge workshop building exterior with stone chimney, pitched roof, timber walls, and doorway",
  },
  {
    pattern: /^(?:town\s+)?(?:smith|smithy)$/i,
    replacement:
      "smithy forge workshop building exterior with stone chimney, pitched roof, timber walls, and doorway",
  },
  {
    pattern: /^(?:town\s+)?(?:tavern|inn|alehouse|pub)$/i,
    replacement:
      "tavern inn building exterior with pitched roof, stone chimney, timber walls, and arched doorway",
  },
  {
    pattern: /^(?:town\s+)?(?:bakery|baker|baker'?s)$/i,
    replacement:
      "bakery shop building exterior with brick oven chimney, pitched roof, stone and timber walls, and doorway",
  },
  {
    pattern: /^(?:town\s+)?(?:market|market\s+stall|bazaar)$/i,
    replacement:
      "empty market stall structure exterior with wooden canopy roof, timber posts, shelves, and crates",
  },
];

const TRADE_OCCUPATION_PATTERN =
  /\b(blacksmith|smith|baker|butcher|carpenter|apothecary|alchemist|herbalist|tailor|cobbler|weaver|tanner|fletcher|armorer|potter|jeweler|scribe|merchant|woodcutter|miller|healer|brewer|chandler|cooper|mason|tinker|fishmonger)\b/i;

const OUTDOOR_LANDMARK_PATTERN =
  /\b(well|gate|bridge|lane|road|street|alley|path|fountain|arch|dock|pier|wall|courtyard|square|yard|monument|statue|obelisk|plaza|harbor|wharf)\b/i;

const EXPLICIT_BUILDING_NOUN_PATTERN =
  /\b(building|house|treehouse|shop|workshop|smithy|forge|hall|cottage|tower|mill|windmill|watermill|chapel|church|abbey|barn|stable|stables|warehouse|granary|shed|hut|cabin|manor|citadel|fortress|keep|castle|pavilion|booth|stall|inn|tavern|lighthouse|library|guildhall|watchtower|bakery|brewery|armory|tannery|barracks|temple|shrine|bazaar|market)\b/i;

const LANDMARK_PROP_PATTERN =
  /\b(well|gate|bridge|lane|road|street|alley|path|fountain|arch|archway|dock|pier|wall|courtyard|square|yard|monument|statue|obelisk|plaza|harbor|wharf|lantern|lamp|lamppost|campfire|bonfire|altar|signpost|banner|cart|wagon|boat|ship|totem|pillar|ruins|stone circle|menhir|cairn)\b/i;

/**
 * Classifies a player's creation prompt into nature, structure, landmark, or creative
 * so natural and imaginative subjects (like a giant magical tree with hanging lights)
 * are never forced into house/building assumptions.
 */
export function classifyCreationCategory(subject: string): RegionCreationCategory {
  const cleaned = subject.trim().replace(/\s+/g, " ");
  if (!cleaned) {
    return "creative";
  }

  for (const entry of ARCHITECTURAL_PLACE_EXPANSIONS) {
    if (entry.pattern.test(cleaned)) {
      return "structure";
    }
  }

  const hasExplicitBuilding = EXPLICIT_BUILDING_NOUN_PATTERN.test(cleaned);
  if (hasExplicitBuilding || TRADE_OCCUPATION_PATTERN.test(cleaned)) {
    return "structure";
  }

  if (CREATIVE_SUBJECT_PATTERN.test(cleaned)) {
    return "creative";
  }

  if (NATURE_SUBJECT_PATTERN.test(cleaned)) {
    return "nature";
  }

  if (LANDMARK_PROP_PATTERN.test(cleaned) || OUTDOOR_LANDMARK_PATTERN.test(cleaned)) {
    return "landmark";
  }

  return "creative";
}

function organicTierPrefix(tier: number): string {
  const clamped = Math.max(MIN_STRUCTURE_TIER, Math.min(MAX_STRUCTURE_TIER, Math.round(tier)));
  switch (clamped) {
    case 1:
      return "";
    case 2:
      return "flourishing ";
    case 3:
      return "grand ancient ";
    case 4:
      return "majestic monumental ";
    default:
      return "mythic colossal ";
  }
}

const ARCHITECTURAL_DETAIL_CUE_PATTERN =
  /\b(roof|pitched|conical|shingled|thatched|cap|dome|spire|arch|arched|door|doorway|window|windows|wall|walls|chimney|sails|facade|gable|gabled|battlement|battlements|porch|steeple|canopy|balcony|veranda|eaves|railing|turret|belfry)\b/i;

function stripTrailingPromptPunctuation(text: string): string {
  return text.trim().replace(/\s+/g, " ").replace(/[.,;:!\s]+$/, "");
}

/**
 * Frames a user's structure/region request as an explicit physical building or
 * architectural landmark exterior so occupation/workshop words like "blacksmith"
 * or "baker" generate the structure itself rather than a person or portrait.
 */
export function normalizeStructureSubject(subject: string): string {
  const cleaned = stripTrailingPromptPunctuation(subject).replace(/^(?:a|an|the)\s+/i, "");
  if (!cleaned) {
    return "timber building exterior with pitched roof, walls, chimney, and doorway";
  }

  for (const entry of ARCHITECTURAL_PLACE_EXPANSIONS) {
    if (entry.pattern.test(cleaned)) {
      return entry.replacement;
    }
  }

  const hasExterior = /\bexterior\b/i.test(cleaned);
  const hasBuildingNoun = EXPLICIT_BUILDING_NOUN_PATTERN.test(cleaned);
  const hasArchitecturalDetails = ARCHITECTURAL_DETAIL_CUE_PATTERN.test(cleaned);
  const isOutdoorLandmark = OUTDOOR_LANDMARK_PATTERN.test(cleaned);

  // Preserve rich multi-word architectural descriptions (such as Gemini's drawingPrompt
  // for a conical windmill, dome, or stone tower) instead of forcing a pitched roof/chimney onto them.
  if (hasBuildingNoun && hasArchitecturalDetails && cleaned.split(" ").length >= 5) {
    return hasExterior ? cleaned : `${cleaned} exterior`;
  }

  if (TRADE_OCCUPATION_PATTERN.test(cleaned) && !hasBuildingNoun) {
    return `${cleaned} workshop building exterior with pitched roof, stone chimney, timber walls, and doorway`;
  }

  if (isOutdoorLandmark && !hasBuildingNoun) {
    return hasExterior
      ? `empty ${cleaned} architectural map landmark structure`
      : `empty ${cleaned} architectural landmark structure exterior`;
  }

  if (hasBuildingNoun) {
    return hasExterior
      ? `${cleaned} with roof, walls, and doorway`
      : `${cleaned} exterior with pitched roof, walls, chimney, and doorway`;
  }

  return `${cleaned} building exterior with pitched roof, walls, chimney, and doorway`;
}

export function getTierDescriptor(tier: number): TierDescriptor {
  const clamped = Math.max(
    MIN_STRUCTURE_TIER,
    Math.min(MAX_STRUCTURE_TIER, Math.round(tier)),
  );
  return TIER_DESCRIPTORS[clamped - 1] ?? TIER_DESCRIPTORS[0]!;
}

export function formatStructureLabel(subject: string, tier: number): string {
  const trimmed = subject.trim() || "Structure";
  const capitalized = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  if (tier <= 1) {
    return capitalized;
  }
  const desc = getTierDescriptor(tier);
  return `${capitalized} (T${desc.tier} · ${desc.title})`;
}

export interface BuildInkPromptOptions {
  subject: string;
  scale: MapScale;
  tier?: number;
  kind?: DrawingKind;
  category?: RegionCreationCategory;
  hasReferenceImage?: boolean;
  placementZone?: "town" | "wilderness" | "sea";
}

/**
 * Builds a concise, F13-Espresso-compatible prompt that faithfully respects the
 * creation's category (nature, structure, landmark, or creative) instead of
 * forcing building/house assumptions onto natural or imaginative requests.
 */
export function buildInkPrompt(options: BuildInkPromptOptions): {
  prompt: string;
  kind: DrawingKind;
} {
  const cleanSubject = stripTrailingPromptPunctuation(options.subject);
  const tier = options.tier ?? 1;
  const tierDesc = getTierDescriptor(tier);
  const subjectWithoutArticle = cleanSubject.replace(/^(?:a|an|the)\s+/i, "");
  const hasRef = Boolean(options.hasReferenceImage);

  if (options.kind === "npc") {
    const tierAdj = tier > 1 ? `${tierDesc.title.toLowerCase()} ` : "";
    const hasMedieval = /^medieval\b/i.test(subjectWithoutArticle);
    const medievalPrefix = hasMedieval ? "" : "medieval ";
    const refClause = hasRef ? " matching this reference sketch" : "";
    return {
      kind: "npc",
      prompt: `a ${tierAdj}${medievalPrefix}${subjectWithoutArticle || "townsperson"}${refClause}, ${NPC_FULL_BODY_FRAMING_GUARDRAIL}, ${NPC_INK_STYLE_SUFFIX}`,
    };
  }

  if (options.placementZone === "sea" && options.kind !== "map") {
    const core =
      subjectWithoutArticle || "medieval sailing ship on open sea waves";
    const tierPrefix = organicTierPrefix(tier);
    const refClause = hasRef ? " matching this hand-drawn reference sketch" : "";
    const seaGuardrail =
      "floating in open medieval ocean water with delicate hand-inked sea wave ripples around the waterline, NO solid ground, NO dirt floor, NO grass patch, NO rectangular land base, surrounded by empty white space";
    return {
      kind: "drawing",
      prompt: `${tierPrefix}${core}${refClause}, ${seaGuardrail}, ${ORGANIC_INK_STYLE_SUFFIX}`,
    };
  }

  if (options.scale === "region" || options.scale === "continent" || options.kind === "map") {
    // F13 map mode requires clean "map of <place>" wording without extra style meta-clauses.
    if (hasRef && !cleanSubject) {
      return {
        kind: "map",
        prompt: "map matching this hand-drawn reference sketch",
      };
    }
    const mapCore = /\bmap\b/i.test(cleanSubject)
      ? cleanSubject
      : `map of ${cleanSubject}`;
    return {
      kind: "map",
      prompt: hasRef ? `${mapCore} matching this reference sketch` : mapCore,
    };
  }

  const category: RegionCreationCategory =
    options.category ??
    (cleanSubject ? classifyCreationCategory(cleanSubject) : "creative");
  const refClause = hasRef ? " matching this hand-drawn reference sketch" : "";

  if (category === "nature") {
    const core =
      subjectWithoutArticle || "natural fantasy landscape feature";
    const tierPrefix = organicTierPrefix(tier);
    return {
      kind: "drawing",
      prompt: `${tierPrefix}${core}${refClause}, ${NATURE_NO_BUILDING_GUARDRAIL}, ${ORGANIC_INK_STYLE_SUFFIX}`,
    };
  }

  if (category === "creative") {
    const core =
      subjectWithoutArticle ||
      (hasRef ? "hand-drawn fantasy map creation" : "fantasy map creation");
    const tierPrefix = organicTierPrefix(tier);
    return {
      kind: "drawing",
      prompt: `${tierPrefix}${core}${refClause}, ${CREATIVE_FAITHFUL_GUARDRAIL}, ${ORGANIC_INK_STYLE_SUFFIX}`,
    };
  }

  if (category === "landmark") {
    const core = subjectWithoutArticle || "outdoor fantasy landmark";
    const tierPrefix = organicTierPrefix(tier);
    return {
      kind: "drawing",
      prompt: `${tierPrefix}${core}${refClause}, ${LANDMARK_NO_PEOPLE_GUARDRAIL}, ${ORGANIC_INK_STYLE_SUFFIX}`,
    };
  }

  // Category === "structure": keep architecture-only exterior guardrails so words like
  // "blacksmith", "tavern", or "bakery" draw physical buildings without people/portraits.
  const architecturalSubject = cleanSubject
    ? normalizeStructureSubject(subjectWithoutArticle)
    : "architectural building exterior with pitched roof, walls, and doorway";

  if (options.scale === "city") {
    return {
      kind: "drawing",
      prompt: `a ${tierDesc.architecturalDetail} medieval city ${architecturalSubject}${refClause}, ${STRUCTURE_NO_PEOPLE_GUARDRAIL}, ${STRUCTURE_INK_STYLE_SUFFIX}`,
    };
  }

  if (options.scale === "district") {
    return {
      kind: "drawing",
      prompt: `a ${tierDesc.architecturalDetail} town district ${architecturalSubject}${refClause}, ${STRUCTURE_NO_PEOPLE_GUARDRAIL}, ${STRUCTURE_INK_STYLE_SUFFIX}`,
    };
  }

  // Default: town-first scale (small town buildings & workshops).
  return {
    kind: "drawing",
    prompt: `a ${tierDesc.architecturalDetail} town ${architecturalSubject}${refClause}, ${STRUCTURE_NO_PEOPLE_GUARDRAIL}, ${STRUCTURE_INK_STYLE_SUFFIX}`,
  };
}
