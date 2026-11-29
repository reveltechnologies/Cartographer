import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import {
  buildLevelBoundaryCornerStrokes,
  CAMERA_OUTER_MARGIN,
  clampCameraToBoundary,
  clampPointToLevelBoundary,
  createInitialCameraState,
  getCameraZoomBounds,
  getLevelBoundary,
  interpolateBoundary,
  MAX_CAMERA_ZOOM,
  panCameraByScreenDelta,
  screenRectToWorldRect,
  screenToWorldNorm,
  worldNormToScreen,
  worldRectToScreenRect,
  zoomCameraAtScreenPoint,
} from "../src/mapCamera.ts";

test("buildLevelBoundaryCornerStrokes draws custom hand-inked - - - quadratic strokes across all four sides at full opacity", () => {
  const town = getLevelBoundary("town");
  const spec = buildLevelBoundaryCornerStrokes(town, 1280, 800, { zoom: 1, seed: 4099 });

  assert.equal(spec.color, "#24160b");
  assert.ok(spec.width > 0 && spec.height > 0);

  // All four sides must have continuous hand-inked dashes at full opacity (no side fade-out).
  for (const edge of ["top", "right", "bottom", "left"]) {
    const edgeStrokes = spec.strokes.filter((s) => s.edge === edge);
    assert.ok(edgeStrokes.length >= 10, `Expected full-side hand-inked dashes along ${edge}`);
    for (const s of edgeStrokes) {
      assert.equal(s.opacity, 1, `Expected full visibility (opacity 1) on ${edge}`);
      assert.ok(s.d.startsWith("M "), "Stroke must be custom SVG path");
      assert.ok(s.d.includes(" Q "), "Stroke must use organic hand-inked quadratic curve");
      assert.ok(s.strokeWidth >= 1.5);
    }
  }

  // Every corner also has its full-visibility registration tick.
  for (const corner of ["nw", "ne", "sw", "se"]) {
    const accents = spec.strokes.filter((s) => s.corner === corner && s.axis === "accent");
    assert.equal(accents.length, 1, `Expected 1 corner registration tick at ${corner}`);
    assert.equal(accents[0].opacity, 1);
  }

  // Smooth boundary interpolation from Town -> City expands monotonically
  const city = getLevelBoundary("city");
  const mid = interpolateBoundary(town, city, 0.5);
  assert.ok(mid.width > town.width && mid.width < city.width);
  assert.ok(mid.height > town.height && mid.height < city.height);
  const end = interpolateBoundary(town, city, 1);
  assert.equal(end.width, city.width);
  assert.equal(end.height, city.height);
});

test("camera clamping strictly bounds pan & zoom inside the active level and expands on scale upgrades", () => {
  const scales = ["town", "city", "district", "region", "continent"];
  let prevWidth = 0;
  let prevMinZoom = 2;

  for (const scale of scales) {
    const b = getLevelBoundary(scale);
    const zBounds = getCameraZoomBounds(b);
    assert.ok(b.width > prevWidth, `Expected ${scale} boundary wider than previous scale`);
    assert.ok(
      zBounds.minZoom < prevMinZoom,
      `Expected ${scale} minZoom (${zBounds.minZoom}) to allow wider view than previous (${prevMinZoom})`,
    );
    assert.equal(zBounds.maxZoom, MAX_CAMERA_ZOOM);
    prevWidth = b.width;
    prevMinZoom = zBounds.minZoom;
  }

  const town = getLevelBoundary("town");
  const townZoom = getCameraZoomBounds(town);

  // Attempting to zoom far out or far in is strictly clamped to [minZoom, maxZoom].
  const tooZoomedOut = clampCameraToBoundary({ centerX: 0.5, centerY: 0.5, zoom: 0.1 }, town);
  assert.equal(tooZoomedOut.zoom, townZoom.minZoom);

  const tooZoomedIn = clampCameraToBoundary({ centerX: 0.5, centerY: 0.5, zoom: 12 }, town);
  assert.equal(tooZoomedIn.zoom, MAX_CAMERA_ZOOM);

  // Attempting extreme right-click pan at 2x zoom stays strictly within Town boundary + CAMERA_OUTER_MARGIN.
  const zoomed = { centerX: 0.5, centerY: 0.5, zoom: 2.0 };
  const pannedFarLeft = panCameraByScreenDelta(zoomed, 9000, 9000, 1280, 800, town);
  const halfView = 0.5 / pannedFarLeft.zoom;
  assert.ok(pannedFarLeft.centerX - halfView >= town.minX - CAMERA_OUTER_MARGIN - 1e-6);
  assert.ok(pannedFarLeft.centerY - halfView >= town.minY - CAMERA_OUTER_MARGIN - 1e-6);

  const pannedFarRight = panCameraByScreenDelta(zoomed, -9000, -9000, 1280, 800, town);
  assert.ok(pannedFarRight.centerX + halfView <= town.maxX + CAMERA_OUTER_MARGIN + 1e-6);
  assert.ok(pannedFarRight.centerY + halfView <= town.maxY + CAMERA_OUTER_MARGIN + 1e-6);

  // After upgrading Town -> City, camera can pan well beyond Town's old edge and zoom out further.
  const city = getLevelBoundary("city");
  const cityPannedRight = panCameraByScreenDelta(zoomed, -9000, 0, 1280, 800, city);
  assert.ok(
    cityPannedRight.centerX > pannedFarRight.centerX + 0.25,
    "Upgrading to City must significantly expand camera pan limits",
  );
  const cityMinZoomed = clampCameraToBoundary({ centerX: 0.5, centerY: 0.5, zoom: 0.1 }, city);
  assert.ok(cityMinZoomed.zoom < townZoom.minZoom);

  // Placement clamping also expands from Town into City territory
  const townPoint = clampPointToLevelBoundary(1.25, 0.5, town);
  const cityPoint = clampPointToLevelBoundary(1.25, 0.5, city);
  assert.ok(townPoint.x < 1.0);
  assert.equal(cityPoint.x, 1.25);
});

test("cursor-anchored scroll zoom and world/screen projections preserve coordinates cleanly", () => {
  const city = getLevelBoundary("city");
  const start = createInitialCameraState("city");
  const stageW = 1200;
  const stageH = 800;

  // Screen <-> World round-trip under pan & zoom
  const shifted = { centerX: 0.62, centerY: 0.41, zoom: 1.75 };
  const sp = worldNormToScreen(0.35, 0.72, shifted, stageW, stageH);
  const back = screenToWorldNorm(sp.x, sp.y, shifted, stageW, stageH);
  assert.ok(Math.abs(back.x - 0.35) < 1e-9);
  assert.ok(Math.abs(back.y - 0.72) < 1e-9);

  const wRect = { left: 220, top: 180, width: 160, height: 120 };
  const sRect = worldRectToScreenRect(wRect, shifted, stageW, stageH);
  const backRect = screenRectToWorldRect(sRect, shifted, stageW, stageH);
  assert.ok(Math.abs(backRect.left - wRect.left) < 1e-6);
  assert.ok(Math.abs(backRect.top - wRect.top) < 1e-6);
  assert.ok(Math.abs(backRect.width - wRect.width) < 1e-6);
  assert.ok(Math.abs(backRect.height - wRect.height) < 1e-6);

  // Scroll zoom keeps the world point under cursor pinned
  const cursorX = 860;
  const cursorY = 260;
  const beforeWorld = screenToWorldNorm(cursorX, cursorY, start, stageW, stageH);
  const zoomedIn = zoomCameraAtScreenPoint(start, 1.45, cursorX, cursorY, stageW, stageH, city);
  assert.ok(zoomedIn.zoom > start.zoom);
  const afterWorld = screenToWorldNorm(cursorX, cursorY, zoomedIn, stageW, stageH);
  assert.ok(Math.abs(afterWorld.x - beforeWorld.x) < 1e-6);
  assert.ok(Math.abs(afterWorld.y - beforeWorld.y) < 1e-6);
});

test("Cartographer camera & boundary UI wiring uses custom hand-inked SVG strokes and suppresses context menu on right-click pan", () => {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const layerSrc = fs.readFileSync(path.resolve(__dirname, "../src/parchmentLayer.ts"), "utf8");
  const cssSrc = fs.readFileSync(path.resolve(__dirname, "../src/style.css"), "utf8");

  assert.ok(layerSrc.includes("parchment-level-boundary"));
  assert.ok(layerSrc.includes("parchment-world-plane"));
  assert.ok(layerSrc.includes("onStagePointerDownCamera"));
  assert.ok(layerSrc.includes("onStageContextMenu"));
  assert.ok(layerSrc.includes("onStageWheelZoom"));
  assert.ok(layerSrc.includes("renderLevelBoundaryCorners"));
  assert.ok(layerSrc.includes("syncBoundaryToScale"));
  // Never rely on CSS dashed borders for the level boundary
  assert.equal(/\.parchment-level-boundary[^}]*border\s*:/s.test(cssSrc), false);
});
