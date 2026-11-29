import {
  DEFAULT_GEMINI_BASE_URL,
  DEFAULT_GEMINI_MODEL,
  redactSecrets,
} from "./env.js";
import { validateReferenceImageDataUrl } from "./espressoClient.js";
import {
  findGradiumVoiceById,
  GRADIUM_MEDIEVAL_VOICES,
  pickFallbackGradiumVoice,
} from "./gradiumClient.js";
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
  type EvaluateNpcFitRequest,
  type EvaluateNpcFitResult,
  type EvaluateStructureRedrawRequest,
  type EvaluateStructureRedrawResult,
  type EvaluateStructureRequest,
  type EvaluateStructureResult,
  type LocateStructureAnchorsRequest,
  type LocateStructureAnchorsResult,
  type NormalizedPoint,
  type NormalizeNpcStepRequest,
  type NormalizeNpcStepResult,
  type NpcActionType,
  type NpcLoopReaction,
  type NpcLoopStep,
  type NpcStepFitVerdict,
  type NpcVoicePackLines,
  type RegionCreationCategory,
  type ScriptNpcVoicesRequest,
  type ScriptNpcVoicesResult,
  type StructureAnchors,
  type StructureConversionSpec,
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
    voiceLine: { type: "STRING" },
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
  "- drawingPromptSuggestion must be a short, concrete description of a FULL-BODY standing medieval character shown completely from boots/feet at the bottom to head at the top in a strictly flat 2D straight-on front-facing view (no 3D angle, no waist-up crop), suitable for dip-pen black ink illustration (e.g. 'full-body standing medieval harbor ferryman from leather boots to woolen cap holding a brass lantern, flat 2D front view').",
  "- Return ONLY valid JSON matching the requested schema.",
].join("\n");

const NORMALIZED_POINT_SCHEMA = {
  type: "OBJECT",
  properties: {
    x: { type: "NUMBER" },
    y: { type: "NUMBER" },
  },
  required: ["x", "y"],
};

const STRUCTURE_ANCHORS_SCHEMA = {
  type: "OBJECT",
  properties: {
    door: NORMALIZED_POINT_SCHEMA,
    workSpot: NORMALIZED_POINT_SCHEMA,
    restSpot: NORMALIZED_POINT_SCHEMA,
  },
  required: ["door"],
};

const STRUCTURE_CONVERSION_SCHEMA = {
  type: "OBJECT",
  properties: {
    input: {
      type: "OBJECT",
      properties: {
        ink: { type: "INTEGER" },
        coins: { type: "INTEGER" },
        supplies: { type: "INTEGER" },
      },
      required: ["ink", "coins", "supplies"],
    },
    output: {
      type: "OBJECT",
      properties: {
        ink: { type: "INTEGER" },
        coins: { type: "INTEGER" },
        supplies: { type: "INTEGER" },
      },
      required: ["ink", "coins", "supplies"],
    },
    trigger: {
      type: "STRING",
      enum: ["patron", "worker", "any"],
    },
    description: { type: "STRING" },
  },
  required: ["input", "output", "trigger", "description"],
};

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
    conversion: STRUCTURE_CONVERSION_SCHEMA,
    workRoles: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    supportsRest: { type: "BOOLEAN" },
    sizeCategory: {
      type: "STRING",
      enum: ["small", "medium", "large", "grand"],
    },
    recommendedScale: { type: "NUMBER" },
    anchors: STRUCTURE_ANCHORS_SCHEMA,
    themeAllowed: { type: "BOOLEAN" },
    themeWarning: { type: "STRING" },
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
    "workRoles",
    "supportsRest",
    "sizeCategory",
    "recommendedScale",
    "anchors",
    "themeAllowed",
    "category",
    "catalogCategory",
    "concealsInside",
    "summary",
    "inferredSubject",
    "drawingPrompt",
  ],
};

const STRUCTURE_EVAL_SYSTEM_INSTRUCTION = [
  "You are the creation interpreter and medieval town economy appraiser for Cartographer, a challenging hand-drawn MEDIEVAL parchment map game.",
  "Inspect the player's text and/or attached hand-drawn sketch image along with the drawn footprint size and map scale.",
  "MEDIEVAL ERA THEME & FAIR GUARDRAILS (CRITICAL):",
  "- Cartographer is set in a medieval world. ALLOW authentic medieval architecture, towns, castles, crafts, nature, classic medieval fantasy (fairies, dragons, wizards, enchanted trees, rune portals, healing springs, golems), AND occasional eccentric medieval-adapted tinkerers/inventors (such as a medieval Tesla-like brass-coil lightning workshop or Da Vinci-style wooden workshop) framed in stone, timber, parchment, and brass.",
  "- REJECT (set themeAllowed: false) clearly anachronistic modern/sci-fi tech or blatantly absurd off-theme requests that break the medieval world (e.g. skyscrapers, parking garages, neon malls, cars/trucks/highways, nuclear plants, airplanes, fighter jets, tanks, assault rifles, smartphones, computers, server farms, spaceships, internet memes, or nonsensical gibberish).",
  "- WILDERNESS ZONE RULE: When Placement Zone is 'wilderness' (outside town borders), ONLY natural medieval landscape features are suitable (trees, forests, ancient oaks, pine groves, mountains, hills, cliffs, rivers, lakes, ponds, waterfalls, caves, boulders, wild meadows, swamps, enchanted glades, natural springs, standing stones). Because NPCs do not travel out to work wilderness features, ALWAYS set visitYield to { ink: 0, coins: 0, supplies: 0 }, housingSlots: 0, workRoles: [], supportsRest: false, and omit conversion. If the player tries to place an urban town building (tavern, cottage, house, blacksmith, castle, market stall, guildhall, shop, etc.) in wilderness, set themeAllowed: false and write a clear themeWarning instructing them to place buildings inside a town or found a new town first.",
  "- OPEN SEA ZONE RULE: When Placement Zone is 'sea' (open water outside charted continents), ONLY maritime/oceanic features OR land features explicitly resting on an island/islet/atoll are suitable (ships, galleons, sea serpents, krakens, whales, whirlpools, reefs, rocky lighthouses, small islands, 'tree on an island', 'island with castle', 'volcanic isle'). Because NPCs do not work sea features, ALWAYS set visitYield to { ink: 0, coins: 0, supplies: 0 }, housingSlots: 0, workRoles: [], supportsRest: false, and omit conversion. CRITICAL FOR OPEN SEA drawingPrompt: write drawingPrompt explicitly knowing it sits in the OPEN SEA — depict the subject floating on, sailing across, or emerging directly from open ocean water with gentle hand-inked wave ripples around the waterline, and NEVER describe solid ground, dirt, grass, soil, stone pavement, or a land floor beneath it (only include a tiny rocky/sandy island base if the player explicitly asked for an island/islet/atoll). If the player tries to place a bare land-only object directly on open water without an island base (e.g. a plain 'tree', 'oak forest', 'tavern', 'cottage', 'hill' with no island/isle/atoll), set themeAllowed: false and write a clear themeWarning explaining that open sea requires a maritime feature or an island base (e.g. 'tree on a small island').",
  "- When themeAllowed is false, write a clear, polite 1-sentence themeWarning (max 135 chars) explaining why it is outside the medieval realm and suggesting a fitting medieval alternative. When themeAllowed is true, leave themeWarning empty.",
  "STRICT 2D FRONT PERSPECTIVE (CRITICAL):",
  "- Every drawingPrompt MUST depict a STRICTLY FLAT 2D ORTHOGRAPHIC FRONT-FACING ELEVATION VIEW (straight-on front facade, level ground line on land OR flat ocean waterline with sea ripples in open sea, front doorway facing directly forward). NEVER describe 3D angles, diagonal/three-quarter tilts, isometric projections, vanishing points, or far/distant foreshortening!",
  "Players can create medieval structures, landmarks, nature, or fantasy creations:",
  "- nature: trees, giant magical tree with hanging lanterns, ancient oak, glowing mushrooms, pond, waterfall, rock formation, crystal grove, flower garden, cliff.",
  "- structure: buildings & architecture (royal keep, town hall, tavern, blacksmith, cottage, watchtower, bakery, windmill, castle, chapel, treehouse, library, guildhall, farm, brass-coil tinkerer tower).",
  "- landmark: outdoor landmarks & props (stone well, fountain, bridge, market stall, stone gate, bonfire, statue, obelisk, signpost, dock, lantern post).",
  "- creative: medieval-fantasy imaginative creations (floating crystal shrine, glowing rune portal, giant brass hourglass, celestial astrolabe, enchanted archway).",
  "CRITICAL INTERPRETATION RULES:",
  "- NEVER force a house, building, roof, walls, or chimney onto a natural, landmark, or creative request or rough sketch!",
  "- Faithfully honor rough, playful, or imaginative medieval sketches and prompts.",
  "- category: choose exactly one of 'nature', 'structure', 'landmark', or 'creative'.",
  "- catalogCategory: concise 1-2 word Title Case blueprint catalog shelf name fitting this creation (e.g., 'Housing', 'Workshops', 'Food', 'Nature', 'Landmarks', 'Markets', 'Hospitality', 'Civic', 'Wonders', 'Maps'). Reuse a fitting name from Existing Catalog Categories when appropriate, or invent a natural 1-2 word shelf name; return 'Other' if ambiguous.",
  "- inferredSubject: concise 1-4 word display title faithfully naming the creation.",
  "- drawingPrompt: concise, vivid 8-28 word visual description for the vector ink illustrator describing a STRICTLY FLAT 2D STRAIGHT-ON FRONT ELEVATION of the player's exact subject (front facade, level base, visible front entrance/door for buildings, no 3D angle, no diagonal tilt, no distant foreshortening, no people).",
  "COMMON-SENSE SIZING (recommendedScale: number from 0.45 to 2.2):",
  "- Decide a sensible map-relative scale multiplier in common sense relative to a standard medieval cottage (1.0) at the current map scale, while honoring explicit size modifiers in the player's prompt (e.g. 'tiny', 'small', 'large', 'huge', 'giant', 'colossal')!",
  "- Guidelines: tiny props/lanterns/mushrooms 0.48-0.62; small landmarks (stone well, market stall, shrine) 0.62-0.78; modest cottage/shop/tree 0.90-1.08; tavern/mill/keep/main building 1.18-1.45; grand castle/cathedral/giant oak/colossal monument 1.55-2.15.",
  "POSITIONAL ANCHOR POINTS (anchors: normalized [0.08..0.92] coordinates inside the 2D front artwork box, x=0 left..1 right, y=0 top..1 bottom):",
  "- Output anchors.door at the structure's front doorway/entrance at ground level (typically y around 0.80-0.90; if a sketch shows an off-center door on the left or right, match that exact x coordinate, otherwise ~0.50).",
  "- Optionally output anchors.workSpot (where an outdoor worker stands, e.g. anvil/well rim/counter) and anchors.restSpot (where an NPC rests outdoors, e.g. porch/garden beside the base).",
  "FOUNDING MAIN BUILDING RULE:",
  "- If 'Founding Main Building: YES' is stated in the prompt, this is the realm's starter Keep/Hall/Stronghold. It MUST have visitYield with AT LEAST +1 Ink, +1 Coins, and +1 Supplies (e.g. ink 2, coins 3, supplies 2), housingSlots >= 2, supportsRest: true, concealsInside: true, workRoles including ['king', 'queen', 'ruler', 'steward', 'lord'], and an affordable starting cost (ink <= 20, coins <= 25, supplies <= 10) so the player can never get stuck without resources!",
  "CHALLENGING & LOGICAL ECONOMY RULES (CRITICAL):",
  "- Respect Map Scale ('town' = small medieval town, 'city' = thriving medieval city with grander guildhalls, cathedrals, civic markets, and slightly richer output & cost, 'district'/'region'/'continent' = broader scales).",
  "- The 3 resources are Ink (drawing/lore), Coins (trade/treasury), and Supplies (Food & Supplies — used to feed NPCs and supply workshops/taverns). Players start with 50 Ink, 65 Coins, 25 Supplies.",
  "- NO CHEAP DO-EVERYTHING BUILDINGS (except the Founding Main Building)! Ordinary structures MUST specialize in 1 primary purpose (or cost dramatically more if grand and multi-purpose).",
  "- Pure Dwellings / Homes / Cottages / Lodgings: grant housingSlots (1-4 by footprint size) and supportsRest: true, with visitYield STRICTLY { ink: 0, coins: 0, supplies: 0 }, NO conversion, and workRoles: []. Resting or living at home NEVER pays out work yields!",
  "- Food / Supply Producers (farms, orchards, gardens, fishing docks, mills, berry groves, wells): grant 0 housingSlots (unless explicitly a large costly farmhouse), visitYield focused on supplies (3-8 supplies, 0 coins, 0-1 ink), workRoles listing logical gatherers/farmers/millers/fishers.",
  "- Lore / Ink Producers (libraries, scriptoriums, shrines, observatories, magical trees, wizard towers): grant 0 housingSlots (unless expensive residential tower), visitYield focused on ink (3-6 ink, 0-1 coins, 0 supplies), workRoles listing logical scribes/scholars/mystics/herbalists.",
  "- Trade / Coin Stalls & Markets: grant 0 housingSlots, modest coin yield (4-7 coins) for merchants/traders/bakers, OR a resource conversion.",
  "- RESOURCE-CONVERTING STRUCTURES (conversion field — optional, omit if not a converter): For hospitality, kitchens, workshops, taverns, inns, tea houses, bakeries, smithies, alchemists, breweries, etc., define a logical conversion that CONSUMES one resource and PRODUCES another!",
  "  * Example Tavern/Inn: housingSlots 1-2 (higher cost!), supportsRest: true, visitYield: { ink: 0, coins: 0, supplies: 0 }, conversion: { input: { ink: 0, coins: 0, supplies: 3 }, output: { ink: 0, coins: 9, supplies: 0 }, trigger: 'patron', description: '3 Food -> 9 Coins (patrons)' }. Because trigger is 'patron', ANY NPC visiting or resting there as a patron consumes 3 Food/Supplies to generate 9 Coins!",
  "  * Example Blacksmith/Forge: housingSlots 0, supportsRest: false, visitYield: { ink: 0, coins: 0, supplies: 0 }, conversion: { input: { ink: 0, coins: 0, supplies: 2 }, output: { ink: 0, coins: 8, supplies: 0 }, trigger: 'worker', description: '2 Supplies -> 8 Coins (smithing)' }, workRoles: ['blacksmith', 'smith', 'armorer'].",
  "  * Example Scribe Press / Alchemist: conversion consuming coins+supplies to produce Ink with trigger 'worker'.",
  "- housingSlots (integer 0 to 6): ONLY genuinely habitable buildings grant housingSlots. Natural features, outdoor landmarks, farms, workshops, and non-habitable creations MUST grant 0 housingSlots.",
  "- workRoles: 0 to 5 concise occupation/role names that logically work at this structure (empty [] for pure homes/shelters or purely decorative scenery).",
  "- supportsRest (boolean): true for places an NPC can logically rest/sleep/relax (cottage, home, tavern, inn, garden, park, bench, shrine, glade); false for loud/hazardous/pure work sites (blacksmith forge, mine, watchtower, quarry, market stall).",
  "- concealsInside (boolean): true ONLY for enclosed roofed structures with interiors; false for open-air nature, landmarks, and open creative objects.",
  "- summary: concise 1-sentence appraisal (max 90 chars) explaining its real role (e.g. 'Cozy shelter (+2 housing, no work yield)' or 'Patron tavern: 3 Food -> 9 Coins').",
  "- Return ONLY valid JSON matching the requested schema.",
].join("\n");

const STRUCTURE_REDRAW_SCHEMA = {
  type: "OBJECT",
  properties: {
    evaluation: STRUCTURE_EVALUATION_SCHEMA,
    deltaCost: {
      type: "OBJECT",
      properties: {
        ink: { type: "INTEGER" },
        coins: { type: "INTEGER" },
        supplies: { type: "INTEGER" },
      },
      required: ["ink", "coins", "supplies"],
    },
    changeSummary: { type: "STRING" },
  },
  required: ["evaluation", "deltaCost", "changeSummary"],
};

const STRUCTURE_REDRAW_SYSTEM_INSTRUCTION = [
  "You are the architectural appraiser for Cartographer evaluating a player's canvas-based REDRAW of an existing placed medieval structure.",
  "Compare the PRIOR structure (its prior stats and Image 1 if attached) against the REVISED structure (the player's edited sketch in Image 2 and/or optional edit notes).",
  "Rules:",
  "- Enforce Cartographer's MEDIEVAL theme boundaries: reject blatantly modern/sci-fi/absurd edits by setting evaluation.themeAllowed = false and writing a clear evaluation.themeWarning.",
  "- Ensure evaluation.drawingPrompt specifies a STRICTLY FLAT 2D STRAIGHT-ON FRONT ELEVATION VIEW (no 3D angle, no isometric tilt, no distant foreshortening) and update evaluation.anchors (door/workSpot/restSpot) to match the revised doorway position.",
  "- Produce the full updated 'evaluation' for the revised structure following all Cartographer specialization, conversion, housing, rest, common-sense sizing (recommendedScale), and no-do-everything economy rules.",
  "- Calculate 'deltaCost': the ADDITIONAL resources required for any expansions, additions, or rework between the prior and revised structure.",
  "- CRITICAL CLAMPING RULE: Every resource in deltaCost (ink, coins, supplies) MUST be >= 0! NEVER return negative numbers and NEVER give refunds or free resources when parts are erased or downsized!",
  "- Re-inking visual edits costs at least modest ink (typically 3-10 Ink depending on scope); adding wings/floors/chimneys/ovens/housing/conversions adds extra coins & supplies proportional to the expansion.",
  "- If the player only erased parts or shrank the building, coins and supplies delta should be 0 (never negative) and ink delta should be small (2-5 Ink for re-inking).",
  "- changeSummary: concise 1-sentence description (max 90 chars) of what changed.",
  "- Return ONLY valid JSON matching the requested schema.",
].join("\n");

const LOCATE_ANCHORS_SYSTEM_INSTRUCTION = [
  "You are the 2D elevation coordinate locator for Cartographer, a flat 2D front-facing medieval parchment map game.",
  "Inspect the attached 2D ink drawing of a structure or landmark and return exact normalized coordinates in [0.08..0.92] (where x=0 is left edge, x=1 is right edge, y=0 is top edge, y=1 is bottom edge of the image).",
  "Rules:",
  "- door: locate the exact center-bottom of the primary visible front doorway, arch, gate, or entrance at ground level where an NPC stands to enter or visit.",
  "- workSpot: optional ground-level spot where an outdoor worker stands (e.g. forge hearth/anvil side, market stall front counter, stone well rim, tree trunk base).",
  "- restSpot: optional ground-level outdoor resting spot beside the structure (e.g. porch step, bench, garden side).",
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
    foodUpkeep: { type: "INTEGER" },
    canWork: { type: "BOOLEAN" },
    grantsWorkYield: { type: "BOOLEAN" },
    recommendedScale: { type: "NUMBER" },
    themeAllowed: { type: "BOOLEAN" },
    themeWarning: { type: "STRING" },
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
    "foodUpkeep",
    "canWork",
    "grantsWorkYield",
    "recommendedScale",
    "themeAllowed",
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
  "You are the NPC designer & economy appraiser for Cartographer, a challenging hand-drawn MEDIEVAL parchment map game.",
  "Inspect the player's text request and/or attached hand-drawn character sketch along with the town's drawn landmarks, then design the NPC, appraise their recruitment cost, common-sense size & food upkeep, and compile a coherent 2-4 step behavior loop.",
  "MEDIEVAL ERA THEME & FAIR GUARDRAILS (CRITICAL):",
  "- ALLOW medieval townsfolk, rulers, knights, artisans, classic medieval fantasy creatures/characters (fairies, wizards, dwarves, elves, forest sprites, golems, dragons), AND occasional eccentric medieval-adapted tinkerers/inventors (e.g. a medieval Tesla-like lightning natural philosopher in robes and brass coils).",
  "- REJECT (set themeAllowed: false) clearly modern/sci-fi/absurd characters that break the medieval world (e.g. astronauts, cyborgs, modern soldiers with assault rifles, race car drivers, CEOs with smartphones, internet memes, gibberish). When themeAllowed is false, provide a concise polite themeWarning (max 135 chars).",
  "FULL BOTTOM-TO-TOE & STRICT 2D FRONT VIEW (CRITICAL):",
  "- appearance and drawingPromptSuggestion MUST describe a SINGLE FULL-BODY STANDING MEDIEVAL CHARACTER shown completely from boots/feet at the bottom to head/hat/crown at the top in a strictly flat 2D straight-on front-facing pose (zero 3D angle, no isometric tilt, no distant foreshortening, never waist-up or portrait-cropped!).",
  "COMMON-SENSE SIZING (recommendedScale: number from 0.35 to 2.0):",
  "- Standard human medieval character (baker, knight, king, guard, merchant): 0.68-0.80 so they read cleanly beside buildings without towering over cottages.",
  "- Tiny creatures or explicit 'tiny'/'miniature' prompts (tiny fairy, pixie, sprite, mouse): 0.36-0.50.",
  "- Small folk (child, gnome, halfling, goblin): 0.54-0.64.",
  "- Mounted / large figures (knight on warhorse, troll, golem): 0.95-1.25.",
  "- Explicit 'giant' / 'huge' / 'colossal' prompts (a giant, giant knight, giant ogre): 1.45-1.95.",
  "FOUNDING KING / RULER RULE:",
  "- If 'Founding King / Ruler: YES' is stated, design the realm's King, Queen, or Ruler! Set canWork: true, grantsWorkYield: true, housingCost: 1, foodUpkeep: 1, affordable cost (ink <= 12, coins <= 18, supplies <= 4), and give them a logical governing/ruling work step + rest step at the Main Building.",
  "Rules:",
  "- If a hand-drawn reference sketch is attached, faithfully honor the sketched character's attire, props, silhouette, and vibe.",
  "- npcName: short evocative medieval first name (or keep the name if the player gave one).",
  "- role: concise 1-3 word role title.",
  "- catalogCategory: concise 1-2 word Title Case blueprint catalog shelf name for this NPC (e.g., 'Royalty', 'Townsfolk', 'Artisans', 'Guards', 'Entertainers', 'Travelers', 'Scholars', 'Fantasy'). Reuse a fitting name from Existing Catalog Categories when appropriate, or invent a natural 1-2 word shelf name; return 'Other' if ambiguous.",
  "- canWork & grantsWorkYield: set BOTH to false for whimsical, playful, idle, or non-productive roles (e.g. joker, jester, fool, clown, bard, minstrel, troubadour, street singer, idle wanderer, pet) who wander, sing, joke, or entertain with NO work yield. Set BOTH to true for productive workers/tradesfolk/guards/rulers.",
  "- cost: balanced recruitment cost (playful/non-working villager: ink 5-8, coins 6-12, supplies 0; typical working villager: ink 6-10, coins 10-18, supplies 0-4; skilled artisan/guard/alchemist/knight: ink 10-16, coins 18-32, supplies 2-10).",
  "- housingCost: integer 1 (or 2 only for a retinue/noble).",
  "- foodUpkeep (integer 1 to 6): Food/Supplies consumed per completed behavior loop cycle, scaled to the NPC's value & output! Playful/idle NPC or founding Ruler: 1; modest worker (farmer, woodcutter, baker, tavern keeper): 2; skilled artisan/guard/merchant/scribe: 3; elite specialist/alchemist/knight/retinue: 4-6.",
  "- steps: 2 to 4 ordered steps referencing existing drawn landmarks when relevant. Include a logical 'rest' step at a shelter/home/tavern/keep/garden when resting spots exist on the map! Keep each step summary ultra-concise (3 to 6 words max). Only assign work actions to landmarks that logically match the NPC's role (do NOT send a blacksmith to forge inside a plain cottage!). For non-working playful NPCs, prefer playful actions (move_to, interact, wait, rest).",
  "- entersInterior on each step: true if going inside an enclosed building, false if staying outdoors (garden, square, street, well, porch, outside).",
  "- reactions: 1 to 2 concise reactive rules (short 1-3 word trigger).",
  "- Return ONLY valid JSON matching the requested schema.",
].join("\n");

const NPC_FIT_SCHEMA = {
  type: "OBJECT",
  properties: {
    workableStructureIds: {
      type: "ARRAY",
      items: { type: "STRING" },
    },
    canWorkNow: { type: "BOOLEAN" },
    workIssue: { type: "STRING" },
    canRestNow: { type: "BOOLEAN" },
    restIssue: { type: "STRING" },
    stepVerdicts: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          order: { type: "INTEGER" },
          structureId: { type: "STRING" },
          fitsWork: { type: "BOOLEAN" },
          reason: { type: "STRING" },
        },
        required: ["order", "fitsWork"],
      },
    },
  },
  required: [
    "workableStructureIds",
    "canWorkNow",
    "canRestNow",
    "stepVerdicts",
  ],
};

const NPC_FIT_SYSTEM_INSTRUCTION = [
  "You are the common-sense work & rest judge for Cartographer, a living medieval parchment town game.",
  "Evaluate whether the given NPC logically fits working at the placed structures on the map, and whether the NPC can rest properly.",
  "Rules:",
  "- Use genuine common sense—never let an arbitrary NPC work at an unrelated building (e.g., a Blacksmith cannot forge at a Cottage, Pond, or Orchard; a Farmer cannot harvest crops inside a Watchtower; a Scholar cannot research ink at a plain Hay Barn; nobody generates work yields from resting at a plain Home/Cottage!).",
  "- Respect creative pairings sensibly (e.g. a Lantern Keeper fits a Lantern Tree or Watchtower; a Baker fits a Bakery, Mill, or Market Stall; a Tavern Keeper fits a Tavern/Inn; an Herbalist fits a Garden, Forest, or Apothecary).",
  "- workableStructureIds: IDs from the provided Structures list where this NPC can logically perform productive work (must have work yield or worker conversion, NOT a pure zero-yield shelter/home). Empty array if canWork is false or no placed structure fits this NPC's role.",
  "- stepVerdicts: for each step in the NPC's loop, judge fitsWork (true ONLY if canWork is true, the step is a work action—never 'rest', 'wait', or 'move_to'—and it targets a structure ID in workableStructureIds). Provide a short reason if false.",
  "- canWorkNow: true if canWork is false (non-working playful NPCs are not expected to work) OR if at least one step in the loop has fitsWork: true (and workableStructureIds is non-empty). If canWork is true and canWorkNow is false, set workIssue to a clear concise tooltip sentence (max 110 chars) explaining what workplace or work step is missing!",
  "- canRestNow: true ONLY if the NPC's loop contains at least one 'rest' step (or explicit sleep/nap/rest activity) AND there is a resting place on the map (a structure with supportsRest: true or housingSlots > 0, or a matching outdoor rest landmark like a garden/tavern/cottage). Otherwise set canRestNow: false and restIssue to a clear concise tooltip sentence (max 110 chars) explaining whether they lack a Rest step or a resting place!",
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
  "- voiceLine (optional): If the player asks the NPC to say, shout, greet, announce, sing, or speak something during this step (or keep an existing voice line), provide the concise spoken line (2 to 12 words, natural medieval tone, no stage directions). Leave empty if no spoken line was requested.",
  "- Return ONLY valid JSON matching the requested step schema.",
].join("\n");

const SCRIPT_NPC_VOICES_SCHEMA = {
  type: "OBJECT",
  properties: {
    voiceId: { type: "STRING" },
    greet: { type: "STRING" },
    reply: { type: "STRING" },
    work: { type: "STRING" },
    idle: { type: "STRING" },
    stepLines: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          order: { type: "INTEGER" },
          text: { type: "STRING" },
        },
        required: ["order", "text"],
      },
    },
  },
  required: ["voiceId", "greet", "reply", "work", "idle"],
};

const SCRIPT_NPC_VOICES_INSTRUCTION = [
  "You are the medieval voice director for Cartographer, a living hand-drawn parchment town game powered by Gradium TTS.",
  "Your job is to pick the single best fitting Gradium voiceId from the provided list AND script 4 ultra-short, punchy, reusable spoken lines so townsfolk sound alive while conserving TTS credits.",
  "CRITICAL RULES:",
  "- Pick voiceId STRICTLY from the provided Allowed Voices list (match gender, nobility, age, and trade!).",
  "- Keep EVERY line ultra-short (2 to 6 words, max 42 chars!) so Gradium audio is fast, natural, and credit-efficient.",
  "- Prefer classic, reusable medieval town phrases that also cache well across NPCs sharing the same voice archetype!",
  "- greet: short spontaneous road greeting when passing another villager (e.g. 'Oh, hi there!', 'Good morrow, friend!', 'Well met!').",
  "- reply: short friendly response when another villager greets them (e.g. 'Hi back! Safe travels!', 'And a fine day to you!', 'Good to see you!').",
  "- work: short in-character line while doing their craft or duty (e.g. 'Back to the forge!', 'Fresh bread coming up!', 'Keeping watch on the square.').",
  "- idle: short warm ambient town murmur or rest remark (e.g. 'Fine weather today.', 'Time for a quick rest.', 'Peaceful evening in town.').",
  "- stepLines (optional): ONLY include an entry if one of the NPC's steps explicitly implies speaking/announcing/singing; otherwise return an empty array.",
  "- Never include quotation marks, emojis, stage directions, or speaker names inside lines.",
  "- Return ONLY valid JSON matching the requested schema.",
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
  if (typeof raw["voiceLine"] === "string" && raw["voiceLine"].trim()) {
    step.voiceLine = raw["voiceLine"]
      .trim()
      .replace(/^["'“”]+|["'“”]+$/g, "")
      .slice(0, 140);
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

function normalizeStructureConversion(
  raw: unknown,
): StructureConversionSpec | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  const input = normalizeResourceBundle(
    raw["input"],
    { maxInk: 30, maxCoins: 60, maxSupplies: 30 },
    { ink: 0, coins: 0, supplies: 0 },
  );
  const output = normalizeResourceBundle(
    raw["output"],
    { maxInk: 30, maxCoins: 60, maxSupplies: 30 },
    { ink: 0, coins: 0, supplies: 0 },
  );
  const hasInput = input.ink > 0 || input.coins > 0 || input.supplies > 0;
  const hasOutput = output.ink > 0 || output.coins > 0 || output.supplies > 0;
  if (!hasInput || !hasOutput) {
    return undefined;
  }
  const rawTrigger = raw["trigger"];
  const trigger: "patron" | "worker" | "any" =
    rawTrigger === "patron" || rawTrigger === "worker" || rawTrigger === "any"
      ? rawTrigger
      : "worker";
  const formatPart = (b: EconomyResourceBundle): string =>
    [
      b.ink > 0 ? `${b.ink} Ink` : "",
      b.coins > 0 ? `${b.coins}c` : "",
      b.supplies > 0 ? `${b.supplies} Food` : "",
    ]
      .filter(Boolean)
      .join(" + ");
  const description =
    typeof raw["description"] === "string" && raw["description"].trim()
      ? raw["description"].trim().slice(0, 72)
      : `${formatPart(input)} → ${formatPart(output)}`;
  return { input, output, trigger, description };
}

function clampNumber(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Number(Math.max(min, Math.min(max, value)).toFixed(3));
}

function normalizeAnchorPoint(raw: unknown): NormalizedPoint | undefined {
  if (!isRecord(raw)) {
    return undefined;
  }
  if (
    typeof raw["x"] !== "number" ||
    !Number.isFinite(raw["x"]) ||
    typeof raw["y"] !== "number" ||
    !Number.isFinite(raw["y"])
  ) {
    return undefined;
  }
  return {
    x: clampNumber(raw["x"], 0.06, 0.94, 0.5),
    y: clampNumber(raw["y"], 0.06, 0.96, 0.86),
  };
}

function normalizeStructureAnchors(
  raw: unknown,
  concealsInside: boolean,
): StructureAnchors {
  const defaultDoor: NormalizedPoint = { x: 0.5, y: 0.86 };
  if (!isRecord(raw)) {
    return concealsInside
      ? {
          door: defaultDoor,
          workSpot: { x: 0.5, y: 0.88 },
          restSpot: { x: 0.82, y: 0.88 },
        }
      : {
          door: { x: 0.5, y: 0.85 },
          workSpot: { x: 0.5, y: 0.85 },
          restSpot: { x: 0.76, y: 0.86 },
        };
  }
  const door = normalizeAnchorPoint(raw["door"]) ?? defaultDoor;
  const workSpot = normalizeAnchorPoint(raw["workSpot"]);
  const restSpot = normalizeAnchorPoint(raw["restSpot"]);
  const result: StructureAnchors = { door };
  if (workSpot !== undefined) {
    result.workSpot = workSpot;
  }
  if (restSpot !== undefined) {
    result.restSpot = restSpot;
  }
  return result;
}

const PURE_SHELTER_RE =
  /\b(house|home|cottage|cabin|hut|homestead|dwelling|lodge|manor|villa|residence|dormitory|quarters|hostel)\b/i;

const RESTABLE_PLACE_RE =
  /\b(house|home|cottage|cabin|hut|homestead|dwelling|lodge|manor|villa|residence|tavern|inn|alehouse|pub|garden|park|bench|glade|meadow|shrine|chapel|sanctuary|tea\s*house|bathhouse|camp|hearth|keep|stronghold|castle|hall|palace)\b/i;

const FOUNDING_RULER_WORK_ROLES = [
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

function validateStructureEvaluation(
  raw: unknown,
  fallbackSize: StructureSizeCategory,
  subject: string,
  existingCategories: ReadonlyArray<string> = [],
  isMainBuilding = false,
  placementZone: "town" | "wilderness" | "sea" = "town",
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
    { ink: 10, coins: 14, supplies: 4 },
  );
  const visitYield = normalizeResourceBundle(
    raw["visitYield"],
    { maxInk: 18, maxCoins: 24, maxSupplies: 20 },
    { ink: 0, coins: 0, supplies: 0 },
  );
  const housingSlots = clampInt(raw["housingSlots"], 0, 6, 0);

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

  const conversion = normalizeStructureConversion(raw["conversion"]);
  const rawWorkRoles = Array.isArray(raw["workRoles"])
    ? raw["workRoles"]
        .filter((r): r is string => typeof r === "string" && r.trim().length > 0)
        .map((r) => r.trim().slice(0, 32))
        .slice(0, 6)
    : [];

  const concealsInside =
    typeof raw["concealsInside"] === "boolean"
      ? raw["concealsInside"]
      : category !== undefined && category !== "structure"
        ? false
        : !OPEN_AIR_STRUCTURE_RE.test(effectiveSubject);

  const supportsRest =
    typeof raw["supportsRest"] === "boolean"
      ? raw["supportsRest"]
      : housingSlots > 0 || RESTABLE_PLACE_RE.test(effectiveSubject);

  // Enforce no free work yields on pure residential homes/cottages with no conversion.
  const isPureShelter =
    !isMainBuilding &&
    PURE_SHELTER_RE.test(effectiveSubject) &&
    !conversion &&
    rawWorkRoles.length === 0 &&
    housingSlots > 0;
  let finalVisitYield: EconomyResourceBundle = isPureShelter
    ? { ink: 0, coins: 0, supplies: 0 }
    : visitYield;

  let finalCost = cost;
  let finalHousingSlots = housingSlots;
  let finalSupportsRest = supportsRest;
  let finalConcealsInside = concealsInside;
  let finalWorkRoles = rawWorkRoles;
  let finalConversion = conversion;

  const isOutsideTown =
    !isMainBuilding &&
    (placementZone === "wilderness" || placementZone === "sea");

  if (isOutsideTown) {
    // NPCs never travel outside towns, so wilderness & sea features never generate resources, housing, or conversions.
    finalVisitYield = { ink: 0, coins: 0, supplies: 0 };
    finalHousingSlots = 0;
    finalSupportsRest = false;
    finalConcealsInside = false;
    finalWorkRoles = [];
    finalConversion = undefined;
  } else if (isMainBuilding) {
    finalVisitYield = {
      ink: Math.max(1, finalVisitYield.ink || 2),
      coins: Math.max(1, finalVisitYield.coins || 3),
      supplies: Math.max(1, finalVisitYield.supplies || 2),
    };
    finalHousingSlots = Math.max(2, finalHousingSlots);
    finalSupportsRest = true;
    finalConcealsInside = true;
    finalCost = {
      ink: Math.min(20, Math.max(8, finalCost.ink)),
      coins: Math.min(25, Math.max(10, finalCost.coins)),
      supplies: Math.min(10, Math.max(0, finalCost.supplies)),
    };
    finalWorkRoles = Array.from(
      new Set([...FOUNDING_RULER_WORK_ROLES, ...finalWorkRoles]),
    ).slice(0, 10);
  }

  const themeAllowed =
    typeof raw["themeAllowed"] === "boolean" ? raw["themeAllowed"] : true;
  const themeWarning =
    !themeAllowed &&
    typeof raw["themeWarning"] === "string" &&
    raw["themeWarning"].trim()
      ? raw["themeWarning"].trim().slice(0, 180)
      : !themeAllowed
        ? "Outside the medieval realm: try a medieval building, fantasy landmark, or medieval-era workshop instead."
        : undefined;

  const defaultScale =
    sizeCategory === "grand"
      ? 1.55
      : sizeCategory === "large"
        ? 1.25
        : sizeCategory === "small"
          ? 0.78
          : 1.0;
  const recommendedScale = clampNumber(
    raw["recommendedScale"],
    0.45,
    2.2,
    isMainBuilding ? Math.max(1.25, defaultScale) : defaultScale,
  );
  const anchors = normalizeStructureAnchors(raw["anchors"], finalConcealsInside);

  const summary = isOutsideTown
    ? `${sizeCategory} ${effectiveSubject} (${placementZone === "sea" ? "open-sea feature" : "wilderness landmark"})`
    : typeof raw["summary"] === "string" && raw["summary"].trim()
      ? raw["summary"].trim().slice(0, 140)
      : isMainBuilding
        ? `Main Building (+${finalHousingSlots} housing · +${finalVisitYield.ink} Ink +${finalVisitYield.coins}c +${finalVisitYield.supplies} Food)`
        : finalConversion
          ? `${effectiveSubject} (${finalConversion.description})`
          : finalHousingSlots > 0
            ? `${sizeCategory} ${effectiveSubject} (+${finalHousingSlots} housing)`
            : `${sizeCategory} ${effectiveSubject}`;

  const spec: StructureEconomySpec = {
    cost: finalCost,
    housingSlots: finalHousingSlots,
    visitYield: finalVisitYield,
    workRoles: finalWorkRoles,
    supportsRest: finalSupportsRest,
    sizeCategory,
    recommendedScale,
    anchors,
    themeAllowed,
    concealsInside: finalConcealsInside,
    summary,
  };
  if (themeWarning !== undefined) {
    spec.themeWarning = themeWarning;
  }
  if (isMainBuilding) {
    spec.isMainBuilding = true;
  }
  if (finalConversion !== undefined) {
    spec.conversion = finalConversion;
  }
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
  isRuler = false,
  mainBuildingName?: string,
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

  const fallbackRole = fallbackPrompt.trim() || (isRuler ? "medieval king" : "town villager");
  const fallbackName =
    fallbackRole
      .split(/\s+/)[0]
      ?.replace(/^./, (c) => c.toUpperCase()) || "Wayfarer";

  const loop = validateCompiledLoop(raw, fallbackName, fallbackRole);
  const appearance =
    typeof raw["appearance"] === "string" && raw["appearance"].trim()
      ? raw["appearance"].trim()
      : loop.drawingPromptSuggestion || fallbackRole;

  let cost = normalizeResourceBundle(
    raw["cost"],
    { maxInk: 45, maxCoins: 90, maxSupplies: 45 },
    { ink: 8, coins: 15, supplies: 0 },
  );
  let housingCost = clampInt(raw["housingCost"], 1, 2, 1);

  const heuristicNonWorking =
    !isRuler &&
    NON_WORKING_ROLE_RE.test(`${fallbackPrompt} ${loop.role} ${loop.summary}`);
  let canWork =
    isRuler
      ? true
      : typeof raw["canWork"] === "boolean"
        ? raw["canWork"] && !heuristicNonWorking
        : (loop.canWork ?? true) && !heuristicNonWorking;
  let grantsWorkYield =
    isRuler
      ? true
      : typeof raw["grantsWorkYield"] === "boolean"
        ? raw["grantsWorkYield"] && canWork
        : (loop.grantsWorkYield ?? canWork) && canWork;

  const defaultUpkeep = isRuler ? 1 : !canWork ? 1 : cost.coins >= 22 ? 3 : 2;
  let foodUpkeep = clampInt(raw["foodUpkeep"], 1, 6, defaultUpkeep);

  if (isRuler) {
    cost = {
      ink: Math.min(12, Math.max(6, cost.ink)),
      coins: Math.min(18, Math.max(10, cost.coins)),
      supplies: Math.min(4, Math.max(0, cost.supplies)),
    };
    housingCost = 1;
    foodUpkeep = 1;
    canWork = true;
    grantsWorkYield = true;
    const targetBuilding = mainBuildingName?.trim() || "Royal Keep";
    const hasWorkStep = loop.steps.some(
      (s) => s.action !== "rest" && s.action !== "wait" && s.action !== "move_to",
    );
    const hasRestStep = loop.steps.some((s) => s.action === "rest");
    if (!hasWorkStep || !hasRestStep) {
      loop.steps = [
        {
          id: "step_1",
          order: 1,
          action: "interact",
          target: targetBuilding,
          summary: `Govern from ${targetBuilding}`,
          durationTicks: 8,
          entersInterior: true,
        },
        {
          id: "step_2",
          order: 2,
          action: "rest",
          target: targetBuilding,
          summary: `Rest in ${targetBuilding}`,
          durationTicks: 6,
          entersInterior: true,
        },
      ];
    }
  }

  loop.canWork = canWork;
  loop.grantsWorkYield = grantsWorkYield;

  const themeAllowed =
    typeof raw["themeAllowed"] === "boolean" ? raw["themeAllowed"] : true;
  const themeWarning =
    !themeAllowed &&
    typeof raw["themeWarning"] === "string" &&
    raw["themeWarning"].trim()
      ? raw["themeWarning"].trim().slice(0, 180)
      : !themeAllowed
        ? "Outside the medieval realm: try a medieval townsfolk, royal figure, artisan, or medieval fantasy character."
        : undefined;

  const recommendedScale = clampNumber(
    raw["recommendedScale"],
    0.35,
    2.0,
    0.72,
  );

  const catalogCategory =
    normalizeCatalogCategoryLabel(raw["catalogCategory"], existingCategories) ??
    "Other";

  const drafted: DraftedNpcSpec = {
    npcName: loop.npcName,
    role: loop.role,
    appearance,
    cost,
    housingCost,
    foodUpkeep,
    canWork,
    grantsWorkYield,
    recommendedScale,
    themeAllowed,
    catalogCategory,
    loop,
  };
  if (themeWarning !== undefined) {
    drafted.themeWarning = themeWarning;
  }
  if (isRuler) {
    drafted.isRuler = true;
  }
  return drafted;
}

function validateStructureRedrawEvaluation(
  raw: unknown,
  fallbackSize: StructureSizeCategory,
  fallbackSubject: string,
  previousCost: EconomyResourceBundle,
  existingCategories: ReadonlyArray<string> = [],
): {
  evaluation: StructureEconomySpec;
  deltaCost: EconomyResourceBundle;
  changeSummary: string;
} {
  if (!isRecord(raw)) {
    throw new ApiServiceError({
      status: 502,
      code: "invalid_gemini_response",
      provider: "gemini",
      retryable: true,
      message: "Gemini returned a non-object redraw evaluation payload.",
    });
  }

  const evalNode = isRecord(raw["evaluation"]) ? raw["evaluation"] : raw;
  const evaluation = validateStructureEvaluation(
    evalNode,
    fallbackSize,
    fallbackSubject,
    existingCategories,
  );

  // Strictly clamp every delta resource >= 0 so erasing/shrinking NEVER yields refunds or negative cost.
  const rawDelta = isRecord(raw["deltaCost"]) ? raw["deltaCost"] : undefined;
  const fallbackDelta: EconomyResourceBundle = {
    ink: Math.max(0, evaluation.cost.ink - previousCost.ink),
    coins: Math.max(0, evaluation.cost.coins - previousCost.coins),
    supplies: Math.max(0, evaluation.cost.supplies - previousCost.supplies),
  };
  const deltaCost: EconomyResourceBundle = rawDelta
    ? {
        ink: clampInt(rawDelta["ink"], 0, 120, fallbackDelta.ink),
        coins: clampInt(rawDelta["coins"], 0, 240, fallbackDelta.coins),
        supplies: clampInt(rawDelta["supplies"], 0, 140, fallbackDelta.supplies),
      }
    : fallbackDelta;

  const changeSummary =
    typeof raw["changeSummary"] === "string" && raw["changeSummary"].trim()
      ? raw["changeSummary"].trim().slice(0, 120)
      : `Revised ${evaluation.inferredSubject || fallbackSubject}`;

  return { evaluation, deltaCost, changeSummary };
}

function validateNpcFitResult(
  raw: unknown,
  request: EvaluateNpcFitRequest,
  model: string,
): EvaluateNpcFitResult {
  if (!isRecord(raw)) {
    throw new ApiServiceError({
      status: 502,
      code: "invalid_gemini_response",
      provider: "gemini",
      retryable: true,
      message: "Gemini returned a non-object NPC fit evaluation payload.",
    });
  }

  const validStructureIds = new Set(request.structures.map((s) => s.id));
  const workableStructureIds = Array.isArray(raw["workableStructureIds"])
    ? Array.from(
        new Set(
          raw["workableStructureIds"].filter(
            (id): id is string => typeof id === "string" && validStructureIds.has(id),
          ),
        ),
      )
    : [];

  const rawVerdicts = Array.isArray(raw["stepVerdicts"]) ? raw["stepVerdicts"] : [];
  const stepVerdicts: NpcStepFitVerdict[] = [];
  for (const item of rawVerdicts) {
    if (!isRecord(item)) {
      continue;
    }
    const order = clampInt(item["order"], 1, 20, stepVerdicts.length + 1);
    const sid =
      typeof item["structureId"] === "string" && validStructureIds.has(item["structureId"])
        ? item["structureId"]
        : undefined;
    const fitsWork = Boolean(item["fitsWork"]) && request.canWork;
    const reason =
      typeof item["reason"] === "string" && item["reason"].trim()
        ? item["reason"].trim().slice(0, 120)
        : undefined;
    stepVerdicts.push({
      order,
      ...(sid !== undefined ? { structureId: sid } : {}),
      fitsWork,
      ...(reason !== undefined ? { reason } : {}),
    });
  }

  const canWorkNow = !request.canWork
    ? true
    : typeof raw["canWorkNow"] === "boolean"
      ? raw["canWorkNow"] && workableStructureIds.length > 0
      : workableStructureIds.length > 0;
  const canRestNow =
    typeof raw["canRestNow"] === "boolean" ? raw["canRestNow"] : true;

  const workIssue =
    !canWorkNow && typeof raw["workIssue"] === "string" && raw["workIssue"].trim()
      ? raw["workIssue"].trim().slice(0, 140)
      : !canWorkNow
        ? `${request.npcName} (${request.role}) has no logical workplace or work step on the map.`
        : undefined;
  const restIssue =
    !canRestNow && typeof raw["restIssue"] === "string" && raw["restIssue"].trim()
      ? raw["restIssue"].trim().slice(0, 140)
      : !canRestNow
        ? `${request.npcName} has no rest step or resting place available.`
        : undefined;

  return {
    workableStructureIds,
    canWorkNow,
    ...(workIssue !== undefined ? { workIssue } : {}),
    canRestNow,
    ...(restIssue !== undefined ? { restIssue } : {}),
    stepVerdicts,
    model,
    evaluatedAt: new Date().toISOString(),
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
    inlineImage?:
      | { mimeType: "image/png" | "image/jpeg"; data: string }
      | ReadonlyArray<{ mimeType: "image/png" | "image/jpeg"; data: string }>,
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
      const list = Array.isArray(inlineImage) ? inlineImage : [inlineImage];
      for (const img of list) {
        userParts.push({
          inlineData: {
            mimeType: img.mimeType,
            data: img.data,
          },
        });
      }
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
      ...(request.isMainBuilding
        ? [
            "Founding Main Building: YES — this is the player's founding Keep/Hall/Stronghold. Guarantee >= +1 Ink, >= +1 Coins, >= +1 Supplies, >= 2 housingSlots, supportsRest=true, and workRoles including king/queen/ruler/steward.",
          ]
        : []),
      ...(request.placementZone === "wilderness"
        ? [
            "Placement Zone: WILDERNESS (outside any town border). Enforce wilderness suitability: allow natural features (forests, trees, mountains, lakes, rivers, waterfalls, cliffs, caves, meadows, enchanted groves, standing stones) with category='nature', concealsInside=false, visitYield={ink:0,coins:0,supplies:0}, housingSlots=0, workRoles=[], and no NPC conversion; REJECT urban buildings/houses/shops/taverns/castles with themeAllowed=false and a polite themeWarning.",
          ]
        : request.placementZone === "sea"
          ? [
              "Placement Zone: OPEN SEA (outside all charted continents — OPEN OCEAN WATER, NO SOLID LAND SURFACE). Enforce sea suitability: allow ships, sea creatures/monsters, whirlpools, reefs, rocky lighthouses, islands, OR any land feature explicitly resting on an island/islet/atoll (e.g. 'tree on a small island'), with visitYield={ink:0,coins:0,supplies:0}, housingSlots=0, workRoles=[], and no NPC conversion. In drawingPrompt, explicitly frame the subject in open ocean water with hand-inked wave ripples around its waterline and NO solid ground/dirt/grass surface (unless on a small island requested by the player). REJECT bare land-only objects on open water (like a plain tree, forest, or town building with no island base) by setting themeAllowed=false with a helpful themeWarning.",
            ]
          : []),
      ...(validatedImage
        ? ["Reference Sketch: Attached inline. Faithfully identify what the player sketched (nature, structure, landmark, or creative) without forcing a house or building onto non-building sketches."]
        : []),
      `Map Scale: ${scale}`,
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
      Boolean(request.isMainBuilding),
      request.placementZone ?? "town",
    );
    return {
      evaluation,
      model: this.model,
      evaluatedAt: new Date().toISOString(),
    };
  }

  async evaluateStructureRedraw(
    request: EvaluateStructureRedrawRequest,
  ): Promise<EvaluateStructureRedrawResult> {
    const previousSubject =
      typeof request.previousSubject === "string" ? request.previousSubject.trim() : "";
    const editText =
      typeof request.editText === "string" ? request.editText.trim() : "";
    const rawPrevImg =
      typeof request.previousReferenceImage === "string"
        ? request.previousReferenceImage.trim()
        : "";
    const rawRevImg =
      typeof request.revisedReferenceImage === "string"
        ? request.revisedReferenceImage.trim()
        : "";
    const validatedPrev = rawPrevImg
      ? validateReferenceImageDataUrl(rawPrevImg, "gemini")
      : undefined;
    const validatedRev = rawRevImg
      ? validateReferenceImageDataUrl(rawRevImg, "gemini")
      : undefined;

    if (!editText && !validatedRev) {
      throw new ApiServiceError({
        status: 400,
        code: "invalid_request",
        param: "revisedReferenceImage",
        provider: "gemini",
        retryable: false,
        message: "Provide edited sketch strokes or text notes to evaluate a redraw.",
      });
    }
    if (editText.length > 600) {
      throw new ApiServiceError({
        status: 413,
        code: "request_too_large",
        param: "editText",
        provider: "gemini",
        retryable: false,
        message: "Redraw edit notes exceed the 600-character limit.",
      });
    }

    const scale = request.scale ?? "town";
    const areaRatio =
      typeof request.regionAreaRatio === "number" &&
      Number.isFinite(request.regionAreaRatio)
        ? Math.max(0.005, Math.min(1, request.regionAreaRatio))
        : 0.06;
    const sizeCategory = inferSizeCategory(areaRatio);
    const dims =
      request.widthPx && request.heightPx
        ? `${Math.round(request.widthPx)}x${Math.round(request.heightPx)}px`
        : "standard";
    const prevCost = normalizeResourceBundle(
      request.previousCost,
      { maxInk: 240, maxCoins: 480, maxSupplies: 240 },
      { ink: 10, coins: 12, supplies: 4 },
    );
    const existingCategories = Array.isArray(request.existingCategories)
      ? request.existingCategories
          .filter((c): c is string => typeof c === "string" && c.trim().length > 0)
          .slice(0, 24)
      : [];

    const inlineImages: Array<{ mimeType: "image/png" | "image/jpeg"; data: string }> = [];
    const imageLegend: string[] = [];
    if (validatedPrev) {
      inlineImages.push({
        mimeType: validatedPrev.mimeType,
        data: validatedPrev.base64Data,
      });
      imageLegend.push(`Image ${inlineImages.length}: PRIOR placed ink structure before player edits.`);
    }
    if (validatedRev) {
      inlineImages.push({
        mimeType: validatedRev.mimeType,
        data: validatedRev.base64Data,
      });
      imageLegend.push(`Image ${inlineImages.length}: REVISED player-edited sketch (with erasures and/or added ink strokes).`);
    }

    const lines = [
      `Prior Structure: ${previousSubject || "Structure"}`,
      ...(request.previousSummary?.trim()
        ? [`Prior Summary: ${request.previousSummary.trim()}`]
        : []),
      `Prior Cost: Ink ${prevCost.ink}, Coins ${prevCost.coins}, Supplies ${prevCost.supplies}`,
      `Prior Housing Slots: ${Math.max(0, Math.round(request.previousHousingSlots || 0))}`,
      ...(request.previousVisitYield
        ? [
            `Prior Work Yield: Ink ${request.previousVisitYield.ink}, Coins ${request.previousVisitYield.coins}, Supplies ${request.previousVisitYield.supplies}`,
          ]
        : []),
      ...(request.previousConversion
        ? [`Prior Conversion: ${request.previousConversion.description} (${request.previousConversion.trigger})`]
        : []),
      `Player Edit Notes: ${editText || "(none — infer all changes from the revised sketch)"}`,
      ...imageLegend,
      `Map Scale: ${scale}`,
      `Footprint: ${dims} (${(areaRatio * 100).toFixed(1)}% -> ${sizeCategory})`,
      ...(request.existingLandmarks?.trim()
        ? [`Existing Map Context: ${request.existingLandmarks.trim()}`]
        : []),
      ...(existingCategories.length > 0
        ? [`Existing Catalog Categories: ${existingCategories.join(", ")}`]
        : []),
    ];

    const parsedJson = await this.generateStructuredJson(
      STRUCTURE_REDRAW_SYSTEM_INSTRUCTION,
      lines.join("\n"),
      STRUCTURE_REDRAW_SCHEMA,
      "evaluating structure redraw changes",
      inlineImages.length > 0 ? inlineImages : undefined,
    );

    const validated = validateStructureRedrawEvaluation(
      parsedJson,
      sizeCategory,
      editText || previousSubject || "Revised Structure",
      prevCost,
      existingCategories,
    );

    return {
      evaluation: validated.evaluation,
      deltaCost: validated.deltaCost,
      changeSummary: validated.changeSummary,
      model: this.model,
      evaluatedAt: new Date().toISOString(),
    };
  }

  async evaluateNpcFit(
    request: EvaluateNpcFitRequest,
  ): Promise<EvaluateNpcFitResult> {
    const npcName =
      typeof request.npcName === "string" && request.npcName.trim()
        ? request.npcName.trim()
        : "Villager";
    const role =
      typeof request.role === "string" && request.role.trim()
        ? request.role.trim()
        : "townsfolk";
    const steps = Array.isArray(request.steps) ? request.steps.slice(0, 12) : [];
    const structures = Array.isArray(request.structures)
      ? request.structures.slice(0, 40)
      : [];

    const structureLines =
      structures.length > 0
        ? structures.map((s) => {
            const traits = [
              s.housingSlots > 0 ? `+${s.housingSlots} housing` : "",
              s.supportsRest ? "supportsRest=true" : "supportsRest=false",
              s.hasWorkYield ? "hasWorkYield=true" : "hasWorkYield=false",
              s.hasPatronConversion ? "patronConversion=true" : "",
              s.hasWorkerConversion ? "workerConversion=true" : "",
              s.workRoles && s.workRoles.length > 0
                ? `roles=[${s.workRoles.join(", ")}]`
                : "",
            ]
              .filter(Boolean)
              .join(", ");
            return `- id=${s.id} | "${s.label}" (subject="${s.subject}") | ${traits}${s.summary ? ` | ${s.summary}` : ""}`;
          })
        : ["(none — no structures placed on the parchment yet)"];

    const stepLines =
      steps.length > 0
        ? steps.map(
            (st) =>
              `${st.order}. action=${st.action} | target="${st.target}" | summary="${st.summary}"`,
          )
        : ["(no steps defined)"];

    const lines = [
      `NPC: ${npcName}`,
      `Role: ${role}`,
      `Working NPC (canWork): ${request.canWork ? "true" : "false"}`,
      "Behavior Loop Steps:",
      ...stepLines,
      "Placed Structures on Parchment:",
      ...structureLines,
    ];

    const parsedJson = await this.generateStructuredJson(
      NPC_FIT_SYSTEM_INSTRUCTION,
      lines.join("\n"),
      NPC_FIT_SCHEMA,
      "evaluating NPC work and rest fit",
    );

    return validateNpcFitResult(parsedJson, request, this.model);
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
      ...(request.isRuler
        ? [
            `Founding King / Ruler: YES — this is the founding monarch/ruler of the realm. Main Building: ${request.mainBuildingName?.trim() || "Royal Keep"}. Ensure canWork=true, grantsWorkYield=true, foodUpkeep=1, affordable cost, and a governing work step + rest step at the Main Building.`,
          ]
        : []),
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
      prompt || (request.isRuler ? "medieval king" : "sketched townsfolk"),
      existingCategories,
      Boolean(request.isRuler),
      request.mainBuildingName,
    );
    return {
      draft,
      model: this.model,
      draftedAt: new Date().toISOString(),
    };
  }

  async locateStructureAnchors(
    request: LocateStructureAnchorsRequest,
  ): Promise<LocateStructureAnchorsResult> {
    const subject =
      typeof request.subject === "string" && request.subject.trim()
        ? request.subject.trim()
        : "Structure";
    const rawImage =
      typeof request.imageDataUrl === "string" ? request.imageDataUrl.trim() : "";
    if (!rawImage) {
      throw new ApiServiceError({
        status: 400,
        code: "invalid_request",
        param: "imageDataUrl",
        provider: "gemini",
        retryable: false,
        message: "Structure image data URL is required to locate positional anchors.",
      });
    }
    const validatedImage = validateReferenceImageDataUrl(rawImage, "gemini");
    const lines = [
      `Structure Subject: ${subject}`,
      ...(request.summary?.trim() ? [`Summary: ${request.summary.trim()}`] : []),
      `Enclosed Interior: ${request.concealsInside ? "true" : "false"}`,
      "Locate the normalized [0..1] x,y coordinates of the main front doorway/entrance ('door') and optional outdoor 'workSpot' / 'restSpot' on the attached 2D ink drawing.",
    ];

    const parsedJson = await this.generateStructuredJson(
      LOCATE_ANCHORS_SYSTEM_INSTRUCTION,
      lines.join("\n"),
      STRUCTURE_ANCHORS_SCHEMA,
      "locating structure anchor points",
      { mimeType: validatedImage.mimeType, data: validatedImage.base64Data },
    );

    const anchors = normalizeStructureAnchors(parsedJson, Boolean(request.concealsInside));
    return {
      anchors,
      model: this.model,
      locatedAt: new Date().toISOString(),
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

  async scriptNpcVoices(
    request: ScriptNpcVoicesRequest,
  ): Promise<ScriptNpcVoicesResult> {
    const npcName = (request.npcName ?? "").trim() || "Villager";
    const role = (request.role ?? "").trim() || "townsfolk";
    const fallbackVoice = pickFallbackGradiumVoice(
      npcName,
      role,
      Boolean(request.isRuler),
    );
    const fallbackLines: NpcVoicePackLines = request.isRuler
      ? {
          greet: "Good morrow, citizen!",
          reply: "May the realm prosper!",
          work: "Let us inspect the realm.",
          idle: "A fine day for our town.",
        }
      : {
          greet: "Oh, hi there!",
          reply: "Hi back! Safe travels!",
          work: "Back to work!",
          idle: "Lovely weather today.",
        };

    const sanitizeLine = (v: unknown, fallback: string): string => {
      if (typeof v !== "string") return fallback;
      const cleaned = v
        .trim()
        .replace(/^["'“”]+|["'“”]+$/g, "")
        .replace(/\s+/g, " ")
        .slice(0, 72);
      return cleaned.length >= 2 ? cleaned : fallback;
    };

    if (!this.isConfigured()) {
      return {
        voiceId: fallbackVoice.id,
        voiceName: fallbackVoice.name,
        lines: fallbackLines,
        source: "fallback",
        model: this.model,
        scriptedAt: new Date().toISOString(),
      };
    }

    const voicesCatalogText = GRADIUM_MEDIEVAL_VOICES.map(
      (v) => `- ${v.id} (${v.name}, ${v.gender}, ${v.archetype}): ${v.description}`,
    ).join("\n");
    const stepsText =
      Array.isArray(request.steps) && request.steps.length > 0
        ? request.steps
            .slice(0, 8)
            .map((s) => `${s.order}. [${s.action}] ${s.target}: ${s.summary}`)
            .join("\n")
        : "";

    const promptLines = [
      `NPC Name: ${npcName}`,
      `Role / Trade: ${role}`,
      ...(request.isRuler ? ["Ruler of the Realm: YES"] : []),
      ...(request.summary?.trim() ? [`Summary: ${request.summary.trim()}`] : []),
      ...(stepsText ? [`Behavior Steps:\n${stepsText}`] : []),
      `Allowed Voices:\n${voicesCatalogText}`,
    ];

    try {
      const parsed = await this.generateStructuredJson(
        SCRIPT_NPC_VOICES_INSTRUCTION,
        promptLines.join("\n"),
        SCRIPT_NPC_VOICES_SCHEMA,
        "scripting NPC voice lines for Gradium",
      );
      if (isRecord(parsed)) {
        const pickedVoice = findGradiumVoiceById(
          typeof parsed["voiceId"] === "string" ? parsed["voiceId"].trim() : fallbackVoice.id,
        );
        const lines: NpcVoicePackLines = {
          greet: sanitizeLine(parsed["greet"], fallbackLines.greet),
          reply: sanitizeLine(parsed["reply"], fallbackLines.reply),
          work: sanitizeLine(parsed["work"], fallbackLines.work),
          idle: sanitizeLine(parsed["idle"], fallbackLines.idle),
        };
        const rawStepLines = Array.isArray(parsed["stepLines"])
          ? parsed["stepLines"]
              .filter(isRecord)
              .map((entry) => ({
                order:
                  typeof entry["order"] === "number" && Number.isFinite(entry["order"])
                    ? Math.max(1, Math.round(entry["order"]))
                    : 0,
                text: sanitizeLine(entry["text"], ""),
              }))
              .filter((e) => e.order > 0 && e.text.length >= 2)
              .slice(0, 4)
          : [];
        return {
          voiceId: pickedVoice.id,
          voiceName: pickedVoice.name,
          lines,
          ...(rawStepLines.length > 0 ? { stepLines: rawStepLines } : {}),
          source: "gemini",
          model: this.model,
          scriptedAt: new Date().toISOString(),
        };
      }
    } catch {
      // Fall back cleanly if Gemini is temporarily unavailable.
    }

    return {
      voiceId: fallbackVoice.id,
      voiceName: fallbackVoice.name,
      lines: fallbackLines,
      source: "fallback",
      model: this.model,
      scriptedAt: new Date().toISOString(),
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
