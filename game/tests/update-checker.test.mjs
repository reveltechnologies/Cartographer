import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const GAME_ROOT = path.resolve(import.meta.dirname, "..");
const readGameFile = (relPath) =>
  fs.readFileSync(path.join(GAME_ROOT, relPath), "utf8");

test("Android uses Google Play In-App Updates API on startup and resume", () => {
  const gradle = readGameFile("android/app/build.gradle");
  assert.match(gradle, /com\.google\.android\.play:app-update:2\.1\.0/);

  const mainActivity = readGameFile(
    "android/app/src/main/java/com/reveltechnologies/cartographer/MainActivity.java",
  );
  assert.match(mainActivity, /AppUpdateManagerFactory\.create\(this\)/);
  assert.match(mainActivity, /checkForPlayStoreUpdate\(\)/);
  assert.match(mainActivity, /UpdateAvailability\.UPDATE_AVAILABLE/);
  assert.match(mainActivity, /AppUpdateType\.FLEXIBLE/);
  assert.match(mainActivity, /AppUpdateType\.IMMEDIATE/);
  assert.match(mainActivity, /result\.getResultCode\(\) != Activity\.RESULT_OK/);
  assert.match(mainActivity, /appUpdateManager\.completeUpdate\(\)/);
});

test("GitHub Releases update checker is removed", () => {
  assert.equal(
    fs.existsSync(path.join(GAME_ROOT, "src/updateChecker.ts")),
    false,
  );
  const mainTs = readGameFile("src/main.ts");
  assert.doesNotMatch(mainTs, /updateChecker/);
});
