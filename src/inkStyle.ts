import type { DrawingKind } from "./apiTypes";

export type MapScale = "town" | "district" | "region" | "continent";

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

export interface TownNpcPreset {
  id: string;
  name: string;
  role: string;
  appearance: string;
  defaultRoutine: string;
}

export const TOWN_NPC_PRESETS: ReadonlyArray<TownNpcPreset> = [
  {
    id: "tavern-keeper",
    name: "Bram",
    role: "tavern keeper",
    appearance: "medieval tavern keeper wiping a wooden mug",
    defaultRoutine:
      "Sweep the tavern porch, fetch water at the stone well, tend the tavern bar, then rest by the hearth.",
  },
  {
    id: "baker",
    name: "Maren",
    role: "baker",
    appearance: "medieval town baker carrying a basket of bread",
    defaultRoutine:
      "Bake loaves at the bakery, deliver bread to the market stall, chat by the stone well, and return to rest.",
  },
  {
    id: "guard",
    name: "Garrick",
    role: "town guard",
    appearance: "medieval town guard holding a halberd and lantern",
    defaultRoutine:
      "Stand watch at the town gate, patrol along the cobblestone lane past the blacksmith and tavern, then report back to the gate.",
  },
  {
    id: "traveler",
    name: "Sera",
    role: "traveler",
    appearance: "cloaked medieval traveler with a walking staff and pack",
    defaultRoutine:
      "Arrive at the town gate, trade trinkets at the market stall, inspect horseshoes at the blacksmith, and rest at the tavern.",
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

// Concise calligraphic dip-pen ink phrasing that F13 Espresso draws cleanly without tripping 422;
// svgSanitizer.ts additionally converts painted fills into open parchment cores,
// varied-weight calligraphic outlines, subtle corner overshoots, organic nib texture, and airy pen hatching.
const INK_STYLE_SUFFIX =
  "hand drawn dip pen black ink line art sketch, open white interior, clear gaps between lines, sparse pen hatching, no solid black fills, no grey shading";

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
}

/**
 * Builds a concise, F13-Espresso-compatible prompt that frames the subject at
 * town-first scale (or expanded district/region/continent scale) in black ink style.
 */
export function buildInkPrompt(options: BuildInkPromptOptions): {
  prompt: string;
  kind: DrawingKind;
} {
  const cleanSubject = options.subject.trim().replace(/\s+/g, " ");
  const tier = options.tier ?? 1;
  const tierDesc = getTierDescriptor(tier);
  const subjectWithoutArticle = cleanSubject.replace(/^(?:a|an|the)\s+/i, "");

  if (options.kind === "npc") {
    const tierAdj = tier > 1 ? `${tierDesc.title.toLowerCase()} ` : "";
    return {
      kind: "npc",
      prompt: `a ${tierAdj}medieval ${subjectWithoutArticle}, ${INK_STYLE_SUFFIX}`,
    };
  }

  if (options.scale === "region" || options.scale === "continent" || options.kind === "map") {
    // F13 map mode requires clean "map of <place>" wording without extra style meta-clauses.
    const mapCore = /\bmap\b/i.test(cleanSubject)
      ? cleanSubject
      : `map of ${cleanSubject}`;
    return {
      kind: "map",
      prompt: mapCore,
    };
  }

  if (options.scale === "district") {
    return {
      kind: "drawing",
      prompt: `a ${tierDesc.architecturalDetail} town ${subjectWithoutArticle}, ${INK_STYLE_SUFFIX}`,
    };
  }

  // Default: town-first scale (small town structures, landmarks, lanes).
  return {
    kind: "drawing",
    prompt: `a ${tierDesc.architecturalDetail} town ${subjectWithoutArticle}, ${INK_STYLE_SUFFIX}`,
  };
}
