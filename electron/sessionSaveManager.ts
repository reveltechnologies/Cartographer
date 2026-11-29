import fs from "node:fs";
import path from "node:path";

export type SessionSaveMode = "campaign" | "sandbox" | "quick-demo";

const VALID_MODES = new Set<SessionSaveMode>([
  "campaign",
  "sandbox",
  "quick-demo",
]);

export function isValidSessionSaveMode(value: unknown): value is SessionSaveMode {
  return typeof value === "string" && VALID_MODES.has(value as SessionSaveMode);
}

function getModeSaveFilePath(saveDir: string, mode: SessionSaveMode): string {
  return path.join(saveDir, `${mode}.json`);
}

export function saveModeSnapshotToDisk(
  saveDir: string,
  mode: SessionSaveMode,
  rawJson: string,
): boolean {
  if (!isValidSessionSaveMode(mode) || typeof rawJson !== "string") {
    return false;
  }
  try {
    fs.mkdirSync(saveDir, { recursive: true });
    const targetPath = getModeSaveFilePath(saveDir, mode);
    const tmpPath = `${targetPath}.tmp-${process.pid}-${Date.now()}`;
    fs.writeFileSync(tmpPath, rawJson, "utf8");
    fs.renameSync(tmpPath, targetPath);
    return true;
  } catch {
    return false;
  }
}

export function loadModeSnapshotFromDisk(
  saveDir: string,
  mode: SessionSaveMode,
): string | null {
  if (!isValidSessionSaveMode(mode)) {
    return null;
  }
  const targetPath = getModeSaveFilePath(saveDir, mode);
  try {
    if (!fs.existsSync(targetPath)) {
      return null;
    }
    return fs.readFileSync(targetPath, "utf8");
  } catch {
    return null;
  }
}

export function listSavedModesOnDisk(saveDir: string): SessionSaveMode[] {
  const result: SessionSaveMode[] = [];
  for (const mode of VALID_MODES) {
    try {
      if (fs.existsSync(getModeSaveFilePath(saveDir, mode))) {
        result.push(mode);
      }
    } catch {
      // ignore
    }
  }
  return result;
}

export function deleteModeSnapshotFromDisk(
  saveDir: string,
  mode: SessionSaveMode,
): boolean {
  if (!isValidSessionSaveMode(mode)) {
    return false;
  }
  try {
    const targetPath = getModeSaveFilePath(saveDir, mode);
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Deletes the entire Electron session save directory so no saved game
 * progression persists across Electron app restarts.
 */
export function purgeAllSessionSaves(saveDir: string): boolean {
  try {
    fs.rmSync(saveDir, { recursive: true, force: true });
    return true;
  } catch {
    return false;
  }
}
