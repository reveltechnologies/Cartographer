export type ParchmentWorldStage =
  | "town_0"
  | "town_1"
  | "town_2"
  | "wilderness_5x"
  | "continents"
  | "folded_parchment"
  | "wooden_table";

export interface ParchmentOptions {
  seed?: number;
  surfaceMode?: "normal" | "folded" | "wooden_table";
  worldStage?: ParchmentWorldStage;
  /** World-pixel rectangle of the active playable boundary. */
  sheetBoundsPx?: {
    left: number;
    top: number;
    right: number;
    bottom: number;
  };
  /**
   * World-pixel rectangle of the full final master parchment sheet (`wooden_table` max bounds).
   * Anchoring the physical parchment sheet, oak table, compass rose, and folio creases to this
   * fixed rectangle guarantees that map upgrades reveal & unlock more of the SAME parchment
   * without shifting, resizing, or morphing the sheet or table!
   */
  fullSheetBoundsPx?: {
    left: number;
    top: number;
    right: number;
    bottom: number;
  };
  /** Charted continent polygons in world pixels so land gets grass/rocks and open sea gets waves only. */
  continentsPx?: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>;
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
  // Warm antique laid-cotton vellum base kept completely uniform and seam-free across tiles.
  ctx.fillStyle = "#e8dac0";
  ctx.fillRect(0, 0, size, size);

  // Ultra-delicate horizontal laid-paper watermark lines (handmade medieval rag paper texture).
  ctx.save();
  ctx.strokeStyle = "rgba(138, 102, 58, 0.028)";
  ctx.lineWidth = 0.85;
  for (let y = 0; y < size; y += 8) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(size, y + 0.5);
    ctx.stroke();
  }
  ctx.strokeStyle = "rgba(116, 82, 44, 0.022)";
  ctx.lineWidth = 1;
  for (let x = 0; x < size; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, size);
    ctx.stroke();
  }
  ctx.restore();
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
      // High-frequency subtle paper tooth so tiling never shows repeating macro clouds when zoomed out.
      const n = fbmPeriodic(u, v, 10, seed + 19);
      const fine = fbmPeriodic(u, v, 24, seed + 211);
      const combined = n * 0.55 + fine * 0.45;

      const idx = (y * mapSize + x) * 4;
      if (combined < 0.5) {
        const darkness = (0.5 - combined) * 0.65;
        data[idx] = 128;
        data[idx + 1] = 92;
        data[idx + 2] = 52;
        data[idx + 3] = Math.min(16, Math.round(darkness * 52));
      } else {
        const lightness = (combined - 0.5) * 0.6;
        data[idx] = 252;
        data[idx + 1] = 245;
        data[idx + 2] = 228;
        data[idx + 3] = Math.min(12, Math.round(lightness * 38));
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

function drawAntiqueCompassRose(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  points: 8 | 16,
  alpha: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = `rgba(36, 22, 11, ${alpha.toFixed(3)})`;
  ctx.fillStyle = `rgba(36, 22, 11, ${(alpha * 0.85).toFixed(3)})`;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Double engraved compass rings
  ctx.lineWidth = Math.max(1.2, radius * 0.025);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.44, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(0.8, radius * 0.015);
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.52, 0, Math.PI * 2);
  ctx.stroke();

  // Radiating rhumb star points (alternating filled/open halves like 16th-century engraving)
  for (let i = 0; i < points; i += 1) {
    const angle = (i / points) * Math.PI * 2 - Math.PI * 0.5;
    const isCardinal = i % (points / 4) === 0;
    const isIntercardinal = !isCardinal && i % (points / 8) === 0;
    const len = isCardinal
      ? radius * (i === 0 ? 1.18 : 1.0)
      : isIntercardinal
        ? radius * 0.72
        : radius * 0.5;
    const spread = isCardinal ? 0.17 : isIntercardinal ? 0.14 : 0.09;
    const innerR = radius * 0.2;

    const tipX = Math.cos(angle) * len;
    const tipY = Math.sin(angle) * len;
    const leftX = Math.cos(angle - spread) * innerR;
    const leftY = Math.sin(angle - spread) * innerR;
    const rightX = Math.cos(angle + spread) * innerR;
    const rightY = Math.sin(angle + spread) * innerR;

    // Shaded right half of each star ray
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(rightX, rightY);
    ctx.closePath();
    ctx.fill();

    // Open inked outline of both halves
    ctx.lineWidth = Math.max(1.0, radius * 0.022);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(leftX, leftY);
    ctx.lineTo(tipX, tipY);
    ctx.lineTo(rightX, rightY);
    ctx.closePath();
    ctx.stroke();
  }

  // Tiny engraved north fleur-de-lis cap
  ctx.beginPath();
  ctx.arc(0, -radius * 1.24, Math.max(2, radius * 0.045), 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawHandInkedScaleBar(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  barWidth: number,
  alpha: number,
): void {
  const segs = 4;
  const segW = barWidth / segs;
  const barH = Math.max(6, barWidth * 0.042);
  ctx.save();
  ctx.strokeStyle = `rgba(36, 22, 11, ${alpha.toFixed(3)})`;
  ctx.fillStyle = `rgba(36, 22, 11, ${(alpha * 0.85).toFixed(3)})`;
  ctx.lineWidth = Math.max(1.2, barH * 0.22);

  for (let i = 0; i < segs; i += 1) {
    const x = left + i * segW;
    if (i % 2 === 0) {
      ctx.fillRect(x, top, segW, barH);
    }
    ctx.strokeRect(x, top, segW, barH);
  }
  ctx.font = `italic 600 ${Math.round(Math.max(10, barH * 1.75))}px Georgia, "Times New Roman", serif`;
  ctx.fillText("Leagues", left, top - barH * 0.6);
  ctx.restore();
}

function drawSingleAtlasFoldCrease(
  ctx: CanvasRenderingContext2D,
  vertical: boolean,
  coord: number,
  start: number,
  end: number,
  strength: number,
): void {
  const span = end - start;
  const segments = 24;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  const trace = (offset: number): void => {
    ctx.beginPath();
    for (let i = 0; i <= segments; i += 1) {
      const t = i / segments;
      const wobble = Math.sin(t * Math.PI * 3 + coord * 0.01) * 2.2;
      const x = vertical ? coord + wobble + offset : start + span * t;
      const y = vertical ? start + span * t : coord + wobble + offset;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
  };
  trace(0);
  ctx.lineWidth = 14;
  ctx.strokeStyle = `rgba(92, 60, 28, ${(0.05 * strength).toFixed(3)})`;
  ctx.stroke();

  trace(-1.2);
  ctx.lineWidth = 2.0;
  ctx.strokeStyle = `rgba(56, 34, 14, ${(0.18 * strength).toFixed(3)})`;
  ctx.stroke();

  trace(1.6);
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = `rgba(255, 249, 232, ${(0.28 * strength).toFixed(3)})`;
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws non-repeating world-space antique cartographic atmosphere, progressive scale ornamentation
 * (intimate town glow & scale bar -> wilderness hillock/grass tufts & compass -> portolan rhumb lines
 * & sea waves -> grand atlas folio folds), and unique organic tea washes so the parchment feels like
 * a single authentic hand-inked medieval map rather than a repeating tiled sheet.
 */
function isPointInAnyPolygon(
  x: number,
  y: number,
  polygons: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>>,
): boolean {
  for (const pts of polygons) {
    const n = pts.length;
    if (n < 3) continue;
    let inside = false;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = pts[i]!.x;
      const yi = pts[i]!.y;
      const xj = pts[j]!.x;
      const yj = pts[j]!.y;
      const intersect =
        yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
      if (intersect) {
        inside = !inside;
      }
    }
    if (inside) {
      return true;
    }
  }
  return false;
}

function drawWorldCartographicLayer(
  ctx: CanvasRenderingContext2D,
  bounds: { left: number; top: number; right: number; bottom: number },
  worldStage: ParchmentWorldStage,
  seed: number,
  continentsPx: ReadonlyArray<ReadonlyArray<{ x: number; y: number }>> = [],
): void {
  const w = Math.max(100, bounds.right - bounds.left);
  const h = Math.max(100, bounds.bottom - bounds.top);
  const cx = (bounds.left + bounds.right) * 0.5;
  const cy = (bounds.top + bounds.bottom) * 0.5;
  const rng = createRng(seed + 7717);

  ctx.save();

  // 1) Gentle non-repeating warm antique illumination in the center & organic tea aging along outer edges
  const centerGlow = ctx.createRadialGradient(
    cx,
    cy,
    Math.min(w, h) * 0.08,
    cx,
    cy,
    Math.max(w, h) * 0.62,
  );
  centerGlow.addColorStop(0, "rgba(252, 245, 228, 0.24)");
  centerGlow.addColorStop(0.58, "rgba(244, 232, 204, 0.05)");
  centerGlow.addColorStop(1, "rgba(148, 106, 56, 0.14)");
  ctx.fillStyle = centerGlow;
  ctx.fillRect(bounds.left - w * 0.12, bounds.top - h * 0.12, w * 1.24, h * 1.24);

  // Three unique, irregular, whisper-soft aged washes near far margins (never tiled!)
  const uniqueWashes: ReadonlyArray<{ fx: number; fy: number; fr: number; a: number }> = [
    { fx: 0.11, fy: 0.15, fr: 0.14, a: 0.048 },
    { fx: 0.89, fy: 0.84, fr: 0.16, a: 0.052 },
    { fx: 0.86, fy: 0.16, fr: 0.11, a: 0.042 },
  ];
  for (const wash of uniqueWashes) {
    const wx = bounds.left + w * wash.fx;
    const wy = bounds.top + h * wash.fy;
    const rx = Math.min(w, h) * wash.fr;
    const ry = rx * (0.76 + rng() * 0.34);
    ctx.save();
    drawOrganicBlotPath(ctx, wx, wy, rx, ry, rng() * 6, rng() * 6, rng() * 6, 0.26);
    const g = ctx.createRadialGradient(wx, wy, rx * 0.12, wx, wy, Math.max(rx, ry) * 1.25);
    g.addColorStop(0, `rgba(138, 96, 48, ${(wash.a * 0.45).toFixed(3)})`);
    g.addColorStop(0.75, `rgba(122, 82, 38, ${wash.a.toFixed(3)})`);
    g.addColorStop(1, "rgba(104, 68, 30, 0)");
    ctx.fillStyle = g;
    ctx.fill();
    ctx.restore();
  }

  const isWildernessOrLarger =
    worldStage === "wilderness_5x" ||
    worldStage === "continents" ||
    worldStage === "folded_parchment" ||
    worldStage === "wooden_table";

  const isContinentOrLarger =
    worldStage === "continents" ||
    worldStage === "folded_parchment" ||
    worldStage === "wooden_table";

  // Anchor the compass rose, rhumb lines, Leagues bar, and folio creases consistently to the master sheet
  // once continents/atlas stages open so later upgrades simply reveal & unlock more of the exact same sheet!
  const showAtlasChrome = isContinentOrLarger;

  // 2) Subtle non-repeating wilderness / sea ornamentation on larger maps
  if (isWildernessOrLarger) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(bounds.left, bounds.top, w, h);
    ctx.clip();

    // Faint antique portolan rhumb lines radiating from the single bottom-right compass on the master sheet
    if (showAtlasChrome) {
      const roseR = Math.min(w, h) * 0.052;
      const roseX = bounds.right - w * 0.088;
      const roseY = bounds.bottom - h * 0.105;
      ctx.strokeStyle = "rgba(44, 27, 13, 0.075)";
      ctx.lineWidth = Math.max(1.2, Math.min(w, h) * 0.0005);
      const raySpan = Math.hypot(w, h);
      for (let i = 0; i < 16; i += 1) {
        const ang = (i / 16) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(roseX + Math.cos(ang) * roseR * 1.15, roseY + Math.sin(ang) * roseR * 1.15);
        ctx.lineTo(roseX + Math.cos(ang) * raySpan, roseY + Math.sin(ang) * raySpan);
        ctx.stroke();
      }
    }

    // Precompute AABBs for fast continent hit-testing during ornament scatter
    const polyBboxes = continentsPx.map((pts) => {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of pts) {
        if (p.x < minX) minX = p.x;
        if (p.x > maxX) maxX = p.x;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
      }
      return { pts, minX, maxX, minY, maxY };
    });

    // Subtle hand-inked cartographic ornamentation scattered organically:
    // - Once continents exist: grass & rocky hillocks ONLY inside continents (land), ONLY sea waves outside (ocean)!
    // - Before continents exist (wilderness_5x): grass & rocky hillocks across wilderness only.
    const hasContinents = polyBboxes.length > 0;
    const safeClearX = w * (isContinentOrLarger ? 0.08 : 0.21);
    const safeClearY = h * (isContinentOrLarger ? 0.08 : 0.21);
    const motifCount = isContinentOrLarger ? 68 : 38;
    ctx.strokeStyle = "rgba(42, 26, 12, 0.16)";
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    const unit = Math.min(w, h) * 0.0055;
    ctx.lineWidth = Math.max(1.2, unit * 0.14);

    for (let i = 0; i < motifCount; i += 1) {
      const mx = bounds.left + w * (0.06 + rng() * 0.88);
      const my = bounds.top + h * (0.06 + rng() * 0.88);
      if (Math.abs(mx - cx) < safeClearX && Math.abs(my - cy) < safeClearY) {
        continue;
      }
      let onLand = !hasContinents;
      if (hasContinents) {
        for (const pb of polyBboxes) {
          if (mx < pb.minX || mx > pb.maxX || my < pb.minY || my > pb.maxY) {
            continue;
          }
          if (isPointInAnyPolygon(mx, my, [pb.pts])) {
            onLand = true;
            break;
          }
        }
      }
      if (!onLand) {
        // Open sea outside continents -> ONLY delicate hand-inked ocean wave chevrons (`~ ~`)
        const waveW = unit * (2.6 + rng() * 1.6);
        const waveH = unit * 0.52;
        ctx.beginPath();
        ctx.moveTo(mx - waveW, my);
        ctx.quadraticCurveTo(mx - waveW * 0.5, my - waveH, mx, my);
        ctx.quadraticCurveTo(mx + waveW * 0.5, my + waveH, mx + waveW, my);
        ctx.stroke();
      } else if (i % 2 === 0) {
        // Land (inside continent or wilderness) -> rocky hillock / ridge contour with hachure ticks
        const hw = unit * (2.2 + rng() * 1.6);
        const hh = unit * (0.85 + rng() * 0.55);
        ctx.beginPath();
        ctx.moveTo(mx - hw, my);
        ctx.quadraticCurveTo(mx, my - hh * 2, mx + hw, my);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(mx + hw * 0.2, my - hh * 0.8);
        ctx.lineTo(mx + hw * 0.42, my - hh * 0.25);
        ctx.moveTo(mx + hw * 0.48, my - hh * 0.55);
        ctx.lineTo(mx + hw * 0.68, my - hh * 0.15);
        ctx.stroke();
      } else {
        // Land -> three delicate dip-pen grass tufts
        const s = unit * (0.95 + rng() * 0.55);
        ctx.beginPath();
        ctx.moveTo(mx - s * 0.8, my);
        ctx.quadraticCurveTo(mx - s * 1.0, my - s * 0.9, mx - s * 1.3, my - s * 1.1);
        ctx.moveTo(mx, my);
        ctx.quadraticCurveTo(mx + s * 0.1, my - s * 1.1, mx + s * 0.25, my - s * 1.4);
        ctx.moveTo(mx + s * 0.8, my);
        ctx.quadraticCurveTo(mx + s * 1.0, my - s * 0.85, mx + s * 1.3, my - s * 1.0);
        ctx.stroke();
      }
    }

    // Cartographic degree/league ruler ticks along grand border for Continent & Atlas stages
    if (isContinentOrLarger) {
      const tickStep = w / 28;
      const tickLen = Math.max(10, Math.min(w, h) * 0.008);
      ctx.strokeStyle = "rgba(36, 22, 11, 0.22)";
      ctx.lineWidth = Math.max(1.4, tickLen * 0.14);
      for (let x = bounds.left + tickStep; x < bounds.right - tickStep * 0.5; x += tickStep) {
        ctx.beginPath();
        ctx.moveTo(x, bounds.top);
        ctx.lineTo(x, bounds.top + tickLen);
        ctx.moveTo(x, bounds.bottom);
        ctx.lineTo(x, bounds.bottom - tickLen);
        ctx.stroke();
      }
      const vStep = h / 24;
      for (let y = bounds.top + vStep; y < bounds.bottom - vStep * 0.5; y += vStep) {
        ctx.beginPath();
        ctx.moveTo(bounds.left, y);
        ctx.lineTo(bounds.left + tickLen, y);
        ctx.moveTo(bounds.right, y);
        ctx.lineTo(bounds.right - tickLen, y);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // 3) Fixed master-sheet antique compass rose at bottom-right + Leagues scale bar at bottom-left
  if (showAtlasChrome) {
    const roseR = Math.min(w, h) * 0.052;
    drawAntiqueCompassRose(
      ctx,
      bounds.right - w * 0.088,
      bounds.bottom - h * 0.105,
      roseR,
      16,
      0.44,
    );
    drawHandInkedScaleBar(
      ctx,
      bounds.left + w * 0.042,
      bounds.bottom - h * 0.056,
      Math.min(w, h) * 0.125,
      0.42,
    );
  }

  // 4) Consistent antique folio fold creases across the master parchment sheet (never shifting between upgrades!)
  if (showAtlasChrome) {
    const foldStrength = 0.72;
    drawSingleAtlasFoldCrease(ctx, true, bounds.left + w * 0.334, bounds.top, bounds.bottom, foldStrength);
    drawSingleAtlasFoldCrease(ctx, true, bounds.left + w * 0.668, bounds.top, bounds.bottom, foldStrength);
    drawSingleAtlasFoldCrease(ctx, false, bounds.top + h * 0.502, bounds.left, bounds.right, foldStrength);
  }

  ctx.restore();
}

function drawSeamlessInkSmudgesAndFoxing(
  ctx: CanvasRenderingContext2D,
  size: number,
  rng: () => number,
): void {
  // Subtle micro-foxing flecks distributed organically with no large repeating blotches or grid seams.
  const fleckCount = 150;
  for (let i = 0; i < fleckCount; i++) {
    const baseX = rng() * size;
    const baseY = rng() * size;
    const r = 0.5 + Math.pow(rng(), 2.8) * 1.9;
    const alpha = 0.028 + rng() * 0.068;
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

let cachedWoodTile: HTMLCanvasElement | undefined;
const cachedWoodPatternByCtx = new WeakMap<
  CanvasRenderingContext2D,
  { tileCanvas: HTMLCanvasElement; pattern: CanvasPattern | null }
>();

function getOrCreateWoodTableTile(): HTMLCanvasElement {
  if (cachedWoodTile) {
    return cachedWoodTile;
  }
  const size = 1024;
  const tile = document.createElement("canvas");
  tile.width = size;
  tile.height = size;
  const wctx = tile.getContext("2d");
  if (wctx) {
    const rng = createRng(918273);
    wctx.fillStyle = "#362011";
    wctx.fillRect(0, 0, size, size);

    // Non-uniform hand-hewn medieval oak plank widths summing to 1024px (avoids artificial uniform stripes).
    const plankHeights = [176, 232, 184, 244, 188];
    let y0 = 0;
    for (let p = 0; p < plankHeights.length; p += 1) {
      const plankH = plankHeights[p]!;
      const toneShift = (p % 2 === 0 ? 1 : -1) * (4 + rng() * 9) + (rng() - 0.5) * 6;
      const r = Math.round(62 + toneShift);
      const g = Math.round(38 + toneShift * 0.72);
      const b = Math.round(21 + toneShift * 0.45);
      const grad = wctx.createLinearGradient(0, y0, 0, y0 + plankH);
      grad.addColorStop(0, `rgb(${r + 8}, ${g + 5}, ${b + 3})`);
      grad.addColorStop(0.35, `rgb(${r + 2}, ${g + 1}, ${b})`);
      grad.addColorStop(0.75, `rgb(${r - 3}, ${g - 2}, ${b - 1})`);
      grad.addColorStop(1, `rgb(${r - 11}, ${g - 7}, ${b - 4})`);
      wctx.fillStyle = grad;
      wctx.fillRect(0, y0, size, plankH);

      // Rich organic swirling cathedral oak grain fibers (periodic horizontally)
      const grainLines = Math.round(plankH * 0.34);
      for (let gIdx = 0; gIdx < grainLines; gIdx += 1) {
        const gy = y0 + 5 + rng() * (plankH - 10);
        const amp1 = 1.4 + rng() * 4.2;
        const amp2 = 0.6 + rng() * 2.1;
        const p1 = rng() * Math.PI * 2;
        const p2 = rng() * Math.PI * 2;
        const dark = rng() < 0.7;
        wctx.strokeStyle = dark
          ? `rgba(22, 11, 5, ${(0.1 + rng() * 0.17).toFixed(3)})`
          : `rgba(128, 86, 48, ${(0.06 + rng() * 0.1).toFixed(3)})`;
        wctx.lineWidth = 0.75 + rng() * 1.8;
        wctx.beginPath();
        for (let sx = 0; sx <= size; sx += 16) {
          const t = sx / size;
          const wy =
            gy +
            Math.sin(t * Math.PI * 2 + p1) * amp1 +
            Math.cos(t * Math.PI * 4 + p2) * amp2;
          if (sx === 0) wctx.moveTo(sx, wy);
          else wctx.lineTo(sx, wy);
        }
        wctx.stroke();
      }

      // Organic weathered wood patina patches along each board
      for (let wIdx = 0; wIdx < 3; wIdx += 1) {
        const px = rng() * size;
        const py = y0 + plankH * (0.25 + rng() * 0.5);
        const pr = 48 + rng() * 76;
        const patina = wctx.createRadialGradient(px, py, 6, px, py, pr);
        patina.addColorStop(0, rng() < 0.5 ? "rgba(18, 9, 4, 0.14)" : "rgba(124, 82, 44, 0.08)");
        patina.addColorStop(1, "rgba(18, 9, 4, 0)");
        wctx.fillStyle = patina;
        wctx.fillRect(px - pr, y0, pr * 2, plankH);
      }

      // Natural timber knots with concentric grain rings
      const kx = ((p * 271 + 140 + Math.round(rng() * 140)) % (size - 120)) + 60;
      const ky = y0 + plankH * (0.34 + rng() * 0.32);
      const krx = 22 + rng() * 16;
      const kry = 8 + rng() * 6;
      for (let ring = 4; ring >= 1; ring -= 1) {
        wctx.strokeStyle = `rgba(20, 10, 4, ${(0.16 + ring * 0.05).toFixed(2)})`;
        wctx.lineWidth = 1.3;
        wctx.beginPath();
        wctx.ellipse(kx, ky, (krx * ring) / 4, (kry * ring) / 4, (rng() - 0.5) * 0.15, 0, Math.PI * 2);
        wctx.stroke();
      }

      // Hand-planed beveled plank seam (subtle organic wobble instead of sterile straight line)
      wctx.strokeStyle = "rgba(14, 7, 3, 0.64)";
      wctx.lineWidth = 2.8;
      wctx.beginPath();
      for (let sx = 0; sx <= size; sx += 32) {
        const t = sx / size;
        const sy = y0 + Math.sin(t * Math.PI * 2 + p) * 1.1;
        if (sx === 0) wctx.moveTo(sx, sy);
        else wctx.lineTo(sx, sy);
      }
      wctx.stroke();

      wctx.strokeStyle = "rgba(142, 98, 58, 0.16)";
      wctx.lineWidth = 1.4;
      wctx.beginPath();
      wctx.moveTo(0, y0 + 2.8);
      wctx.lineTo(size, y0 + 2.8);
      wctx.stroke();

      // Staggered vertical plank joint with forged rosehead nail pins
      const jointX = ((p * 317 + 160) % (size - 140)) + 70;
      wctx.fillStyle = "rgba(14, 7, 3, 0.5)";
      wctx.fillRect(jointX, y0 + 2, 2.2, plankH - 2);
      for (const py of [y0 + 26, y0 + plankH - 26]) {
        wctx.fillStyle = "rgba(18, 11, 7, 0.72)";
        wctx.beginPath();
        wctx.arc(jointX - 14, py, 3.6, 0, Math.PI * 2);
        wctx.arc(jointX + 16, py, 3.6, 0, Math.PI * 2);
        wctx.fill();
        wctx.fillStyle = "rgba(130, 96, 66, 0.22)";
        wctx.beginPath();
        wctx.arc(jointX - 15, py - 1, 1.3, 0, Math.PI * 2);
        wctx.arc(jointX + 15, py - 1, 1.3, 0, Math.PI * 2);
        wctx.fill();
      }
      y0 += plankH;
    }
  }
  cachedWoodTile = tile;
  return tile;
}

function drawDeckledParchmentRectPath(
  ctx: CanvasRenderingContext2D,
  left: number,
  top: number,
  right: number,
  bottom: number,
  wobblePx: number,
): void {
  const steps = 28;
  ctx.beginPath();
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = left + (right - left) * t;
    const y = top + Math.sin(t * Math.PI * 10 + 0.7) * wobblePx + Math.cos(t * Math.PI * 22) * wobblePx * 0.45;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const x = right + Math.sin(t * Math.PI * 9 + 1.9) * wobblePx + Math.cos(t * Math.PI * 19) * wobblePx * 0.45;
    const y = top + (bottom - top) * t;
    ctx.lineTo(x, y);
  }
  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const x = right - (right - left) * t;
    const y = bottom + Math.sin(t * Math.PI * 11 + 3.1) * wobblePx + Math.cos(t * Math.PI * 21) * wobblePx * 0.45;
    ctx.lineTo(x, y);
  }
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const x = left + Math.sin(t * Math.PI * 8 + 4.3) * wobblePx + Math.cos(t * Math.PI * 17) * wobblePx * 0.45;
    const y = bottom - (bottom - top) * t;
    ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawFoldedInnerCreases(
  ctx: CanvasRenderingContext2D,
  sheetLeft: number,
  sheetTop: number,
  sheetRight: number,
  sheetBottom: number,
  foldBand: number,
): void {
  const w = sheetRight - sheetLeft;
  const h = sheetBottom - sheetTop;
  ctx.save();

  // Crisp inner folded flap shadow along all four edges of the sheet
  const topFold = ctx.createLinearGradient(0, sheetTop, 0, sheetTop + foldBand);
  topFold.addColorStop(0, "rgba(72, 46, 20, 0.42)");
  topFold.addColorStop(0.28, "rgba(255, 249, 232, 0.34)");
  topFold.addColorStop(0.45, "rgba(88, 58, 28, 0.22)");
  topFold.addColorStop(1, "rgba(88, 58, 28, 0)");
  ctx.fillStyle = topFold;
  ctx.fillRect(sheetLeft, sheetTop, w, foldBand);

  const botFold = ctx.createLinearGradient(0, sheetBottom, 0, sheetBottom - foldBand);
  botFold.addColorStop(0, "rgba(62, 38, 16, 0.48)");
  botFold.addColorStop(0.26, "rgba(255, 248, 230, 0.3)");
  botFold.addColorStop(0.45, "rgba(88, 58, 28, 0.22)");
  botFold.addColorStop(1, "rgba(88, 58, 28, 0)");
  ctx.fillStyle = botFold;
  ctx.fillRect(sheetLeft, sheetBottom - foldBand, w, foldBand);

  const leftFold = ctx.createLinearGradient(sheetLeft, 0, sheetLeft + foldBand, 0);
  leftFold.addColorStop(0, "rgba(72, 46, 20, 0.42)");
  leftFold.addColorStop(0.28, "rgba(255, 249, 232, 0.32)");
  leftFold.addColorStop(0.45, "rgba(88, 58, 28, 0.2)");
  leftFold.addColorStop(1, "rgba(88, 58, 28, 0)");
  ctx.fillStyle = leftFold;
  ctx.fillRect(sheetLeft, sheetTop, foldBand, h);

  const rightFold = ctx.createLinearGradient(sheetRight, 0, sheetRight - foldBand, 0);
  rightFold.addColorStop(0, "rgba(62, 38, 16, 0.46)");
  rightFold.addColorStop(0.28, "rgba(255, 248, 230, 0.3)");
  rightFold.addColorStop(0.45, "rgba(88, 58, 28, 0.2)");
  rightFold.addColorStop(1, "rgba(88, 58, 28, 0)");
  ctx.fillStyle = rightFold;
  ctx.fillRect(sheetRight - foldBand, sheetTop, foldBand, h);

  // Tucked dog-ear folded corner accents on all four corners
  const dogEar = foldBand * 0.72;
  const corners: Array<{ cx: number; cy: number; dx: number; dy: number }> = [
    { cx: sheetLeft, cy: sheetTop, dx: 1, dy: 1 },
    { cx: sheetRight, cy: sheetTop, dx: -1, dy: 1 },
    { cx: sheetRight, cy: sheetBottom, dx: -1, dy: -1 },
    { cx: sheetLeft, cy: sheetBottom, dx: 1, dy: -1 },
  ];
  for (const c of corners) {
    ctx.beginPath();
    ctx.moveTo(c.cx, c.cy);
    ctx.lineTo(c.cx + c.dx * dogEar, c.cy);
    ctx.lineTo(c.cx, c.cy + c.dy * dogEar);
    ctx.closePath();
    ctx.fillStyle = "rgba(182, 148, 102, 0.48)";
    ctx.fill();
    ctx.strokeStyle = "rgba(72, 46, 20, 0.46)";
    ctx.lineWidth = Math.max(1.5, foldBand * 0.035);
    ctx.stroke();
  }

  // Crisp outer parchment crease border
  ctx.strokeStyle = "rgba(56, 34, 15, 0.7)";
  ctx.lineWidth = Math.max(2.4, foldBand * 0.05);
  ctx.strokeRect(sheetLeft, sheetTop, w, h);

  ctx.restore();
}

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
  const surfaceMode = options.surfaceMode ?? "normal";
  const worldStage = options.worldStage ?? "town_0";
  const sheetBounds = options.sheetBoundsPx;
  const masterSheetBounds = options.fullSheetBoundsPx ?? sheetBounds;
  const continentsPx = options.continentsPx ?? [];
  const useMasterSheetOnTable =
    Boolean(masterSheetBounds) &&
    (surfaceMode !== "normal" || worldStage === "continents");

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (useMasterSheetOnTable && masterSheetBounds) {
    // Always render ONE consistent master parchment sheet resting on ONE consistent medieval oak table.
    // Upgrading from continents -> folded_parchment -> wooden_table never morphs the sheet or table:
    // it simply expands the player's playable control & camera reach across this exact same parchment!
    const padX = Math.max(70, (masterSheetBounds.right - masterSheetBounds.left) * 0.028);
    const padY = Math.max(70, (masterSheetBounds.bottom - masterSheetBounds.top) * 0.028);
    const sheetLeft = masterSheetBounds.left - padX;
    const sheetTop = masterSheetBounds.top - padY;
    const sheetRight = masterSheetBounds.right + padX;
    const sheetBottom = masterSheetBounds.bottom + padY;

    const woodTile = getOrCreateWoodTableTile();
    let cachedWood = cachedWoodPatternByCtx.get(ctx);
    if (!cachedWood || cachedWood.tileCanvas !== woodTile) {
      cachedWood = {
        tileCanvas: woodTile,
        pattern: ctx.createPattern(woodTile, "repeat"),
      };
      cachedWoodPatternByCtx.set(ctx, cachedWood);
    }
    if (cachedWood.pattern) {
      ctx.save();
      ctx.translate(cam.tx, cam.ty);
      const woodScale = zoom * 2.1;
      ctx.scale(woodScale, woodScale);
      ctx.fillStyle = cachedWood.pattern;
      const invW = 1 / woodScale;
      ctx.fillRect(-cam.tx * invW - 8, -cam.ty * invW - 8, width * invW + 16, height * invW + 16);
      ctx.restore();
    } else {
      ctx.fillStyle = "#362011";
      ctx.fillRect(0, 0, width, height);
    }

    ctx.save();
    ctx.translate(cam.tx, cam.ty);
    ctx.scale(zoom, zoom);

    const shadowOffset = Math.max(18, padX * 0.34);
    const wobble = Math.max(6, padX * 0.065);
    const foldBand = Math.max(54, padX * 0.68);

    // Unified cast drop shadow on the oak table
    ctx.save();
    drawDeckledParchmentRectPath(
      ctx,
      sheetLeft + shadowOffset * 0.6,
      sheetTop + shadowOffset,
      sheetRight + shadowOffset * 1.15,
      sheetBottom + shadowOffset * 1.35,
      wobble * 1.15,
    );
    ctx.fillStyle = "rgba(12, 6, 2, 0.44)";
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawDeckledParchmentRectPath(
      ctx,
      sheetLeft + shadowOffset * 0.25,
      sheetTop + shadowOffset * 0.45,
      sheetRight + shadowOffset * 0.5,
      sheetBottom + shadowOffset * 0.65,
      wobble,
    );
    ctx.fillStyle = "rgba(16, 8, 3, 0.32)";
    ctx.fill();
    ctx.restore();

    // Clip to the fixed final deckled parchment sheet and render seamless vellum + fixed atlas cartography
    ctx.save();
    drawDeckledParchmentRectPath(
      ctx,
      sheetLeft,
      sheetTop,
      sheetRight,
      sheetBottom,
      wobble,
    );
    ctx.clip();
    if (cachedPat.pattern) {
      ctx.save();
      ctx.scale(1 / tileDpr, 1 / tileDpr);
      ctx.fillStyle = cachedPat.pattern;
      ctx.fillRect(
        sheetLeft * tileDpr - 4,
        sheetTop * tileDpr - 4,
        (sheetRight - sheetLeft) * tileDpr + 8,
        (sheetBottom - sheetTop) * tileDpr + 8,
      );
      ctx.restore();
    } else {
      ctx.fillStyle = "#e8dac0";
      ctx.fillRect(sheetLeft, sheetTop, sheetRight - sheetLeft, sheetBottom - sheetTop);
    }
    drawWorldCartographicLayer(ctx, masterSheetBounds, worldStage, seed, continentsPx);

    // Before final unlock (`wooden_table`), gently veil the still-locked outer rim of the same master parchment
    // with soft fold creases so upgrading smoothly reveals & unlocks the rest of the sheet!
    if (
      surfaceMode === "folded" &&
      sheetBounds &&
      (sheetBounds.left > masterSheetBounds.left + 8 ||
        sheetBounds.right < masterSheetBounds.right - 8)
    ) {
      drawFoldedInnerCreases(
        ctx,
        sheetBounds.left,
        sheetBounds.top,
        sheetBounds.right,
        sheetBounds.bottom,
        foldBand * 0.7,
      );
    }
    ctx.restore();

    // Crisp hand-cut deckled paper rim & warm bevel highlight against the oak table
    ctx.save();
    drawDeckledParchmentRectPath(
      ctx,
      sheetLeft,
      sheetTop,
      sheetRight,
      sheetBottom,
      wobble,
    );
    ctx.strokeStyle = "rgba(86, 56, 26, 0.72)";
    ctx.lineWidth = Math.max(4, padX * 0.042);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255, 248, 232, 0.36)";
    ctx.lineWidth = Math.max(2, padX * 0.02);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  } else if (cachedPat.pattern) {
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

    if (sheetBounds) {
      ctx.save();
      ctx.translate(cam.tx, cam.ty);
      ctx.scale(zoom, zoom);
      drawWorldCartographicLayer(ctx, sheetBounds, worldStage, seed, continentsPx);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = "#e8dac0";
    ctx.fillRect(0, 0, width, height);
  }

  // Blit cached viewport edge vignette (zero per-frame gradient allocations during pan/zoom).
  const vignette = getOrCreateViewportVignette(width, height);
  ctx.drawImage(vignette, 0, 0, width, height);
  ctx.restore();
}
