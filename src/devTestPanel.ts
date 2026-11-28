import {
  compileNpcLoop,
  generateDrawing,
  getApiStatus,
  getApiTransport,
} from "./apiClient";
import type {
  ApiErrorPayload,
  ApiStatusResult,
  CompiledNpcLoop,
  DrawingKind,
  EspressoDrawResult,
} from "./apiTypes";

export interface DevTestPanelOptions {
  stage: HTMLElement;
}

function formatError(error: ApiErrorPayload): string {
  const parts = [`HTTP ${error.status}`, error.code];
  if (error.retryAfterSeconds !== undefined) {
    parts.push(`retry after ${error.retryAfterSeconds}s`);
  }
  return `[${parts.join(" · ")}] ${error.message}`;
}

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function renderStatusSummary(
  container: HTMLElement,
  status: ApiStatusResult,
): void {
  container.replaceChildren();
  const transport = getApiTransport().toUpperCase();
  const items: ReadonlyArray<{ label: string; ok: boolean }> = [
    { label: `Transport: ${transport}`, ok: true },
    {
      label: `Espresso: ${status.espressoConfigured ? "Ready" : "Missing key"}`,
      ok: status.espressoConfigured,
    },
    {
      label: `Gemini: ${status.geminiConfigured ? "Ready" : "Missing key"}`,
      ok: status.geminiConfigured,
    },
    {
      label: `SVG cache: ${status.cache.memoryEntries} mem / ${status.cache.diskEntries} disk`,
      ok: true,
    },
  ];

  for (const item of items) {
    const pill = document.createElement("span");
    pill.className = item.ok ? "dev-pill dev-pill-ok" : "dev-pill dev-pill-warn";
    pill.textContent = item.label;
    container.appendChild(pill);
  }
}

function renderCompiledLoop(
  container: HTMLElement,
  loop: CompiledNpcLoop,
  model: string,
  elapsedMs: number,
  onUseSuggestion: (prompt: string) => void,
): void {
  container.replaceChildren();

  const meta = document.createElement("div");
  meta.className = "dev-meta";
  meta.textContent = `${loop.npcName} (${loop.role}) · ${loop.loopMode} · ${loop.tickScale} · ${model} · ${elapsedMs}ms`;
  container.appendChild(meta);

  const summary = document.createElement("p");
  summary.className = "dev-summary";
  summary.textContent = loop.summary;
  container.appendChild(summary);

  const list = document.createElement("ol");
  list.className = "dev-step-list";
  for (const step of loop.steps) {
    const li = document.createElement("li");
    const extra = step.condition ? ` [if ${step.condition}]` : "";
    li.textContent = `${step.action} @ ${step.target} (${step.durationTicks}t)${extra} — ${step.summary}`;
    list.appendChild(li);
  }
  container.appendChild(list);

  if (loop.reactions.length > 0) {
    const reactTitle = document.createElement("div");
    reactTitle.className = "dev-subtitle";
    reactTitle.textContent = "Reactions";
    container.appendChild(reactTitle);

    const reactList = document.createElement("ul");
    reactList.className = "dev-step-list";
    for (const reaction of loop.reactions) {
      const li = document.createElement("li");
      li.textContent = `[${reaction.priority}] ${reaction.trigger} -> ${reaction.response}`;
      reactList.appendChild(li);
    }
    container.appendChild(reactList);
  }

  const suggestionRow = document.createElement("div");
  suggestionRow.className = "dev-suggestion-row";

  const suggestionText = document.createElement("span");
  suggestionText.className = "dev-meta";
  suggestionText.textContent = `F13 suggestion: "${loop.drawingPromptSuggestion}"`;
  suggestionRow.appendChild(suggestionText);

  const useBtn = document.createElement("button");
  useBtn.type = "button";
  useBtn.className = "dev-mini-btn";
  useBtn.textContent = "Use in F13";
  useBtn.addEventListener("click", () => {
    onUseSuggestion(loop.drawingPromptSuggestion);
  });
  suggestionRow.appendChild(useBtn);
  container.appendChild(suggestionRow);

  const details = document.createElement("details");
  details.className = "dev-json-details";
  const detailsSummary = document.createElement("summary");
  detailsSummary.textContent = "Raw JSON";
  const pre = document.createElement("pre");
  pre.className = "dev-json-pre";
  pre.textContent = JSON.stringify(loop, null, 2);
  details.append(detailsSummary, pre);
  container.appendChild(details);
}

export function setupDevTestPanel({ stage }: DevTestPanelOptions): () => void {
  const triggerBtn = document.createElement("button");
  triggerBtn.type = "button";
  triggerBtn.id = "dev-api-toggle";
  triggerBtn.className = "dev-trigger-btn";
  triggerBtn.setAttribute("aria-expanded", "false");
  triggerBtn.setAttribute("aria-controls", "dev-api-panel");
  triggerBtn.title = "Open API verification panel (F13 Espresso & Gemini)";
  triggerBtn.textContent = "API Test";

  const mapOverlay = document.createElement("div");
  mapOverlay.className = "dev-map-overlay";
  mapOverlay.hidden = true;
  const mapOverlayImg = document.createElement("img");
  mapOverlayImg.className = "dev-map-overlay-img";
  mapOverlayImg.alt = "Generated SVG preview on parchment";
  mapOverlay.appendChild(mapOverlayImg);

  const panel = document.createElement("aside");
  panel.id = "dev-api-panel";
  panel.className = "dev-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "API verification panel");

  const header = document.createElement("div");
  header.className = "dev-panel-header";
  const title = document.createElement("h2");
  title.className = "dev-panel-title";
  title.textContent = "Cartographer API Verification";
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "dev-mini-btn";
  closeBtn.textContent = "Close";
  header.append(title, closeBtn);

  const statusBar = document.createElement("div");
  statusBar.className = "dev-status-bar";
  statusBar.textContent = "Checking API status...";

  // --- F13 Espresso Section ---
  const espressoSection = document.createElement("section");
  espressoSection.className = "dev-section";

  const espressoHeading = document.createElement("h3");
  espressoHeading.className = "dev-section-title";
  espressoHeading.textContent = "F13 Espresso · SVG Drawing";

  const espressoControls = document.createElement("div");
  espressoControls.className = "dev-row";

  const kindSelect = document.createElement("select");
  kindSelect.className = "dev-select";
  kindSelect.setAttribute("aria-label", "Drawing kind");
  for (const kind of ["auto", "map", "npc", "drawing", "diagram", "chart"] as const) {
    const opt = document.createElement("option");
    opt.value = kind;
    opt.textContent = kind;
    kindSelect.appendChild(opt);
  }

  const promptInput = document.createElement("input");
  promptInput.type = "text";
  promptInput.className = "dev-input";
  promptInput.value = "a medieval brass compass rose";
  promptInput.placeholder = "Describe a map, landmark, or NPC...";
  promptInput.setAttribute("aria-label", "F13 Espresso prompt");

  espressoControls.append(kindSelect, promptInput);

  const espressoFlags = document.createElement("div");
  espressoFlags.className = "dev-flags-row";

  const labelsCheck = document.createElement("input");
  labelsCheck.type = "checkbox";
  const labelsLabel = document.createElement("label");
  labelsLabel.className = "dev-checkbox";
  labelsLabel.append(labelsCheck, document.createTextNode("Labels"));

  const bypassCheck = document.createElement("input");
  bypassCheck.type = "checkbox";
  const bypassLabel = document.createElement("label");
  bypassLabel.className = "dev-checkbox";
  bypassLabel.append(bypassCheck, document.createTextNode("Bypass cache"));

  const drawBtn = document.createElement("button");
  drawBtn.type = "button";
  drawBtn.className = "dev-action-btn";
  drawBtn.textContent = "Generate SVG";

  const toggleOverlayBtn = document.createElement("button");
  toggleOverlayBtn.type = "button";
  toggleOverlayBtn.className = "dev-mini-btn";
  toggleOverlayBtn.textContent = "Pin on map";
  toggleOverlayBtn.hidden = true;

  espressoFlags.append(labelsLabel, bypassLabel, drawBtn, toggleOverlayBtn);

  const espressoOutput = document.createElement("div");
  espressoOutput.className = "dev-output";

  espressoSection.append(
    espressoHeading,
    espressoControls,
    espressoFlags,
    espressoOutput,
  );

  // --- Gemini NPC Behavior Loop Section ---
  const geminiSection = document.createElement("section");
  geminiSection.className = "dev-section";

  const geminiHeading = document.createElement("h3");
  geminiHeading.className = "dev-section-title";
  geminiHeading.textContent = "Gemini · NPC Behavior Loop";

  const npcMetaRow = document.createElement("div");
  npcMetaRow.className = "dev-row";

  const npcNameInput = document.createElement("input");
  npcNameInput.type = "text";
  npcNameInput.className = "dev-input";
  npcNameInput.value = "Alden the Ferryman";
  npcNameInput.placeholder = "NPC name";
  npcNameInput.setAttribute("aria-label", "NPC name");

  const npcRoleInput = document.createElement("input");
  npcRoleInput.type = "text";
  npcRoleInput.className = "dev-input";
  npcRoleInput.value = "harbor ferryman";
  npcRoleInput.placeholder = "NPC role";
  npcRoleInput.setAttribute("aria-label", "NPC role");

  npcMetaRow.append(npcNameInput, npcRoleInput);

  const npcInstructionInput = document.createElement("textarea");
  npcInstructionInput.className = "dev-textarea";
  npcInstructionInput.rows = 3;
  npcInstructionInput.value =
    "Check the mooring ropes at North Dock at dawn, ferry travelers across the river until afternoon, trade lantern oil at Market Square, then rest at the River Tavern at dusk.";
  npcInstructionInput.setAttribute("aria-label", "NPC behavior instruction");

  const geminiActions = document.createElement("div");
  geminiActions.className = "dev-flags-row";
  const compileBtn = document.createElement("button");
  compileBtn.type = "button";
  compileBtn.className = "dev-action-btn";
  compileBtn.textContent = "Compile Loop";
  geminiActions.appendChild(compileBtn);

  const geminiOutput = document.createElement("div");
  geminiOutput.className = "dev-output";

  geminiSection.append(
    geminiHeading,
    npcMetaRow,
    npcInstructionInput,
    geminiActions,
    geminiOutput,
  );

  panel.append(header, statusBar, espressoSection, geminiSection);
  stage.append(mapOverlay, triggerBtn, panel);

  let latestSvg: string | undefined;
  let overlayPinned = false;
  let isOpen = false;

  const updateOverlay = (): void => {
    if (overlayPinned && latestSvg) {
      mapOverlayImg.src = svgToDataUrl(latestSvg);
      mapOverlay.hidden = false;
      toggleOverlayBtn.textContent = "Hide from map";
    } else {
      mapOverlay.hidden = true;
      toggleOverlayBtn.textContent = "Pin on map";
    }
  };

  const refreshStatus = async (): Promise<void> => {
    const res = await getApiStatus();
    if (res.ok) {
      renderStatusSummary(statusBar, res.data);
    } else {
      statusBar.textContent = formatError(res.error);
    }
  };

  const setOpen = (open: boolean): void => {
    isOpen = open;
    panel.hidden = !open;
    triggerBtn.setAttribute("aria-expanded", String(open));
    if (open) {
      void refreshStatus();
    }
  };

  const renderEspressoResult = (
    data: EspressoDrawResult,
    elapsedMs: number,
  ): void => {
    espressoOutput.replaceChildren();
    latestSvg = data.svg;
    toggleOverlayBtn.hidden = false;
    updateOverlay();

    const meta = document.createElement("div");
    meta.className = "dev-meta";
    const cacheTag = data.cached ? `CACHE (${data.cacheLayer.toUpperCase()})` : "LIVE";
    meta.textContent = `${cacheTag} · ${elapsedMs}ms · ${Math.round(data.svg.length / 1024)} KB · key ${data.cacheKey.slice(0, 10)}…`;
    espressoOutput.appendChild(meta);

    const previewBox = document.createElement("div");
    previewBox.className = "dev-svg-preview";
    const img = document.createElement("img");
    img.src = svgToDataUrl(data.svg);
    img.alt = data.resolvedPrompt;
    previewBox.appendChild(img);
    espressoOutput.appendChild(previewBox);
  };

  const onToggleClick = (): void => {
    setOpen(!isOpen);
  };

  const onCloseClick = (): void => {
    setOpen(false);
  };

  const onOverlayToggleClick = (): void => {
    overlayPinned = !overlayPinned;
    updateOverlay();
  };

  const onDrawClick = async (): Promise<void> => {
    drawBtn.disabled = true;
    espressoOutput.className = "dev-output";
    espressoOutput.textContent =
      "Generating SVG via F13 Espresso (rate-limited to 2 req/s, max_retries: 0)...";
    const started = performance.now();
    try {
      const result = await generateDrawing({
        prompt: promptInput.value,
        kind: kindSelect.value as DrawingKind,
        labels: labelsCheck.checked,
        bypassCache: bypassCheck.checked,
      });
      const elapsedMs = Math.round(performance.now() - started);
      if (result.ok) {
        renderEspressoResult(result.data, elapsedMs);
      } else {
        espressoOutput.className = "dev-output dev-output-error";
        espressoOutput.textContent = formatError(result.error);
      }
      void refreshStatus();
    } finally {
      drawBtn.disabled = false;
    }
  };

  const onCompileClick = async (): Promise<void> => {
    compileBtn.disabled = true;
    geminiOutput.className = "dev-output";
    geminiOutput.textContent = "Compiling structured NPC behavior loop via Gemini...";
    const started = performance.now();
    try {
      const result = await compileNpcLoop({
        npcName: npcNameInput.value,
        role: npcRoleInput.value,
        instruction: npcInstructionInput.value,
      });
      const elapsedMs = Math.round(performance.now() - started);
      if (result.ok) {
        renderCompiledLoop(
          geminiOutput,
          result.data.loop,
          result.data.model,
          elapsedMs,
          (suggestedPrompt) => {
            kindSelect.value = "npc";
            promptInput.value = suggestedPrompt;
            promptInput.focus();
          },
        );
      } else {
        geminiOutput.className = "dev-output dev-output-error";
        geminiOutput.textContent = formatError(result.error);
      }
    } finally {
      compileBtn.disabled = false;
    }
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && isOpen) {
      setOpen(false);
    }
  };

  triggerBtn.addEventListener("click", onToggleClick);
  closeBtn.addEventListener("click", onCloseClick);
  toggleOverlayBtn.addEventListener("click", onOverlayToggleClick);
  drawBtn.addEventListener("click", () => {
    void onDrawClick();
  });
  compileBtn.addEventListener("click", () => {
    void onCompileClick();
  });
  window.addEventListener("keydown", onKeyDown);

  return () => {
    window.removeEventListener("keydown", onKeyDown);
    mapOverlay.remove();
    triggerBtn.remove();
    panel.remove();
  };
}
