/**
 * HiDPI SVG-to-bitmap rasterization cache for placed parchment art.
 *
 * Placed structures and NPCs carry rich dip-pen SVG filters (`feTurbulence` +
 * `feDisplacementMap`), hatching patterns, and `<g data-cartographer-cutout="true">`
 * silhouette masks. Baking each placed SVG once into a crisp HiDPI RGBA PNG
 * texture lets Chromium/Electron composite moving NPCs and dragged structures
 * inside the isolated `mix-blend-mode: multiply` art layer purely on the GPU
 * (zero per-frame SVG/filter re-rasterization) while preserving pixel-identical
 * dip-pen linework and front silhouette cutouts.
 */

export interface RasterDimensions {
  width: number;
  height: number;
}

export interface RasterizedTexture {
  url: string;
  width: number;
  height: number;
  isObjectUrl: boolean;
}

export interface SvgRasterCache {
  rasterize(
    svgDataUrl: string,
    displayWidth: number,
    displayHeight: number,
    aspectRatio: number,
    dpr?: number,
  ): Promise<RasterizedTexture | undefined>;
  getCached(
    svgDataUrl: string,
    displayWidth: number,
    displayHeight: number,
    aspectRatio: number,
    dpr?: number,
  ): RasterizedTexture | undefined;
  dispose(): void;
}

const MIN_RASTER_EDGE = 64;
const MAX_RASTER_EDGE = 1024;
const RASTER_BUCKET_PX = 64;
const DEFAULT_MAX_ENTRIES = 48;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function roundUpBucket(value: number, bucket: number): number {
  return Math.ceil(value / bucket) * bucket;
}

/**
 * Computes crisp HiDPI pixel dimensions for pre-rasterizing an SVG item.
 * Bucketed to 64px increments so small subpixel or resize jitter reuses the
 * same GPU texture cleanly without constant re-rasterization.
 */
export function computeRasterTargetDimensions(
  displayWidth: number,
  displayHeight: number,
  aspectRatio: number,
  dpr = 1,
): RasterDimensions {
  const safeDpr = Number.isFinite(dpr) && dpr > 0 ? Math.min(2, dpr) : 1;
  const supersample = safeDpr * 1.25;
  const safeAspect =
    Number.isFinite(aspectRatio) && aspectRatio > 0.05 && aspectRatio < 20
      ? aspectRatio
      : 1;

  const rawW = Math.max(MIN_RASTER_EDGE, (Number.isFinite(displayWidth) ? displayWidth : 128) * supersample);
  const rawH = Math.max(MIN_RASTER_EDGE, (Number.isFinite(displayHeight) ? displayHeight : 128) * supersample);

  let targetW = roundUpBucket(rawW, RASTER_BUCKET_PX);
  let targetH = Math.round(targetW / safeAspect);
  if (targetH < rawH) {
    targetH = roundUpBucket(rawH, RASTER_BUCKET_PX);
    targetW = Math.round(targetH * safeAspect);
  }

  const longest = Math.max(targetW, targetH);
  if (longest > MAX_RASTER_EDGE) {
    const scale = MAX_RASTER_EDGE / longest;
    targetW = Math.round(targetW * scale);
    targetH = Math.round(targetH * scale);
  }

  return {
    width: Math.round(clamp(targetW, MIN_RASTER_EDGE, MAX_RASTER_EDGE)),
    height: Math.round(clamp(targetH, MIN_RASTER_EDGE, MAX_RASTER_EDGE)),
  };
}

/**
 * Decides whether an item needs a fresh HiDPI raster pass.
 * Avoids thrashing on minor layout nudges while upgrading texture resolution
 * whenever an item is scaled noticeably larger than its cached bitmap.
 */
export function shouldReRasterize(
  cachedWidth: number | undefined,
  cachedHeight: number | undefined,
  targetWidth: number,
  targetHeight: number,
): boolean {
  if (!cachedWidth || !cachedHeight) {
    return true;
  }
  return targetWidth > cachedWidth * 1.2 || targetHeight > cachedHeight * 1.2;
}

function revokeTextureUrl(entry: RasterizedTexture): void {
  if (
    entry.isObjectUrl &&
    typeof URL !== "undefined" &&
    typeof URL.revokeObjectURL === "function"
  ) {
    try {
      URL.revokeObjectURL(entry.url);
    } catch {
      // Ignore already-revoked URLs.
    }
  }
}

async function decodeAndBakeSvg(
  svgDataUrl: string,
  width: number,
  height: number,
): Promise<RasterizedTexture | undefined> {
  if (typeof document === "undefined" || typeof Image === "undefined") {
    return undefined;
  }

  const img = new Image();
  img.decoding = "async";

  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Failed to decode SVG for rasterization."));
    img.src = svgDataUrl;
  });

  if (typeof img.decode === "function") {
    try {
      await img.decode();
    } catch {
      // Proceed if onload already succeeded.
    }
  }

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return undefined;
  }

  ctx.clearRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, width, height);

  // Safety guard for mobile WebViews: if SVG filter rasterization produced a completely
  // transparent/blank canvas, return undefined so we never overwrite a visible <img> with blank pixels.
  try {
    const sample = ctx.getImageData(0, 0, width, height).data;
    const step = Math.max(4, Math.floor(sample.length / 4 / 256) * 4);
    let hasVisiblePixel = false;
    for (let i = 3; i < sample.length; i += step) {
      if (sample[i]! > 8) {
        hasVisiblePixel = true;
        break;
      }
    }
    if (!hasVisiblePixel) {
      return undefined;
    }
  } catch {
    // If getImageData is restricted, proceed normally.
  }

  if (
    typeof canvas.toBlob === "function" &&
    typeof URL !== "undefined" &&
    typeof URL.createObjectURL === "function"
  ) {
    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), "image/png");
    });
    if (blob) {
      return {
        url: URL.createObjectURL(blob),
        width,
        height,
        isObjectUrl: true,
      };
    }
  }

  return {
    url: canvas.toDataURL("image/png"),
    width,
    height,
    isObjectUrl: false,
  };
}

export function createSvgRasterCache(options: { maxEntries?: number } = {}): SvgRasterCache {
  const maxEntries = Math.max(8, options.maxEntries ?? DEFAULT_MAX_ENTRIES);
  const cache = new Map<string, RasterizedTexture>();
  const inflight = new Map<string, Promise<RasterizedTexture | undefined>>();
  let disposed = false;

  const touchEntry = (key: string, entry: RasterizedTexture): void => {
    cache.delete(key);
    cache.set(key, entry);
    while (cache.size > maxEntries) {
      const oldestKey = cache.keys().next().value;
      if (oldestKey === undefined) {
        break;
      }
      const evicted = cache.get(oldestKey);
      cache.delete(oldestKey);
      if (evicted) {
        revokeTextureUrl(evicted);
      }
    }
  };

  const makeKey = (svgDataUrl: string, dims: RasterDimensions): string =>
    `${dims.width}x${dims.height}|${svgDataUrl}`;

  const getCached: SvgRasterCache["getCached"] = (
    svgDataUrl,
    displayWidth,
    displayHeight,
    aspectRatio,
    dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
  ) => {
    if (disposed) {
      return undefined;
    }
    const dims = computeRasterTargetDimensions(displayWidth, displayHeight, aspectRatio, dpr);
    const key = makeKey(svgDataUrl, dims);
    const existing = cache.get(key);
    if (existing) {
      touchEntry(key, existing);
    }
    return existing;
  };

  const rasterize: SvgRasterCache["rasterize"] = async (
    svgDataUrl,
    displayWidth,
    displayHeight,
    aspectRatio,
    dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1,
  ) => {
    if (disposed || !svgDataUrl) {
      return undefined;
    }
    const dims = computeRasterTargetDimensions(displayWidth, displayHeight, aspectRatio, dpr);
    const key = makeKey(svgDataUrl, dims);

    const existing = cache.get(key);
    if (existing) {
      touchEntry(key, existing);
      return existing;
    }

    const pending = inflight.get(key);
    if (pending) {
      return pending;
    }

    const work = decodeAndBakeSvg(svgDataUrl, dims.width, dims.height)
      .then((result) => {
        inflight.delete(key);
        if (!result) {
          return undefined;
        }
        if (disposed) {
          revokeTextureUrl(result);
          return undefined;
        }
        touchEntry(key, result);
        return result;
      })
      .catch(() => {
        inflight.delete(key);
        return undefined;
      });

    inflight.set(key, work);
    return work;
  };

  const dispose = (): void => {
    disposed = true;
    inflight.clear();
    for (const entry of cache.values()) {
      revokeTextureUrl(entry);
    }
    cache.clear();
  };

  return {
    rasterize,
    getCached,
    dispose,
  };
}
