import type {
  CompiledNpcLoop,
  NpcVoicePackLines,
  RegionCreationCategory,
  StructureAnchors,
  StructureConversionSpec,
  StructureSizeCategory,
} from "./apiTypes";
import type { MapCameraState } from "./mapCamera";
import type { MapScale } from "./inkStyle";
import type { MainMenuMode } from "./mainMenuData";
import type { ProgressionState, ResourceBundle } from "./progressionEngine";
import type { MapZoomTier, RealmProgressionState } from "./realmProgression";
import type { ParchmentRoad } from "./roadNetwork";

export const GAME_SAVE_VERSION = 1 as const;
export const GAME_SAVE_STORAGE_PREFIX = "cartographer.save.v1." as const;
export const VOICE_MUTED_STORAGE_KEY = "cartographer.voiceMuted.v1" as const;

export const SAVEABLE_GAME_MODES: ReadonlyArray<MainMenuMode> = [
  "campaign",
  "sandbox",
  "quick-demo",
];

export type SavedQuestChapterId =
  | "camera"
  | "founding"
  | "mastery"
  | "wilderness"
  | "empire"
  | "hidden";

export type SavedToolMode = "select" | "draw" | "erase";
export type SavedPenMode =
  | "structure"
  | "road"
  | "nature"
  | "landmark"
  | "town"
  | "continent";

export interface SavedQuestState {
  displayedQuestChapter: SavedQuestChapterId;
  questPanDone: boolean;
  questPanRewardClaimed: boolean;
  questZoomDone: boolean;
  questZoomRewardClaimed: boolean;
  questCastleRewardClaimed: boolean;
  questTownNameDone: boolean;
  questTownNameRewardClaimed: boolean;
  quest2RewardClaimed: boolean;
  questInspectDone: boolean;
  questPenModesDone: boolean;
  questCraftDone: boolean;
  quest3RewardClaimed: boolean;
  questWildNatureDone: boolean;
  questWildRoadDone: boolean;
  questWildTownDone: boolean;
  questWildRewardClaimed: boolean;
  questContinentDone: boolean;
  questTableDone: boolean;
  questEmpireRewardClaimed: boolean;
  lastQuestStage: "need_main_building" | "need_ruler" | "founded";
}

export interface SerializedParchmentItem {
  id: string;
  subject: string;
  label: string;
  npcRole?: string;
  role: "map" | "structure" | "npc";
  scaleLevel: MapScale;
  scaleTier: MapZoomTier;
  tier: number;
  cacheKey?: string;
  monochromeInk: boolean;
  rawSvg: string;
  centerX: number;
  centerY: number;
  scale: number;
  regionBounds?: { widthRatio: number; heightRatio: number };
  order: number;
  cost: ResourceBundle;
  housingSlots: number;
  housingCost: number;
  foodUpkeep: number;
  isHungry: boolean;
  visitYield?: ResourceBundle;
  conversion?: StructureConversionSpec;
  workRoles: string[];
  supportsRest: boolean;
  sizeCategory?: StructureSizeCategory;
  recommendedScale?: number;
  anchors?: StructureAnchors;
  isMainBuilding: boolean;
  isRuler: boolean;
  creationCategory: RegionCreationCategory;
  drawingPrompt?: string;
  concealsInside: boolean;
  canWork: boolean;
  grantsWorkYield: boolean;
  economySummary?: string;
  regionAreaRatio: number;
  loop?: CompiledNpcLoop;
  loopInstruction?: string;
  loopStatus?: "playing" | "paused" | "completed";
  voiceId?: string;
  voiceName?: string;
  voiceLines?: NpcVoicePackLines;
  voiceDisabled?: boolean;
}

export interface GameModeSaveSnapshot {
  version: typeof GAME_SAVE_VERSION;
  mode: MainMenuMode;
  savedAt: number;
  activeScale: MapScale;
  activeTool: SavedToolMode;
  activePenMode: SavedPenMode;
  nextIdCounter: number;
  nextOrderCounter: number;
  nextRoadIdCounter: number;
  progression: ProgressionState;
  realmState: RealmProgressionState;
  camera: MapCameraState;
  quests: SavedQuestState;
  roads: ParchmentRoad[];
  items: SerializedParchmentItem[];
}

export interface SaveStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ElectronSaveBridgeLike {
  saveMode(mode: MainMenuMode, rawJson: string): Promise<boolean>;
  loadMode(mode: MainMenuMode): Promise<string | null>;
  listSavedModes(): Promise<MainMenuMode[]>;
  deleteMode(mode: MainMenuMode): Promise<boolean>;
  clearAll(): Promise<boolean>;
}

export interface GameSaveStore {
  saveMode(mode: MainMenuMode, snapshot: GameModeSaveSnapshot): Promise<boolean>;
  saveModeSync(mode: MainMenuMode, snapshot: GameModeSaveSnapshot): boolean;
  loadMode(mode: MainMenuMode): Promise<GameModeSaveSnapshot | undefined>;
  listSavedModes(): Promise<MainMenuMode[]>;
  deleteMode(mode: MainMenuMode): Promise<void>;
  clearAll(): Promise<void>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function isSaveableGameMode(value: unknown): value is MainMenuMode {
  return value === "campaign" || value === "sandbox" || value === "quick-demo";
}

export function getModeSaveStorageKey(mode: MainMenuMode): string {
  return `${GAME_SAVE_STORAGE_PREFIX}${mode}`;
}

export function serializeGameSave(snapshot: GameModeSaveSnapshot): string {
  return JSON.stringify(snapshot);
}

export function deserializeGameSave(
  raw: string | null | undefined,
  expectedMode?: MainMenuMode,
): GameModeSaveSnapshot | undefined {
  if (typeof raw !== "string" || !raw.trim()) {
    return undefined;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return undefined;
    }
    if (parsed["version"] !== GAME_SAVE_VERSION) {
      return undefined;
    }
    const mode = parsed["mode"];
    if (!isSaveableGameMode(mode)) {
      return undefined;
    }
    if (expectedMode && mode !== expectedMode) {
      return undefined;
    }
    if (
      !isRecord(parsed["progression"]) ||
      !isRecord(parsed["realmState"]) ||
      !isRecord(parsed["camera"]) ||
      !isRecord(parsed["quests"]) ||
      !Array.isArray(parsed["items"]) ||
      !Array.isArray(parsed["roads"])
    ) {
      return undefined;
    }
    return parsed as unknown as GameModeSaveSnapshot;
  } catch {
    return undefined;
  }
}

function getDefaultBrowserStorage(): SaveStorageLike | null {
  try {
    if (typeof window !== "undefined" && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // ignore private mode errors
  }
  return null;
}

function getDefaultElectronBridge(): ElectronSaveBridgeLike | null {
  try {
    if (typeof window !== "undefined") {
      const bridge = (window as unknown as { cartographerSave?: ElectronSaveBridgeLike })
        .cartographerSave;
      if (bridge && typeof bridge.saveMode === "function") {
        return bridge;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export function createGameSaveStore(options?: {
  storage?: SaveStorageLike | null;
  electronBridge?: ElectronSaveBridgeLike | null;
}): GameSaveStore {
  const storage =
    options && "storage" in options
      ? options.storage ?? null
      : getDefaultBrowserStorage();
  const electronBridge =
    options && "electronBridge" in options
      ? options.electronBridge ?? null
      : getDefaultElectronBridge();

  const memoryMirror = new Map<MainMenuMode, string>();

  const writeBrowserStorage = (mode: MainMenuMode, rawJson: string): boolean => {
    if (!storage) {
      return false;
    }
    try {
      storage.setItem(getModeSaveStorageKey(mode), rawJson);
      return true;
    } catch {
      return false;
    }
  };

  const saveModeSync = (
    mode: MainMenuMode,
    snapshot: GameModeSaveSnapshot,
  ): boolean => {
    const rawJson = serializeGameSave(snapshot);
    memoryMirror.set(mode, rawJson);
    const wroteBrowser = writeBrowserStorage(mode, rawJson);
    if (electronBridge) {
      void electronBridge.saveMode(mode, rawJson).catch(() => false);
      return true;
    }
    return wroteBrowser || memoryMirror.has(mode);
  };

  const saveMode = async (
    mode: MainMenuMode,
    snapshot: GameModeSaveSnapshot,
  ): Promise<boolean> => {
    const rawJson = serializeGameSave(snapshot);
    memoryMirror.set(mode, rawJson);
    if (electronBridge) {
      try {
        const ok = await electronBridge.saveMode(mode, rawJson);
        if (ok) {
          return true;
        }
      } catch {
        // fall through to browser storage
      }
    }
    return writeBrowserStorage(mode, rawJson) || memoryMirror.has(mode);
  };

  const loadMode = async (
    mode: MainMenuMode,
  ): Promise<GameModeSaveSnapshot | undefined> => {
    const memRaw = memoryMirror.get(mode);
    if (memRaw) {
      const parsed = deserializeGameSave(memRaw, mode);
      if (parsed) {
        return parsed;
      }
    }
    if (electronBridge) {
      try {
        const diskRaw = await electronBridge.loadMode(mode);
        const parsed = deserializeGameSave(diskRaw, mode);
        if (parsed && diskRaw) {
          memoryMirror.set(mode, diskRaw);
          return parsed;
        }
      } catch {
        // fall through to browser storage
      }
    }
    if (storage) {
      try {
        const raw = storage.getItem(getModeSaveStorageKey(mode));
        const parsed = deserializeGameSave(raw, mode);
        if (parsed && raw) {
          memoryMirror.set(mode, raw);
          return parsed;
        }
      } catch {
        // ignore
      }
    }
    return undefined;
  };

  const listSavedModes = async (): Promise<MainMenuMode[]> => {
    const found = new Set<MainMenuMode>();
    for (const mode of memoryMirror.keys()) {
      found.add(mode);
    }
    if (electronBridge) {
      try {
        const diskModes = await electronBridge.listSavedModes();
        for (const mode of diskModes) {
          if (isSaveableGameMode(mode)) {
            found.add(mode);
          }
        }
      } catch {
        // ignore
      }
    }
    if (storage) {
      for (const mode of SAVEABLE_GAME_MODES) {
        try {
          if (storage.getItem(getModeSaveStorageKey(mode))) {
            found.add(mode);
          }
        } catch {
          // ignore
        }
      }
    }
    return SAVEABLE_GAME_MODES.filter((m) => found.has(m));
  };

  const deleteMode = async (mode: MainMenuMode): Promise<void> => {
    memoryMirror.delete(mode);
    if (storage) {
      try {
        storage.removeItem(getModeSaveStorageKey(mode));
      } catch {
        // ignore
      }
    }
    if (electronBridge) {
      try {
        await electronBridge.deleteMode(mode);
      } catch {
        // ignore
      }
    }
  };

  const clearAll = async (): Promise<void> => {
    memoryMirror.clear();
    if (storage) {
      for (const mode of SAVEABLE_GAME_MODES) {
        try {
          storage.removeItem(getModeSaveStorageKey(mode));
        } catch {
          // ignore
        }
      }
    }
    if (electronBridge) {
      try {
        await electronBridge.clearAll();
      } catch {
        // ignore
      }
    }
  };

  return {
    saveMode,
    saveModeSync,
    loadMode,
    listSavedModes,
    deleteMode,
    clearAll,
  };
}
