import {
  DEFAULT_GEMINI_BASE_URL,
  DEFAULT_GEMINI_MODEL,
  redactSecrets,
} from "./env.js";
import { validateReferenceImageDataUrl } from "./espressoClient.js";
import {
  ApiServiceError,
  type CategorizeBlueprintRequest,
  type CategorizeBlueprintResult,
  type CompiledNpcLoop,
  type CompileNpcLoopRequest,
  type CompileNpcLoopResult,
  type DraftedNpcSpec,
  type DraftNpcRequest,
  type DraftNpcResult,
  type EconomyResourceBundle,
  type EvaluateStructureRequest,
  type EvaluateStructureResult,
  type NormalizeNpcStepRequest,
  type NormalizeNpcStepResult,
  type NpcActionType,
  type NpcLoopReaction,
  type NpcLoopStep,
  type RegionCreationCategory,
  type StructureEconomySpec,
  type StructureSizeCategory,
} from "./types.js";

export const GEMINI_DEFAULT_TIMEOUT_MS = 60_000;
export const GEMINI_MAX_RETRIES = 0 as const;

const VALID_ACTIONS: ReadonlySet<NpcActionType> = new Set([
  "move_to",
  "patrol",
  "gather",
  "craft",
  "trade",
  "interact",
  "guard",
  "wait",
  "rest",
  "custom",
]);

const NPC_STEP_SCHEMA = {
  type: "OBJECT",
  properties: {
    id: { type: "STRING" },
    order: { type: "INTEGER" },
    action: {
      type: "STRING",
      enum: [
        "move_to",
        "patrol",
        "gather",
        "craft",
        "trade",
        "interact",
        "guard",
        "wait",
        "rest",
        "custom",
      ],
    },
    target: { type: "STRING" },
    summary: { type: "STRING" },
    durationTicks: { type: "INTEGER" },
    condition: { type: "STRING" },
    onInterrupt: { type: "STRING" },
    entersInterior: { type: "BOOLEAN" },
  },
  required: ["id", "order", "action", "target", "summary", "durationTicks", "entersInterior"],
};

const NPC_LOOP_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    npcName: { type: "STRING" },
    role: { type: "STRING" },
    summary: { type: "STRING" },
    loopMode: {
      type: "STRING",
      enum: ["repeat", "ping_pong", "once"],
    },
    tickScale: {
      type: "STRING",
      enum: ["seconds", "game_minutes", "phases"],
    },
    canWork: { type: "BOOLEAN" },
    grantsWorkYield: { type: "BOOLEAN" },
    steps: {
      type: "ARRAY",
      items: NPC_STEP_SCHEMA,
    },
    reactions: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          trigger: { type: "STRING" },
          response: { type: "STRING" },
          priority: {
            type: "STRING",
            enum: ["low", "normal", "high"],
          },
        },
        required: ["trigger", "response", "priority"],
      },
    },
    drawingPromptSuggestion: { type: "STRING" },
  },
  required: [
    "npcName",
    "role",
    "summary",
    "loopMode",
    "tickScale",
    "canWork",
    "grantsWorkYield",
    "steps",
    "reactions",
    "drawingPromptSuggestion",
  ],
};

const SYSTEM_INSTRUCTION = [
  "You are the NPC behavior compiler for Cartographer, a living hand-drawn map game.",
  "Convert a player's plain-language NPC routine into a concise, deterministic JSON behavior loop.",
  "Rules:",
  "- Produce 2 to 6 ordered steps that form a coherent loop.",
  "- Use concrete map targets (e.g. 'North Dock', 'Market Square', 'Tavern', 'Home 2').",
  "- Keep each step summary ultra-concise and game-like (3 to 6 words max, e.g. 'Pour ale at bar', 'Patrol town gate', 'Rest by hearth') — never write long multi-clause sentences.",
  "- durationTicks must be a positive integer (1 to 100).",
  "- entersInterior: set true when the NPC goes inside an enclosed building during that step (e.g. tending bar inside Tavern, sleeping inside Home, forging inside Blacksmith); set false when staying outdoors (e.g. 'garden of home 2', 'porch', 'outside', 'square', 'well', 'patrol', 'market stall').",
  "- canWork & grantsWorkYield: set BOTH to false for whimsical, playful, idle, or non-productive roles (e.g. joker, jester, fool, clown, bard, minstrel, troubadour, singer, idle wanderer, beggar, pet) who wander, sing, joke, or entertain without producing town economy yields. Set true for productive workers/tradesfolk/guards.",
  "- Include 1 to 3 short reactive rules in reactions (short trigger 1-3 words, short response 3-6 words).",
  "- drawingPromptSuggestion must be a short, concrete description of the NPC suitable for a dip-pen black ink line-art illustration (e.g. 'a medieval harbor ferryman holding a brass lantern').",
  "- Return ONLY valid JSON matching the requested schema.",
].join("\n");

const STRUCTURE_EVALUATION_SCHEMA = {
  type: "OBJECT",
  properties: {
    cost: {
      type: "OBJECT",
      properties: {
        ink: { type: "INTEGER" },
        coins: { type: "INTEGER" },
        supplies: { type: "INTEGER" },
      },
      required: ["ink", "coins", "supplies"],
    },
    housingSlots: { type: "INTEGER" },
    visitYield: {
      type: "OBJECT",
      properties: {
        ink: { type: "INTEGER" },
        coins: { type: "INTEGER" },
        supplies: { type: "INTEGER" },
      },
      required: ["ink", "coins", "supplies"],
    },
    sizeCategory: {
      type: "STRING",
      enum: ["small", "medium", "large", "grand"],
    },
    category: {
      type: "STRING",
      enum: ["nature", "structure", "landmark", "creative"],
    },
    catalogCategory: { type: "STRING" },
    concealsInside: { type: "BOOLEAN" },
    summary: { type: "STRING" },
    inferredSubject: { type: "STRING" },
    drawingPrompt: { type: "STRING" },
  },
  required: [
    "cost",
    "housingSlots",
    "visitYield",
    "sizeCategory",
    "category",
    "catalogCategory",
    "concealsInside",
    "summary",
    "inferredSubject",
    "drawingPrompt",
  ],
};

const STRUCTURE_EVAL_SYSTEM_INSTRUCTION = [
  "You are the creation interpreter and town economy appraiser for Cartographer, a living hand-drawn medieval parchment map game.",
  "Inspect the player's text and/or attached hand-drawn sketch image along with the drawn footprint size, tier, and map scale.",
  "Players can create ANYTHING they imagine on the map—NOT just houses or buildings! They may draw or ask for:",
  "- nature: trees, giant magical tree with hanging lights, ancient oak, glowing mushrooms, pond, waterfall, rock formation, crystal grove, flower garden, cliff.",
  "- structure: buildings & architecture (tavern, blacksmith, cottage, watchtower, bakery, windmill, castle, chapel, treehouse, library, guildhall).",
  "- landmark: outdoor landmarks & props (stone well, fountain, bridge, market stall, stone gate, bonfire, statue, obelisk, signpost, dock, lantern post).",
  "- creative: imaginative, whimsical, or unusual creations (floating crystal island, glowing rune portal, giant hourglass, celestial astrolabe, enchanted archway).",
  "CRITICAL INTERPRETATION RULES:",
  "- NEVER force a house, building, roof, walls, or chimney onto a natural, landmark, or creative request or rough sketch!",
  "- Faithfully honor rough, playful, or imaginative sketches and prompts (e.g., if the player asks for or sketches a giant magical tree with hanging lights, classify as 'nature', keep it purely a giant tree with hanging lights/lanterns on its branches, and NEVER turn it into a cottage or house).",
  "- category: choose exactly one of 'nature', 'structure', 'landmark', or 'creative'.",
  "- catalogCategory: concise 1-2 word Title Case blueprint catalog shelf name fitting this creation (e.g., 'Housing', 'Workshops', 'Nature', 'Landmarks', 'Markets', 'Fortifications', 'Civic', 'Wonders', 'Maps'). Reuse a fitting name from Existing Catalog Categories when appropriate, or invent a natural 1-2 word shelf name; return 'Other' if ambiguous.",
  "- inferredSubject: concise 1-4 word display title faithfully naming the creation (e.g., 'Giant Lantern Tree', 'Ancient Oak', 'Tavern', 'Stone Well', 'Glowing Portal').",
  "- drawingPrompt: concise, vivid 6-28 word visual description for the vector ink illustrator that faithfully depicts the player's exact subject and visual details without style buzzwords. For 'structure', describe the physical building exterior (roof, walls, doorway, workshop details) with no people. For 'nature', 'landmark', or 'creative', describe ONLY that exact natural feature, prop, or imaginative object with NO houses, NO generic buildings, and NO people.",
  "Economy guidelines:",
  "- Resources are Ink, Coins, and Supplies. Players start with 60 Ink, 80 Coins, 40 Supplies.",
  "- Larger drawn footprints and higher tiers/scales cost more and grant stronger yields/housing.",
  "- Typical Town T1 small creation cost: ink 8-14, coins 6-16, supplies 0-8. Large Town T1 creation: ink 16-28, coins 16-36, supplies 6-16.",
  "- housingSlots (integer 0 to 8): ONLY habitable buildings/dwellings/workshops grant housing slots (e.g. cottage/workshop: 1-2, tavern/inn/house: 2-5). Natural features (trees, ponds, waterfalls, crystals), outdoor landmarks (wells, lanes, bridges, statues, lanterns), and non-habitable creative objects MUST grant 0 housingSlots (unless explicitly habitable like a treehouse).",
  "- visitYield (ink 0-18, coins 0-28, supplies 0-22): resources produced when a WORKING NPC visits/gathers/works there (e.g. magical tree or shrine yields ink + supplies; orchard/forest yields supplies; tavern yields coins + ink; blacksmith yields supplies + coins).",
  "- concealsInside (boolean): true ONLY for enclosed roofed structures with interiors that hide an NPC (tavern, inn, cottage, house, blacksmith, bakery, chapel, tower, library, treehouse). false for open-air nature (trees, gardens, ponds, rocks), landmarks (well, lane, bridge, market stall, gate, statue), and open creative objects.",
  "- summary: a concise 1-sentence appraisal (max 90 chars).",
  "- Return ONLY valid JSON matching the requested schema.",
].join("\n");

const NPC_DRAFT_SCHEMA = {
  type: "OBJECT",
  properties: {
    npcName: { type: "STRING" },
    role: { type: "STRING" },
    appearance: { type: "STRING" },
    cost: {
      type: "OBJECT",
      properties: {
        ink: { type: "INTEGER" },
        coins: { type: "INTEGER" },
        supplies: { type: "INTEGER" },
      },
      required: ["ink", "coins", "supplies"],
    },
    housingCost: { type: "INTEGER" },
    canWork: { type: "BOOLEAN" },
    grantsWorkYield: { type: "BOOLEAN" },
    catalogCategory: { type: "STRING" },
    summary: { type: "STRING" },
    loopMode: {
      type: "STRING",
      enum: ["repeat", "ping_pong", "once"],
    },
    tickScale: {
      type: "STRING",
      enum: ["seconds", "game_minutes", "phases"],
    },
    steps: NPC_LOOP_RESPONSE_SCHEMA.properties.steps,
    reactions: NPC_LOOP_RESPONSE_SCHEMA.properties.reactions,
    drawingPromptSuggestion: { type: "STRING" },
  },
  required: [
    "npcName",
    "role",
    "appearance",
    "cost",
    "housingCost",
    "canWork",
    "grantsWorkYield",
    "catalogCategory",
    "summary",
    "loopMode",
    "tickScale",
    "steps",
    "reactions",
    "drawingPromptSuggestion",
  ],
};

const NPC_DRAFT_SYSTEM_INSTRUCTION = [
  "You are the NPC designer & economy appraiser for Cartographer, a living hand-drawn medieval parchment map game.",
  "Inspect the player's text request and/or attached hand-drawn character sketch along with the town's drawn landmarks, then design the NPC, appraise their recruitment cost, and compile a coherent 2-5 step behavior loop.",
  "Rules:",
  "- If a hand-drawn reference sketch is attached, faithfully honor the sketched character's attire, props, silhouette, and vibe (e.g. a jester hat -> playful non-working jester; hammer/apron -> blacksmith; cloak/staff -> traveler; lantern/halberd -> guard).",
  "- npcName: short evocative medieval first name (or keep the name if the player gave one).",
  "- role: concise 1-3 word role title.",
  "- catalogCategory: concise 1-2 word Title Case blueprint catalog shelf name for this NPC (e.g., 'Townsfolk', 'Artisans', 'Guards', 'Entertainers', 'Travelers', 'Scholars', 'NPCs'). Reuse a fitting name from Existing Catalog Categories when appropriate, or invent a natural 1-2 word shelf name; return 'Other' if ambiguous.",
  "- appearance & drawingPromptSuggestion: short concrete visual description of a single medieval character suitable for dip-pen black ink illustration.",
  "- canWork & grantsWorkYield: set BOTH to false for whimsical, playful, idle, or non-productive roles (e.g. joker, jester, fool, clown, bard, minstrel, troubadour, street singer, idle wanderer, pet) who wander, sing, joke, or entertain with NO economic resource generation. Set BOTH to true for productive workers/tradesfolk/guards.",
  "- cost: balanced recruitment cost (playful/non-working villager: ink 5-8, coins 6-12, supplies 0; typical working villager: ink 6-10, coins 10-18, supplies 0-4; skilled artisan/guard/alchemist/knight: ink 10-16, coins 18-32, supplies 2-10).",
  "- housingCost: integer 1 (or 2 only for a retinue/noble).",
  "- steps: 2 to 4 ordered steps referencing existing drawn landmarks when relevant. Keep each step summary ultra-concise (3 to 6 words max, game-like cue such as 'Tap ale barrels', 'Juggle on porch', 'Sweep front steps'). For non-working playful NPCs (like a joker), prefer playful actions (move_to, interact, wait, rest) such as telling jokes, singing, juggling, or wandering rather than craft/trade/gather.",
  "- entersInterior on each step: true if going inside an enclosed building, false if staying outdoors (garden, square, street, well, porch, outside).",
  "- reactions: 1 to 2 concise reactive rules (short 1-3 word trigger).",
  "- Return ONLY valid JSON matching the requested schema.",
].join("\n");

const NORMALIZE_NPC_STEP_INSTRUCTION = [
  "You are the single-step behavior editor for Cartographer, a living hand-drawn medieval parchment map game.",
  "Normalize ONE edited step of an NPC's to-do behavior ladder into a clean, concrete NpcLoopStep JSON object.",
  "Rules:",
  "- Keep the edit faithful to what the player asked (e.g. 'stay at the garden of home 2' -> action 'wait' or 'rest', target 'Garden of Home 2', entersInterior: false, summary 'Stay in garden of Home 2').",
  "- Keep summary short and game-like (3 to 6 words max).",
  "- Preserve numbered landmark references (like 'Home 2', 'Tavern 2') when requested or present in mapContext.",
  "- entersInterior: false for outdoor spots (garden, yard, porch, outside, courtyard, square, lane, well, market stall, patrolling, guarding outside); true when entering inside an enclosed building (inside tavern, home, blacksmith, bakery, cottage).",
  "- durationTicks: positive integer between 3 and 16.",
  "- Return ONLY valid JSON matching the requested step schema.",
].join("\n");

const BLUEPRINT_CATEGORY_SCHEMA = {
  type: "OBJECT",
  properties: {
    category: { type: "STRING" },
  },
  required: ["category"],
};

const CATEGORIZE_BLUEPRINT_INSTRUCTION = [
  "You are the blueprint catalog archivist for Cartographer, a living hand-drawn medieval parchment map game.",
  "Assign ONE concise, natural 1-2 word Title Case shelf category for a remembered structure, landmark, natural creation, or NPC (e.g., 'Housing', 'Workshops', 'Nature', 'Landmarks', 'Markets', 'Fortifications', 'Civic', 'Wonders', 'Maps', 'Townsfolk', 'Artisans', 'Guards', 'Entertainers').",
  "Rules:",
  "- Reuse an existing category from Existing Catalog Categories whenever it fits cleanly so the player's catalog stays cohesive.",
  "- Invent a natural new 1-2 word category when none of the existing ones fit.",
  "- Never use generic labels like 'Misc' or 'General'; return 'Other' only if genuinely ambiguous.",
  "- Return ONLY valid JSON matching the requested schema.",
].join("\n");

const GENERIC_CATALOG_CATEGORIES = new Set([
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

function normalizeCatalogCategoryLabel(
  raw: unknown,
  existingCategories: ReadonlyArray<string> = [],
): string | undefined {
  if (typeof raw !== "string") {
    return undefined;
  }
  const stripped = raw
    .replace(/[\r\n\t]+/g, " ")
    .replace(/[^A-Za-z0-9&\-\s/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!stripped || GENERIC_CATALOG_CATEGORIES.has(stripped.toLowerCase())) {
    return undefined;
  }
  const words = stripped.split(" ").filter(Boolean).slice(0, 2);
  if (words.length === 0) {
    return undefined;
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
  if (!formatted || GENERIC_CATALOG_CATEGORIES.has(formatted.toLowerCase())) {
    return undefined;
  }
  const matched = existingCategories.find(
    (entry) => entry.toLowerCase() === formatted.toLowerCase(),
  );
  return matched ?? formatted;
}

export interface GeminiClientOptions {
  apiKey: string;
  model?: string;
  baseUrl?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function parseRetryAfterSeconds(headerValue: string | null): number | undefined {
  if (!headerValue) {
    return undefined;
  }
  const numeric = Number(headerValue.trim());
  if (Number.isFinite(numeric) && numeric >= 0) {
    return Math.ceil(numeric);
  }
  return undefined;
}

const NON_WORKING_ROLE_RE =
  /\b(joker|jester|fool|clown|bard|minstrel|troubadour|entertainer|wanderer|loafer|idler|stroller|singer|dancer|poet|dreamer|beggar|drifter|cat|dog|pet|stray)\b/i;

const OPEN_AIR_STRUCTURE_RE =
  /\b(well|lane|road|street|path|bridge|gate|arch|plaza|square|courtyard|garden|park|stall|market stall|fountain|statue|dock|pier|river|tree|forest|wall|fence)\b/i;

const OUTDOOR_STEP_RE =
  /\b(garden|yard|porch|outside|outdoors|courtyard|front of|street|lane|road|square|plaza|well|gate|patrol|stroll|wander)\b/i;

function normalizeStep(raw: unknown, index: number): NpcLoopStep | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const rawAction = typeof raw["action"] === "string" ? raw["action"].trim() : "custom";
  const action: NpcActionType = VALID_ACTIONS.has(rawAction as NpcActionType)
    ? (rawAction as NpcActionType)
    : "custom";

  const target =
    typeof raw["target"] === "string" && raw["target"].trim()
      ? raw["target"].trim()
      : "map_center";
  const summary =
    typeof raw["summary"] === "string" && raw["summary"].trim()
      ? raw["summary"].trim()
      : `${action} at ${target}`;
  const rawDuration = raw["durationTicks"];
  const durationTicks =
    typeof rawDuration === "number" && Number.isFinite(rawDuration) && rawDuration >= 1
      ? Math.min(1000, Math.round(rawDuration))
      : 5;

  const id =
    typeof raw["id"] === "string" && raw["id"].trim()
      ? raw["id"].trim()
      : `step_${index + 1}`;

  const step: NpcLoopStep = {
    id,
    order: index + 1,
    action,
    target,
    summary,
    durationTicks,
  };

  if (typeof raw["entersInterior"] === "boolean") {
    step.entersInterior = raw["entersInterior"];
  } else if (OUTDOOR_STEP_RE.test(`${target} ${summary}`)) {
    step.entersInterior = false;
  }

  if (typeof raw["condition"] === "string" && raw["condition"].trim()) {
    step.condition = raw["condition"].trim();
  }
  if (typeof raw["onInterrupt"] === "string" && raw["onInterrupt"].trim()) {
    step.onInterrupt = raw["onInterrupt"].trim();
  }
  return step;
}

function normalizeReaction(raw: unknown): NpcLoopReaction | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const trigger = typeof raw["trigger"] === "string" ? raw["trigger"].trim() : "";
  const response = typeof raw["response"] === "string" ? raw["response"].trim() : "";
  if (!trigger || !response) {
    return undefined;
  }
  const rawPriority = raw["priority"];
  const priority: "low" | "normal" | "high" =
    rawPriority === "low" || rawPriority === "high" ? rawPriority : "normal";
  return { trigger, response, priority };
}

function validateCompiledLoop(
  raw: unknown,
  fallbackName: string,
  fallbackRole: string,
): CompiledNpcLoop {
  if (!isRecord(raw)) {
    throw new ApiServiceError({
      status: 502,
      code: "invalid_gemini_response",
      provider: "gemini",
      retryable: true,
      message: "Gemini returned a non-object behavior loop payload.",
    });
  }

  const rawSteps = Array.isArray(raw["steps"]) ? raw["steps"] : [];
  const steps: NpcLoopStep[] = [];
  for (let i = 0; i < rawSteps.length; i += 1) {
    const step = normalizeStep(rawSteps[i], steps.length);
    if (step) {
      steps.push(step);
    }
  }

  if (steps.length === 0) {
    throw new ApiServiceError({
      status: 502,
      code: "invalid_gemini_response",
      provider: "gemini",
      retryable: true,
      message: "Gemini returned an NPC behavior loop with no valid steps.",
    });
  }

  const rawReactions = Array.isArray(raw["reactions"]) ? raw["reactions"] : [];
  const reactions: NpcLoopReaction[] = [];
  for (const item of rawReactions) {
    const parsed = normalizeReaction(item);
    if (parsed) {
      reactions.push(parsed);
    }
  }

  const rawLoopMode = raw["loopMode"];
  const loopMode: "repeat" | "ping_pong" | "once" =
    rawLoopMode === "ping_pong" || rawLoopMode === "once" ? rawLoopMode : "repeat";

  const rawTickScale = raw["tickScale"];
  const tickScale: "seconds" | "game_minutes" | "phases" =
    rawTickScale === "seconds" || rawTickScale === "phases"
      ? rawTickScale
      : "game_minutes";

  const npcName =
    typeof raw["npcName"] === "string" && raw["npcName"].trim()
      ? raw["npcName"].trim()
      : fallbackName;
  const role =
    typeof raw["role"] === "string" && raw["role"].trim()
      ? raw["role"].trim()
      : fallbackRole;
  const summary =
    typeof raw["summary"] === "string" && raw["summary"].trim()
      ? raw["summary"].trim()
      : `${npcName} executes a ${steps.length}-step ${role} loop.`;
  const drawingPromptSuggestion =
    typeof raw["drawingPromptSuggestion"] === "string" &&
    raw["drawingPromptSuggestion"].trim()
      ? raw["drawingPromptSuggestion"].trim()
      : `a hand-drawn fantasy ${role} character`;

  const heuristicNonWorking = NON_WORKING_ROLE_RE.test(
    `${role} ${fallbackRole} ${summary}`,
  );
  const canWork =
    typeof raw["canWork"] === "boolean"
      ? raw["canWork"] && !heuristicNonWorking
      : !heuristicNonWorking;
  const grantsWorkYield =
    typeof raw["grantsWorkYield"] === "boolean"
      ? raw["grantsWorkYield"] && canWork
      : canWork;

  return {
    npcName,
    role,
    summary,
    loopMode,
    tickScale,
    steps,
    reactions,
    drawingPromptSuggestion,
    canWork,
    grantsWorkYield,
  };
}

function extractGeminiText(body: unknown): string | undefined {
  if (!isRecord(body)) {
    return undefined;
  }
  const candidates = body["candidates"];
  if (!Array.isArray(candidates) || candidates.length === 0) {
    return undefined;
  }
  const first = candidates[0];
  if (!isRecord(first) || !isRecord(first["content"])) {
    return undefined;
  }
  const parts = first["content"]["parts"];
  if (!Array.isArray(parts)) {
    return undefined;
  }
  const texts: string[] = [];
  for (const part of parts) {
    if (isRecord(part) && typeof part["text"] === "string") {
      texts.push(part["text"]);
    }
  }
  const joined = texts.join("").trim();
  return joined || undefined;
}

function extractGeminiErrorMessage(body: unknown): string | undefined {
  if (!isRecord(body)) {
    return undefined;
  }
  const err = body["error"];
  if (!isRecord(err)) {
    return undefined;
  }
  return typeof err["message"] === "string" ? err["message"] : undefined;
}

function stripJsonCodeFence(text: string): string {
  const trimmed = text.trim();
  const match = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  return match?.[1] ? match[1].trim() : trimmed;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, Math.round(value)));
}

function normalizeResourceBundle(
  raw: unknown,
  limits: { maxInk: number; maxCoins: number; maxSupplies: number },
  fallback: EconomyResourceBundle,
): EconomyResourceBundle {
  if (!isRecord(raw)) {
    return { ...fallback };
  }
  return {
    ink: clampInt(raw["ink"], 0, limits.maxInk, fallback.ink),
    coins: clampInt(raw["coins"], 0, limits.maxCoins, fallback.coins),
    supplies: clampInt(raw["supplies"], 0, limits.maxSupplies, fallback.supplies),
  };
}

function inferSizeCategory(regionAreaRatio: number): StructureSizeCategory {
  if (regionAreaRatio >= 0.16) {
    return "grand";
  }
  if (regionAreaRatio >= 0.085) {
    return "large";
  }
  if (regionAreaRatio >= 0.038) {
    return "medium";
  }
  return "small";
}

function validateStructureEvaluation(
  raw: unknown,
  fallbackSize: StructureSizeCategory,
  subject: string,
  existingCategories: ReadonlyArray<string> = [],
): StructureEconomySpec {
  if (!isRecord(raw)) {
    throw new ApiServiceError({
      status: 502,
      code: "invalid_gemini_response",
      provider: "gemini",
      retryable: true,
      message: "Gemini returned a non-object structure evaluation payload.",
    });
  }

  const cost = normalizeResourceBundle(
    raw["cost"],
    { maxInk: 120, maxCoins: 240, maxSupplies: 140 },
    { ink: 10, coins: 12, supplies: 4 },
  );
  const visitYield = normalizeResourceBundle(
    raw["visitYield"],
    { maxInk: 25, maxCoins: 40, maxSupplies: 30 },
    { ink: 2, coins: 6, supplies: 4 },
  );
  const housingSlots = clampInt(raw["housingSlots"], 0, 8, 1);

  const rawSize = raw["sizeCategory"];
  const sizeCategory: StructureSizeCategory =
    rawSize === "small" ||
    rawSize === "medium" ||
    rawSize === "large" ||
    rawSize === "grand"
      ? rawSize
      : fallbackSize;

  const rawCategory = raw["category"];
  const category: RegionCreationCategory | undefined =
    rawCategory === "nature" ||
    rawCategory === "structure" ||
    rawCategory === "landmark" ||
    rawCategory === "creative"
      ? rawCategory
      : undefined;

  const inferredSubject =
    typeof raw["inferredSubject"] === "string" && raw["inferredSubject"].trim()
      ? raw["inferredSubject"].trim().slice(0, 48)
      : undefined;
  const drawingPrompt =
    typeof raw["drawingPrompt"] === "string" && raw["drawingPrompt"].trim()
      ? raw["drawingPrompt"].trim().slice(0, 260)
      : undefined;
  const effectiveSubject = subject || inferredSubject || "Sketched Creation";

  const concealsInside =
    typeof raw["concealsInside"] === "boolean"
      ? raw["concealsInside"]
      : category !== undefined && category !== "structure"
        ? false
        : !OPEN_AIR_STRUCTURE_RE.test(effectiveSubject);

  const summary =
    typeof raw["summary"] === "string" && raw["summary"].trim()
      ? raw["summary"].trim().slice(0, 140)
      : housingSlots > 0
        ? `${sizeCategory} ${effectiveSubject} (+${housingSlots} housing)`
        : `${sizeCategory} ${effectiveSubject}`;

  const spec: StructureEconomySpec = {
    cost,
    housingSlots,
    visitYield,
    sizeCategory,
    concealsInside,
    summary,
  };
  if (category !== undefined) {
    spec.category = category;
  }
  const catalogCategory = normalizeCatalogCategoryLabel(
    raw["catalogCategory"],
    existingCategories,
  );
  spec.catalogCategory = catalogCategory ?? "Other";
  if (inferredSubject !== undefined) {
    spec.inferredSubject = inferredSubject;
  }
  if (drawingPrompt !== undefined) {
    spec.drawingPrompt = drawingPrompt;
  }
  return spec;
}

function validateDraftedNpc(
  raw: unknown,
  fallbackPrompt: string,
  existingCategories: ReadonlyArray<string> = [],
): DraftedNpcSpec {
  if (!isRecord(raw)) {
    throw new ApiServiceError({
      status: 502,
      code: "invalid_gemini_response",
      provider: "gemini",
      retryable: true,
      message: "Gemini returned a non-object NPC draft payload.",
    });
  }

  const fallbackRole = fallbackPrompt.trim() || "town villager";
  const fallbackName =
    fallbackRole
      .split(/\s+/)[0]
      ?.replace(/^./, (c) => c.toUpperCase()) || "Wayfarer";

  const loop = validateCompiledLoop(raw, fallbackName, fallbackRole);
  const appearance =
    typeof raw["appearance"] === "string" && raw["appearance"].trim()
      ? raw["appearance"].trim()
      : loop.drawingPromptSuggestion || fallbackRole;

  const cost = normalizeResourceBundle(
    raw["cost"],
    { maxInk: 45, maxCoins: 90, maxSupplies: 45 },
    { ink: 8, coins: 15, supplies: 0 },
  );
  const housingCost = clampInt(raw["housingCost"], 1, 2, 1);

  const heuristicNonWorking = NON_WORKING_ROLE_RE.test(
    `${fallbackPrompt} ${loop.role} ${loop.summary}`,
  );
  const canWork =
    typeof raw["canWork"] === "boolean"
      ? raw["canWork"] && !heuristicNonWorking
      : (loop.canWork ?? true) && !heuristicNonWorking;
  const grantsWorkYield =
    typeof raw["grantsWorkYield"] === "boolean"
      ? raw["grantsWorkYield"] && canWork
      : (loop.grantsWorkYield ?? canWork) && canWork;

  loop.canWork = canWork;
  loop.grantsWorkYield = grantsWorkYield;

  const catalogCategory =
    normalizeCatalogCategoryLabel(raw["catalogCategory"], existingCategories) ??
    "Other";

  return {
    npcName: loop.npcName,
    role: loop.role,
    appearance,
    cost,
    housingCost,
    canWork,
    grantsWorkYield,
    catalogCategory,
    loop,
  };
}

export class GeminiNpcCompiler {
  readonly model: string;
  readonly baseUrl: string;
  readonly timeoutMs: number;
  readonly maxRetries: 0 = GEMINI_MAX_RETRIES;
  private readonly apiKey: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: GeminiClientOptions) {
    this.apiKey = options.apiKey.trim();
    this.model = (options.model ?? DEFAULT_GEMINI_MODEL).trim() || DEFAULT_GEMINI_MODEL;
    this.baseUrl = (options.baseUrl ?? DEFAULT_GEMINI_BASE_URL).replace(/\/+$/, "");
    this.timeoutMs = options.timeoutMs ?? GEMINI_DEFAULT_TIMEOUT_MS;
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch;
  }

  isConfigured(): boolean {
    return this.apiKey.length > 0;
  }

  private async generateStructuredJson(
    systemInstruction: string,
    userPrompt: string,
    responseSchema: Record<string, unknown>,
    contextLabel: string,
    inlineImage?: { mimeType: "image/png" | "image/jpeg"; data: string },
  ): Promise<unknown> {
    if (!this.isConfigured()) {
      throw new ApiServiceError({
        status: 503,
        code: "missing_api_key",
        provider: "gemini",
        retryable: false,
        message: "GEMINI_API_KEY is not configured in .env.",
      });
    }

    const url = `${this.baseUrl}/models/${encodeURIComponent(this.model)}:generateContent`;
    const userParts: Array<Record<string, unknown>> = [];
    if (inlineImage) {
      userParts.push({
        inlineData: {
          mimeType: inlineImage.mimeType,
          data: inlineImage.data,
        },
      });
    }
    userParts.push({ text: userPrompt });

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": this.apiKey,
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents: [
            {
              role: "user",
              parts: userParts,
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
            responseSchema,
          },
        }),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const isTimeout =
        error instanceof Error &&
        (error.name === "TimeoutError" || error.name === "AbortError");
      if (isTimeout) {
        throw new ApiServiceError({
          status: 504,
          code: "timeout",
          provider: "gemini",
          retryable: true,
          message: `Gemini request timed out after ${Math.round(this.timeoutMs / 1000)}s.`,
        });
      }
      const msg = error instanceof Error ? error.message : "Network error";
      throw new ApiServiceError({
        status: 502,
        code: "network_error",
        provider: "gemini",
        retryable: true,
        message: `Could not reach Gemini API: ${redactSecrets(msg, [this.apiKey])}`,
      });
    }

    const rawText = await response.text();
    let parsedBody: unknown;
    try {
      parsedBody = rawText ? (JSON.parse(rawText) as unknown) : undefined;
    } catch {
      parsedBody = undefined;
    }

    if (!response.ok) {
      throw this.mapHttpError(response.status, response.headers, parsedBody);
    }

    const textPayload = extractGeminiText(parsedBody);
    if (!textPayload) {
      throw new ApiServiceError({
        status: 502,
        code: "empty_gemini_response",
        provider: "gemini",
        retryable: true,
        message: `Gemini returned an empty response while ${contextLabel}.`,
      });
    }

    try {
      return JSON.parse(stripJsonCodeFence(textPayload)) as unknown;
    } catch {
      throw new ApiServiceError({
        status: 502,
        code: "invalid_gemini_json",
        provider: "gemini",
        retryable: true,
        message: `Gemini returned malformed JSON while ${contextLabel}.`,
      });
    }
  }

  async compileNpcLoop(request: CompileNpcLoopRequest): Promise<CompileNpcLoopResult> {
    const instruction =
      typeof request.instruction === "string" ? request.instruction.trim() : "";
    if (!instruction) {
      throw new ApiServiceError({
        status: 400,
        code: "invalid_request",
        param: "instruction",
        provider: "gemini",
        retryable: false,
        message: "NPC behavior instruction must be a non-empty string.",
      });
    }

    if (instruction.length > 4_000) {
      throw new ApiServiceError({
        status: 413,
        code: "request_too_large",
        param: "instruction",
        provider: "gemini",
        retryable: false,
        message: "NPC behavior instruction exceeds the 4,000-character limit.",
      });
    }

    const npcName = request.npcName?.trim() || "Unnamed Wayfarer";
    const role = request.role?.trim() || "townsfolk";
    const mapContext = request.mapContext?.trim();

    const userPromptLines = [
      `NPC Name: ${npcName}`,
      `Role: ${role}`,
      ...(mapContext ? [`Map Landmarks / Context: ${mapContext}`] : []),
      `Behavior Request: ${instruction}`,
    ];

    const parsedLoopJson = await this.generateStructuredJson(
      SYSTEM_INSTRUCTION,
      userPromptLines.join("\n"),
      NPC_LOOP_RESPONSE_SCHEMA,
      "compiling the NPC loop",
    );

    const loop = validateCompiledLoop(parsedLoopJson, npcName, role);
    return {
      loop,
      model: this.model,
      compiledAt: new Date().toISOString(),
    };
  }

  async evaluateStructure(
    request: EvaluateStructureRequest,
  ): Promise<EvaluateStructureResult> {
    const subject =
      typeof request.subject === "string" ? request.subject.trim() : "";
    const rawReferenceImage =
      typeof request.referenceImage === "string" ? request.referenceImage.trim() : "";
    const validatedImage = rawReferenceImage
      ? validateReferenceImageDataUrl(rawReferenceImage, "gemini")
      : undefined;

    if (!subject && !validatedImage) {
      throw new ApiServiceError({
        status: 400,
        code: "invalid_request",
        param: "subject",
        provider: "gemini",
        retryable: false,
        message: "Provide a structure subject or a reference sketch image.",
      });
    }
    if (subject.length > 600) {
      throw new ApiServiceError({
        status: 413,
        code: "request_too_large",
        param: "subject",
        provider: "gemini",
        retryable: false,
        message: "Structure subject exceeds the 600-character limit.",
      });
    }

    const scale = request.scale ?? "town";
    const tier = clampInt(request.tier, 1, 5, 1);
    const areaRatio =
      typeof request.regionAreaRatio === "number" &&
      Number.isFinite(request.regionAreaRatio)
        ? Math.max(0.005, Math.min(1, request.regionAreaRatio))
        : 0.06;
    const sizeCategory = inferSizeCategory(areaRatio);
    const areaPercent = (areaRatio * 100).toFixed(1);
    const dims =
      request.widthPx && request.heightPx
        ? `${Math.round(request.widthPx)}x${Math.round(request.heightPx)}px`
        : "standard";

    const existingCategories = Array.isArray(request.existingCategories)
      ? request.existingCategories.filter((c): c is string => typeof c === "string" && c.trim().length > 0).slice(0, 24)
      : [];

    const lines = [
      `Player Request Text: ${subject || "(none — interpret faithfully from the attached hand-drawn reference sketch)"}`,
      ...(validatedImage
        ? ["Reference Sketch: Attached inline. Faithfully identify what the player sketched (nature, structure, landmark, or creative) without forcing a house or building onto non-building sketches."]
        : []),
      `Map Scale: ${scale}`,
      `Tier: T${tier}`,
      `Drawn Footprint: ${dims} (${areaPercent}% of parchment sheet -> ${sizeCategory} footprint)`,
      ...(request.existingLandmarks?.trim()
        ? [`Existing Map Context: ${request.existingLandmarks.trim()}`]
        : []),
      ...(existingCategories.length > 0
        ? [`Existing Catalog Categories: ${existingCategories.join(", ")}`]
        : []),
    ];

    const parsedJson = await this.generateStructuredJson(
      STRUCTURE_EVAL_SYSTEM_INSTRUCTION,
      lines.join("\n"),
      STRUCTURE_EVALUATION_SCHEMA,
      "evaluating structure economy",
      validatedImage
        ? { mimeType: validatedImage.mimeType, data: validatedImage.base64Data }
        : undefined,
    );

    const evaluation = validateStructureEvaluation(
      parsedJson,
      sizeCategory,
      subject,
      existingCategories,
    );
    return {
      evaluation,
      model: this.model,
      evaluatedAt: new Date().toISOString(),
    };
  }

  async draftNpc(request: DraftNpcRequest): Promise<DraftNpcResult> {
    const prompt = typeof request.prompt === "string" ? request.prompt.trim() : "";
    const rawReferenceImage =
      typeof request.referenceImage === "string" ? request.referenceImage.trim() : "";
    const validatedImage = rawReferenceImage
      ? validateReferenceImageDataUrl(rawReferenceImage, "gemini")
      : undefined;

    if (!prompt && !validatedImage) {
      throw new ApiServiceError({
        status: 400,
        code: "invalid_request",
        param: "prompt",
        provider: "gemini",
        retryable: false,
        message: "Provide an NPC request prompt or a reference sketch image.",
      });
    }
    if (prompt.length > 1_000) {
      throw new ApiServiceError({
        status: 413,
        code: "request_too_large",
        param: "prompt",
        provider: "gemini",
        retryable: false,
        message: "NPC request prompt exceeds the 1,000-character limit.",
      });
    }

    const scale = request.scale ?? "town";
    const existingCategories = Array.isArray(request.existingCategories)
      ? request.existingCategories.filter((c): c is string => typeof c === "string" && c.trim().length > 0).slice(0, 24)
      : [];
    const lines = [
      `Player NPC Request: ${prompt || "(none — interpret faithfully from the attached hand-drawn character sketch)"}`,
      ...(validatedImage
        ? [
            "Reference Sketch: Attached inline. Faithfully identify the sketched medieval character's role, props, costume, and personality.",
          ]
        : []),
      `Map Scale: ${scale}`,
      ...(request.mapContext?.trim()
        ? [`Map Landmarks / Context: ${request.mapContext.trim()}`]
        : ["Map Landmarks / Context: Small medieval settlement square"]),
      ...(existingCategories.length > 0
        ? [`Existing Catalog Categories: ${existingCategories.join(", ")}`]
        : []),
    ];

    const parsedJson = await this.generateStructuredJson(
      NPC_DRAFT_SYSTEM_INSTRUCTION,
      lines.join("\n"),
      NPC_DRAFT_SCHEMA,
      "drafting NPC spec and behavior loop",
      validatedImage
        ? { mimeType: validatedImage.mimeType, data: validatedImage.base64Data }
        : undefined,
    );

    const draft = validateDraftedNpc(
      parsedJson,
      prompt || "sketched townsfolk",
      existingCategories,
    );
    return {
      draft,
      model: this.model,
      draftedAt: new Date().toISOString(),
    };
  }

  async normalizeNpcStep(
    request: NormalizeNpcStepRequest,
  ): Promise<NormalizeNpcStepResult> {
    const editText =
      typeof request.editText === "string" ? request.editText.trim() : "";
    const presetAction = request.presetAction;
    const presetTarget =
      typeof request.presetTarget === "string" ? request.presetTarget.trim() : "";

    if (!editText && !presetAction && !presetTarget) {
      throw new ApiServiceError({
        status: 400,
        code: "invalid_request",
        param: "editText",
        provider: "gemini",
        retryable: false,
        message: "Provide either editText or presetAction/presetTarget to normalize a step.",
      });
    }
    if (editText.length > 600) {
      throw new ApiServiceError({
        status: 413,
        code: "request_too_large",
        param: "editText",
        provider: "gemini",
        retryable: false,
        message: "Step edit text exceeds the 600-character limit.",
      });
    }

    const stepIndex = Math.max(0, Math.round(request.stepIndex || 0));
    const lines = [
      `NPC: ${request.npcName?.trim() || "Villager"} (${request.role?.trim() || "townsfolk"})`,
      `Step Number: ${stepIndex + 1}`,
      ...(request.currentStep
        ? [
            `Existing Step: action=${request.currentStep.action}, target=${request.currentStep.target}, summary=${request.currentStep.summary}, durationTicks=${request.currentStep.durationTicks}`,
          ]
        : []),
      ...(presetAction ? [`Requested Structured Action: ${presetAction}`] : []),
      ...(presetTarget ? [`Requested Structured Target: ${presetTarget}`] : []),
      ...(editText ? [`Player Inline Edit: ${editText}`] : []),
      ...(request.mapContext?.trim()
        ? [`Map Landmarks: ${request.mapContext.trim()}`]
        : []),
    ];

    const parsedJson = await this.generateStructuredJson(
      NORMALIZE_NPC_STEP_INSTRUCTION,
      lines.join("\n"),
      NPC_STEP_SCHEMA,
      "normalizing the edited NPC loop step",
    );

    const normalized = normalizeStep(parsedJson, stepIndex);
    if (!normalized) {
      throw new ApiServiceError({
        status: 502,
        code: "invalid_gemini_response",
        provider: "gemini",
        retryable: true,
        message: "Gemini returned an invalid normalized step payload.",
      });
    }
    if (request.currentStep?.id) {
      normalized.id = request.currentStep.id;
    }
    normalized.order = stepIndex + 1;

    return {
      step: normalized,
      model: this.model,
      normalizedAt: new Date().toISOString(),
    };
  }

  async categorizeBlueprint(
    request: CategorizeBlueprintRequest,
  ): Promise<CategorizeBlueprintResult> {
    const label = typeof request.label === "string" ? request.label.trim() : "";
    const subject = typeof request.subject === "string" ? request.subject.trim() : "";
    if (!label && !subject) {
      return {
        category: "Other",
        source: "fallback",
        model: this.model,
        categorizedAt: new Date().toISOString(),
      };
    }

    const existingCategories = Array.isArray(request.existingCategories)
      ? request.existingCategories
          .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
          .slice(0, 24)
      : [];

    if (!this.isConfigured()) {
      return {
        category: "Other",
        source: "fallback",
        model: this.model,
        categorizedAt: new Date().toISOString(),
      };
    }

    const lines = [
      `Item Kind: ${request.kind === "npc" ? "NPC" : "Structure / Creation"}`,
      `Name: ${label || subject}`,
      ...(subject && subject !== label ? [`Subject: ${subject}`] : []),
      ...(request.npcRole?.trim() ? [`NPC Role: ${request.npcRole.trim()}`] : []),
      ...(request.summary?.trim() ? [`Summary: ${request.summary.trim()}`] : []),
      ...(request.scale ? [`Scale: ${request.scale}`] : []),
      ...(existingCategories.length > 0
        ? [`Existing Catalog Categories: ${existingCategories.join(", ")}`]
        : []),
    ];

    try {
      const parsedJson = await this.generateStructuredJson(
        CATEGORIZE_BLUEPRINT_INSTRUCTION,
        lines.join("\n"),
        BLUEPRINT_CATEGORY_SCHEMA,
        "categorizing blueprint for catalog",
      );
      const rawCat = isRecord(parsedJson) ? parsedJson["category"] : undefined;
      const normalized = normalizeCatalogCategoryLabel(rawCat, existingCategories);
      if (normalized) {
        return {
          category: normalized,
          source: "gemini",
          model: this.model,
          categorizedAt: new Date().toISOString(),
        };
      }
    } catch {
      // Fall back cleanly to "Other" whenever classification fails or times out.
    }

    return {
      category: "Other",
      source: "fallback",
      model: this.model,
      categorizedAt: new Date().toISOString(),
    };
  }

  private mapHttpError(
    status: number,
    headers: Headers,
    body: unknown,
  ): ApiServiceError {
    const upstreamMsg = extractGeminiErrorMessage(body);
    const safeMsg = upstreamMsg ? redactSecrets(upstreamMsg, [this.apiKey]) : undefined;

    if (status === 401 || status === 403) {
      return new ApiServiceError({
        status,
        code: "invalid_api_key",
        provider: "gemini",
        retryable: false,
        message: "Gemini rejected GEMINI_API_KEY. Verify the key in .env.",
      });
    }

    if (status === 429) {
      const retryAfterSeconds = parseRetryAfterSeconds(headers.get("retry-after"));
      return new ApiServiceError({
        status: 429,
        code: "rate_limit_exceeded",
        provider: "gemini",
        retryable: true,
        ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
        message: safeMsg ?? "Gemini rate limit exceeded. Wait briefly and try again.",
      });
    }

    if (status === 504) {
      return new ApiServiceError({
        status: 504,
        code: "timeout",
        provider: "gemini",
        retryable: true,
        message: safeMsg ?? "Gemini timed out while compiling the NPC loop.",
      });
    }

    if (status === 502 || status === 503) {
      return new ApiServiceError({
        status,
        code: "upstream_unavailable",
        provider: "gemini",
        retryable: true,
        message: safeMsg ?? `Gemini service temporarily unavailable (HTTP ${status}).`,
      });
    }

    return new ApiServiceError({
      status,
      code: `http_${status}`,
      provider: "gemini",
      retryable: status >= 500,
      message: safeMsg ?? `Gemini request failed with HTTP ${status}.`,
    });
  }
}
