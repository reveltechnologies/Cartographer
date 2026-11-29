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
  buildInkPrompt,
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
  createRegionSketchPad,
  cycleSketchSizeIndex,
  ERASER_SIZE_PRESETS,
  PEN_SIZE_PRESETS,
} from "../src/sketchPad.ts";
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

test("buildInkPrompt enforces architecture-only no-people guardrails, bold ink style, town-first scale, region expansion, and upgrade tiers", () => {
  const townT1 = buildInkPrompt({ subject: "tavern", scale: "town", tier: 1 });
  assert.equal(townT1.kind, "drawing");
  assert.ok(townT1.prompt.includes("tavern inn building exterior"));
  assert.ok(townT1.prompt.includes("strictly no people"));
  assert.ok(townT1.prompt.includes("no sitting workers"));
  assert.ok(townT1.prompt.includes("bold hand-inked dip pen black ink"));
  assert.ok(townT1.prompt.includes("no faint pencil lines"));
  assert.ok(townT1.prompt.includes("no grey shading"));

  // Occupation/workshop words like blacksmith, bakery, market frame physical buildings only
  const blacksmith = buildInkPrompt({ subject: "blacksmith", scale: "town", tier: 1 });
  assert.equal(blacksmith.kind, "drawing");
  assert.ok(blacksmith.prompt.includes("blacksmith forge workshop building exterior"));
  assert.ok(blacksmith.prompt.includes("chimney"));
  assert.ok(blacksmith.prompt.includes("pitched roof"));
  assert.ok(blacksmith.prompt.includes("no portraits"));

  const bakery = buildInkPrompt({ subject: "bakery", scale: "town", tier: 1 });
  assert.ok(bakery.prompt.includes("bakery shop building exterior"));

  const market = buildInkPrompt({ subject: "market", scale: "town", tier: 1 });
  assert.ok(market.prompt.includes("empty market stall structure exterior"));

  assert.ok(normalizeStructureSubject("carpenter").includes("workshop building exterior"));
  assert.ok(normalizeStructureSubject("stone well").includes("architectural landmark structure"));

  // NPCs remain characters (no architectural no-people clause) and avoid duplicate "medieval"
  const npc = buildInkPrompt({
    subject: "medieval tavern keeper wiping a wooden mug",
    scale: "town",
    kind: "npc",
  });
  assert.equal(npc.kind, "npc");
  assert.equal(npc.prompt.includes("medieval medieval"), false);
  assert.equal(npc.prompt.includes("no people"), false);
  assert.ok(npc.prompt.includes("bold hand-inked dip pen black ink"));

  const townT3 = buildInkPrompt({ subject: "tavern", scale: "town", tier: 3 });
  assert.notEqual(townT3.prompt, townT1.prompt);
  assert.ok(townT3.prompt.includes("guild"));
  assert.equal(formatStructureLabel("tavern", 1), "Tavern");
  assert.equal(formatStructureLabel("tavern", 3), `Tavern (T3 · ${getTierDescriptor(3).title})`);

  const regionMap = buildInkPrompt({ subject: "Iceland with Reykjavík marked", scale: "region" });
  assert.equal(regionMap.kind, "map");
  assert.equal(regionMap.prompt, "map of Iceland with Reykjavík marked");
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

test("sketch-and-text region flow validates reference sketches, builds sketch ink prompts, and cycles pen/eraser sizes", () => {
  // Fit validation permits empty text when a reference sketch is drawn, while still enforcing size/overlap
  const existing = [
    { id: "s1", label: "Tavern", role: "structure", rect: { left: 100, top: 100, width: 120, height: 120 } },
  ];
  const emptyWithoutSketch = validateRegionFit({
    rect: { left: 300, top: 120, width: 160, height: 140 },
    existingBoxes: existing,
    prompt: "",
    hasReferenceImage: false,
    scale: "town",
  });
  assert.equal(emptyWithoutSketch.valid, false);
  if (!emptyWithoutSketch.valid) {
    assert.equal(emptyWithoutSketch.code, "empty_prompt");
  }

  const sketchOnlyValid = validateRegionFit({
    rect: { left: 300, top: 120, width: 160, height: 140 },
    existingBoxes: existing,
    prompt: "",
    hasReferenceImage: true,
    scale: "town",
  });
  assert.equal(sketchOnlyValid.valid, true);

  const sketchOverlap = validateRegionFit({
    rect: { left: 150, top: 130, width: 140, height: 130 },
    existingBoxes: existing,
    prompt: "",
    hasReferenceImage: true,
    scale: "town",
  });
  assert.equal(sketchOverlap.valid, false);
  if (!sketchOverlap.valid) {
    assert.equal(sketchOverlap.code, "overlap");
  }

  // Sketch ink prompts preserve bold ink style & no-people guardrails without forcing buildings onto unknown sketches
  const sketchPromptNoText = buildInkPrompt({
    subject: "",
    scale: "town",
    tier: 1,
    kind: "drawing",
    hasReferenceImage: true,
  });
  assert.match(sketchPromptNoText.prompt, /reference sketch/i);
  assert.match(sketchPromptNoText.prompt, /no people/i);
  assert.equal(/pitched roof|chimney|doorway/i.test(sketchPromptNoText.prompt), false);

  const sketchPromptWithText = buildInkPrompt({
    subject: "windmill",
    scale: "town",
    tier: 1,
    kind: "drawing",
    hasReferenceImage: true,
  });
  assert.match(sketchPromptWithText.prompt, /windmill/i);
  assert.match(sketchPromptWithText.prompt, /reference sketch/i);

  // Natural and creative subjects are NEVER forced into house/roof/chimney/building assumptions
  assert.equal(classifyCreationCategory("a giant magical tree with hanging lights"), "nature");
  assert.equal(classifyCreationCategory("floating crystal hourglass"), "creative");
  assert.equal(classifyCreationCategory("stone well"), "landmark");
  assert.equal(classifyCreationCategory("blacksmith"), "structure");
  assert.equal(classifyCreationCategory("treehouse"), "structure");

  const magicTree = buildInkPrompt({
    subject: "a giant magical tree with hanging lights",
    scale: "town",
    tier: 1,
    kind: "drawing",
  });
  assert.match(magicTree.prompt, /giant magical tree with hanging lights/i);
  assert.match(magicTree.prompt, /natural organic scenery/i);
  assert.equal(/house|roof|chimney|doorway|building exterior/i.test(magicTree.prompt), false);

  const floatingHourglass = buildInkPrompt({
    subject: "floating crystal hourglass",
    category: "creative",
    scale: "town",
    tier: 2,
    kind: "drawing",
  });
  assert.match(floatingHourglass.prompt, /floating crystal hourglass/i);
  assert.equal(/timber-framed|pitched roof|chimney|doorway/i.test(floatingHourglass.prompt), false);

  // Detailed Gemini architectural prompts strip trailing punctuation and preserve
  // specific structure geometry (e.g. conical cap) without bolting on pitched roof/chimney
  const detailedWindmill = buildInkPrompt({
    subject:
      "Rustic stone grain windmill with a conical shingled cap, four wooden lattice sails, and arched timber door.",
    category: "structure",
    scale: "town",
    tier: 1,
    kind: "drawing",
    hasReferenceImage: true,
  });
  assert.equal(detailedWindmill.prompt.includes(". exterior"), false);
  assert.equal(detailedWindmill.prompt.includes(". matching"), false);
  assert.equal(/pitched roof, walls, chimney/i.test(detailedWindmill.prompt), false);
  assert.match(detailedWindmill.prompt, /conical shingled cap/i);

  // Pen & eraser size presets cycle cleanly through Fine/Medium/Bold & Small/Medium/Large
  assert.equal(PEN_SIZE_PRESETS.length, 3);
  assert.equal(ERASER_SIZE_PRESETS.length, 3);
  assert.equal(cycleSketchSizeIndex(0, PEN_SIZE_PRESETS.length), 1);
  assert.equal(cycleSketchSizeIndex(1, PEN_SIZE_PRESETS.length), 2);
  assert.equal(cycleSketchSizeIndex(2, PEN_SIZE_PRESETS.length), 0);
});

test("sketchPad captureSnapshot and restoreSnapshot preserve strokes, tool, and size presets across Back to Edit", () => {
  const createMockCanvas = () => {
    let width = 0;
    let height = 0;
    let pixels = new Uint8ClampedArray(0);
    const listeners = new Map();

    const syncBuffer = () => {
      pixels = new Uint8ClampedArray(Math.max(0, width * height * 4));
    };

    const ctx = {
      lineCap: "round",
      lineJoin: "round",
      lineWidth: 5,
      globalCompositeOperation: "source-over",
      strokeStyle: "#1c1007",
      fillStyle: "#1c1007",
      clearRect: () => {
        pixels.fill(0);
      },
      beginPath: () => {},
      arc: (x, y) => {
        const px = Math.max(0, Math.min(width - 1, Math.round(x)));
        const py = Math.max(0, Math.min(height - 1, Math.round(y)));
        const idx = (py * width + px) * 4;
        if (idx + 3 < pixels.length) {
          if (ctx.globalCompositeOperation === "destination-out") {
            pixels[idx + 3] = 0;
          } else {
            pixels[idx] = 28;
            pixels[idx + 1] = 16;
            pixels[idx + 2] = 7;
            pixels[idx + 3] = 255;
          }
        }
      },
      fill: () => {},
      moveTo: () => {},
      quadraticCurveTo: () => {},
      stroke: () => {},
      getImageData: (_sx, _sy, sw, sh) => ({
        width: sw,
        height: sh,
        data: new Uint8ClampedArray(pixels),
      }),
      putImageData: (imgData) => {
        pixels = new Uint8ClampedArray(imgData.data);
      },
    };

    const canvas = {
      get width() {
        return width;
      },
      set width(v) {
        width = v;
        syncBuffer();
      },
      get height() {
        return height;
      },
      set height(v) {
        height = v;
        syncBuffer();
      },
      dataset: {},
      getBoundingClientRect: () => ({ left: 0, top: 0, width: width || 100, height: height || 80 }),
      setPointerCapture: () => {},
      hasPointerCapture: () => true,
      releasePointerCapture: () => {},
      getContext: () => ctx,
      addEventListener: (type, fn) => listeners.set(type, fn),
      removeEventListener: (type) => listeners.delete(type),
      dispatchPointerDown: (x, y) => {
        const fn = listeners.get("pointerdown");
        fn?.({
          button: 0,
          pointerId: 1,
          clientX: x,
          clientY: y,
          stopPropagation: () => {},
          preventDefault: () => {},
        });
      },
    };

    return { canvas, getPixels: () => pixels };
  };

  const { canvas, getPixels } = createMockCanvas();
  const strokeEvents = [];
  const pad = createRegionSketchPad({
    canvas,
    onStrokeChange: (hasInk) => strokeEvents.push(hasInk),
  });

  pad.resize(120, 90);
  pad.setInteractive(true);
  // Cycle pen from Medium -> Bold and switch to eraser after drawing a stroke
  assert.equal(pad.cyclePenSize().id, "large");
  canvas.dispatchPointerDown(40, 30);
  assert.equal(pad.hasInk(), true);

  pad.setTool("eraser");
  assert.equal(pad.cycleEraserSize().id, "large");

  // Capture snapshot before dismissing region for preview
  const snapshot = pad.captureSnapshot();
  assert.equal(snapshot.hasInk, true);
  assert.equal(snapshot.tool, "eraser");
  assert.equal(snapshot.penSizeIndex, 2);
  assert.equal(snapshot.eraserSizeIndex, 2);
  assert.ok(snapshot.imageData);

  // Simulate dismissPendingRegion clearing the canvas
  pad.setInteractive(false);
  pad.clear();
  assert.equal(pad.hasInk(), false);
  assert.equal(getPixels().some((v) => v > 0), false);

  // Restore snapshot on Back to Edit — strokes, tool, and size presets must return intact
  pad.restoreSnapshot(snapshot, 120, 90);
  assert.equal(pad.hasInk(), true);
  assert.equal(pad.getTool(), "eraser");
  assert.equal(pad.getPenSize().id, "large");
  assert.equal(pad.getEraserSize().id, "large");
  assert.equal(canvas.dataset.sketchTool, "eraser");
  assert.equal(strokeEvents[strokeEvents.length - 1], true);

  // Restoring a blank snapshot cleanly clears ink without leaving stale pixels
  pad.clear();
  const blankSnapshot = pad.captureSnapshot();
  assert.equal(blankSnapshot.hasInk, false);
  pad.restoreSnapshot(snapshot, 120, 90);
  assert.equal(pad.hasInk(), true);
  pad.restoreSnapshot(blankSnapshot, 120, 90);
  assert.equal(pad.hasInk(), false);

  pad.destroy();
});

test("blueprintCatalog persists remembered structures/NPCs, handles Favorites/Search/Delete, dynamic categories, 'Other' fallback, and reuses existing icons", () => {
  const backing = new Map();
  const mockStorage = {
    getItem: (k) => backing.get(k) ?? null,
    setItem: (k, v) => {
      backing.set(k, v);
    },
    removeItem: (k) => {
      backing.delete(k);
    },
  };

  // Category normalization & "Other" fallback
  assert.equal(normalizeCatalogCategory("workshops"), "Workshops");
  assert.equal(normalizeCatalogCategory("town folk"), "Town Folk");
  assert.equal(normalizeCatalogCategory("npcs"), "NPCs");
  assert.equal(normalizeCatalogCategory("Workshops", ["Workshops"]), "Workshops");
  assert.equal(normalizeCatalogCategory("WORKSHOPS", ["Workshops"]), "Workshops");
  assert.equal(normalizeCatalogCategory(""), FALLBACK_CATALOG_CATEGORY);
  assert.equal(normalizeCatalogCategory("misc"), FALLBACK_CATALOG_CATEGORY);
  assert.equal(normalizeCatalogCategory(undefined), FALLBACK_CATALOG_CATEGORY);

  const store = createBlueprintCatalogStore({
    storageKey: "test.catalog.v1",
    storage: mockStorage,
  });

  const tavernSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M10 90 L50 20 L90 90 Z" fill="#855"/></svg>';
  const treeSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="40" r="24" fill="#474"/></svg>';
  const jokerSvg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="30" r="14" fill="#333"/></svg>';

  const tavern = store.remember({
    kind: "structure",
    role: "structure",
    label: "Tavern",
    subject: "tavern",
    scaleLevel: "town",
    tier: 1,
    rawSvg: tavernSvg,
    cacheKey: "k-tavern",
    aspectRatio: 1,
    regionAreaRatio: 0.08,
    cost: { ink: 14, coins: 18, supplies: 6 },
    housingSlots: 3,
    housingCost: 0,
    visitYield: { ink: 2, coins: 10, supplies: 0 },
    sizeCategory: "medium",
    creationCategory: "structure",
    concealsInside: true,
    canWork: true,
    grantsWorkYield: true,
    summary: "Cozy town inn granting +3 housing.",
    catalogCategory: "Housing",
    categorySource: "gemini",
  });

  const tree = store.remember({
    kind: "structure",
    role: "structure",
    label: "Lantern Tree",
    subject: "giant magical tree with hanging lights",
    scaleLevel: "town",
    tier: 1,
    rawSvg: treeSvg,
    cacheKey: "k-tree",
    aspectRatio: 1,
    regionAreaRatio: 0.09,
    cost: { ink: 12, coins: 6, supplies: 2 },
    housingSlots: 0,
    housingCost: 0,
    visitYield: { ink: 4, coins: 0, supplies: 3 },
    sizeCategory: "large",
    creationCategory: "nature",
    concealsInside: false,
    canWork: true,
    grantsWorkYield: true,
    summary: "Ancient glowing tree.",
    // Missing Gemini category falls back cleanly to "Other"
    categorySource: "fallback",
  });

  const joker = store.remember({
    kind: "npc",
    role: "npc",
    label: "Pip",
    subject: "medieval jester",
    npcRole: "town joker",
    scaleLevel: "town",
    tier: 1,
    rawSvg: jokerSvg,
    cacheKey: "k-joker",
    aspectRatio: 1,
    regionAreaRatio: 0.025,
    cost: { ink: 6, coins: 8, supplies: 0 },
    housingSlots: 0,
    housingCost: 1,
    concealsInside: false,
    canWork: false,
    grantsWorkYield: false,
    summary: "Playful town jester.",
    catalogCategory: "Entertainers",
    categorySource: "gemini",
  });

  assert.equal(tree.catalogCategory, "Other");
  assert.equal(tavern.catalogCategory, "Housing");
  assert.equal(joker.catalogCategory, "Entertainers");

  // Favorites category is hidden when its count is 0
  const summariesBeforeFav = buildCategorySummaries(store.getAll());
  assert.equal(
    summariesBeforeFav.some((s) => s.id === CATALOG_FAVORITES_FILTER),
    false,
  );

  // Star into Favorites & verify reload persistence and Favorites category appearing
  store.toggleFavorite(tavern.id);
  assert.equal(store.getById(tavern.id)?.favorite, true);

  const reloaded = createBlueprintCatalogStore({
    storageKey: "test.catalog.v1",
    storage: mockStorage,
  });
  assert.equal(reloaded.getAll().length, 3);
  assert.equal(reloaded.getById(tavern.id)?.favorite, true);
  assert.equal(reloaded.getById(tavern.id)?.rawSvg, tavernSvg);

  // Separate Building vs NPC catalogs never mix entries or dynamic categories
  const buildingOnly = reloaded.getByKind("structure");
  const npcOnly = reloaded.getByKind("npc");
  assert.equal(buildingOnly.length, 2);
  assert.equal(npcOnly.length, 1);
  assert.deepEqual(reloaded.getDynamicCategories("structure"), ["Housing"]);
  assert.deepEqual(reloaded.getDynamicCategories("npc"), ["Entertainers"]);

  const buildingSummaries = buildCategorySummaries(buildingOnly);
  const npcSummaries = buildCategorySummaries(npcOnly);
  assert.equal(buildingSummaries[0]?.fallbackIconId, "res-ink");
  assert.equal(buildingSummaries.some((s) => s.id === "Entertainers"), false);
  assert.equal(npcSummaries[0]?.fallbackIconId, "tool-npc");
  assert.equal(npcSummaries.some((s) => s.id === "Housing"), false);
  assert.equal(
    filterBlueprints(reloaded.getAll(), { kind: "structure" }).every((e) => e.kind === "structure"),
    true,
  );
  assert.equal(
    filterBlueprints(reloaded.getAll(), { kind: "npc" }).map((e) => e.id)[0],
    joker.id,
  );

  // NPC sketch ink prompts include reference-sketch phrasing cleanly
  const sketchedNpcPrompt = buildInkPrompt({
    subject: "cloaked lantern keeper",
    scale: "town",
    tier: 1,
    kind: "npc",
    hasReferenceImage: true,
  });
  assert.equal(sketchedNpcPrompt.kind, "npc");
  assert.match(sketchedNpcPrompt.prompt, /matching this reference sketch/i);
  assert.match(sketchedNpcPrompt.prompt, /cloaked lantern keeper/i);

  // Category summaries reuse first remembered item's SVG and place "Other" last
  const summaries = buildCategorySummaries(reloaded.getAll());
  assert.equal(summaries[0]?.id, CATALOG_ALL_FILTER);
  assert.equal(summaries[1]?.id, CATALOG_FAVORITES_FILTER);
  assert.equal(summaries[1]?.count, 1);
  assert.equal(summaries[summaries.length - 1]?.id, "Other");
  const housingSummary = summaries.find((s) => s.id === "Housing");
  assert.equal(housingSummary?.iconPreviewSvg, tavernSvg);
  assert.equal(pickExistingIconForCategory("Housing"), "res-housing");
  assert.equal(pickExistingIconForCategory("Entertainers"), "tool-npc");
  assert.equal(pickExistingIconForCategory("Other"), "res-ink");

  // Filter by Favorites, category, and Search query
  assert.equal(
    filterBlueprints(reloaded.getAll(), { category: CATALOG_FAVORITES_FILTER }).length,
    1,
  );
  assert.equal(
    filterBlueprints(reloaded.getAll(), { category: "Other" }).map((e) => e.id)[0],
    tree.id,
  );
  assert.equal(
    filterBlueprints(reloaded.getAll(), { query: "playful" }).map((e) => e.id)[0],
    joker.id,
  );
  assert.equal(
    filterBlueprints(reloaded.getAll(), { query: "enclosed tavern" }).map((e) => e.id)[0],
    tavern.id,
  );

  // Async category update from "Other" -> "Nature" persists cleanly
  reloaded.updateCategory(tree.id, "Nature", "gemini");
  assert.equal(reloaded.getById(tree.id)?.catalogCategory, "Nature");

  // Delete removes item from memory and storage
  assert.equal(reloaded.remove(joker.id), true);
  assert.equal(reloaded.getAll().length, 2);
  const afterDeleteReload = createBlueprintCatalogStore({
    storageKey: "test.catalog.v1",
    storage: mockStorage,
  });
  assert.equal(afterDeleteReload.getAll().length, 2);
  assert.equal(afterDeleteReload.getById(joker.id), undefined);
});

test("buildInkPrompt enforces strict 2D front perspective and full bottom-to-toe NPC framing", () => {
  const keep = buildInkPrompt({ subject: "royal keep", scale: "town", tier: 1 });
  assert.match(keep.prompt, /strictly flat 2D orthographic front-facing elevation view/i);
  assert.match(keep.prompt, /zero 3D angle/i);
  assert.match(keep.prompt, /no isometric tilt/i);
  assert.match(keep.prompt, /no distant foreshortening/i);

  const tree = buildInkPrompt({ subject: "giant ancient oak", scale: "town", category: "nature" });
  assert.match(tree.prompt, /strictly flat 2D orthographic front-facing elevation view/i);
  assert.match(tree.prompt, /no diagonal perspective/i);

  const npc = buildInkPrompt({ subject: "medieval king with crown", scale: "town", kind: "npc" });
  assert.equal(npc.kind, "npc");
  assert.match(npc.prompt, /full-body standing character/i);
  assert.match(npc.prompt, /from boots and feet at the bottom to head at the top/i);
  assert.match(npc.prompt, /not waist-up/i);
  assert.match(npc.prompt, /strictly flat 2D straight-on front-facing view/i);
  assert.match(npc.prompt, /zero 3D angle/i);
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



