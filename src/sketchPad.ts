/**
 * Tactile freehand ink sketch pad mounted inside a newly selected parchment
 * region. Renders dark iron-gall ink strokes directly over the weathered
 * parchment (transparent canvas with multiply blending) and exports a clean
 * plain-white PNG data URL for backend reference-image drawing and Gemini
 * structure appraisal.
 */

export type SketchPadTool = "pen" | "eraser";

export interface SketchSizePreset {
  readonly id: "small" | "medium" | "large";
  readonly label: string;
  readonly strokeWidth: number;
  /** Visual indicator diameter (px) rendered inside the circular button badge. */
  readonly dotPx: number;
}

export const PEN_SIZE_PRESETS: ReadonlyArray<SketchSizePreset> = [
  { id: "small", label: "Fine", strokeWidth: 2.8, dotPx: 4 },
  { id: "medium", label: "Medium", strokeWidth: 5.5, dotPx: 7 },
  { id: "large", label: "Bold", strokeWidth: 10.5, dotPx: 11 },
];

export const ERASER_SIZE_PRESETS: ReadonlyArray<SketchSizePreset> = [
  { id: "small", label: "Small", strokeWidth: 12, dotPx: 5 },
  { id: "medium", label: "Medium", strokeWidth: 22, dotPx: 8 },
  { id: "large", label: "Large", strokeWidth: 36, dotPx: 12 },
];

const SKETCH_INK_COLOR = "#1c1007";
const MAX_EXPORT_EDGE_PX = 1024;
const MIN_EXPORT_EDGE_PX = 256;

export function cycleSketchSizeIndex(currentIndex: number, presetCount: number): number {
  if (presetCount <= 0) {
    return 0;
  }
  return ((Math.floor(currentIndex) + 1) % presetCount + presetCount) % presetCount;
}

/**
 * Checks whether a canvas contains any visible drawn ink pixels (non-zero alpha),
 * accurately distinguishing a sketched canvas from one that is blank or completely erased.
 */
export function canvasHasVisibleInk(canvas: HTMLCanvasElement): boolean {
  if (canvas.width <= 0 || canvas.height <= 0) {
    return false;
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) {
    return false;
  }
  try {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    // Sample every pixel's alpha channel cleanly (fast typed-array loop).
    for (let i = 3; i < data.length; i += 4) {
      if ((data[i] ?? 0) > 12) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Composites the transparent freehand ink canvas onto a clean plain `#ffffff`
 * background with subtle breathing padding and returns a PNG data URL
 * (`data:image/png;base64,...`), or `undefined` if no visible ink remains.
 */
export function exportSketchOnPlainWhitePng(
  sourceCanvas: HTMLCanvasElement,
  maxEdgePx = MAX_EXPORT_EDGE_PX,
): string | undefined {
  if (typeof document === "undefined" || !canvasHasVisibleInk(sourceCanvas)) {
    return undefined;
  }

  const srcW = Math.max(1, sourceCanvas.width);
  const srcH = Math.max(1, sourceCanvas.height);
  const longest = Math.max(srcW, srcH);

  let scale = 1;
  if (longest > maxEdgePx) {
    scale = maxEdgePx / longest;
  } else if (longest < MIN_EXPORT_EDGE_PX) {
    scale = Math.min(2, MIN_EXPORT_EDGE_PX / longest);
  }

  const pad = Math.round(Math.max(16, Math.min(48, Math.max(srcW, srcH) * scale * 0.08)));
  const drawW = Math.max(1, Math.round(srcW * scale));
  const drawH = Math.max(1, Math.round(srcH * scale));

  const outCanvas = document.createElement("canvas");
  outCanvas.width = drawW + pad * 2;
  outCanvas.height = drawH + pad * 2;

  const ctx = outCanvas.getContext("2d");
  if (!ctx) {
    return undefined;
  }

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(sourceCanvas, pad, pad, drawW, drawH);

  const dataUrl = outCanvas.toDataURL("image/png");
  if (!dataUrl.startsWith("data:image/png;base64,") || dataUrl.length <= 32) {
    return undefined;
  }
  return dataUrl;
}

export interface SketchPadSnapshot {
  readonly width: number;
  readonly height: number;
  readonly imageData: ImageData | undefined;
  readonly tool: SketchPadTool;
  readonly penSizeIndex: number;
  readonly eraserSizeIndex: number;
  readonly hasInk: boolean;
}

export interface RegionSketchPadController {
  resize(cssWidth: number, cssHeight: number): void;
  clear(): void;
  setInteractive(interactive: boolean): void;
  setTool(tool: SketchPadTool): void;
  getTool(): SketchPadTool;
  getPenSize(): SketchSizePreset;
  getEraserSize(): SketchSizePreset;
  cyclePenSize(): SketchSizePreset;
  cycleEraserSize(): SketchSizePreset;
  hasInk(): boolean;
  captureSnapshot(): SketchPadSnapshot;
  restoreSnapshot(snapshot: SketchPadSnapshot, cssWidth: number, cssHeight: number): void;
  loadImageOntoCanvas(imageUrl: string): Promise<boolean>;
  exportReferencePng(): string | undefined;
  destroy(): void;
}

export interface RegionSketchPadOptions {
  canvas: HTMLCanvasElement;
  onStrokeChange?: (hasInk: boolean) => void;
}

export function createRegionSketchPad(
  options: RegionSketchPadOptions,
): RegionSketchPadController {
  const { canvas, onStrokeChange } = options;
  let tool: SketchPadTool = "pen";
  let penSizeIdx = 1; // Medium nib by default
  let eraserSizeIdx = 1; // Medium eraser by default
  let interactive = false;
  let dirtyInkFlag = false;
  let dpr = 1;

  let activePointerId: number | undefined;
  let lastX = 0;
  let lastY = 0;
  let midX = 0;
  let midY = 0;

  const getContext = (): CanvasRenderingContext2D | null =>
    canvas.getContext("2d", { willReadFrequently: true });

  const configureStrokeStyle = (ctx: CanvasRenderingContext2D): void => {
    const preset =
      tool === "eraser"
        ? ERASER_SIZE_PRESETS[eraserSizeIdx] ?? ERASER_SIZE_PRESETS[1]!
        : PEN_SIZE_PRESETS[penSizeIdx] ?? PEN_SIZE_PRESETS[1]!;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.lineWidth = preset.strokeWidth * dpr;
    if (tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0, 0, 0, 1)";
      ctx.fillStyle = "rgba(0, 0, 0, 1)";
    } else {
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = SKETCH_INK_COLOR;
      ctx.fillStyle = SKETCH_INK_COLOR;
    }
  };

  const toCanvasCoords = (event: PointerEvent): { x: number; y: number } => {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / Math.max(1, rect.width);
    const scaleY = canvas.height / Math.max(1, rect.height);
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (!interactive || event.button !== 0) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();

    const ctx = getContext();
    if (!ctx) {
      return;
    }

    activePointerId = event.pointerId;
    canvas.setPointerCapture(event.pointerId);

    const pt = toCanvasCoords(event);
    lastX = pt.x;
    lastY = pt.y;
    midX = pt.x;
    midY = pt.y;

    configureStrokeStyle(ctx);
    // Render an immediate nib dab so single taps/dots draw crisply.
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, Math.max(1, ctx.lineWidth * 0.5), 0, Math.PI * 2);
    ctx.fill();

    if (tool === "pen" && !dirtyInkFlag) {
      dirtyInkFlag = true;
      onStrokeChange?.(true);
    }
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (!interactive || activePointerId !== event.pointerId) {
      return;
    }
    event.stopPropagation();
    const ctx = getContext();
    if (!ctx) {
      return;
    }

    const pt = toCanvasCoords(event);
    const nextMidX = (lastX + pt.x) * 0.5;
    const nextMidY = (lastY + pt.y) * 0.5;

    configureStrokeStyle(ctx);
    ctx.beginPath();
    ctx.moveTo(midX, midY);
    ctx.quadraticCurveTo(lastX, lastY, nextMidX, nextMidY);
    ctx.stroke();

    lastX = pt.x;
    lastY = pt.y;
    midX = nextMidX;
    midY = nextMidY;
  };

  const endStroke = (event: PointerEvent): void => {
    if (activePointerId !== event.pointerId) {
      return;
    }
    event.stopPropagation();
    activePointerId = undefined;
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
    if (tool === "eraser" && dirtyInkFlag) {
      const remaining = canvasHasVisibleInk(canvas);
      if (remaining !== dirtyInkFlag) {
        dirtyInkFlag = remaining;
        onStrokeChange?.(remaining);
      }
    }
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", endStroke);
  canvas.addEventListener("pointercancel", endStroke);

  const resize = (cssWidth: number, cssHeight: number): void => {
    dpr =
      typeof window !== "undefined"
        ? Math.min(2, Math.max(1, window.devicePixelRatio || 1))
        : 1;
    const nextW = Math.max(1, Math.round(cssWidth * dpr));
    const nextH = Math.max(1, Math.round(cssHeight * dpr));
    if (canvas.width !== nextW || canvas.height !== nextH) {
      canvas.width = nextW;
      canvas.height = nextH;
      dirtyInkFlag = false;
    }
  };

  const clear = (): void => {
    activePointerId = undefined;
    const ctx = getContext();
    if (ctx && canvas.width > 0 && canvas.height > 0) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    if (dirtyInkFlag) {
      dirtyInkFlag = false;
      onStrokeChange?.(false);
    }
  };

  const setInteractive = (next: boolean): void => {
    interactive = next;
    canvas.dataset["interactive"] = next ? "true" : "false";
    canvas.dataset["sketchTool"] = tool;
    if (!next) {
      activePointerId = undefined;
    }
  };

  const setTool = (nextTool: SketchPadTool): void => {
    tool = nextTool;
    canvas.dataset["sketchTool"] = tool;
  };

  const getPenSize = (): SketchSizePreset =>
    PEN_SIZE_PRESETS[penSizeIdx] ?? PEN_SIZE_PRESETS[1]!;

  const getEraserSize = (): SketchSizePreset =>
    ERASER_SIZE_PRESETS[eraserSizeIdx] ?? ERASER_SIZE_PRESETS[1]!;

  const cyclePenSize = (): SketchSizePreset => {
    penSizeIdx = cycleSketchSizeIndex(penSizeIdx, PEN_SIZE_PRESETS.length);
    return getPenSize();
  };

  const cycleEraserSize = (): SketchSizePreset => {
    eraserSizeIdx = cycleSketchSizeIndex(eraserSizeIdx, ERASER_SIZE_PRESETS.length);
    return getEraserSize();
  };

  const hasInk = (): boolean => dirtyInkFlag && canvasHasVisibleInk(canvas);

  const captureSnapshot = (): SketchPadSnapshot => {
    const visible = hasInk();
    let imageData: ImageData | undefined;
    if (visible && canvas.width > 0 && canvas.height > 0) {
      const ctx = getContext();
      if (ctx) {
        try {
          imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        } catch {
          imageData = undefined;
        }
      }
    }
    return {
      width: canvas.width,
      height: canvas.height,
      imageData,
      tool,
      penSizeIndex: penSizeIdx,
      eraserSizeIndex: eraserSizeIdx,
      hasInk: visible && imageData !== undefined,
    };
  };

  const restoreSnapshot = (
    snapshot: SketchPadSnapshot,
    cssWidth: number,
    cssHeight: number,
  ): void => {
    resize(cssWidth, cssHeight);
    clear();

    tool = snapshot.tool;
    penSizeIdx = Math.max(
      0,
      Math.min(PEN_SIZE_PRESETS.length - 1, Math.floor(snapshot.penSizeIndex)),
    );
    eraserSizeIdx = Math.max(
      0,
      Math.min(ERASER_SIZE_PRESETS.length - 1, Math.floor(snapshot.eraserSizeIndex)),
    );
    canvas.dataset["sketchTool"] = tool;

    const ctx = getContext();
    if (ctx && snapshot.imageData && snapshot.hasInk) {
      ctx.globalCompositeOperation = "source-over";
      if (
        snapshot.imageData.width === canvas.width &&
        snapshot.imageData.height === canvas.height
      ) {
        ctx.putImageData(snapshot.imageData, 0, 0);
      } else if (typeof document !== "undefined") {
        // Gracefully rescale if window DPR changed while previewing.
        const temp = document.createElement("canvas");
        temp.width = snapshot.imageData.width;
        temp.height = snapshot.imageData.height;
        const tempCtx = temp.getContext("2d");
        if (tempCtx) {
          tempCtx.putImageData(snapshot.imageData, 0, 0);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(temp, 0, 0, canvas.width, canvas.height);
        }
      }
      dirtyInkFlag = canvasHasVisibleInk(canvas);
    } else {
      dirtyInkFlag = false;
    }
    onStrokeChange?.(dirtyInkFlag);
  };

  const loadImageOntoCanvas = (imageUrl: string): Promise<boolean> => {
    if (
      !imageUrl ||
      typeof Image === "undefined" ||
      canvas.width <= 0 ||
      canvas.height <= 0
    ) {
      return Promise.resolve(false);
    }
    return new Promise<boolean>((resolve) => {
      const img = new Image();
      img.decoding = "async";
      img.onload = () => {
        const ctx = getContext();
        if (!ctx || canvas.width <= 0 || canvas.height <= 0) {
          resolve(false);
          return;
        }
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = "source-over";
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = "high";

        const natW = Math.max(1, img.naturalWidth || canvas.width);
        const natH = Math.max(1, img.naturalHeight || canvas.height);
        const ratio = natW / natH;
        const pad = Math.round(Math.min(canvas.width, canvas.height) * 0.04);
        const availW = Math.max(1, canvas.width - pad * 2);
        const availH = Math.max(1, canvas.height - pad * 2);

        let drawW = availW;
        let drawH = availH;
        if (availW / availH > ratio) {
          drawH = availH;
          drawW = drawH * ratio;
        } else {
          drawW = availW;
          drawH = drawW / ratio;
        }
        const drawX = (canvas.width - drawW) * 0.5;
        const drawY = (canvas.height - drawH) * 0.5;
        ctx.drawImage(img, drawX, drawY, drawW, drawH);

        dirtyInkFlag = canvasHasVisibleInk(canvas);
        onStrokeChange?.(dirtyInkFlag);
        resolve(dirtyInkFlag);
      };
      img.onerror = () => {
        resolve(false);
      };
      img.src = imageUrl;
    });
  };

  const exportReferencePng = (): string | undefined =>
    exportSketchOnPlainWhitePng(canvas);

  const destroy = (): void => {
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerup", endStroke);
    canvas.removeEventListener("pointercancel", endStroke);
  };

  return {
    resize,
    clear,
    setInteractive,
    setTool,
    getTool: () => tool,
    getPenSize,
    getEraserSize,
    cyclePenSize,
    cycleEraserSize,
    hasInk,
    captureSnapshot,
    restoreSnapshot,
    loadImageOntoCanvas,
    exportReferencePng,
    destroy,
  };
}
