export interface ParchmentOptions {
  seed?: number;
}

export interface ParchmentCameraTransform {
  tx: number;
  ty: number;
  zoom: number;
}

const DEFAULT_SEED = 1482917;
/** Exact multiple of the 256px paper-grain tile (4 x 256) for 100% seamless native detail. */
const SEAMLESS_TILE_SIZE = 1024;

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

function wrapInt(value: number, period: number): number {
  const m = value % period;
  return m < 0 ? m + period : m;
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2dPeriodic(
  x: number,
  y: number,
  periodX: number,
  periodY: number,
  seed: number,
): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smoothstep(x - ix);
  const fy = smoothstep(y - iy);

  const x0 = wrapInt(ix, periodX);
  const x1 = wrapInt(ix + 1, periodX);
  const y0 = wrapInt(iy, periodY);
  const y1 = wrapInt(iy + 1, periodY);

  const a = hash2d(x0, y0, seed);
  const b = hash2d(x1, y0, seed);
  const c = hash2d(x0, y1, seed);
  const d = hash2d(x1, y1, seed);

  const top = a + (b - a) * fx;
  const bottom = c + (d - c) * fx;
  return top + (bottom - top) * fy;
}

function fbmPeriodic(
  u: number,
  v: number,
  baseFreq: number,
  seed: number,
): number {
  let value = 0;
  let amplitude = 0.54;
  let freq = Math.max(1, Math.round(baseFreq));
  let norm = 0;

  for (let octave = 0; octave < 4; octave++) {
    value += amplitude * valueNoise2dPeriodic(u * freq, v * freq, freq, freq, seed + octave * 97);
    norm += amplitude;
    amplitude *= 0.5;
    freq *= 2;
  }

  return value / norm;
}

function drawSeamlessVellumBase(ctx: CanvasRenderingContext2D, size: number): void {
  // Warm antique vellum base kept seamless across tile edges, with gentle periodic tonal warmth.
  ctx.fillStyle = "#e6d8b9";
  ctx.fillRect(0, 0, size, size);

  const warmSpots: ReadonlyArray<{ u: number; v: number; r: number; color: string }> = [
    { u: 0.28, v: 0.32, r: 0.44, color: "rgba(249, 242, 224, 0.36)" },
    { u: 0.76, v: 0.72, r: 0.42, color: "rgba(247, 239, 218, 0.30)" },
    { u: 0.78, v: 0.24, r: 0.38, color: "rgba(181, 148, 100, 0.16)" },
    { u: 0.22, v: 0.78, r: 0.36, color: "rgba(176, 142, 94, 0.14)" },
  ];

  for (const spot of warmSpots) {
    const baseX = spot.u * size;
    const baseY = spot.v * size;
    const radius = spot.r * size;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const cx = baseX + ox;
        const cy = baseY + oy;
        if (
          cx + radius < 0 ||
          cx - radius > size ||
          cy + radius < 0 ||
          cy - radius > size
        ) {
          continue;
        }
        const grad = ctx.createRadialGradient(cx, cy, radius * 0.05, cx, cy, radius);
        grad.addColorStop(0, spot.color);
        grad.addColorStop(1, "rgba(230, 216, 185, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, size, size);
      }
    }
  }
}

function drawSeamlessMottledAging(
  ctx: CanvasRenderingContext2D,
  size: number,
  seed: number,
): void {
  const mapSize = 256;
  const offscreen = document.createElement("canvas");
  offscreen.width = mapSize;
  offscreen.height = mapSize;
  const octx = offscreen.getContext("2d");
  if (!octx) {
    return;
  }

  const image = octx.createImageData(mapSize, mapSize);
  const data = image.data;

  for (let y = 0; y < mapSize; y++) {
    const v = y / mapSize;
    for (let x = 0; x < mapSize; x++) {
      const u = x / mapSize;
      const n = fbmPeriodic(u, v, 5, seed + 19);
      const fine = fbmPeriodic(u, v, 14, seed + 211);
      const combined = n * 0.72 + fine * 0.28;

      const idx = (y * mapSize + x) * 4;
      if (combined < 0.49) {
        const darkness = (0.49 - combined) * 0.92;
        data[idx] = 128;
        data[idx + 1] = 92;
        data[idx + 2] = 52;
        data[idx + 3] = Math.min(54, Math.round(darkness * 145));
      } else {
        const lightness = (combined - 0.49) * 0.88;
        data[idx] = 252;
        data[idx + 1] = 245;
        data[idx + 2] = 228;
        data[idx + 3] = Math.min(34, Math.round(lightness * 90));
      }
    }
  }

  octx.putImageData(image, 0, 0);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(offscreen, 0, 0, size, size);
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

  // Subtle laid-paper cotton fibers (wrapped modulo tileSize for 100% seamless tiling)
  tctx.lineWidth = 0.7;
  for (let i = 0; i < 110; i++) {
    const x = rng() * tileSize;
    const y = rng() * tileSize;
    const len = 4 + rng() * 14;
    const angle = (rng() < 0.7 ? 0 : Math.PI * 0.5) + (rng() - 0.5) * 0.45;
    const dx = Math.cos(angle) * len;
    const dy = Math.sin(angle) * len;
    const dark = rng() < 0.65;

    tctx.strokeStyle = dark
      ? `rgba(116, 86, 52, ${(0.03 + rng() * 0.04).toFixed(3)})`
      : `rgba(255, 249, 234, ${(0.04 + rng() * 0.04).toFixed(3)})`;
    for (const ox of [-tileSize, 0, tileSize]) {
      for (const oy of [-tileSize, 0, tileSize]) {
        const x0 = x + ox;
        const y0 = y + oy;
        const x1 = x0 + dx;
        const y1 = y0 + dy;
        if (
          Math.max(x0, x1) < 0 ||
          Math.min(x0, x1) > tileSize ||
          Math.max(y0, y1) < 0 ||
          Math.min(y0, y1) > tileSize
        ) {
          continue;
        }
        tctx.beginPath();
        tctx.moveTo(x0, y0);
        tctx.lineTo(x1, y1);
        tctx.stroke();
      }
    }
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
  p1: number,
  p2: number,
  p3: number,
  irregularity = 0.24,
): void {
  const steps = 42;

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

function drawSeamlessTeaStainsAndDirt(
  ctx: CanvasRenderingContext2D,
  size: number,
  rng: () => number,
): void {
  // Organic tea/water rings wrapped periodically across tile boundaries.
  const stainAnchors: ReadonlyArray<{ x: number; y: number; r: number; alpha: number }> = [
    { x: 0.14, y: 0.18, r: 0.105, alpha: 0.082 },
    { x: 0.86, y: 0.81, r: 0.12, alpha: 0.088 },
    { x: 0.82, y: 0.21, r: 0.085, alpha: 0.072 },
    { x: 0.18, y: 0.83, r: 0.095, alpha: 0.076 },
    { x: 0.52, y: 0.09, r: 0.075, alpha: 0.062 },
    { x: 0.94, y: 0.51, r: 0.08, alpha: 0.064 },
  ];

  for (const anchor of stainAnchors) {
    const baseCx = (anchor.x + (rng() - 0.5) * 0.05) * size;
    const baseCy = (anchor.y + (rng() - 0.5) * 0.05) * size;
    const rx = anchor.r * size * (0.88 + rng() * 0.26);
    const ry = rx * (0.76 + rng() * 0.34);
    const p1 = rng() * Math.PI * 2;
    const p2 = rng() * Math.PI * 2;
    const p3 = rng() * Math.PI * 2;
    const maxR = Math.max(rx, ry) * 1.35;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const cx = baseCx + ox;
        const cy = baseCy + oy;
        if (cx + maxR < 0 || cx - maxR > size || cy + maxR < 0 || cy - maxR > size) {
          continue;
        }
        ctx.save();
        drawOrganicBlotPath(ctx, cx, cy, rx, ry, p1, p2, p3, 0.22);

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

        ctx.lineWidth = Math.max(1, size * 0.002);
        ctx.strokeStyle = `rgba(102, 65, 29, ${(anchor.alpha * 1.15).toFixed(3)})`;
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  // Soft dirt and handling smudges wrapped seamlessly across tile edges
  for (let i = 0; i < 16; i++) {
    const baseX = rng() * size;
    const baseY = rng() * size;
    const radius = size * (0.04 + rng() * 0.075);
    const alpha = 0.026 + rng() * 0.04;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const x = baseX + ox;
        const y = baseY + oy;
        if (x + radius < 0 || x - radius > size || y + radius < 0 || y - radius > size) {
          continue;
        }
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
  }
}

function drawPeriodicCreaseLine(
  ctx: CanvasRenderingContext2D,
  vertical: boolean,
  coord: number,
  size: number,
  rng: () => number,
  strength: number,
): void {
  const segments = 32;
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const points: Array<{ x: number; y: number }> = [];

  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    // Periodic wobble guarantees identical position & slope at t=0 and t=1 across tile borders.
    const wobble =
      Math.sin(t * Math.PI * 2 + p1) * 1.45 +
      Math.cos(t * Math.PI * 4 + p2) * 0.7;
    if (vertical) {
      points.push({ x: coord + wobble, y: t * size });
    } else {
      points.push({ x: t * size, y: coord + wobble });
    }
  }

  const nx = vertical ? 1 : 0;
  const ny = vertical ? 0 : 1;

  const traceOffset = (offset: number): void => {
    const first = points[0];
    if (!first) return;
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

  traceOffset(0);
  ctx.lineWidth = 8.5;
  ctx.strokeStyle = `rgba(108, 76, 40, ${(0.03 * strength).toFixed(3)})`;
  ctx.stroke();

  traceOffset(-0.6);
  ctx.lineWidth = 1.15;
  ctx.strokeStyle = `rgba(68, 44, 20, ${(0.135 * strength).toFixed(3)})`;
  ctx.stroke();

  traceOffset(1.0);
  ctx.lineWidth = 1.05;
  ctx.strokeStyle = `rgba(255, 249, 232, ${(0.22 * strength).toFixed(3)})`;
  ctx.stroke();

  ctx.restore();
}

function drawSeamlessFoldCreases(
  ctx: CanvasRenderingContext2D,
  size: number,
  rng: () => number,
): void {
  const vFold1 = size * (0.333 + (rng() - 0.5) * 0.01);
  const vFold2 = size * (0.667 + (rng() - 0.5) * 0.01);
  const hFold = size * (0.504 + (rng() - 0.5) * 0.01);

  drawPeriodicCreaseLine(ctx, true, vFold1, size, rng, 0.88);
  drawPeriodicCreaseLine(ctx, true, vFold2, size, rng, 0.8);
  drawPeriodicCreaseLine(ctx, false, hFold, size, rng, 0.92);

  for (const pt of [
    { x: vFold1, y: hFold },
    { x: vFold2, y: hFold },
  ]) {
    const r = size * 0.026;
    const pinch = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, r);
    pinch.addColorStop(0, "rgba(86, 56, 26, 0.105)");
    pinch.addColorStop(0.55, "rgba(104, 72, 38, 0.042)");
    pinch.addColorStop(1, "rgba(104, 72, 38, 0)");
    ctx.fillStyle = pinch;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSeamlessInkSmudgesAndFoxing(
  ctx: CanvasRenderingContext2D,
  size: number,
  rng: () => number,
): void {
  // Iron-oxide foxing flecks distributed organically and wrapped across tile borders
  const fleckCount = 190;
  for (let i = 0; i < fleckCount; i++) {
    const baseX = rng() * size;
    const baseY = rng() * size;
    const r = 0.6 + Math.pow(rng(), 2.3) * 2.8;
    const alpha = 0.04 + rng() * 0.1;
    ctx.fillStyle = `rgba(98, 63, 30, ${alpha.toFixed(3)})`;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const x = baseX + ox;
        const y = baseY + oy;
        if (x + r < 0 || x - r > size || y + r < 0 || y - r > size) {
          continue;
        }
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Sepia ink smudges & tiny accidental nib flecks (wrapped across tile borders)
  const inkSpots: ReadonlyArray<{ x: number; y: number; scale: number }> = [
    { x: 0.09, y: 0.76, scale: 1 },
    { x: 0.91, y: 0.27, scale: 0.85 },
    { x: 0.23, y: 0.09, scale: 0.72 },
  ];

  for (const spot of inkSpots) {
    const baseCx = spot.x * size;
    const baseCy = spot.y * size;
    const baseR = size * 0.011 * spot.scale;
    const p1 = rng() * Math.PI * 2;
    const p2 = rng() * Math.PI * 2;
    const p3 = rng() * Math.PI * 2;
    const maxR = baseR * 2.6;

    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        const cx = baseCx + ox;
        const cy = baseCy + oy;
        if (cx + maxR < 0 || cx - maxR > size || cy + maxR < 0 || cy - maxR > size) {
          continue;
        }
        ctx.save();
        drawOrganicBlotPath(ctx, cx, cy, baseR * 1.9, baseR * 1.15, p1, p2, p3, 0.34);
        const smear = ctx.createRadialGradient(cx, cy, baseR * 0.1, cx, cy, baseR * 2.1);
        smear.addColorStop(0, "rgba(44, 30, 18, 0.12)");
        smear.addColorStop(0.55, "rgba(56, 38, 22, 0.055)");
        smear.addColorStop(1, "rgba(56, 38, 22, 0)");
        ctx.fillStyle = smear;
        ctx.fill();
        ctx.restore();
      }
    }

    const droplets = 4 + Math.floor(rng() * 5);
    for (let d = 0; d < droplets; d++) {
      const angle = rng() * Math.PI * 2;
      const dist = baseR * (0.6 + rng() * 3.2);
      const dr = 0.7 + rng() * 2.0 * spot.scale;
      const dx = ((baseCx + Math.cos(angle) * dist) % size + size) % size;
      const dy = ((baseCy + Math.sin(angle) * dist) % size + size) % size;
      ctx.fillStyle = `rgba(42, 27, 15, ${(0.12 + rng() * 0.18).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, dr, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawViewportEdgeVignette(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
): void {
  const maxDim = Math.max(width, height);
  const radial = ctx.createRadialGradient(
    width * 0.5,
    height * 0.5,
    Math.min(width, height) * 0.36,
    width * 0.5,
    height * 0.5,
    maxDim * 0.78,
  );
  radial.addColorStop(0, "rgba(62, 38, 16, 0)");
  radial.addColorStop(0.72, "rgba(74, 46, 20, 0.04)");
  radial.addColorStop(0.9, "rgba(58, 34, 14, 0.14)");
  radial.addColorStop(1, "rgba(42, 23, 9, 0.28)");
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, width, height);

  const edgeDepth = Math.max(30, Math.min(width, height) * 0.065);

  const top = ctx.createLinearGradient(0, 0, 0, edgeDepth);
  top.addColorStop(0, "rgba(54, 32, 14, 0.19)");
  top.addColorStop(1, "rgba(54, 32, 14, 0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, width, edgeDepth);

  const bottom = ctx.createLinearGradient(0, height, 0, height - edgeDepth);
  bottom.addColorStop(0, "rgba(54, 32, 14, 0.22)");
  bottom.addColorStop(1, "rgba(54, 32, 14, 0)");
  ctx.fillStyle = bottom;
  ctx.fillRect(0, height - edgeDepth, width, edgeDepth);

  const left = ctx.createLinearGradient(0, 0, edgeDepth, 0);
  left.addColorStop(0, "rgba(54, 32, 14, 0.18)");
  left.addColorStop(1, "rgba(54, 32, 14, 0)");
  ctx.fillStyle = left;
  ctx.fillRect(0, 0, edgeDepth, height);

  const right = ctx.createLinearGradient(width, 0, width - edgeDepth, 0);
  right.addColorStop(0, "rgba(54, 32, 14, 0.20)");
  right.addColorStop(1, "rgba(54, 32, 14, 0)");
  ctx.fillStyle = right;
  ctx.fillRect(width - edgeDepth, 0, edgeDepth, height);
}

interface CachedVignette {
  width: number;
  height: number;
  canvas: HTMLCanvasElement;
}

let cachedVignette: CachedVignette | undefined;

function getOrCreateViewportVignette(
  width: number,
  height: number,
): HTMLCanvasElement {
  if (
    cachedVignette &&
    cachedVignette.width === width &&
    cachedVignette.height === height
  ) {
    return cachedVignette.canvas;
  }
  const off = document.createElement("canvas");
  off.width = width;
  off.height = height;
  const octx = off.getContext("2d");
  if (octx) {
    drawViewportEdgeVignette(octx, width, height);
  }
  cachedVignette = { width, height, canvas: off };
  return off;
}

interface CachedSeamlessTile {
  seed: number;
  tileDpr: number;
  tileCanvas: HTMLCanvasElement;
}

let cachedSeamlessTile: CachedSeamlessTile | undefined;
const cachedPatternByCtx = new WeakMap<
  CanvasRenderingContext2D,
  { tileCanvas: HTMLCanvasElement; pattern: CanvasPattern | null }
>();

function getOrCreateSeamlessTile(
  seed: number,
  tileDpr: number,
): CachedSeamlessTile {
  if (
    cachedSeamlessTile &&
    cachedSeamlessTile.seed === seed &&
    cachedSeamlessTile.tileDpr === tileDpr
  ) {
    return cachedSeamlessTile;
  }

  const size = SEAMLESS_TILE_SIZE;
  const tileCanvas = document.createElement("canvas");
  tileCanvas.width = Math.round(size * tileDpr);
  tileCanvas.height = Math.round(size * tileDpr);

  const tctx = tileCanvas.getContext("2d");
  if (tctx) {
    const rng = createRng(seed);
    tctx.save();
    tctx.scale(tileDpr, tileDpr);
    drawSeamlessVellumBase(tctx, size);
    drawSeamlessMottledAging(tctx, size, seed);
    drawPaperGrain(tctx, size, size, seed);
    drawSeamlessTeaStainsAndDirt(tctx, size, rng);
    drawSeamlessFoldCreases(tctx, size, rng);
    drawSeamlessInkSmudgesAndFoxing(tctx, size, rng);
    tctx.restore();
  }

  cachedSeamlessTile = { seed, tileDpr, tileCanvas };
  return cachedSeamlessTile;
}

/**
 * Renders the seamlessly tiled native-resolution weathered parchment directly
 * onto the viewport canvas locked 1:1 to `camera` (`tx, ty, zoom`).
 * Keeps original paper grain, cotton fibers, mottled aging, tea stains, and
 * fold creases razor-sharp at native scale across any pan, zoom, or scale expansion.
 */
export function renderParchment(
  canvas: HTMLCanvasElement,
  viewportWidth: number,
  viewportHeight: number,
  options: ParchmentOptions & { camera?: ParchmentCameraTransform } = {},
): void {
  const width = Math.max(1, Math.floor(viewportWidth));
  const height = Math.max(1, Math.floor(viewportHeight));
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const backingW = Math.round(width * dpr);
  const backingH = Math.round(height * dpr);

  if (canvas.width !== backingW || canvas.height !== backingH) {
    canvas.width = backingW;
    canvas.height = backingH;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const seed = options.seed ?? DEFAULT_SEED;
  // Render the cached seamless tile at >= 1.5x (up to 2x) so zooming in stays crisp.
  const tileDpr = Math.min(2, Math.max(dpr, 1.5));
  const tile = getOrCreateSeamlessTile(seed, tileDpr);

  let cachedPat = cachedPatternByCtx.get(ctx);
  if (!cachedPat || cachedPat.tileCanvas !== tile.tileCanvas) {
    cachedPat = {
      tileCanvas: tile.tileCanvas,
      pattern: ctx.createPattern(tile.tileCanvas, "repeat"),
    };
    cachedPatternByCtx.set(ctx, cachedPat);
  }

  const cam = options.camera ?? { tx: 0, ty: 0, zoom: 1 };
  const zoom = Math.max(0.05, cam.zoom);

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (cachedPat.pattern) {
    ctx.save();
    ctx.translate(cam.tx, cam.ty);
    ctx.scale(zoom / tileDpr, zoom / tileDpr);
    ctx.fillStyle = cachedPat.pattern;
    const invScale = tileDpr / zoom;
    const left = -cam.tx * invScale - 4;
    const top = -cam.ty * invScale - 4;
    const spanW = width * invScale + 8;
    const spanH = height * invScale + 8;
    ctx.fillRect(left, top, spanW, spanH);
    ctx.restore();
  } else {
    ctx.fillStyle = "#e6d8b9";
    ctx.fillRect(0, 0, width, height);
  }

  // Blit cached viewport edge vignette (zero per-frame gradient allocations during pan/zoom).
  const vignette = getOrCreateViewportVignette(width, height);
  ctx.drawImage(vignette, 0, 0, width, height);
  ctx.restore();
}
