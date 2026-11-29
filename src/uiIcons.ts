export type InkIconId =
  | "res-ink"
  | "res-coins"
  | "res-supplies"
  | "res-housing"
  | "tool-select"
  | "tool-draw"
  | "tool-erase"
  | "tool-npc"
  | "tool-scale"
  | "tool-fullscreen-enter"
  | "tool-fullscreen-exit"
  | "pen-structure"
  | "pen-road"
  | "pen-nature"
  | "pen-landmark"
  | "pen-town"
  | "pen-continent"
  | "action-city-upgrade"
  | "action-inspect"
  | "action-locate"
  | "action-rename"
  | "status-no-work"
  | "status-no-rest"
  | "status-hungry"
  | "badge-crown"
  | "badge-star"
  | "badge-playful";

export interface InkIconDefinition {
  id: InkIconId;
  label: string;
  filename: string;
  assetPath: string;
  prompt: string;
  fallbackSvg: string;
}

const ICON_STYLE_SUFFIX =
  "calligraphic dip pen black ink icon drawing with expressive curves, fine pen hatching, open white interior, no grey shading";

const BOLD_ICON_STYLE_SUFFIX =
  "bold calligraphic dip pen black ink emblem icon with thick expressive ink outlines, open white interior, no grey shading";

export const INK_ICON_DIR_RELATIVE = "public/assets/ink-icons";

export const INK_UI_ICONS: ReadonlyArray<InkIconDefinition> = [
  {
    id: "res-ink",
    label: "Ink",
    filename: "res-ink.svg",
    assetPath: "./assets/ink-icons/res-ink.svg",
    prompt: `small glass inkwell bottle with single ink drop, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M9.6 4.2 Q14 3.4 18.4 4.4" stroke-width="2.2"/><path d="M10.8 4.4 L10.3 8.8 Q5.8 10.7 5.7 16.7 Q5.6 23.1 14 23.4 Q22.4 23.1 22.3 16.7 Q22.2 10.7 17.7 8.8 L17.2 4.4" stroke-width="2.1"/><path d="M8.1 16.1 Q14 14.5 20.1 15.9" stroke-width="1.6"/><path d="M10.0 19.0 L12.4 21.1 M14.2 17.8 L17.0 20.8" stroke-width="1.3"/><path d="M22.4 5.5 Q25.0 9.1 23.7 11.2 Q22.3 12.1 21.1 11.0 Q20.1 9.1 22.4 5.5 Z" stroke-width="1.8"/></svg>`,
  },
  {
    id: "res-coins",
    label: "Coins",
    filename: "res-coins.svg",
    assetPath: "./assets/ink-icons/res-coins.svg",
    prompt: `small stack of three medieval gold coins, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12.5" cy="9.2" rx="7.5" ry="3.6" stroke-width="2.35"/><path d="M5.0 9.2 L5.0 14.3 Q12.5 18.0 20.0 14.3 L20.0 9.2" stroke-width="2.15"/><path d="M7.4 15.4 L7.4 19.8 Q14.9 23.5 22.6 19.8 L22.6 14.8 Q21.3 13.7 20.0 13.4" stroke-width="2.2"/><path d="M9.4 9.1 Q12.5 8.1 15.6 9.3" stroke-width="1.5"/><path d="M8.2 12.7 L10.3 14.8 M12.2 13.5 L14.5 15.5 M16.4 13.0 L18.2 14.7" stroke-width="1.35"/></svg>`,
  },
  {
    id: "res-supplies",
    label: "Supplies",
    filename: "res-supplies.svg",
    assetPath: "./assets/ink-icons/res-supplies.svg",
    prompt: `small wooden supply crate with tied wheat sheaf, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3.8 10.6 Q14 9.9 24.3 10.6" stroke-width="2.35"/><path d="M22.5 9.0 Q23.0 16.5 22.4 23.8" stroke-width="2.25"/><path d="M24.2 22.3 Q14 22.9 3.9 22.3" stroke-width="2.35"/><path d="M5.5 23.8 Q5.1 16.5 5.6 9.0" stroke-width="2.2"/><path d="M5.6 10.6 L22.4 22.2 M22.4 10.7 L5.8 22.1" stroke-width="1.65"/><path d="M9.4 10.2 Q11.3 5.0 13.6 3.9 M14.1 10.1 Q14.6 5.2 16.8 3.6 M18.0 10.2 Q19.4 6.4 21.0 4.9" stroke-width="1.85"/></svg>`,
  },
  {
    id: "res-housing",
    label: "Housing",
    filename: "res-housing.svg",
    assetPath: "./assets/ink-icons/res-housing.svg",
    prompt: `small medieval cottage house exterior with pitched roof chimney and doorway, no people, ${BOLD_ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3.4 13.4 Q14 4.2 24.6 13.2" stroke-width="2.4"/><path d="M18.4 6.1 L18.4 4.0 L21.4 4.0 L21.3 8.8" stroke-width="1.9"/><path d="M6.4 12.6 Q6.2 18.2 6.5 23.8 Q14 24.1 21.5 23.7 Q21.7 18.1 21.5 12.6" stroke-width="2.2"/><path d="M11.6 23.8 L11.7 17.0 Q14 15.6 16.3 17.0 L16.4 23.8" stroke-width="1.9"/></svg>`,
  },
  {
    id: "tool-select",
    label: "Select",
    filename: "tool-select.svg",
    assetPath: "./assets/ink-icons/tool-select.svg",
    prompt: `simple medieval pointer arrow cursor, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M6.0 3.7 Q6.6 13.2 7.3 22.8 L12.4 17.8 L16.3 24.3 Q18.1 24.0 19.2 22.9 L15.3 16.5 L22.4 15.6 Q14.2 9.4 6.0 3.7 Z" stroke-width="2.4"/><path d="M9.3 9.2 L12.9 12.2 M9.5 13.5 L12.3 15.6" stroke-width="1.45"/></svg>`,
  },
  {
    id: "tool-draw",
    label: "Draw",
    filename: "tool-draw.svg",
    assetPath: "./assets/ink-icons/tool-draw.svg",
    prompt: `calligraphy dip pen nib drawing a curved ink line, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4.6 23.2 Q10.2 19.8 16.0 17.3 L23.8 9.3 Q22.5 5.8 18.7 4.3 L10.7 12.1 Q8.2 17.7 4.6 23.2 Z" stroke-width="2.15"/><path d="M4.6 23.2 L12.0 15.8" stroke-width="1.55"/><circle cx="13.5" cy="14.4" r="1.7" stroke-width="1.65"/><path d="M16.0 6.9 L21.0 11.9" stroke-width="1.75"/><path d="M3.8 24.7 Q11.8 25.3 22.8 23.4" stroke-width="1.55"/></svg>`,
  },
  {
    id: "tool-erase",
    label: "Erase",
    filename: "tool-erase.svg",
    assetPath: "./assets/ink-icons/tool-erase.svg",
    prompt: `artist rubber eraser block erasing an ink stroke, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4.4 17.9 L15.4 6.2 Q17.2 4.6 19.4 6.4 L23.6 10.5 Q25.1 12.2 23.4 14.1 L14.8 22.8 L8.4 22.8 L4.4 19.0 Z" stroke-width="2.35"/><path d="M10.2 12.1 L18.0 19.4" stroke-width="2.0"/><path d="M13.6 11.1 L16.3 8.3 M16.0 13.1 L19.1 10.0" stroke-width="1.4"/><path d="M3.8 23.8 Q13.8 23.2 24.1 23.9" stroke-width="1.65"/></svg>`,
  },
  {
    id: "tool-npc",
    label: "NPC",
    filename: "tool-npc.svg",
    assetPath: "./assets/ink-icons/tool-npc.svg",
    prompt: `standing medieval villager figure in cloak with staff, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.2" cy="7.5" r="3.6" stroke-width="2.35"/><path d="M6.4 23.6 Q7.1 14.3 13.2 12.4 Q19.4 14.3 20.1 23.6" stroke-width="2.35"/><path d="M9.4 16.9 L13.1 18.8 L17.1 16.6" stroke-width="1.65"/><path d="M22.4 4.3 Q21.9 14.2 22.8 24.4" stroke-width="2.1"/><path d="M10.0 21.9 L16.8 21.7" stroke-width="1.5"/></svg>`,
  },
  {
    id: "tool-scale",
    label: "Scale",
    filename: "tool-scale.svg",
    assetPath: "./assets/ink-icons/tool-scale.svg",
    prompt: `simple four-point cartographer compass rose, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2.8 L16.8 11.2 L25.2 14 L16.8 16.8 L14 25.2 L11.2 16.8 L2.8 14 L11.2 11.2 Z" stroke-width="2.1"/><circle cx="14" cy="14" r="2.2" stroke-width="1.7"/><path d="M8.4 8.4 L11.2 11.2 M19.6 8.4 L16.8 11.2 M19.6 19.6 L16.8 16.8 M8.4 19.6 L11.2 16.8" stroke-width="1.45"/></svg>`,
  },
  {
    id: "tool-fullscreen-enter",
    label: "Fullscreen",
    filename: "tool-fullscreen-enter.svg",
    assetPath: "./assets/ink-icons/tool-fullscreen-enter.svg",
    prompt: `medieval parchment scroll four outward diagonal corner arrows expand emblem, ${BOLD_ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 11.2 Q4.0 5.6 4.7 4.5 Q6.2 4.0 11.3 4.3" stroke-width="2.4"/><path d="M16.7 4.2 Q22.2 4.0 23.5 4.7 Q24.0 6.3 23.7 11.3" stroke-width="2.3"/><path d="M23.8 16.8 Q24.0 22.3 23.3 23.6 Q21.7 24.0 16.7 23.7" stroke-width="2.4"/><path d="M11.2 23.8 Q5.7 24.0 4.5 23.3 Q4.0 21.7 4.3 16.8" stroke-width="2.3"/><path d="M17.2 10.8 Q20.1 7.9 23.1 4.9" stroke-width="2.0"/><path d="M10.8 17.2 Q7.9 20.1 4.9 23.1" stroke-width="2.0"/></svg>`,
  },
  {
    id: "tool-fullscreen-exit",
    label: "Exit Fullscreen",
    filename: "tool-fullscreen-exit.svg",
    assetPath: "./assets/ink-icons/tool-fullscreen-exit.svg",
    prompt: `medieval parchment four inward diagonal corner arrows shrink frame emblem, ${BOLD_ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 11.2 Q8.8 11.5 11.1 11.0 Q11.5 8.6 11.2 4.2" stroke-width="2.4"/><path d="M23.8 11.1 Q19.2 11.4 16.9 10.9 Q16.5 8.5 16.8 4.2" stroke-width="2.3"/><path d="M23.8 16.8 Q19.2 16.5 16.9 17.0 Q16.5 19.4 16.8 23.8" stroke-width="2.4"/><path d="M4.2 16.9 Q8.8 16.6 11.1 17.1 Q11.5 19.5 11.2 23.8" stroke-width="2.3"/></svg>`,
  },
  {
    id: "pen-structure",
    label: "Structure",
    filename: "pen-structure.svg",
    assetPath: "./assets/ink-icons/pen-structure.svg",
    prompt: `small medieval timber cottage house with pitched roof and doorway, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3.6 13.4 L14 4.8 L24.4 13.4" stroke-width="2.35"/><path d="M6.4 12.6 V23.4 H21.6 V12.6" stroke-width="2.15"/><path d="M11.6 23.4 V16.8 Q14 15.2 16.4 16.8 V23.4" stroke-width="1.95"/><path d="M18.6 6.4 V4.2 H21.2 V8.6" stroke-width="1.85"/></svg>`,
  },
  {
    id: "pen-road",
    label: "Road",
    filename: "pen-road.svg",
    assetPath: "./assets/ink-icons/pen-road.svg",
    prompt: `small winding cobblestone country road path, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 23.2 Q8.8 15.6 14.2 14.2 Q19.6 12.8 22.8 4.8" stroke-width="2.2"/><path d="M9.4 24.0 Q13.4 18.2 18.2 16.8 Q22.4 15.4 25.0 7.8" stroke-width="2.2"/><path d="M7.8 20.6 Q10.6 19.6 11.4 21.4 M13.4 15.4 Q15.8 14.4 17.0 16.0 M19.0 10.6 Q21.0 9.6 22.4 11.0" stroke-width="1.65"/></svg>`,
  },
  {
    id: "pen-nature",
    label: "Nature",
    filename: "pen-nature.svg",
    assetPath: "./assets/ink-icons/pen-nature.svg",
    prompt: `small leafy medieval oak tree with trunk and roots, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M12.4 24.0 Q12.8 19.0 12.6 14.8 M15.6 24.0 Q15.2 19.0 15.4 14.8" stroke-width="2.2"/><path d="M9.6 24.2 Q14 23.4 18.4 24.2" stroke-width="1.8"/><path d="M7.2 15.4 Q4.0 13.6 5.0 9.8 Q6.4 6.6 10.2 6.8 Q12.2 3.6 16.0 4.4 Q19.4 4.8 20.2 7.6 Q23.8 8.4 23.2 12.2 Q22.6 15.6 18.8 15.6 Q14 16.6 7.2 15.4 Z" stroke-width="2.2"/></svg>`,
  },
  {
    id: "pen-landmark",
    label: "Landmark",
    filename: "pen-landmark.svg",
    assetPath: "./assets/ink-icons/pen-landmark.svg",
    prompt: `small medieval stone archway monument, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4.8 23.4 H23.2" stroke-width="2.1"/><path d="M6.8 23.4 V11.4 Q14 4.8 21.2 11.4 V23.4" stroke-width="2.25"/><path d="M10.4 23.4 V14.6 Q14 11.4 17.6 14.6 V23.4" stroke-width="1.95"/><path d="M14 5.4 V9.2" stroke-width="1.65"/></svg>`,
  },
  {
    id: "pen-town",
    label: "Found Town",
    filename: "pen-town.svg",
    assetPath: "./assets/ink-icons/pen-town.svg",
    prompt: `small medieval walled town cluster with two cottages and banner flag, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M3.2 22.8 H24.8" stroke-width="2.0"/><path d="M4.4 14.2 L9.6 9.4 L14.8 14.2 M6.0 13.4 V22.8 M13.2 13.4 V22.8" stroke-width="2.0"/><path d="M13.6 12.6 L19.2 7.4 L24.6 12.6 M15.2 11.8 V22.8 M23.0 11.8 V22.8" stroke-width="2.05"/><path d="M19.2 7.4 V3.6 L23.2 5.0 L19.2 6.4" stroke-width="1.75"/></svg>`,
  },
  {
    id: "pen-continent",
    label: "Continent",
    filename: "pen-continent.svg",
    assetPath: "./assets/ink-icons/pen-continent.svg",
    prompt: `small medieval hand-drawn island continent coastline silhouette with tiny mountains and sea waves, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M5.4 15.2 Q4.4 9.8 10.2 7.2 Q16.6 5.2 21.8 9.2 Q25.0 13.2 22.0 18.2 Q17.6 22.2 10.8 20.6 Q6.4 19.6 5.4 15.2 Z" stroke-width="2.15"/><path d="M9.6 14.8 L12.4 11.2 L15.2 14.8 M14.2 14.8 L16.8 11.8 L19.2 14.8" stroke-width="1.65"/><path d="M4.6 23.6 Q9.4 22.4 14.2 23.6 Q19.0 24.6 23.6 23.4" stroke-width="1.45"/></svg>`,
  },
  {
    id: "action-city-upgrade",
    label: "Upgrade City",
    filename: "action-city-upgrade.svg",
    assetPath: "./assets/ink-icons/action-city-upgrade.svg",
    prompt: `small medieval stone castle keep with towers and banner, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4.6 23.2 H23.4" stroke-width="2.1"/><path d="M6.2 23.2 V11.4 H9.2 V13.6 H11.6 V9.4 H16.4 V13.6 H18.8 V11.4 H21.8 V23.2" stroke-width="2.15"/><path d="M11.6 23.2 V18.0 Q14 16.0 16.4 18.0 V23.2" stroke-width="1.9"/><path d="M10.4 6.6 L14 3.4 L17.6 6.6" stroke-width="2.0"/></svg>`,
  },
  {
    id: "action-inspect",
    label: "Inspect",
    filename: "action-inspect.svg",
    assetPath: "./assets/ink-icons/action-inspect.svg",
    prompt: `small rolled parchment scroll with wax seal, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M7.2 5.4 H19.2 Q21.6 5.4 21.6 7.8 V20.4 Q21.6 22.8 19.2 22.8 H7.2 Q5.2 22.8 5.2 20.4 V7.8 Q5.2 5.4 7.2 5.4 Z" stroke-width="2.15"/><path d="M9.0 10.2 H17.6 M9.0 14.0 H17.6 M9.0 17.8 H14.4" stroke-width="1.8"/></svg>`,
  },
  {
    id: "action-locate",
    label: "Locate",
    filename: "action-locate.svg",
    assetPath: "./assets/ink-icons/action-locate.svg",
    prompt: `small antique brass spyglass telescope, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="14" cy="14" r="7.4" stroke-width="2.15"/><circle cx="14" cy="14" r="2.2" stroke-width="2.0"/><path d="M14 3.4 V7.2 M14 20.8 V24.6 M3.4 14 H7.2 M20.8 14 H24.6" stroke-width="2.0"/></svg>`,
  },
  {
    id: "action-rename",
    label: "Rename",
    filename: "action-rename.svg",
    assetPath: "./assets/ink-icons/action-rename.svg",
    prompt: `small medieval feather quill pen writing a title line on a parchment banner ribbon, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M5.4 22.6 Q10.8 16.4 18.4 6.6 Q21.6 4.4 23.4 5.4 Q22.4 10.6 16.8 15.8 Q12.4 19.6 5.4 22.6 Z" stroke-width="2.1"/><path d="M5.4 22.6 L19.2 8.8" stroke-width="1.5"/><path d="M14.2 11.4 L11.4 9.6 M16.8 14.2 L19.6 15.4" stroke-width="1.45"/><path d="M4.2 24.4 Q12.8 23.4 23.8 24.4" stroke-width="2.05"/></svg>`,
  },
  {
    id: "status-no-work",
    label: "No Work",
    filename: "status-no-work.svg",
    assetPath: "./assets/ink-icons/status-no-work.svg",
    prompt: `small medieval blacksmith hammer tool, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M10.4 7.8 H17.8 L20.2 10.4 L17.8 12.6 H10.4 Z" stroke-width="2.15"/><path d="M13.2 12.6 L13.0 22.4" stroke-width="2.25"/><path d="M5.2 22.8 L22.8 5.2" stroke-width="2.5"/></svg>`,
  },
  {
    id: "status-no-rest",
    label: "No Rest",
    filename: "status-no-rest.svg",
    assetPath: "./assets/ink-icons/status-no-rest.svg",
    prompt: `small crescent moon with tiny stars, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M18.8 17.2 A7.4 7.4 0 1 1 12.4 7.2 A6.0 6.0 0 0 0 18.8 17.2 Z" stroke-width="2.15"/><path d="M5.2 22.8 L22.8 5.2" stroke-width="2.5"/></svg>`,
  },
  {
    id: "status-hungry",
    label: "Hungry",
    filename: "status-hungry.svg",
    assetPath: "./assets/ink-icons/status-hungry.svg",
    prompt: `small empty wooden food bowl with spoon, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M5.4 13.8 H22.6 Q21.4 21.8 14 22.2 Q6.6 21.8 5.4 13.8 Z" stroke-width="2.2"/><path d="M9.6 22.2 H18.4" stroke-width="2.0"/><path d="M11.6 10.6 Q14 7.4 16.4 10.6" stroke-width="1.8"/><path d="M5.4 22.6 L22.6 5.4" stroke-width="2.35"/></svg>`,
  },
  {
    id: "badge-crown",
    label: "Crown",
    filename: "badge-crown.svg",
    assetPath: "./assets/ink-icons/badge-crown.svg",
    prompt: `small medieval royal gold crown, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4.6 20.6 L6.2 9.4 L11.2 14.2 L14 7.4 L16.8 14.2 L21.8 9.4 L23.4 20.6 Z" stroke-width="2.2"/><path d="M5.6 22.8 H22.4" stroke-width="2.0"/></svg>`,
  },
  {
    id: "badge-star",
    label: "Star",
    filename: "badge-star.svg",
    assetPath: "./assets/ink-icons/badge-star.svg",
    prompt: `small five-point heraldic star wax seal, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M14 4.2 L16.9 10.4 L23.6 11.2 L18.6 15.8 L19.9 22.6 L14 19.2 L8.1 22.6 L9.4 15.8 L4.4 11.2 L11.1 10.4 Z" stroke-width="2.15"/></svg>`,
  },
  {
    id: "badge-playful",
    label: "Playful",
    filename: "badge-playful.svg",
    assetPath: "./assets/ink-icons/badge-playful.svg",
    prompt: `small medieval wooden lute musical instrument, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M11.6 19.6 V7.4 L21.4 5.2 V17.4" stroke-width="2.2"/><ellipse cx="9.0" cy="20.2" rx="3.2" ry="2.4" stroke-width="2.1"/><ellipse cx="18.8" cy="18.0" rx="3.2" ry="2.4" stroke-width="2.1"/></svg>`,
  },
];

const ICON_BY_ID = new Map<InkIconId, InkIconDefinition>(
  INK_UI_ICONS.map((icon) => [icon.id, icon]),
);

export function getInkIconDefinition(id: InkIconId): InkIconDefinition {
  const found = ICON_BY_ID.get(id);
  if (!found) {
    throw new Error(`Unknown ink icon id: ${String(id)}`);
  }
  return found;
}

export type InkIconSanitizer = (rawSvg: string) => { dataUrl: string };

let registeredSanitizer: InkIconSanitizer | undefined;
const loadedIconCache = new Map<InkIconId, Promise<string | null>>();

export function setInkIconSanitizer(sanitizer: InkIconSanitizer): void {
  registeredSanitizer = sanitizer;
}

function loadLocalInkIconDataUrl(id: InkIconId): Promise<string | null> {
  const existing = loadedIconCache.get(id);
  if (existing) {
    return existing;
  }

  const def = getInkIconDefinition(id);
  const promise = (async (): Promise<string | null> => {
    if (typeof fetch !== "function") {
      return null;
    }
    try {
      const response = await fetch(def.assetPath, { cache: "force-cache" });
      if (!response.ok) {
        return null;
      }
      const text = await response.text();
      if (!/<svg\b/i.test(text) || !/<\/svg>/i.test(text)) {
        return null;
      }
      if (registeredSanitizer) {
        return registeredSanitizer(text).dataUrl;
      }
      return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(text)}`;
    } catch {
      return null;
    }
  })();

  loadedIconCache.set(id, promise);
  return promise;
}

/**
 * Creates a crisp, multiply-blended hand-inked UI icon span.
 * Renders the calligraphic inline fallback immediately, then swaps in the saved
 * F13-generated local file (`./assets/ink-icons/<id>.svg`) if present on disk.
 */
export function createInkIconElement(
  id: InkIconId,
  options: { size?: number; className?: string } = {},
): HTMLSpanElement {
  const def = getInkIconDefinition(id);
  const size = options.size ?? 22;

  const wrapper = document.createElement("span");
  wrapper.className = options.className
    ? `ink-ui-icon ${options.className}`
    : "ink-ui-icon";
  wrapper.dataset["iconId"] = id;
  wrapper.setAttribute("aria-hidden", "true");
  wrapper.style.width = `${size}px`;
  wrapper.style.height = `${size}px`;

  // Render hand-inked fallback immediately via safe data URL <img> (no innerHTML injection).
  const img = document.createElement("img");
  img.className = "ink-ui-icon-img";
  img.alt = "";
  img.draggable = false;
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    def.fallbackSvg.replace(/currentColor/g, "#24160b"),
  )}`;
  wrapper.appendChild(img);

  void loadLocalInkIconDataUrl(id).then((localDataUrl) => {
    if (localDataUrl) {
      img.src = localDataUrl;
      wrapper.dataset["source"] = "f13-local";
    } else {
      wrapper.dataset["source"] = "fallback";
    }
  });

  return wrapper;
}
