import "./style.css";
import { setupDevTestPanel } from "./devTestPanel";
import { setupFullscreenControl } from "./fullscreen";
import { renderParchment } from "./parchment";
import { createParchmentLayer } from "./parchmentLayer";

function boot(): void {
  const stage = document.getElementById("stage");
  const canvas = document.getElementById("parchment-canvas");
  const fullscreenButton = document.getElementById("fullscreen-toggle");
  const fullscreenNotice = document.getElementById("fullscreen-notice");

  if (
    !(stage instanceof HTMLElement) ||
    !(canvas instanceof HTMLCanvasElement) ||
    !(fullscreenButton instanceof HTMLButtonElement) ||
    !(fullscreenNotice instanceof HTMLElement)
  ) {
    throw new Error("Cartographer stage elements failed to initialize.");
  }

  const parchmentLayer = createParchmentLayer({ stage });

  let resizeFrame: number | undefined;
  const redraw = (): void => {
    resizeFrame = undefined;
    const rect = stage.getBoundingClientRect();
    const width = rect.width || window.innerWidth;
    const height = rect.height || window.innerHeight;
    renderParchment(canvas, width, height);
    parchmentLayer.layout();
  };

  const scheduleRedraw = (): void => {
    if (resizeFrame !== undefined) {
      return;
    }
    resizeFrame = window.requestAnimationFrame(redraw);
  };

  redraw();

  window.addEventListener("resize", scheduleRedraw);
  const observer = new ResizeObserver(scheduleRedraw);
  observer.observe(stage);

  setupFullscreenControl({
    button: fullscreenButton,
    notice: fullscreenNotice,
    target: document.documentElement,
  });

  setupDevTestPanel({ stage, parchmentLayer });
}

boot();
