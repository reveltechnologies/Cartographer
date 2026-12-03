import assert from "node:assert/strict";
import test from "node:test";

import {
  beginInkPenTravel,
  computePenSweepPose,
  createInitialInkPenState,
  requestInkPenReturn,
  stepInkPenState,
} from "../src/activeInkPen.ts";
import {
  buildCategorySummaries,
  CATALOG_ALL_FILTER,
  CATALOG_FAVORITES_FILTER,
  createBlueprintCatalogStore,
  FALLBACK_CATALOG_CATEGORY,
  filterBlueprints,
  isStarterUniqueBlueprint,
  normalizeCatalogCategory,
  pickExistingIconForCategory,
} from "../src/blueprintCatalog.ts";
import {
  buildHandInkedFramePaths,
} from "../src/handInkedFrame.ts";
import {
  classifyCreationCategory,
  formatStructureLabel,
  getTierDescriptor,
  normalizeStructureSubject,
} from "../src/inkStyle.ts";
import {
  fitAspectInsideRect,
  isLinearFeaturePrompt,
  validateRegionFit,
} from "../src/regionFit.ts";
import {
  computeRasterTargetDimensions,
  createSvgRasterCache,
  shouldReRasterize,
} from "../src/svgRasterizer.ts";
import {
  classifyDipPenTone,
  parseViewBoxDimensions,
  prepareSvgForParchment,
  sanitizeSvgMarkup,
  toMonochromeInkColor,
} from "../src/svgSanitizer.ts";

test("sanitizeSvgMarkup strips scripts, event handlers, foreignObject, and external URLs while keeping internal refs", () => {
  const dirty = `
    <svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" onload="alert(1)">
      <defs>
        <linearGradient id="inkGrad"><stop offset="0%" stop-color="#111"/></linearGradient>
      </defs>
      <script>window.pwned = true;</script>
      <foreignObject width="100" height="100"><div xmlns="http://www.w3.org/1999/xhtml">bad</div></foreignObject>
      <a href="javascript:alert(2)"><rect width="10" height="10" onclick="evil()" fill="url(#inkGrad)"/></a>
      <image xlink:href="https://evil.example/track.png" width="50" height="50"/>
      <path d="M0 0 L10 10" style="fill: url(https://evil.example/x); stroke: url(#inkGrad);" />
    </svg>
  `;

  const result = sanitizeSvgMarkup(dirty);
  assert.equal(result.intrinsicWidth, 800);
  assert.equal(result.intrinsicHeight, 600);
  assert.equal(/<script/i.test(result.svg), false);
  assert.equal(/<foreignObject/i.test(result.svg), false);
  assert.equal(/\bonload\s*=/i.test(result.svg), false);
  assert.equal(/\bonclick\s*=/i.test(result.svg), false);
  assert.equal(/javascript:/i.test(result.svg), false);
  assert.equal(/https:\/\/evil\.example/i.test(result.svg), false);
  assert.ok(result.svg.includes("url(#inkGrad)"));
  assert.ok(result.svg.includes('viewBox="0 0 800 600"'));
});

test("sanitizeSvgMarkup transforms painted colors into calligraphic dip-pen open cores, curved hatching, corner overshoots, and tight icon crop", () => {
  const colored =
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200" viewBox="0 0 400 200"><rect width="400" height="200" fill="#ffffff"/><path d="M120 40 L260 160" fill="#fbd78f" stroke="none"/><path d="M140 50 L240 150" fill="#f5f5f5" stroke="none"/><rect x="150" y="60" width="80" height="60" fill="#7e4d2b" stroke="none"/><line x1="150" y1="60" x2="230" y2="60" stroke="#222" stroke-width="2"/><circle cx="190" cy="100" r="20" style="fill: rgb(0, 180, 90); stroke: none;"/></svg>';

  const result = sanitizeSvgMarkup(colored, { monochromeInk: true, tightSquareCrop: true });
  assert.ok(result.svg.includes('fill="#ffffff"'));
  assert.ok(result.svg.includes('id="cartographer-dip-pen"'));
  assert.ok(result.svg.includes('id="ink-hatch-light"'));
  assert.ok(result.svg.includes('id="ink-crosshatch"'));
  // Curved calligraphic hatching uses <path d="M ... Q ..."> rather than rigid ruler lines
  assert.ok(/<pattern id="ink-hatch-light"[\s\S]*?<path d="M 0 0 Q /.test(result.svg));
  // Interior rect gets calligraphic overshooting strokes
  assert.ok(result.svg.includes('data-cartographer-rect-ink="true"'));
  // Explicit <line> extends slightly past x1=150 and x2=230
  assert.equal(result.svg.includes('x1="150"'), false);
  // Light non-background shape (#f5f5f5) keeps a fine dip-pen contour instead of vanishing
  assert.ok(result.svg.includes('stroke="#29190d"'));
  // Tight square crop produces equal intrinsic width and height
  assert.equal(result.intrinsicWidth, result.intrinsicHeight);
  assert.ok(result.intrinsicWidth < 400);
  // Original painted colors are stripped
  assert.equal(result.svg.includes("#fbd78f"), false);
  assert.equal(result.svg.includes("#7e4d2b"), false);
  assert.equal(result.svg.includes("rgb(0, 180, 90)"), false);

  // Verify tone classification & ink color helpers
  assert.equal(classifyDipPenTone("#fafafa"), "paper");
  assert.equal(classifyDipPenTone("#fbd78f"), "open");
  assert.equal(classifyDipPenTone("#7e4d2b"), "hatch_medium");
  assert.equal(classifyDipPenTone("#111111"), "solid_ink");
  assert.equal(toMonochromeInkColor("#fafafa"), "#ffffff");
  assert.equal(toMonochromeInkColor("#000000"), "#1e130a");
  assert.equal(toMonochromeInkColor("none"), "none");
  assert.equal(toMonochromeInkColor("url(#grad1)"), "url(#grad1)");
});

test("sanitizeSvgMarkup silhouetteCutout emits a white silhouette+halo cutout before ink artwork and drops full-canvas background rects", () => {
  const sample =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="688" viewBox="0 0 1024 688"><rect width="1024" height="688" fill="#ffffff"/><path d="M200 150 L400 150 L400 450 L200 450 Z" fill="#855f40" stroke="none"/><line x1="120" y1="200" x2="180" y2="260" stroke="#222" stroke-width="4"/></svg>';

  const withCutout = sanitizeSvgMarkup(sample, {
    monochromeInk: true,
    silhouetteCutout: true,
  });
  const cutoutIdx = withCutout.svg.indexOf('data-cartographer-cutout="true"');
  const inkGroupIdx = withCutout.svg.indexOf('filter="url(#cartographer-dip-pen)"');
  assert.ok(cutoutIdx > 0);
  assert.ok(inkGroupIdx > cutoutIdx);
  // Full-canvas background rect must become fill="none" so it does not mask a giant rectangle.
  assert.ok(/<rect[^>]*width="1024"[^>]*fill="none"/i.test(withCutout.svg));
  // Cutout layer fills closed shapes with #ffffff and strokes an expanded #ffffff halo.
  const cutoutSlice = withCutout.svg.slice(cutoutIdx, inkGroupIdx);
  assert.ok(cutoutSlice.includes('fill="#ffffff"'));
  assert.ok(cutoutSlice.includes('stroke="#ffffff"'));
  // Open <line> gets fill="none" stroke="#ffffff" in cutout.
  assert.ok(/<line[^>]*fill="none"[^>]*stroke="#ffffff"/i.test(cutoutSlice));

  // Icon mode never emits a silhouette cutout layer.
  const iconRes = sanitizeSvgMarkup(sample, {
    monochromeInk: true,
    iconMode: true,
    silhouetteCutout: true,
  });
  assert.equal(iconRes.svg.includes('data-cartographer-cutout="true"'), false);
});

test("prepareSvgForParchment extracts intrinsic dimensions and aspect ratio from F13 viewBox", () => {
  const f13Svg =
    '<svg xmlns="http://www.w3.org/2000/svg" version="1.0" width="1024" height="672" viewBox="0 0 1024 672" preserveAspectRatio="xMidYMid meet"><path d="M0 0 L100 100" fill="#222"/></svg>';

  const prepared = prepareSvgForParchment(f13Svg);
  assert.equal(prepared.intrinsicWidth, 1024);
  assert.equal(prepared.intrinsicHeight, 672);
  assert.ok(Math.abs(prepared.aspectRatio - 1024 / 672) < 1e-6);
  assert.ok(prepared.dataUrl.startsWith("data:image/svg+xml;charset=utf-8,"));
});

test("parseViewBoxDimensions handles valid and malformed viewBox values cleanly", () => {
  assert.deepEqual(parseViewBoxDimensions("0 0 512 256"), { width: 512, height: 256 });
  assert.deepEqual(parseViewBoxDimensions("-10, -20, 400, 300"), {
    width: 400,
    height: 300,
  });
  assert.equal(parseViewBoxDimensions("0 0 0 100"), undefined);
  assert.equal(parseViewBoxDimensions("invalid"), undefined);
  assert.throws(() => sanitizeSvgMarkup("<div>not an svg</div>"));
  assert.throws(() => sanitizeSvgMarkup('<svg xmlns="http://www.w3.org/2000/svg"></svg>'));
});

test("validateRegionFit rejects tiny rectangles, squished buildings, and overlaps while allowing lanes and background maps", () => {
  const existing = [
    {
      id: "bg-map",
      label: "Shire Map",
      role: "map",
      rect: { left: 50, top: 50, width: 700, height: 500 },
    },
    {
      id: "struct-1",
      label: "Tavern",
      role: "structure",
      rect: { left: 100, top: 100, width: 140, height: 120 },
    },
  ];

  // Too small
  const tooSmall = validateRegionFit({
    rect: { left: 300, top: 300, width: 40, height: 48 },
    existingBoxes: existing,
    prompt: "well",
    scale: "town",
  });
  assert.equal(tooSmall.valid, false);
  if (!tooSmall.valid) {
    assert.equal(tooSmall.code, "too_small");
  }

  // Squished aspect ratio rejected for a tavern, allowed for a cobblestone lane
  const squishedTavern = validateRegionFit({
    rect: { left: 300, top: 300, width: 320, height: 70 },
    existingBoxes: existing,
    prompt: "tavern",
    scale: "town",
  });
  assert.equal(squishedTavern.valid, false);
  if (!squishedTavern.valid) {
    assert.equal(squishedTavern.code, "bad_aspect_ratio");
  }

  assert.equal(isLinearFeaturePrompt("cobblestone lane"), true);
  const elongatedLane = validateRegionFit({
    rect: { left: 300, top: 300, width: 320, height: 70 },
    existingBoxes: existing,
    prompt: "cobblestone lane",
    scale: "town",
  });
  assert.equal(elongatedLane.valid, true);

  // Overlaps existing structure
  const overlapping = validateRegionFit({
    rect: { left: 180, top: 150, width: 120, height: 120 },
    existingBoxes: existing,
    prompt: "blacksmith",
    scale: "town",
  });
  assert.equal(overlapping.valid, false);
  if (!overlapping.valid) {
    assert.equal(overlapping.code, "overlap");
    assert.equal(overlapping.overlappingId, "struct-1");
  }

  // Open area on top of background map is valid
  const clearSpot = validateRegionFit({
    rect: { left: 320, top: 120, width: 140, height: 130 },
    existingBoxes: existing,
    prompt: "blacksmith",
    scale: "town",
  });
  assert.equal(clearSpot.valid, true);
});

test("fitAspectInsideRect preserves intrinsic aspect ratio centered inside target region", () => {
  const fitted = fitAspectInsideRect(
    { left: 100, top: 100, width: 200, height: 200 },
    2, // 2:1 landscape SVG
  );
  assert.equal(fitted.width, 200);
  assert.equal(fitted.height, 100);
  assert.equal(fitted.left, 100);
  assert.equal(fitted.top, 150);
});

test("buildHandInkedFramePaths generates irregular curved dashes with corner overshoots and exact frame bounds", () => {
  const frameA = buildHandInkedFramePaths(260, 180, { variant: "marquee", seed: 31 });
  const frameB = buildHandInkedFramePaths(260, 180, { variant: "marquee", seed: 31 });
  assert.deepEqual(frameA, frameB);
  assert.equal(frameA.width, 260);
  assert.equal(frameA.height, 180);
  assert.ok(frameA.strokes.length >= 16);
  // Every stroke uses a curved quadratic Bezier with varied nib stroke-width
  assert.ok(frameA.strokes.every((s) => s.d.includes(" Q ") && s.strokeWidth >= 1.4));
  // At least one corner dash overshoots past x < 0 or y < 0
  assert.ok(frameA.strokes.some((s) => /M -[0-9]/.test(s.d) || / -[0-9]/.test(s.d)));

  const invalid = buildHandInkedFramePaths(180, 120, { variant: "invalid", seed: 31 });
  assert.equal(invalid.color, "#7c2210");
  assert.ok(invalid.strokes.length > 10);

  // iconMode produces open-core (no solid black blobs) legible strokes calibrated for 36-44px UI icons
  const raw =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><path d="M120 120 L900 900" fill="#111111" stroke="none"/></svg>';
  const iconSvg = sanitizeSvgMarkup(raw, {
    monochromeInk: true,
    strokeScale: 1.25,
    iconMode: true,
  });
  const bodyWithoutDefs = iconSvg.svg.replace(/<defs\b[\s\S]*?<\/defs>/i, "");
  assert.ok(bodyWithoutDefs.includes('fill="none"'));
  assert.equal(bodyWithoutDefs.includes('fill="#170d06"'), false);
  const swMatch = /stroke-width="([0-9.]+)"/.exec(bodyWithoutDefs);
  assert.ok(swMatch?.[1]);
  const swVal = Number.parseFloat(swMatch[1]);
  assert.ok(swVal >= 11 && swVal <= 28);

  // Normal map/structure mode uses bold size-aware dip-pen outlines, airy crosshatching (no solid blobs),
  // and subtle corner-overshoot nib flicks on prominent architectural corners.
  const mapObjSvg = sanitizeSvgMarkup(raw, { monochromeInk: true });
  const mapBody = mapObjSvg.svg.replace(/<defs\b[\s\S]*?<\/defs>/i, "");
  assert.ok(mapBody.includes('fill="url(#ink-crosshatch)"'));
  assert.equal(mapBody.includes('fill="#170d06"'), false);

  const buildingRaw =
    '<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="688" viewBox="0 0 1024 688">' +
    '<path d="M180 260 L540 260 L540 540 L180 540 Z" fill="#cba979" stroke="none"/>' +
    '<path d="M320 340 L340 340 L340 360 L320 360 Z" fill="#cba979" stroke="none"/>' +
    "</svg>";
  const inkedBuilding = sanitizeSvgMarkup(buildingRaw, { monochromeInk: true });
  const buildingBody = inkedBuilding.svg.replace(/<defs\b[\s\S]*?<\/defs>/i, "");
  // Architectural walls stay open unshaded parchment with bold dip-pen contours
  assert.ok(buildingBody.includes('fill="none"'));
  assert.ok(buildingBody.includes('data-cartographer-corner-flicks="true"'));
  const widths = Array.from(buildingBody.matchAll(/stroke-width="([0-9.]+)"/g)).map((m) =>
    Number.parseFloat(m[1]),
  );
  // First path is the large wall (~360px span -> bold ink >= 6.5), second is tiny window pane (tapered smaller for open gaps)
  assert.ok(widths.length >= 2);
  assert.ok(widths[0] >= 6.5, `expected bold architectural wall stroke >= 6.5, got ${widths[0]}`);
  assert.ok(widths[1] < widths[0], `expected tiny detail stroke (${widths[1]}) < major wall (${widths[0]})`);
  // iconMode stays unaffected and does not inject architectural corner flicks
  const iconNoFlicks = sanitizeSvgMarkup(buildingRaw, { monochromeInk: true, iconMode: true });
  assert.equal(iconNoFlicks.svg.includes('data-cartographer-corner-flicks="true"'), false);
});

test("svgRasterizer computes stable bucketed HiDPI dimensions and avoids re-raster thrash on minor movement/jitter", async () => {
  // Stable bucketing: slight subpixel display-size jitter maps to the exact same raster bucket
  const a = computeRasterTargetDimensions(260, 175, 1.488, 1);
  const b = computeRasterTargetDimensions(261.4, 176.2, 1.488, 1);
  assert.deepEqual(a, b);
  assert.ok(a.width >= 320 && a.width <= 1024);
  assert.ok(a.height >= 200 && a.height <= 1024);

  // Capped at 1024px max edge even on huge retina displays so GPU texture memory stays bounded
  const huge = computeRasterTargetDimensions(1400, 900, 1.55, 2);
  assert.ok(Math.max(huge.width, huge.height) <= 1024);

  // Re-rasterization guard: uncached -> true, minor change -> false, >20% scale-up -> true
  assert.equal(shouldReRasterize(undefined, undefined, 384, 256), true);
  assert.equal(shouldReRasterize(384, 256, 420, 280), false);
  assert.equal(shouldReRasterize(384, 256, 512, 344), true);

  // Safe headless Node fallback (returns undefined without throwing)
  const cache = createSvgRasterCache({ maxEntries: 8 });
  const res = await cache.rasterize("data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E", 200, 150, 1.33, 1);
  assert.equal(res, undefined);
  assert.equal(cache.getCached("data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E", 200, 150, 1.33, 1), undefined);
  cache.dispose();
});

test("activeInkPen smoothly interpolates travel -> drawing -> returning with zero teleport spikes and enforces busy lock", () => {
  const home = { x: 640, y: 740 };
  const targetRect = { left: 220, top: 180, width: 200, height: 180 };
  const state = createInitialInkPenState(home);

  assert.equal(state.phase, "idle");
  assert.equal(state.x, home.x);
  assert.equal(state.y, home.y);

  // Starting transitions idle -> traveling at exact home position (zero initial snap)
  assert.equal(beginInkPenTravel(state, home, targetRect, 200), true);
  assert.equal(state.phase, "traveling");
  assert.equal(state.x, home.x);
  assert.equal(state.y, home.y);

  // Mutual exclusion: cannot start a second drawing while traveling, drawing, or returning
  assert.equal(beginInkPenTravel(state, home, targetRect), false);

  const phasesSeen = new Set([state.phase]);
  let maxFrameJump = 0;
  let prevX = state.x;
  let prevY = state.y;

  // Advance through traveling into drawing
  for (let i = 0; i < 60 && state.phase === "traveling"; i += 1) {
    stepInkPenState(state, 16, home);
    const stepDist = Math.hypot(state.x - prevX, state.y - prevY);
    if (stepDist > maxFrameJump) maxFrameJump = stepDist;
    prevX = state.x;
    prevY = state.y;
    phasesSeen.add(state.phase);
  }
  assert.equal(state.phase, "drawing");
  // Arrival pose matches computePenSweepPose(targetRect, 0) seamlessly
  const entry = computePenSweepPose(targetRect, 0);
  assert.ok(Math.abs(state.x - entry.x) < 1e-6);
  assert.ok(Math.abs(state.y - entry.y) < 1e-6);
  assert.equal(beginInkPenTravel(state, home, targetRect), false);

  // Sweep across the target area for ~320ms then request return (simulating generation finishing)
  for (let i = 0; i < 20; i += 1) {
    stepInkPenState(state, 16, home);
    const stepDist = Math.hypot(state.x - prevX, state.y - prevY);
    if (stepDist > maxFrameJump) maxFrameJump = stepDist;
    prevX = state.x;
    prevY = state.y;
  }
  const returnStartX = state.x;
  const returnStartY = state.y;
  requestInkPenReturn(state, home, false);
  assert.equal(state.phase, "returning");
  // Returning starts from exact current coordinates (zero teleport)
  assert.equal(state.x, returnStartX);
  assert.equal(state.y, returnStartY);
  assert.equal(beginInkPenTravel(state, home, targetRect), false);

  // Simulate viewport/fullscreen resize moving home dock slightly mid-return
  const resizedHome = { x: 660, y: 760 };
  for (let i = 0; i < 80 && state.phase !== "idle"; i += 1) {
    stepInkPenState(state, 16, resizedHome);
    const stepDist = Math.hypot(state.x - prevX, state.y - prevY);
    if (stepDist > maxFrameJump) maxFrameJump = stepDist;
    prevX = state.x;
    prevY = state.y;
    phasesSeen.add(state.phase);
  }

  assert.equal(state.phase, "idle");
  assert.equal(state.x, resizedHome.x);
  assert.equal(state.y, resizedHome.y);
  assert.equal(state.rotationDeg, 0);
  assert.equal(state.scale, 1);
  assert.ok(phasesSeen.has("traveling"));
  assert.ok(phasesSeen.has("drawing"));
  assert.ok(phasesSeen.has("returning"));
  // No frame ever jumped more than 60px over a ~650px flight (smooth cubic easing)
  assert.ok(maxFrameJump < 60, `Expected smooth motion, saw jump of ${maxFrameJump.toFixed(1)}px`);

  // Once idle, a new drawing can start cleanly; immediateReturn mid-travel also never teleports
  assert.equal(beginInkPenTravel(state, resizedHome, targetRect), true);
  stepInkPenState(state, 120, resizedHome);
  const midX = state.x;
  const midY = state.y;
  requestInkPenReturn(state, resizedHome, true);
  assert.equal(state.phase, "returning");
  assert.equal(state.x, midX);
  assert.equal(state.y, midY);
});

test("blueprintCatalog strictly excludes starting Main Castle and starting King/Ruler from remembered catalogs", () => {
  const backing = new Map();
  const storage = {
    getItem: (k) => backing.get(k) ?? null,
    setItem: (k, v) => {
      backing.set(k, v);
    },
  };

  assert.equal(isStarterUniqueBlueprint({ isMainBuilding: true }), true);
  assert.equal(isStarterUniqueBlueprint({ isRuler: true }), true);
  assert.equal(isStarterUniqueBlueprint({}), false);

  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect x="10" y="10" width="80" height="80" fill="#fff"/></svg>';

  // Pre-seed storage with legacy starter entries + a normal bakery to verify load-time stripping
  backing.set(
    "test.starter.exclude",
    JSON.stringify({
      v: 1,
      entries: [
        {
          id: "legacy-castle",
          kind: "structure",
          role: "structure",
          label: "Royal Keep",
          subject: "royal keep",
          scaleLevel: "town",
          tier: 1,
          rawSvg: svg,
          cost: { ink: 14, coins: 18, supplies: 6 },
          housingSlots: 3,
          housingCost: 0,
          isMainBuilding: true,
        },
        {
          id: "legacy-king",
          kind: "npc",
          role: "npc",
          label: "Aldric",
          subject: "medieval king",
          scaleLevel: "town",
          tier: 1,
          rawSvg: svg,
          cost: { ink: 8, coins: 14, supplies: 0 },
          housingSlots: 0,
          housingCost: 1,
          isRuler: true,
        },
        {
          id: "valid-bakery",
          kind: "structure",
          role: "structure",
          label: "City Bakery",
          subject: "bakery",
          scaleLevel: "city",
          tier: 1,
          rawSvg: svg,
          cost: { ink: 12, coins: 18, supplies: 4 },
          housingSlots: 0,
          housingCost: 0,
        },
      ],
    }),
  );

  const store = createBlueprintCatalogStore({
    storageKey: "test.starter.exclude",
    storage,
  });
  assert.equal(store.getAll().length, 1);
  assert.equal(store.getAll()[0]?.label, "City Bakery");
  assert.equal(store.getAll()[0]?.scaleLevel, "city");

  // Attempting to remember Main Castle or King/Ruler returns undefined and keeps catalogs clean
  const skippedCastle = store.remember({
    kind: "structure",
    role: "structure",
    label: "Royal Keep",
    subject: "royal keep",
    scaleLevel: "town",
    tier: 1,
    rawSvg: svg,
    aspectRatio: 1,
    regionAreaRatio: 0.1,
    cost: { ink: 14, coins: 18, supplies: 6 },
    housingSlots: 3,
    housingCost: 0,
    isMainBuilding: true,
    concealsInside: true,
    canWork: true,
    grantsWorkYield: true,
  });
  assert.equal(skippedCastle, undefined);

  const skippedRuler = store.remember({
    kind: "npc",
    role: "npc",
    label: "King Aldric",
    subject: "medieval king",
    npcRole: "king",
    scaleLevel: "town",
    tier: 1,
    rawSvg: svg,
    aspectRatio: 1,
    regionAreaRatio: 0.03,
    cost: { ink: 8, coins: 14, supplies: 0 },
    housingSlots: 0,
    housingCost: 1,
    isRuler: true,
    concealsInside: false,
    canWork: true,
    grantsWorkYield: true,
  });
  assert.equal(skippedRuler, undefined);
  assert.equal(store.getByKind("structure").length, 1);
  assert.equal(store.getByKind("npc").length, 0);
});



