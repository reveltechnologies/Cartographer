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
  | "tool-fullscreen-exit";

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
