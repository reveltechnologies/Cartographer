import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const GAME_ROOT = path.resolve(import.meta.dirname, "..");
const readGameFile = (relPath) =>
  fs.readFileSync(path.join(GAME_ROOT, relPath), "utf8");

test("Android native activity and manifest strictly lock sensorLandscape and immersive bars", () => {
  const manifest = readGameFile("android/app/src/main/AndroidManifest.xml");
  assert.match(manifest, /android:screenOrientation="sensorLandscape"/);
  assert.match(manifest, /android:resizeableActivity="false"/);
  assert.match(manifest, /android:windowSoftInputMode="adjustNothing"/);

  const mainActivity = readGameFile(
    "android/app/src/main/java/com/reveltechnologies/cartographer/MainActivity.java",
  );
  assert.match(
    mainActivity,
    /setRequestedOrientation\(ActivityInfo\.SCREEN_ORIENTATION_SENSOR_LANDSCAPE\)/,
  );
  assert.match(mainActivity, /onWindowFocusChanged\(boolean hasFocus\)/);
  assert.match(mainActivity, /hideSystemBars\(\)/);
});

test("Fullscreen toggle is hidden on mobile / native Android while kept for desktop", () => {
  const fullscreen = readGameFile("src/fullscreen.ts");
  assert.match(fullscreen, /isNativeMobileApp\(\) \|\| isTouchDevice\(\)/);
  assert.match(fullscreen, /button\.closest<HTMLElement>\("\.hud-corner"\)/);

  const css = readGameFile("src/style.css");
  assert.match(css, /html\[data-mobile="true"\] \.hud-corner/);
  assert.match(css, /html\[data-mobile="true"\] #fullscreen-toggle/);
});

test("Touch controls support 1-finger pan/tap, 2-finger pinch, on-screen zoom, placement bar, and non-sticky tooltips", () => {
  const tooltip = readGameFile("src/floatingTooltip.ts");
  assert.match(tooltip, /if \(ev\.pointerType === "touch"\)/);

  const layer = readGameFile("src/parchmentLayer.ts");
  assert.match(layer, /pendingTouchTap/);
  assert.match(layer, /handleSurfaceTap/);
  assert.match(layer, /parchment-placement-bar/);
  assert.match(layer, /parchment-mobile-zoom/);
  assert.match(layer, /directAssetUrl/);
  assert.match(layer, /allowDirectTouchMove/);
  assert.match(layer, /dataset\["action"\] = "scale-down"/);
  assert.match(layer, /dataset\["action"\] = "scale-up"/);
  assert.match(layer, /dataset\["action"\] = "close-selection"/);
  assert.match(layer, /Drag the map with one finger to explore/);
  assert.match(layer, /Pinch with two fingers or tap \+ \/ − to zoom/);

  const rasterizer = readGameFile("src/svgRasterizer.ts");
  assert.match(rasterizer, /hasVisiblePixel/);
});
