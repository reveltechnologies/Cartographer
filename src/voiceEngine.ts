/**
 * Spatial & Zoom-Aware Web Audio Voice Engine for Cartographer NPCs (Gradium TTS).
 *
 * Acoustic behavior:
 * - Following an NPC up close (high zoom, centered): crisp full-clarity living voice with stereo panning.
 * - Looking across a town (mid/lower town zoom): soft, warm low-pass filtered town crowd murmur.
 * - NPCs off-screen, hidden inside buildings, or zoomed out past Town zoom (Regional/Continent): strictly volume 0.
 */

import type { GradiumVoiceOption } from "./apiTypes";

export const DEFAULT_MEDIEVAL_VOICES_FALLBACK: ReadonlyArray<GradiumVoiceOption> = [
  {
    id: "2rvLkgYrTjtRKncj",
    name: "Warren",
    archetype: "Deep Noble",
    gender: "masculine",
    accent: "US",
    description: "Low, chest-deep resonance — Kings, Knights, Blacksmiths.",
  },
  {
    id: "So1JQqkLvBzUhTIP",
    name: "Lydia",
    archetype: "Crisp Royal",
    gender: "feminine",
    accent: "GB",
    description: "Crisp noble British voice — Queens, Stewards, Healers.",
  },
  {
    id: "A255XGZGUmCRQF3X",
    name: "Jasper",
    archetype: "Warm Villager",
    gender: "masculine",
    accent: "GB",
    description: "Warm gentle British voice — Bakers, Merchants, Villagers.",
  },
  {
    id: "x69x43aS-5mVLCX2",
    name: "Christian",
    archetype: "Wise Scholar",
    gender: "masculine",
    accent: "GB",
    description: "Knowledgeable British tone — Wizards, Scribes, Sages.",
  },
  {
    id: "aq7ltaIQ6ZJUY0jR",
    name: "Haley",
    archetype: "Storyteller",
    gender: "feminine",
    accent: "GB",
    description: "Warm British storyteller — Tavern Keepers, Herbalists.",
  },
  {
    id: "IBVzgY91NZ1IJ0oP",
    name: "Benjamin",
    archetype: "Lively Bard",
    gender: "masculine",
    accent: "GB",
    description: "Joyful master-of-ceremony flair — Bards, Jesters, Heralds.",
  },
  {
    id: "Bla6SbVMczYnOhfK",
    name: "Marlowe",
    archetype: "Bright Sprite",
    gender: "feminine",
    accent: "US",
    description: "Bubbly warm charm — Fairies, Apprentices, Youth.",
  },
  {
    id: "P0GYBrxlhTy5CC87",
    name: "Charles",
    archetype: "Steady Guard",
    gender: "masculine",
    accent: "GB",
    description: "Warm reliable British baritone — Guards, Captains, Farmers.",
  },
];

export interface SpatialVoiceQuery {
  npcScreenX: number;
  npcScreenY: number;
  stageWidth: number;
  stageHeight: number;
  cameraZoom: number;
  isVisible: boolean;
  isInsideBuilding?: boolean;
  overviewZoomThreshold?: number;
}

export interface SpatialVoiceMix {
  audible: boolean;
  /** Output volume in `[0, 1]`. Strictly `0` when NPC is invisible, off-screen, or zoomed out. */
  gain: number;
  /** Stereo pan in `[-0.8, 0.8]`. */
  pan: number;
  /** Lowpass cutoff frequency in Hz (crisp 18kHz close-up -> warm 1.7kHz distant crowd). */
  lowpassHz: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

/**
 * Computes exact spatial volume, stereo pan, and distant-crowd warmth filter
 * for an NPC given its screen position, visibility, and current camera zoom.
 */
export function computeSpatialVoiceMix(
  input: SpatialVoiceQuery,
): SpatialVoiceMix {
  const overviewThreshold = input.overviewZoomThreshold ?? 0.62;
  if (
    !input.isVisible ||
    input.isInsideBuilding ||
    !Number.isFinite(input.cameraZoom) ||
    input.cameraZoom < overviewThreshold
  ) {
    return { audible: false, gain: 0, pan: 0, lowpassHz: 1400 };
  }

  const safeW = Math.max(1, input.stageWidth);
  const safeH = Math.max(1, input.stageHeight);
  const margin = 24;
  if (
    input.npcScreenX < -margin ||
    input.npcScreenX > safeW + margin ||
    input.npcScreenY < -margin ||
    input.npcScreenY > safeH + margin
  ) {
    return { audible: false, gain: 0, pan: 0, lowpassHz: 1400 };
  }

  // Zoom curve:
  // - Near town overview (~0.65..1.05): soft low-tone crowd ambience (0.12..0.34)
  // - Close-up / following an NPC (>= 1.65): vivid living character voice (0.85..0.98)
  const zoomNorm = clamp((input.cameraZoom - overviewThreshold) / (1.85 - overviewThreshold), 0, 1);
  const zoomGain = 0.1 + Math.pow(zoomNorm, 1.45) * 0.88;

  // Distance falloff from viewport center (following an NPC centers them -> 1.0; edges fade softly)
  const nx = (input.npcScreenX - safeW * 0.5) / (safeW * 0.5);
  const ny = (input.npcScreenY - safeH * 0.5) / (safeH * 0.5);
  const radialDist = Math.hypot(nx, ny);
  const distNorm = clamp(1 - radialDist / 1.25, 0, 1);
  const distGain = 0.08 + Math.pow(distNorm, 1.35) * 0.92;

  const gain = Number(clamp(zoomGain * distGain, 0, 0.98).toFixed(4));
  const pan = Number(clamp(nx * 0.76, -0.76, 0.76).toFixed(3));
  // Distant town views get a warm low-pass murmur; close-ups open to full crisp voice clarity
  const lowpassHz = Math.round(1700 + Math.pow(zoomNorm, 1.15) * 16300);

  return {
    audible: gain >= 0.015,
    gain,
    pan,
    lowpassHz,
  };
}

interface ActiveVoicePlayback {
  npcId: string;
  source: AudioBufferSourceNode;
  gainNode: GainNode;
  filterNode: BiquadFilterNode;
  pannerNode: StereoPannerNode | null;
  startedAtMs: number;
  durationMs: number;
}

export interface SpatialVoiceEngine {
  unlock(): void;
  isMuted(): boolean;
  setMuted(muted: boolean): void;
  isNpcSpeaking(npcId: string): boolean;
  getActiveVoiceCount(): number;
  playVoice(input: {
    npcId: string;
    cacheKey: string;
    audioDataUrl: string;
    initialMix: SpatialVoiceMix;
    onEnded?: () => void;
  }): Promise<boolean>;
  updateAllSpatialPositions(
    resolveMix: (npcId: string) => SpatialVoiceMix,
  ): void;
  stopNpc(npcId: string): void;
  stopAll(): void;
  destroy(): void;
}

function dataUrlToArrayBuffer(dataUrl: string): ArrayBuffer | null {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx < 0) {
    return null;
  }
  try {
    const b64 = dataUrl.slice(commaIdx + 1);
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i += 1) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes.buffer;
  } catch {
    return null;
  }
}

export function createSpatialVoiceEngine(options?: {
  maxConcurrentVoices?: number;
}): SpatialVoiceEngine {
  const maxConcurrent = Math.max(1, options?.maxConcurrentVoices ?? 3);
  let audioCtx: AudioContext | null = null;
  let muted = false;
  const decodedCache = new Map<string, AudioBuffer>();
  const activePlaybacks = new Map<string, ActiveVoicePlayback>();

  const getOrCreateContext = (): AudioContext | null => {
    if (audioCtx) {
      return audioCtx;
    }
    const Ctor =
      typeof window !== "undefined"
        ? window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext
        : undefined;
    if (!Ctor) {
      return null;
    }
    try {
      audioCtx = new Ctor();
      return audioCtx;
    } catch {
      return null;
    }
  };

  const unlock = (): void => {
    const ctx = getOrCreateContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
  };

  const stopNpc = (npcId: string): void => {
    const active = activePlaybacks.get(npcId);
    if (!active) {
      return;
    }
    activePlaybacks.delete(npcId);
    try {
      active.source.onended = null;
      active.source.stop();
      active.source.disconnect();
      active.gainNode.disconnect();
      active.filterNode.disconnect();
      active.pannerNode?.disconnect();
    } catch {
      // Ignore already-stopped audio nodes.
    }
  };

  const stopAll = (): void => {
    for (const id of Array.from(activePlaybacks.keys())) {
      stopNpc(id);
    }
  };

  const decodeAudio = async (
    cacheKey: string,
    audioDataUrl: string,
  ): Promise<AudioBuffer | null> => {
    const cached = decodedCache.get(cacheKey);
    if (cached) {
      return cached;
    }
    const ctx = getOrCreateContext();
    if (!ctx) {
      return null;
    }
    const buf = dataUrlToArrayBuffer(audioDataUrl);
    if (!buf) {
      return null;
    }
    try {
      const decoded = await ctx.decodeAudioData(buf.slice(0));
      if (decodedCache.size >= 160) {
        const oldest = decodedCache.keys().next().value;
        if (oldest !== undefined) {
          decodedCache.delete(oldest);
        }
      }
      decodedCache.set(cacheKey, decoded);
      return decoded;
    } catch {
      return null;
    }
  };

  return {
    unlock,

    isMuted: () => muted,

    setMuted(nextMuted: boolean): void {
      muted = nextMuted;
      if (muted) {
        stopAll();
      }
    },

    isNpcSpeaking: (npcId: string) => activePlaybacks.has(npcId),

    getActiveVoiceCount: () => activePlaybacks.size,

    async playVoice({
      npcId,
      cacheKey,
      audioDataUrl,
      initialMix,
      onEnded,
    }): Promise<boolean> {
      if (muted || !initialMix.audible || initialMix.gain <= 0.005) {
        return false;
      }
      const ctx = getOrCreateContext();
      if (!ctx) {
        return false;
      }
      if (ctx.state === "suspended") {
        try {
          await ctx.resume();
        } catch {
          return false;
        }
      }
      if (ctx.state !== "running") {
        return false;
      }

      // Cap simultaneous voices for a natural low-tone town crowd without cacophony.
      if (!activePlaybacks.has(npcId) && activePlaybacks.size >= maxConcurrent) {
        // Evict the quietest / oldest voice only if the new speaker is meaningfully closer/louder.
        let quietestId: string | undefined;
        let quietestGain = Number.POSITIVE_INFINITY;
        for (const [id, handle] of activePlaybacks.entries()) {
          const g = handle.gainNode.gain.value;
          if (g < quietestGain) {
            quietestGain = g;
            quietestId = id;
          }
        }
        if (quietestId && initialMix.gain > quietestGain * 1.15) {
          stopNpc(quietestId);
        } else {
          return false;
        }
      }

      const buffer = await decodeAudio(cacheKey, audioDataUrl);
      if (!buffer || muted) {
        return false;
      }

      stopNpc(npcId);

      const source = ctx.createBufferSource();
      source.buffer = buffer;

      const filterNode = ctx.createBiquadFilter();
      filterNode.type = "lowpass";
      filterNode.frequency.setValueAtTime(initialMix.lowpassHz, ctx.currentTime);
      filterNode.Q.setValueAtTime(0.65, ctx.currentTime);

      const gainNode = ctx.createGain();
      // Slight gentle crowd scaling when 2-3 voices speak simultaneously
      const crowdScale =
        activePlaybacks.size >= 2 ? 0.72 : activePlaybacks.size === 1 ? 0.86 : 1.0;
      gainNode.gain.setValueAtTime(
        Math.max(0, initialMix.gain * crowdScale),
        ctx.currentTime,
      );

      let pannerNode: StereoPannerNode | null = null;
      if (typeof ctx.createStereoPanner === "function") {
        pannerNode = ctx.createStereoPanner();
        pannerNode.pan.setValueAtTime(initialMix.pan, ctx.currentTime);
        source.connect(filterNode);
        filterNode.connect(pannerNode);
        pannerNode.connect(gainNode);
      } else {
        source.connect(filterNode);
        filterNode.connect(gainNode);
      }
      gainNode.connect(ctx.destination);

      const handle: ActiveVoicePlayback = {
        npcId,
        source,
        gainNode,
        filterNode,
        pannerNode,
        startedAtMs: performance.now(),
        durationMs: Math.round(buffer.duration * 1000),
      };
      activePlaybacks.set(npcId, handle);

      source.onended = () => {
        if (activePlaybacks.get(npcId) === handle) {
          activePlaybacks.delete(npcId);
        }
        try {
          source.disconnect();
          filterNode.disconnect();
          pannerNode?.disconnect();
          gainNode.disconnect();
        } catch {
          // Ignore cleanup errors.
        }
        onEnded?.();
      };

      try {
        source.start(0);
        return true;
      } catch {
        activePlaybacks.delete(npcId);
        return false;
      }
    },

    updateAllSpatialPositions(
      resolveMix: (npcId: string) => SpatialVoiceMix,
    ): void {
      if (!audioCtx || activePlaybacks.size === 0) {
        return;
      }
      const now = audioCtx.currentTime;
      const crowdScale =
        activePlaybacks.size >= 3 ? 0.72 : activePlaybacks.size === 2 ? 0.86 : 1.0;
      for (const [npcId, handle] of activePlaybacks.entries()) {
        const mix = muted
          ? { audible: false, gain: 0, pan: 0, lowpassHz: 1400 }
          : resolveMix(npcId);
        const targetGain = mix.audible ? mix.gain * crowdScale : 0;
        handle.gainNode.gain.setTargetAtTime(targetGain, now, 0.055);
        handle.filterNode.frequency.setTargetAtTime(mix.lowpassHz, now, 0.07);
        if (handle.pannerNode) {
          handle.pannerNode.pan.setTargetAtTime(mix.pan, now, 0.055);
        }
      }
    },

    stopNpc,
    stopAll,

    destroy(): void {
      stopAll();
      decodedCache.clear();
      if (audioCtx) {
        void audioCtx.close().catch(() => {});
        audioCtx = null;
      }
    },
  };
}
