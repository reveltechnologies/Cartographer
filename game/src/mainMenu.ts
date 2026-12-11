/**
 * Main Menu scene for Cartographer.
 *
 * Renders:
 * - Top-center `Cartographer` title in our default inkish serif font, styled bold
 *   with a front-object empty-space cutout halo.
 * - Center-screen ink-styled text buttons (`Campaign`, `Sandbox`, `Quick Demo`)
 *   with the in-game wavy calligraphic brush underline on hover, top mode tooltips,
 *   and matching front-object cutout halos.
 * - A zoomed-in, bustling prebuilt medieval town background blended directly onto
 *   the game's weathered `#parchment-canvas` wallpaper via multiply compositing,
 *   with wandering NPCs and generous speech cooldowns (zero runtime API calls).
 */

import { buildRoadInkDetails } from "./roadNetwork";
import {
  MAIN_MENU_MODES,
  MAIN_MENU_TITLE_TEXT,
  MENU_NPC_GLOBAL_CHAT_COOLDOWN_MS,
  MENU_NPC_INTRO_SPEECH_DELAY_MS,
  MENU_NPC_PER_ACTOR_COOLDOWN_MS,
  PREBUILT_NPCS,
  PREBUILT_ROADS,
  PREBUILT_STRUCTURES,
  SOUND_OFF_ICON_SVG,
  SOUND_ON_ICON_SVG,
  type MainMenuMode,
  type MenuNpcSpec,
} from "./mainMenuData";

export {
  MAIN_MENU_MODES,
  MAIN_MENU_TITLE_TEXT,
  MENU_NPC_GLOBAL_CHAT_COOLDOWN_MS,
  MENU_NPC_INTRO_SPEECH_DELAY_MS,
  MENU_NPC_PER_ACTOR_COOLDOWN_MS,
  type MainMenuMode,
};

export interface MainMenuOptions {
  stage: HTMLElement;
  onSelectMode: (mode: MainMenuMode) => void;
  initialMuted?: boolean;
  onMutedChange?: (muted: boolean) => void;
  savedModes?: ReadonlySet<MainMenuMode>;
}

export interface MainMenuController {
  destroy(): void;
}

interface LiveMenuNpc {
  spec: MenuNpcSpec;
  x: number;
  y: number;
  waypointIndex: number;
  pauseMs: number;
  lastSpokeMs: number;
  el: HTMLDivElement;
  bubbleEl: HTMLDivElement;
  bubbleTimer: number | undefined;
}

function createStaticSvgIcon(svgMarkup: string): SVGSVGElement {
  const doc = new DOMParser().parseFromString(svgMarkup, "image/svg+xml");
  const svg = doc.documentElement;
  return document.importNode(svg, true) as unknown as SVGSVGElement;
}

function buildFrontCutoutFilterSvg(): SVGSVGElement {
  return createStaticSvgIcon(`<svg xmlns="http://www.w3.org/2000/svg" class="main-menu-filter-defs" width="0" height="0" aria-hidden="true"><defs>
    <filter id="main-menu-front-cutout" x="-26%" y="-48%" width="152%" height="196%" color-interpolation-filters="sRGB">
      <feMorphology in="SourceAlpha" operator="dilate" radius="4.2" result="dilated" />
      <feGaussianBlur in="dilated" stdDeviation="1.25" result="soft" />
      <feComponentTransfer in="soft" result="haloAlpha">
        <feFuncA type="linear" slope="20" intercept="-3.2" />
      </feComponentTransfer>
      <feFlood flood-color="#ffffff" flood-opacity="1" result="whiteFill" />
      <feComposite in="whiteFill" in2="haloAlpha" operator="in" result="whiteHalo" />
      <feMerge>
        <feMergeNode in="whiteHalo" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs></svg>`);
}

export function createMainMenu({
  stage,
  onSelectMode,
  initialMuted = false,
  onMutedChange,
  savedModes,
}: MainMenuOptions): MainMenuController {
  stage.dataset["mainMenu"] = "true";

  const filterDefsSvg = buildFrontCutoutFilterSvg();

  // Sibling layer inserted directly after #parchment-canvas without z-index so
  // mix-blend-mode: multiply blends directly onto the weathered parchment wallpaper:
  // pure #ffffff front-object cutouts erase overlapping background ink and vanish into parchment!
  const inkLayer = document.createElement("section");
  inkLayer.id = "cartographer-main-menu";
  inkLayer.className = "main-menu-ink-layer";
  inkLayer.setAttribute("aria-label", "Cartographer Main Menu");

  // --- Zoomed-In Living Prebuilt Town Diorama Background ---
  const dioramaLayer = document.createElement("div");
  dioramaLayer.className = "main-menu-diorama";
  dioramaLayer.setAttribute("aria-hidden", "true");

  const SVG_NS = "http://www.w3.org/2000/svg";
  const roadsSvg = document.createElementNS(SVG_NS, "svg");
  roadsSvg.setAttribute("class", "main-menu-roads-svg");
  dioramaLayer.appendChild(roadsSvg);

  const renderMenuRoads = (): void => {
    const rect = stage.getBoundingClientRect();
    const w = Math.max(1, Math.round(rect.width || window.innerWidth));
    const h = Math.max(1, Math.round(rect.height || window.innerHeight));
    roadsSvg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    roadsSvg.replaceChildren();

    const prepared = PREBUILT_ROADS.map((road) => {
      const details = buildRoadInkDetails(
        {
          id: road.id,
          label: road.id,
          prompt: road.styleKind,
          styleKind: road.styleKind,
          points: road.points.map((p) => ({ ...p })),
          closed: false,
          widthRatio: 0.04,
          cost: { ink: 0, coins: 0, supplies: 0 },
          summary: road.styleKind,
          createdAt: 0,
        },
        w,
        h,
      );
      return details.centerD ? { road, details } : undefined;
    }).filter((entry): entry is NonNullable<typeof entry> => entry !== undefined);

    const outerLayer = document.createElementNS(SVG_NS, "g");
    const coreLayer = document.createElementNS(SVG_NS, "g");
    const detailLayer = document.createElementNS(SVG_NS, "g");

    for (const { details } of prepared) {
      const outer = document.createElementNS(SVG_NS, "path");
      outer.setAttribute("d", details.centerD);
      outer.setAttribute("fill", "none");
      outer.setAttribute("stroke", details.accentStroke);
      outer.setAttribute("stroke-width", (details.widthPx + 3.2).toFixed(1));
      outer.setAttribute("stroke-opacity", "0.85");
      outer.setAttribute("stroke-linecap", "round");
      outer.setAttribute("stroke-linejoin", "round");
      outerLayer.appendChild(outer);

      const core = document.createElementNS(SVG_NS, "path");
      core.setAttribute("d", details.centerD);
      core.setAttribute("fill", "none");
      core.setAttribute("stroke", "#ffffff");
      core.setAttribute("stroke-width", Math.max(8, details.widthPx - 0.6).toFixed(1));
      core.setAttribute("stroke-linecap", "round");
      core.setAttribute("stroke-linejoin", "round");
      coreLayer.appendChild(core);

      if (details.innerLeftD && details.innerRightD) {
        const inner = document.createElementNS(SVG_NS, "path");
        inner.setAttribute("d", `${details.innerLeftD} ${details.innerRightD}`);
        inner.setAttribute("fill", "none");
        inner.setAttribute("stroke", details.accentStroke);
        inner.setAttribute("stroke-width", "1.05");
        inner.setAttribute("stroke-opacity", "0.65");
        inner.setAttribute("stroke-linecap", "round");
        inner.setAttribute("stroke-linejoin", "round");
        detailLayer.appendChild(inner);
      }

      if (details.primaryTextureD) {
        const tex = document.createElementNS(SVG_NS, "path");
        tex.setAttribute("d", details.primaryTextureD);
        tex.setAttribute("fill", "none");
        tex.setAttribute("stroke", details.accentStroke);
        tex.setAttribute("stroke-width", "1.15");
        tex.setAttribute("stroke-opacity", "0.72");
        tex.setAttribute("stroke-linecap", "round");
        tex.setAttribute("stroke-linejoin", "round");
        detailLayer.appendChild(tex);
      }

      if (details.fineHatchD) {
        const hatch = document.createElementNS(SVG_NS, "path");
        hatch.setAttribute("d", details.fineHatchD);
        hatch.setAttribute("fill", "none");
        hatch.setAttribute("stroke", details.accentStroke);
        hatch.setAttribute("stroke-width", "0.8");
        hatch.setAttribute("stroke-opacity", "0.48");
        hatch.setAttribute("stroke-linecap", "round");
        hatch.setAttribute("stroke-linejoin", "round");
        detailLayer.appendChild(hatch);
      }
    }

    roadsSvg.append(outerLayer, coreLayer, detailLayer);
  };

  for (const item of PREBUILT_STRUCTURES) {
    const wrap = document.createElement("div");
    wrap.className = "main-menu-structure";
    wrap.style.left = `${(item.x * 100).toFixed(2)}%`;
    wrap.style.top = `${(item.y * 100).toFixed(2)}%`;
    wrap.style.width = `${item.widthPct.toFixed(1)}%`;
    wrap.style.zIndex = String(item.zIndex);
    if (item.flipX) {
      wrap.dataset["flipX"] = "true";
    }

    const img = document.createElement("img");
    img.className = "main-menu-art-img";
    img.src = item.assetPath;
    img.alt = item.alt;
    img.draggable = false;
    wrap.appendChild(img);
    dioramaLayer.appendChild(wrap);
  }

  const overlayLayer = document.createElement("div");
  overlayLayer.className = "main-menu-overlay-layer";

  const speechLayer = document.createElement("div");
  speechLayer.className = "main-menu-speech-layer";

  const liveNpcs: LiveMenuNpc[] = [];
  for (let i = 0; i < PREBUILT_NPCS.length; i += 1) {
    const spec = PREBUILT_NPCS[i]!;
    const startPt = spec.waypoints[0]!;
    const el = document.createElement("div");
    el.className = "main-menu-npc";
    el.dataset["moving"] = "true";
    el.style.left = `${(startPt.x * 100).toFixed(2)}%`;
    el.style.top = `${(startPt.y * 100).toFixed(2)}%`;
    el.style.zIndex = String(Math.round(startPt.y * 100));

    const img = document.createElement("img");
    img.className = "main-menu-art-img main-menu-npc-img";
    img.src = spec.assetPath;
    img.alt = spec.name;
    img.draggable = false;
    el.appendChild(img);
    dioramaLayer.appendChild(el);

    const bubbleEl = document.createElement("div");
    bubbleEl.className = "parchment-npc-speech-bubble main-menu-speech-bubble";
    bubbleEl.hidden = true;
    speechLayer.appendChild(bubbleEl);

    liveNpcs.push({
      spec,
      x: startPt.x,
      y: startPt.y,
      waypointIndex: 1 % spec.waypoints.length,
      pauseMs: i * 650,
      lastSpokeMs: -MENU_NPC_PER_ACTOR_COOLDOWN_MS,
      el,
      bubbleEl,
      bubbleTimer: undefined,
    });
  }
  overlayLayer.appendChild(speechLayer);

  // --- Top-Middle Bold Ink Title & Center-Screen Mode Buttons ---
  const titleEl = document.createElement("h1");
  titleEl.className = "main-menu-title";
  titleEl.textContent = MAIN_MENU_TITLE_TEXT;

  const navEl = document.createElement("nav");
  navEl.className = "main-menu-nav";
  navEl.setAttribute("aria-label", "Game Modes");

  let startingGame = false;

  for (const mode of MAIN_MENU_MODES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "main-menu-btn";
    btn.dataset["menuMode"] = mode.id;
    const hasSavedProgress = Boolean(savedModes?.has(mode.id));
    if (hasSavedProgress) {
      btn.dataset["hasSave"] = "true";
    }
    btn.dataset["tooltip"] = hasSavedProgress
      ? `${mode.tooltip} (Saved progress ready to continue)`
      : mode.tooltip;
    btn.dataset["tooltipPos"] = "top";
    btn.textContent = mode.label;
    btn.addEventListener("click", (ev) => {
      ev.stopPropagation();
      if (startingGame) return;
      startingGame = true;
      inkLayer.dataset["leaving"] = "true";
      overlayLayer.dataset["leaving"] = "true";
      window.setTimeout(() => {
        destroy();
        onSelectMode(mode.id);
      }, 180);
    });
    navEl.appendChild(btn);
  }

  // Subtle ambient town voice toggle in bottom-right corner of main menu
  let menuMuted = Boolean(initialMuted);
  const soundBtn = document.createElement("button");
  soundBtn.type = "button";
  soundBtn.className = "main-menu-sound-btn";
  soundBtn.replaceChildren(
    createStaticSvgIcon(menuMuted ? SOUND_OFF_ICON_SVG : SOUND_ON_ICON_SVG),
  );
  soundBtn.dataset["muted"] = menuMuted ? "true" : "false";
  soundBtn.dataset["tooltip"] = menuMuted
    ? "Town ambient voices muted — click to unmute"
    : "Town ambient voices — click to mute";
  soundBtn.dataset["tooltipPos"] = "top-right";
  soundBtn.setAttribute(
    "aria-label",
    menuMuted ? "Unmute town ambient voices" : "Mute town ambient voices",
  );

  inkLayer.append(dioramaLayer, titleEl, navEl, soundBtn);

  // Insert inkLayer directly after #parchment-canvas so multiply blending composites onto the parchment!
  const parchmentCanvas = stage.querySelector("#parchment-canvas");
  if (parchmentCanvas && parchmentCanvas.parentElement === stage) {
    parchmentCanvas.insertAdjacentElement("afterend", inkLayer);
  } else {
    stage.appendChild(inkLayer);
  }
  stage.append(filterDefsSvg, overlayLayer);

  // --- Prebuilt Gradium WAV Ambient Voice Playback ---
  let audioCtx: AudioContext | null = null;
  let destroyed = false;
  const decodedVoiceCache = new Map<string, AudioBuffer>();
  const activeSources = new Set<AudioBufferSourceNode>();

  const unlockAudio = (): void => {
    if (destroyed) return;
    if (!audioCtx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (Ctor) {
        try {
          audioCtx = new Ctor();
        } catch {
          audioCtx = null;
        }
      }
    }
    if (audioCtx && audioCtx.state === "suspended") {
      void audioCtx.resume().catch(() => {});
    }
  };

  soundBtn.addEventListener("click", (ev) => {
    ev.stopPropagation();
    unlockAudio();
    menuMuted = !menuMuted;
    onMutedChange?.(menuMuted);
    soundBtn.dataset["muted"] = menuMuted ? "true" : "false";
    soundBtn.replaceChildren(
      createStaticSvgIcon(menuMuted ? SOUND_OFF_ICON_SVG : SOUND_ON_ICON_SVG),
    );
    soundBtn.setAttribute(
      "aria-label",
      menuMuted ? "Unmute town ambient voices" : "Mute town ambient voices",
    );
    soundBtn.dataset["tooltip"] = menuMuted
      ? "Town ambient voices muted — click to unmute"
      : "Town ambient voices — click to mute";
    if (menuMuted) {
      for (const src of activeSources) {
        try {
          src.stop();
        } catch {
          // ignore
        }
      }
      activeSources.clear();
    }
  });

  const fetchPrebuiltMenuVoice = (assetPath: string): Promise<Response> | null => {
    switch (assetPath) {
      case "./assets/menu/voices/king-greet.wav":
        return fetch("./assets/menu/voices/king-greet.wav", { redirect: "error" });
      case "./assets/menu/voices/king-reply.wav":
        return fetch("./assets/menu/voices/king-reply.wav", { redirect: "error" });
      case "./assets/menu/voices/baker-greet.wav":
        return fetch("./assets/menu/voices/baker-greet.wav", { redirect: "error" });
      case "./assets/menu/voices/baker-reply.wav":
        return fetch("./assets/menu/voices/baker-reply.wav", { redirect: "error" });
      case "./assets/menu/voices/farmer-greet.wav":
        return fetch("./assets/menu/voices/farmer-greet.wav", { redirect: "error" });
      case "./assets/menu/voices/guard-reply.wav":
        return fetch("./assets/menu/voices/guard-reply.wav", { redirect: "error" });
      default:
        return null;
    }
  };

  const playPrebuiltVoice = async (
    assetPath: string,
    npcX: number,
  ): Promise<void> => {
    if (destroyed || menuMuted) return;
    unlockAudio();
    if (!audioCtx || audioCtx.state !== "running") return;
    if (activeSources.size >= 2) return;

    let buffer = decodedVoiceCache.get(assetPath);
    if (!buffer) {
      try {
        const req = fetchPrebuiltMenuVoice(assetPath);
        if (!req) return;
        const resp = await req;
        if (!resp.ok) return;
        const arr = await resp.arrayBuffer();
        if (destroyed || !audioCtx) return;
        buffer = await audioCtx.decodeAudioData(arr);
        decodedVoiceCache.set(assetPath, buffer);
      } catch {
        return;
      }
    }
    if (destroyed || menuMuted || !audioCtx || !buffer) return;

    const src = audioCtx.createBufferSource();
    src.buffer = buffer;

    const filter = audioCtx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(3400, audioCtx.currentTime);

    const gain = audioCtx.createGain();
    // Soft ambient living-town crowd level so menu stays cozy and inviting
    gain.gain.setValueAtTime(0.28, audioCtx.currentTime);

    if (typeof audioCtx.createStereoPanner === "function") {
      const pan = audioCtx.createStereoPanner();
      pan.pan.setValueAtTime(Math.max(-0.65, Math.min(0.65, (npcX - 0.5) * 1.4)), audioCtx.currentTime);
      src.connect(filter);
      filter.connect(pan);
      pan.connect(gain);
    } else {
      src.connect(filter);
      filter.connect(gain);
    }
    gain.connect(audioCtx.destination);
    activeSources.add(src);
    src.onended = () => {
      activeSources.delete(src);
      try {
        src.disconnect();
        filter.disconnect();
        gain.disconnect();
      } catch {
        // ignore
      }
    };
    try {
      src.start(0);
    } catch {
      activeSources.delete(src);
    }
  };

  const showBubble = (npc: LiveMenuNpc, text: string): void => {
    npc.bubbleEl.textContent = text;
    npc.bubbleEl.hidden = false;
    npc.bubbleEl.style.left = `${(npc.x * 100).toFixed(2)}%`;
    npc.bubbleEl.style.top = `${(npc.y * 100 - 11.5).toFixed(2)}%`;
    if (npc.bubbleTimer !== undefined) {
      window.clearTimeout(npc.bubbleTimer);
    }
    npc.bubbleTimer = window.setTimeout(() => {
      npc.bubbleEl.hidden = true;
      npc.bubbleTimer = undefined;
    }, 3200);
  };

  // --- Diorama Animation Loop (wandering NPCs + long-cooldown road-crossing chats) ---
  let rafId: number | undefined;
  let lastTs: number | undefined;
  let lastChatScanMs = 0;
  let lastAnyChatMs = performance.now();
  let replyTimer: number | undefined;

  const tickDiorama = (now: number): void => {
    if (destroyed) return;
    const dtSec = lastTs !== undefined ? Math.min(0.06, Math.max(0.004, (now - lastTs) / 1000)) : 0.016;
    lastTs = now;

    for (const npc of liveNpcs) {
      if (npc.pauseMs > 0) {
        npc.pauseMs = Math.max(0, npc.pauseMs - dtSec * 1000);
        npc.el.dataset["moving"] = "false";
        continue;
      }
      const target = npc.spec.waypoints[npc.waypointIndex]!;
      const dx = target.x - npc.x;
      const dy = target.y - npc.y;
      const dist = Math.hypot(dx, dy);
      const step = npc.spec.speed * dtSec;
      if (dist <= step || dist < 0.004) {
        npc.x = target.x;
        npc.y = target.y;
        npc.waypointIndex = (npc.waypointIndex + 1) % npc.spec.waypoints.length;
        npc.pauseMs = 1500 + Math.random() * 1900;
        npc.el.dataset["moving"] = "false";
      } else {
        npc.x += (dx / dist) * step;
        npc.y += (dy / dist) * step;
        npc.el.dataset["moving"] = "true";
        npc.el.dataset["facing"] = dx < -0.001 ? "left" : "right";
      }
      npc.el.style.left = `${(npc.x * 100).toFixed(2)}%`;
      npc.el.style.top = `${(npc.y * 100).toFixed(2)}%`;
      npc.el.style.zIndex = String(Math.round(npc.y * 100));
      if (!npc.bubbleEl.hidden) {
        npc.bubbleEl.style.left = `${(npc.x * 100).toFixed(2)}%`;
        npc.bubbleEl.style.top = `${(npc.y * 100 - 11.5).toFixed(2)}%`;
      }
    }

    if (
      now - lastChatScanMs >= 1200 &&
      now - lastAnyChatMs >= MENU_NPC_GLOBAL_CHAT_COOLDOWN_MS
    ) {
      lastChatScanMs = now;
      let triggered = false;
      for (let i = 0; i < liveNpcs.length && !triggered; i += 1) {
        const a = liveNpcs[i]!;
        if (now - a.lastSpokeMs < MENU_NPC_PER_ACTOR_COOLDOWN_MS) continue;
        for (let j = i + 1; j < liveNpcs.length; j += 1) {
          const b = liveNpcs[j]!;
          if (now - b.lastSpokeMs < MENU_NPC_PER_ACTOR_COOLDOWN_MS) continue;
          if (Math.hypot(a.x - b.x, a.y - b.y) <= 0.13) {
            lastAnyChatMs = now;
            a.lastSpokeMs = now;
            b.lastSpokeMs = now;
            showBubble(a, a.spec.greetLine);
            void playPrebuiltVoice(a.spec.greetVoicePath, a.x);
            if (replyTimer !== undefined) {
              window.clearTimeout(replyTimer);
            }
            replyTimer = window.setTimeout(() => {
              replyTimer = undefined;
              if (destroyed) return;
              showBubble(b, b.spec.replyLine);
              void playPrebuiltVoice(b.spec.replyVoicePath, b.x);
            }, 1450);
            triggered = true;
            break;
          }
        }
      }
    }

    rafId = window.requestAnimationFrame(tickDiorama);
  };

  renderMenuRoads();
  unlockAudio();
  const onResize = (): void => renderMenuRoads();
  window.addEventListener("resize", onResize);
  window.addEventListener("pointerdown", unlockAudio, { passive: true });
  window.addEventListener("keydown", unlockAudio, { passive: true });

  // One gentle opening greeting after a short pause, then respect the full global cooldown.
  const introTimer = window.setTimeout(() => {
    if (destroyed) return;
    const first = liveNpcs[0];
    if (first) {
      const ts = performance.now();
      lastAnyChatMs = ts;
      first.lastSpokeMs = ts;
      showBubble(first, first.spec.greetLine);
      void playPrebuiltVoice(first.spec.greetVoicePath, first.x);
    }
  }, MENU_NPC_INTRO_SPEECH_DELAY_MS);

  rafId = window.requestAnimationFrame(tickDiorama);

  const destroy = (): void => {
    if (destroyed) return;
    destroyed = true;
    delete stage.dataset["mainMenu"];
    if (rafId !== undefined) {
      window.cancelAnimationFrame(rafId);
      rafId = undefined;
    }
    window.clearTimeout(introTimer);
    if (replyTimer !== undefined) {
      window.clearTimeout(replyTimer);
      replyTimer = undefined;
    }
    for (const npc of liveNpcs) {
      if (npc.bubbleTimer !== undefined) {
        window.clearTimeout(npc.bubbleTimer);
      }
    }
    for (const src of activeSources) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSources.clear();
    if (audioCtx) {
      void audioCtx.close().catch(() => {});
      audioCtx = null;
    }
    window.removeEventListener("resize", onResize);
    window.removeEventListener("pointerdown", unlockAudio);
    window.removeEventListener("keydown", unlockAudio);
    inkLayer.remove();
    overlayLayer.remove();
    filterDefsSvg.remove();
  };

  return { destroy };
}
