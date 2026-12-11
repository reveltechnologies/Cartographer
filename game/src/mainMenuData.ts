import type { RoadPoint } from "./roadNetwork";

export type MainMenuMode = "campaign" | "sandbox" | "quick-demo";

export const MAIN_MENU_TITLE_TEXT = "Cartographer";

/** Generous cooldowns so wandering townsfolk add occasional life without repeating noisily. */
export const MENU_NPC_GLOBAL_CHAT_COOLDOWN_MS = 24_000;
export const MENU_NPC_PER_ACTOR_COOLDOWN_MS = 38_000;
export const MENU_NPC_INTRO_SPEECH_DELAY_MS = 4_500;

export const MAIN_MENU_MODES: ReadonlyArray<{
  id: MainMenuMode;
  label: string;
  tooltip: string;
  implemented: boolean;
}> = [
  {
    id: "campaign",
    label: "Campaign",
    tooltip:
      "Campaign — Found your keep, expand from town to continents, manage resources, quests, and living townsfolk.",
    implemented: true,
  },
  {
    id: "sandbox",
    label: "Sandbox",
    tooltip:
      "Sandbox — Unlimited resources (∞), no quests, full atlas & all tools unlocked from the start — freely paint and build.",
    implemented: true,
  },
  {
    id: "quick-demo",
    label: "Quick Demo",
    tooltip:
      "Quick Demo — A fast ~2-minute Campaign with 3 streamlined upgrades, lower costs, boosted yields, and showcase quests.",
    implemented: true,
  },
];

export interface PrebuiltStructurePlacement {
  id: string;
  assetPath: string;
  alt: string;
  kind: "structure" | "tree";
  /** Normalized stage coordinates [0..1]: zoomed-in framing, strictly off roads & UI clearings. */
  x: number;
  y: number;
  widthPct: number;
  zIndex: number;
  flipX?: boolean;
}

/**
 * Zoomed-in picturesque village perimeter (7 oak trees + 5 hero structures = 12 items):
 * - Strictly more trees than structures (7 > 5)
 * - Zero items on the cobblestone lane (y ≈ 0.80)
 * - Zero items behind the top-middle title, center-screen buttons, or corner HUD icons
 */
export const PREBUILT_STRUCTURES: ReadonlyArray<PrebuiltStructurePlacement> = [
  // Upper-left & upper-right oak grove framing the title without overlapping it
  { id: "tree-tl", assetPath: "./assets/menu/prebuilt/oak-tree.svg", alt: "Hillside Oak", kind: "tree", x: 0.03, y: 0.11, widthPct: 16.0, zIndex: 11 },
  { id: "tree-upper-l", assetPath: "./assets/menu/prebuilt/oak-tree.svg", alt: "Grove Oak", kind: "tree", x: 0.16, y: 0.11, widthPct: 13.5, zIndex: 11, flipX: true },
  { id: "tree-upper-r", assetPath: "./assets/menu/prebuilt/oak-tree.svg", alt: "Highland Oak", kind: "tree", x: 0.81, y: 0.11, widthPct: 13.5, zIndex: 11 },

  // Left & right hero village flanks (clear of center buttons x ∈ [0.35, 0.65] & road y ∈ [0.74, 0.86])
  { id: "castle", assetPath: "./assets/menu/prebuilt/castle.svg", alt: "Royal Castle", kind: "structure", x: 0.12, y: 0.34, widthPct: 31.0, zIndex: 34 },
  { id: "windmill", assetPath: "./assets/menu/prebuilt/windmill.svg", alt: "Hillside Windmill", kind: "structure", x: 0.88, y: 0.31, widthPct: 24.5, zIndex: 31 },
  { id: "tree-mid-l", assetPath: "./assets/menu/prebuilt/oak-tree.svg", alt: "Keep Oak", kind: "tree", x: 0.27, y: 0.49, widthPct: 14.0, zIndex: 49, flipX: true },
  { id: "tree-mid-r", assetPath: "./assets/menu/prebuilt/oak-tree.svg", alt: "Mill Oak", kind: "tree", x: 0.74, y: 0.48, widthPct: 14.0, zIndex: 48 },

  // Lower-flank cottages, tavern & roadside well strictly NORTH of the cobblestone road
  { id: "cottage-l", assetPath: "./assets/menu/prebuilt/cottage-1.svg", alt: "Village Cottage", kind: "structure", x: 0.10, y: 0.63, widthPct: 22.0, zIndex: 63 },
  { id: "well", assetPath: "./assets/menu/prebuilt/well.svg", alt: "Market Well", kind: "structure", x: 0.28, y: 0.66, widthPct: 11.2, zIndex: 66 },
  { id: "tavern-r", assetPath: "./assets/menu/prebuilt/tavern.svg", alt: "Hearthside Tavern", kind: "structure", x: 0.90, y: 0.61, widthPct: 23.0, zIndex: 61, flipX: true },

  // Foreground oaks strictly SOUTH of the cobblestone road (leaving bottom-right sound button clear)
  { id: "tree-bot-l", assetPath: "./assets/menu/prebuilt/oak-tree.svg", alt: "Meadow Oak", kind: "tree", x: 0.15, y: 0.96, widthPct: 18.0, zIndex: 96, flipX: true },
  { id: "tree-bot-r", assetPath: "./assets/menu/prebuilt/oak-tree.svg", alt: "Roadside Oak", kind: "tree", x: 0.73, y: 0.96, widthPct: 18.0, zIndex: 96 },
];

export const PREBUILT_ROADS: ReadonlyArray<{
  id: string;
  styleKind: "cobblestone" | "dirt";
  points: ReadonlyArray<RoadPoint>;
}> = [
  {
    id: "main-lane",
    styleKind: "cobblestone",
    points: [
      { x: -0.02, y: 0.81 },
      { x: 0.22, y: 0.79 },
      { x: 0.50, y: 0.82 },
      { x: 0.76, y: 0.79 },
      { x: 1.02, y: 0.81 },
    ],
  },
];

export interface MenuNpcSpec {
  id: string;
  name: string;
  assetPath: string;
  waypoints: ReadonlyArray<RoadPoint>;
  speed: number;
  greetLine: string;
  greetVoicePath: string;
  replyLine: string;
  replyVoicePath: string;
}

export const PREBUILT_NPCS: ReadonlyArray<MenuNpcSpec> = [
  {
    id: "menu-king",
    name: "King Aldric",
    assetPath: "./assets/menu/prebuilt/npc-king.svg",
    waypoints: [
      { x: 0.16, y: 0.80 },
      { x: 0.36, y: 0.81 },
      { x: 0.52, y: 0.82 },
      { x: 0.34, y: 0.80 },
    ],
    speed: 0.026,
    greetLine: "Good morrow, citizen!",
    greetVoicePath: "./assets/menu/voices/king-greet.wav",
    replyLine: "May the realm prosper!",
    replyVoicePath: "./assets/menu/voices/king-reply.wav",
  },
  {
    id: "menu-baker",
    name: "Baker Pip",
    assetPath: "./assets/menu/prebuilt/npc-baker.svg",
    waypoints: [
      { x: 0.68, y: 0.80 },
      { x: 0.50, y: 0.82 },
      { x: 0.34, y: 0.80 },
      { x: 0.52, y: 0.82 },
    ],
    speed: 0.030,
    greetLine: "Oh, hi there!",
    greetVoicePath: "./assets/menu/voices/baker-greet.wav",
    replyLine: "Fresh loaves out of the oven!",
    replyVoicePath: "./assets/menu/voices/baker-reply.wav",
  },
  {
    id: "menu-farmer",
    name: "Farmer Rowan",
    assetPath: "./assets/menu/prebuilt/npc-farmer.svg",
    waypoints: [
      { x: 0.86, y: 0.80 },
      { x: 0.70, y: 0.80 },
      { x: 0.56, y: 0.82 },
      { x: 0.74, y: 0.80 },
    ],
    speed: 0.027,
    greetLine: "Fine weather for the harvest!",
    greetVoicePath: "./assets/menu/voices/farmer-greet.wav",
    replyLine: "Fine weather for the harvest!",
    replyVoicePath: "./assets/menu/voices/farmer-greet.wav",
  },
  {
    id: "menu-guard",
    name: "Guard Bram",
    assetPath: "./assets/menu/prebuilt/npc-guard.svg",
    waypoints: [
      { x: 0.08, y: 0.81 },
      { x: 0.28, y: 0.79 },
      { x: 0.62, y: 0.81 },
      { x: 0.82, y: 0.80 },
    ],
    speed: 0.029,
    greetLine: "Oh, hi there!",
    greetVoicePath: "./assets/menu/voices/baker-greet.wav",
    replyLine: "Hi back! All is well in town!",
    replyVoicePath: "./assets/menu/voices/guard-reply.wav",
  },
];

export const SOUND_ON_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="22" height="22" aria-hidden="true" fill="none" stroke="#140b05" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11.2 L10.2 11.2 L15.8 6.4 L15.8 21.6 L10.2 16.8 L5 16.8 Z" fill="#140b05" fill-opacity="0.12"/><path d="M19.4 10.2 Q22.2 14 19.4 17.8"/><path d="M22.3 7.4 Q26.6 14 22.3 20.6"/></svg>`;

export const SOUND_OFF_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="22" height="22" aria-hidden="true" fill="none" stroke="#140b05" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11.2 L10.2 11.2 L15.8 6.4 L15.8 21.6 L10.2 16.8 L5 16.8 Z" fill="#140b05" fill-opacity="0.12"/><path d="M19.5 10.5 L25.2 17.5"/><path d="M25.2 10.5 L19.5 17.5"/></svg>`;

export const EXIT_MENU_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" width="22" height="22" aria-hidden="true" fill="none" stroke="#140b05" stroke-width="2.05" stroke-linecap="round" stroke-linejoin="round"><path d="M12.2 5.4 L7.2 5.4 Q5.6 5.4 5.6 7.0 L5.6 21.0 Q5.6 22.6 7.2 22.6 L12.2 22.6"/><path d="M11.6 14.0 L22.4 14.0"/><path d="M18.2 9.4 L22.8 14.0 L18.2 18.6"/></svg>`;

