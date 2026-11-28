export interface ParchmentOptions {
  seed?: number;
}

const DEFAULT_SEED = 1482917;

/** Deterministic Mulberry32 PRNG so resizing preserves the same sheet details. */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2d(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2d(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);

  const a = hash2d(ix, iy, seed);
  const b = hash2d(ix + 1, iy, seed);
  const c = hash2d(ix, iy + 1, seed);
  const d = hash2d(ix + 1, iy + 1, seed);

  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;
  return top + (bottom - top) * fy;
}

function fbm(x: number, y: number, seed: number): number {
  let value = 0;
  let amplitude = 0.54;
  let frequency = 1;
  let norm = 0;

  for (let octave = 0; octave < 4; octave++) {
    value += amplitude * valueNoise2d(x * frequency, y * frequency, seed + octave * 97);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.05;
  }

  return value / norm;
}

function drawVellumBase(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const baseLinear = ctx.createLinearGradient(0, 0, width * 0.25, height);
  baseLinear.addColorStop(0, "#e6d8b9");
  baseLinear.addColorStop(0.5, "#eadec2");
  baseLinear.addColorStop(1, "#dcc9a1");
  ctx.fillStyle = baseLinear;
  ctx.fillRect(0, 0, width, height);

  const maxDim = Math.max(width, height);
  const centerGlow = ctx.createRadialGradient(
    width * 0.5,
    height * 0.47,
    maxDim * 0.04,
    width * 0.5,
    height * 0.5,
    maxDim * 0.72,
  );
  centerGlow.addColorStop(0, "rgba(249, 242, 224, 0.56)");
  centerGlow.addColorStop(0.52, "rgba(236, 222, 190, 0.16)");
  centerGlow.addColorStop(0.84, "rgba(181, 148, 100, 0.26)");
  centerGlow.addColorStop(1, "rgba(136, 99, 55, 0.44)");

  ctx.fillStyle = centerGlow;
  ctx.fillRect(0, 0, width, height);
}

function drawMottledAging(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number,
): void {
  const mapW = 220;
  const mapH = Math.max(120, Math.round((height / Math.max(width, 1)) * mapW));

  const offscreen = document.createElement("canvas");
  offscreen.width = mapW;
  offscreen.height = mapH;
  const octx = offscreen.getContext("2d");
  if (!octx) {
    return;
  }

  const image = octx.createImageData(mapW, mapH);
  const data = image.data;

  for (let y = 0; y < mapH; y++) {
    const ny = y / mapH;
    const edgeY = Math.abs(ny - 0.5) * 2;
    for (let x = 0; x < mapW; x++) {
      const nx = x / mapW;
      const edgeX = Math.abs(nx - 0.5) * 2;
      const edgeBias = Math.min(1, Math.hypot(edgeX, edgeY) * 0.78);

      const n = fbm(nx * 5.2, ny * 5.2, seed + 19);
      const fine = fbm(nx * 14.5, ny * 14.5, seed + 211);
      const combined = n * 0.72 + fine * 0.28;

      const idx = (y * mapW + x) * 4;
      if (combined < 0.49) {
        const darkness = (0.49 - combined) * (0.55 + edgeBias * 0.9);
        data[idx] = 128;
        data[idx + 1] = 92;
        data[idx + 2] = 52;
        data[idx + 3] = Math.min(58, Math.round(darkness * 140));
      } else {
        const lightness = (combined - 0.49) * (0.95 - edgeBias * 0.45);
        data[idx] = 252;
        data[idx + 1] = 245;
        data[idx + 2] = 228;
        data[idx + 3] = Math.min(34, Math.round(lightness * 85));
      }
    }
  }

  octx.putImageData(image, 0, 0);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(offscreen, 0, 0, width, height);
  ctx.restore();
}

function drawPaperGrain(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  seed: number,
): void {
  const tileSize = 256;
  const tile = document.createElement("canvas");
  tile.width = tileSize;
  tile.height = tileSize;
  const tctx = tile.getContext("2d");
  if (!tctx) {
    return;
  }

  const rng = createRng(seed + 409);
  const img = tctx.createImageData(tileSize, tileSize);
  const data = img.data;

  for (let i = 0; i < data.length; i += 4) {
    const v = rng();
    if (v < 0.48) {
      data[i] = 104;
      data[i + 1] = 74;
      data[i + 2] = 42;
      data[i + 3] = Math.round((0.48 - v) * 28);
    } else if (v > 0.62) {
      data[i] = 255;
      data[i + 1] = 249;
      data[i + 2] = 235;
      data[i + 3] = Math.round((v - 0.62) * 24);
    }
  }
  tctx.putImageData(img, 0, 0);

  // Subtle laid-paper cotton fibers
  tctx.lineWidth = 0.7;
  for (let i = 0; i < 110; i++) {
    const x = rng() * tileSize;
    const y = rng() * tileSize;
    const len = 4 + rng() * 14;
    const angle = (rng() < 0.7 ? 0 : Math.PI * 0.5) + (rng() - 0.5) * 0.45;
    const dark = rng() < 0.65;

    tctx.strokeStyle = dark
      ? `rgba(116, 86, 52, ${(0.03 + rng() * 0.04).toFixed(3)})`
      : `rgba(255, 249, 234, ${(0.04 + rng() * 0.04).toFixed(3)})`;
    tctx.beginPath();
    tctx.moveTo(x, y);
    tctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    tctx.stroke();
  }

  const pattern = ctx.createPattern(tile, "repeat");
  if (!pattern) {
    return;
  }

  ctx.save();
  ctx.fillStyle = pattern;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

function drawOrganicBlotPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rng: () => number,
  irregularity = 0.24,
): void {
  const steps = 42;
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const p3 = rng() * Math.PI * 2;

  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const wobble =
      1 +
      irregularity * 0.52 * Math.sin(theta * 3 + p1) +
      irregularity * 0.3 * Math.cos(theta * 5 + p2) +
      irregularity * 0.18 * Math.sin(theta * 7 + p3);
    const x = cx + Math.cos(theta) * rx * wobble;
    const y = cy + Math.sin(theta) * ry * wobble;
    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
}

function drawTeaStainsAndDirt(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  rng: () => number,
): void {
  const minDim = Math.min(width, height);

  // Peripheral tea/water rings keep the center clear as an open map sheet
  const stainAnchors: ReadonlyArray<{ x: number; y: number; r: number; alpha: number }> = [
    { x: 0.12, y: 0.17, r: 0.125, alpha: 0.085 },
    { x: 0.87, y: 0.82, r: 0.145, alpha: 0.095 },
    { x: 0.84, y: 0.19, r: 0.095, alpha: 0.075 },
    { x: 0.16, y: 0.84, r: 0.11, alpha: 0.08 },
    { x: 0.07, y: 0.53, r: 0.085, alpha: 0.065 },
    { x: 0.93, y: 0.48, r: 0.09, alpha: 0.068 },
  ];

  for (const anchor of stainAnchors) {
    const cx = (anchor.x + (rng() - 0.5) * 0.05) * width;
    const cy = (anchor.y + (rng() - 0.5) * 0.05) * height;
    const rx = anchor.r * minDim * (0.88 + rng() * 0.28);
    const ry = rx * (0.76 + rng() * 0.36);

    ctx.save();
    drawOrganicBlotPath(ctx, cx, cy, rx, ry, rng, 0.22);

    const wash = ctx.createRadialGradient(
      cx - rx * 0.12,
      cy - ry * 0.12,
      rx * 0.1,
      cx,
      cy,
      Math.max(rx, ry) * 1.25,
    );
    wash.addColorStop(0, `rgba(148, 104, 52, ${(anchor.alpha * 0.45).toFixed(3)})`);
    wash.addColorStop(0.74, `rgba(130, 88, 42, ${(anchor.alpha * 0.8).toFixed(3)})`);
    wash.addColorStop(1, `rgba(104, 67, 30, ${(anchor.alpha * 1.15).toFixed(3)})`);
    ctx.fillStyle = wash;
    ctx.fill();

    // Dried water-ring rim
    ctx.lineWidth = Math.max(1, minDim * 0.0022);
    ctx.strokeStyle = `rgba(102, 65, 29, ${(anchor.alpha * 1.15).toFixed(3)})`;
    ctx.stroke();
    ctx.restore();
  }

  // Soft peripheral dirt and handling smudges
  for (let i = 0; i < 14; i++) {
    const edgeSide = i % 4;
    let x = rng() * width;
    let y = rng() * height;
    if (edgeSide === 0) y = rng() * height * 0.2;
    else if (edgeSide === 1) y = height * (0.8 + rng() * 0.2);
    else if (edgeSide === 2) x = rng() * width * 0.18;
    else x = width * (0.82 + rng() * 0.18);

    const radius = minDim * (0.045 + rng() * 0.09);
    const alpha = 0.03 + rng() * 0.045;
    const dirt = ctx.createRadialGradient(x, y, radius * 0.05, x, y, radius);
    dirt.addColorStop(0, `rgba(88, 60, 32, ${alpha.toFixed(3)})`);
    dirt.addColorStop(0.55, `rgba(108, 76, 42, ${(alpha * 0.45).toFixed(3)})`);
    dirt.addColorStop(1, "rgba(108, 76, 42, 0)");

    ctx.fillStyle = dirt;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCreaseLine(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  rng: () => number,
  strength: number,
): void {
  const segments = 26;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) {
    return;
  }

  const nx = -dy / len;
  const ny = dx / len;
  const points: Array<{ x: number; y: number }> = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const jitter = i === 0 || i === segments ? 0 : (rng() - 0.5) * 2.2;
    points.push({
      x: x1 + dx * t + nx * jitter,
      y: y1 + dy * t + ny * jitter,
    });
  }

  const traceOffset = (offset: number): void => {
    const first = points[0];
    if (!first) {
      return;
    }
    ctx.beginPath();
    ctx.moveTo(first.x + nx * offset, first.y + ny * offset);
    for (let i = 1; i < points.length; i++) {
      const pt = points[i];
      if (pt) {
        ctx.lineTo(pt.x + nx * offset, pt.y + ny * offset);
      }
    }
  };

  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Soft fold-wear shadow band
  traceOffset(0);
  ctx.lineWidth = 9;
  ctx.strokeStyle = `rgba(108, 76, 40, ${(0.032 * strength).toFixed(3)})`;
  ctx.stroke();

  // Sharp recessed fold line
  traceOffset(-0.6);
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = `rgba(68, 44, 20, ${(0.145 * strength).toFixed(3)})`;
  ctx.stroke();

  // Subtle light-catching highlight along the ridge
  traceOffset(1.0);
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = `rgba(255, 249, 232, ${(0.24 * strength).toFixed(3)})`;
  ctx.stroke();

  ctx.restore();
}

function drawFoldCreases(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  rng: () => number,
): void {
  const vFold1 = width * (0.333 + (rng() - 0.5) * 0.012);
  const vFold2 = width * (0.667 + (rng() - 0.5) * 0.012);
  const hFold = height * (0.504 + (rng() - 0.5) * 0.014);

  // Subtle tri-fold vertical creases and one center horizontal crease
  drawCreaseLine(ctx, vFold1, 0, vFold1 + (rng() - 0.5) * 6, height, rng, 0.92);
  drawCreaseLine(ctx, vFold2, 0, vFold2 + (rng() - 0.5) * 6, height, rng, 0.85);
  drawCreaseLine(ctx, 0, hFold, width, hFold + (rng() - 0.5) * 5, rng, 0.96);

  // Slight dog-ear corner creases
  drawCreaseLine(ctx, 0, height * 0.13, width * 0.085, 0, rng, 0.55);
  drawCreaseLine(ctx, width * 0.91, height, width, height * 0.86, rng, 0.52);

  // Soft wear spots at primary fold intersections
  const intersections = [
    { x: vFold1, y: hFold },
    { x: vFold2, y: hFold },
  ];
  for (const pt of intersections) {
    const r = Math.min(width, height) * 0.028;
    const pinch = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, r);
    pinch.addColorStop(0, "rgba(86, 56, 26, 0.11)");
    pinch.addColorStop(0.55, "rgba(104, 72, 38, 0.045)");
    pinch.addColorStop(1, "rgba(104, 72, 38, 0)");
    ctx.fillStyle = pinch;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawInkSmudgesAndFoxing(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  rng: () => number,
): void {
  const minDim = Math.min(width, height);

  // Scattered iron-oxide foxing flecks, biased toward the outer margins
  const fleckCount = 170;
  for (let i = 0; i < fleckCount; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const nx = (x / width - 0.5) * 2;
    const ny = (y / height - 0.5) * 2;
    const dist = Math.hypot(nx, ny);

    // Keep the inner map sheet clean and calm
    if (dist < 0.55 && rng() < 0.72) {
      continue;
    }

    const r = 0.6 + Math.pow(rng(), 2.3) * 3.1;
    const alpha = 0.045 + rng() * 0.11 * Math.min(1, dist + 0.25);
    ctx.fillStyle = `rgba(98, 63, 30, ${alpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Peripheral sepia ink smudges & tiny accidental nib flecks
  const inkSpots: ReadonlyArray<{ x: number; y: number; scale: number }> = [
    { x: 0.085, y: 0.76, scale: 1 },
    { x: 0.915, y: 0.27, scale: 0.85 },
    { x: 0.22, y: 0.08, scale: 0.7 },
  ];

  for (const spot of inkSpots) {
    const cx = spot.x * width;
    const cy = spot.y * height;
    const baseR = minDim * 0.011 * spot.scale;

    // Diluted thumb/ink smudge
    ctx.save();
    drawOrganicBlotPath(ctx, cx, cy, baseR * 1.9, baseR * 1.15, rng, 0.34);
    const smear = ctx.createRadialGradient(cx, cy, baseR * 0.1, cx, cy, baseR * 2.1);
    smear.addColorStop(0, "rgba(44, 30, 18, 0.13)");
    smear.addColorStop(0.55, "rgba(56, 38, 22, 0.06)");
    smear.addColorStop(1, "rgba(56, 38, 22, 0)");
    ctx.fillStyle = smear;
    ctx.fill();
    ctx.restore();

    // Small nib droplets around the smudge
    const droplets = 4 + Math.floor(rng() * 5);
    for (let d = 0; d < droplets; d++) {
      const angle = rng() * Math.PI * 2;
      const dist = baseR * (0.6 + rng() * 3.2);
      const dr = 0.7 + rng() * 2.1 * spot.scale;
      ctx.fillStyle = `rgba(42, 27, 15, ${(0.12 + rng() * 0.18).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(angle) * dist, cy + Math.sin(angle) * dist, dr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawEdgeVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  rng: () => number,
): void {
  const maxDim = Math.max(width, height);

  // Soft radial edge darkening
  const radial = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.3,
    width * 0.5,
    height * 0.5,
    maxDim * 0.74,
  );
  radial.addColorStop(0, "rgba(62, 38, 16, 0)");
  radial.addColorStop(0.68, "rgba(74, 46, 20, 0.06)");
  radial.addColorStop(0.88, "rgba(58, 34, 14, 0.2)");
  radial.addColorStop(1, "rgba(42, 23, 9, 0.38)");
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);

  // Subtle perimeter burn along all four edges
  const edgeDepth = Math.max(36, Math.min(width, height) * 0.075);

  const top = ctx.createLinearGradient(0, 0, 0, edgeDepth);
  top.addColorStop(0, "rgba(54, 32, 14, 0.25)");
  top.addColorStop(1, "rgba(54, 32, 14, 0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, width, edgeDepth);

  const bottom = ctx.createLinearGradient(0, height, 0, height - edgeDepth);
  bottom.addColorStop(0, "rgba(54, 32, 14, 0.28)");
  bottom.addColorStop(1, "rgba(54, 32, 14, 0)");
  ctx.fillStyle = bottom;
  ctx.fillRect(0, height - edgeDepth, width, edgeDepth);

  const left = ctx.createLinearGradient(0, 0, edgeDepth, 0);
  left.addColorStop(0, "rgba(54, 32, 14, 0.24)");
  left.addColorStop(1, "rgba(54, 32, 14, 0)");
  ctx.fillStyle = left;
  ctx.fillRect(0, 0, edgeDepth, height);

  const right = ctx.createLinearGradient(width, 0, width - edgeDepth, 0);
  right.addColorStop(0, "rgba(54, 32, 14, 0.26)");
  right.addColorStop(1, "rgba(54, 32, 14, 0)");
  ctx.fillStyle = right;
  ctx.fillRect(width - edgeDepth, 0, edgeDepth, height);

  // Faint uneven age-burn blotches right along the border rim
  for (let i = 0; i < 20; i++) {
    const perimeter = i % 4;
    let x = 0;
    let y = 0;
    if (perimeter === 0) {
      x = rng() * width;
      y = 0;
    } else if (perimeter === 1) {
      x = rng() * width;
      y = height;
    } else if (perimeter === 2) {
      x = 0;
      y = rng() * height;
    } else {
      x = width;
      y = rng() * height;
    }

    const r = edgeDepth * (0.7 + rng() * 1.15);
    const scorch = ctx.createRadialGradient(x, y, 0, x, y, r);
    scorch.addColorStop(0, "rgba(62, 37, 15, 0.14)");
    scorch.addColorStop(1, "rgba(62, 37, 15, 0)");
    ctx.fillStyle = scorch;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function renderParchment(
  canvas: HTMLCanvasElement,
  viewportWidth: number,
  viewportHeight: number,
  options: ParchmentOptions = {},
): void {
  const width = Math.max(1, Math.floor(viewportWidth));
  const height = Math.max(1, Math.floor(viewportHeight));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const seed = options.seed ?? DEFAULT_SEED;
  const rng = createRng(seed);

  ctx.save();
  ctx.scale(dpr, dpr);

  drawVellumBase(ctx, width, height);
  drawMottledAging(ctx, width, height, seed);
  drawPaperGrain(ctx, width, height, seed);
  drawTeaStainsAndDirt(ctx, width, height, rng);
  drawFoldCreases(ctx, width, height, rng);
  drawInkSmudgesAndFoxing(ctx, width, height, rng);
  drawEdgeVignette(ctx, width, height, rng);

  ctx.restore();
}
