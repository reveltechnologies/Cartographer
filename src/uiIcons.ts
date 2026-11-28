export type InkIconId =
  | "res-ink"
  | "res-coins"
  | "res-supplies"
  | "tool-select"
  | "tool-draw"
  | "tool-erase"
  | "tool-npc"
  | "tool-scale";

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

export const INK_ICON_DIR_RELATIVE = "public/assets/ink-icons";

export const INK_UI_ICONS: ReadonlyArray<InkIconDefinition> = [
  {
    id: "res-ink",
    label: "Ink",
    filename: "res-ink.svg",
    assetPath: "./assets/ink-icons/res-ink.svg",
    prompt: `small glass inkwell bottle with single ink drop, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M10.4 4.2 Q14 3.6 17.8 4.4" stroke-width="1.8"/><path d="M11.1 4.4 L10.7 8.8 Q6.4 10.6 6.2 16.5 Q6.1 22.8 14 23.1 Q21.9 22.8 21.8 16.5 Q21.6 10.6 17.3 8.8 L16.9 4.4" stroke-width="1.75"/><path d="M8.6 16.4 Q14 14.9 19.6 16.2" stroke-width="1.25"/><path d="M9.6 18.8 L12.2 21.1 M13.1 17.6 L16.5 21.2 M16.9 17.5 L19.1 19.8" stroke-width="1.05"/><path d="M22.2 6.1 Q24.4 9.1 23.3 10.9 Q22.1 11.7 21.1 10.7 Q20.3 9.1 22.2 6.1 Z" stroke-width="1.4"/></svg>`,
  },
  {
    id: "res-coins",
    label: "Coins",
    filename: "res-coins.svg",
    assetPath: "./assets/ink-icons/res-coins.svg",
    prompt: `small stack of three medieval gold coins, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12.5" cy="9.2" rx="7.2" ry="3.4" stroke-width="1.8"/><path d="M5.3 9.2 L5.3 14.1 Q12.5 17.6 19.7 14.1 L19.7 9.2" stroke-width="1.6"/><path d="M7.6 15.2 L7.6 19.6 Q14.8 23.1 22.2 19.6 L22.2 14.8 Q21.1 13.7 19.7 13.4" stroke-width="1.65"/><path d="M9.4 9.1 Q12.5 8.1 15.6 9.3" stroke-width="1.1"/><path d="M8.2 12.6 L10.2 14.6 M12.2 13.4 L14.4 15.3 M16.4 12.9 L18.1 14.5" stroke-width="1.0"/></svg>`,
  },
  {
    id: "res-supplies",
    label: "Supplies",
    filename: "res-supplies.svg",
    assetPath: "./assets/ink-icons/res-supplies.svg",
    prompt: `small wooden supply crate with tied wheat sheaf, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4.2 10.5 Q14 9.9 23.9 10.5" stroke-width="1.8"/><path d="M22.4 9.1 Q22.8 16.5 22.3 23.6" stroke-width="1.7"/><path d="M23.8 22.2 Q14 22.7 4.3 22.2" stroke-width="1.8"/><path d="M5.7 23.6 Q5.3 16.5 5.8 9.1" stroke-width="1.65"/><path d="M5.7 10.5 L22.2 22.1 M22.2 10.6 L5.9 22.0" stroke-width="1.2"/><path d="M9.6 10.2 Q11.4 5.2 13.6 4.2 M14.1 10.1 Q14.6 5.4 16.6 3.9 M17.9 10.2 Q19.2 6.6 20.6 5.2" stroke-width="1.35"/></svg>`,
  },
  {
    id: "tool-select",
    label: "Select",
    filename: "tool-select.svg",
    assetPath: "./assets/ink-icons/tool-select.svg",
    prompt: `simple medieval pointer arrow cursor, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M6.4 4.1 Q6.9 13.2 7.5 22.4 L12.4 17.6 L16.2 23.9 Q17.8 23.6 18.8 22.7 L15.1 16.4 L21.9 15.6 Q14.1 9.6 6.4 4.1 Z" stroke-width="1.85"/><path d="M9.3 9.2 L12.8 12.1 M9.5 13.4 L12.2 15.4" stroke-width="1.05"/></svg>`,
  },
  {
    id: "tool-draw",
    label: "Draw",
    filename: "tool-draw.svg",
    assetPath: "./assets/ink-icons/tool-draw.svg",
    prompt: `calligraphy dip pen nib drawing a curved ink line, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M5.1 22.9 Q10.4 19.6 15.9 17.2 L23.4 9.5 Q22.2 6.1 18.6 4.7 L10.9 12.2 Q8.5 17.6 5.1 22.9 Z" stroke-width="1.8"/><path d="M5.1 22.9 L12.4 15.6" stroke-width="1.25"/><circle cx="13.4" cy="14.6" r="1.4" stroke-width="1.35"/><path d="M16.1 7.2 L20.8 11.9" stroke-width="1.45"/><path d="M4.2 24.4 Q11.8 24.9 22.4 23.2" stroke-width="1.2"/></svg>`,
  },
  {
    id: "tool-erase",
    label: "Erase",
    filename: "tool-erase.svg",
    assetPath: "./assets/ink-icons/tool-erase.svg",
    prompt: `artist rubber eraser block erasing an ink stroke, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4.8 17.8 L15.4 6.6 Q17.1 5.1 19.2 6.8 L23.3 10.7 Q24.7 12.3 23.1 14.1 L14.8 22.5 L8.6 22.5 L4.8 18.9 Z" stroke-width="1.8"/><path d="M10.4 12.2 L17.9 19.3" stroke-width="1.5"/><path d="M13.6 11.1 L16.2 8.4 M15.9 13.1 L18.9 10.1" stroke-width="1.05"/><path d="M4.1 23.4 Q13.8 22.9 23.8 23.5" stroke-width="1.25"/></svg>`,
  },
  {
    id: "tool-npc",
    label: "NPC",
    filename: "tool-npc.svg",
    assetPath: "./assets/ink-icons/tool-npc.svg",
    prompt: `standing medieval villager figure in cloak with staff, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.2" cy="7.6" r="3.4" stroke-width="1.8"/><path d="M6.8 23.4 Q7.4 14.4 13.2 12.6 Q19.1 14.4 19.7 23.4" stroke-width="1.8"/><path d="M9.6 16.8 L13.1 18.6 L16.9 16.5" stroke-width="1.25"/><path d="M22.2 4.6 Q21.8 14.2 22.6 24.1" stroke-width="1.6"/><path d="M10.2 21.8 L16.6 21.6" stroke-width="1.1"/></svg>`,
  },
  {
    id: "tool-scale",
    label: "Scale",
    filename: "tool-scale.svg",
    assetPath: "./assets/ink-icons/tool-scale.svg",
    prompt: `simple four-point cartographer compass rose, ${ICON_STYLE_SUFFIX}`,
    fallbackSvg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3.2 L16.6 11.4 L24.8 14 L16.6 16.6 L14 24.8 L11.4 16.6 L3.2 14 L11.4 11.4 Z" stroke-width="1.75"/><circle cx="14" cy="14" r="2.1" stroke-width="1.4"/><path d="M8.6 8.6 L11.3 11.3 M19.4 8.6 L16.7 11.3 M19.4 19.4 L16.7 16.7 M8.6 19.4 L11.3 16.7" stroke-width="1.15"/></svg>`,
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
