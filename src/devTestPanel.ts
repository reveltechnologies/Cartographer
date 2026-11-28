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
import { buildInkPrompt, formatStructureLabel } from "./inkStyle";
import type {
  ParchmentItemSnapshot,
  ParchmentLayerController,
  ParchmentLayerRole,
} from "./parchmentLayer";
import { prepareSvgForParchment } from "./svgSanitizer";

export interface DevTestPanelOptions {
  stage: HTMLElement;
  parchmentLayer: ParchmentLayerController;
}

const QUICK_TOWN_PROMPT = "tavern";
const QUICK_MAP_PROMPT = "Iceland with Reykjavík marked";
const QUICK_NPC_PROMPT = "harbor ferryman holding a brass lantern";

function inferLayerRole(kind: DrawingKind, prompt: string): ParchmentLayerRole {
  if (kind === "map" || /^\s*map\b/i.test(prompt)) {
    return "map";
  }
  if (kind === "npc") {
    return "npc";
  }
  return "structure";
}

function formatError(error: ApiErrorPayload): string {
  const parts = [`HTTP ${error.status}`, error.code];
  if (error.retryAfterSeconds !== undefined) {
    parts.push(`retry after ${error.retryAfterSeconds}s`);
  }
  return `[${parts.join(" · ")}] ${error.message}`;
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
  actions: {
    onUseSuggestion: (prompt: string) => void;
    onSpawnWithLoop: (loop: CompiledNpcLoop) => Promise<void>;
    onAttachToSelectedNpc?: (loop: CompiledNpcLoop) => void;
  },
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

  const btnGroup = document.createElement("div");
  btnGroup.className = "dev-quick-row";

  const useBtn = document.createElement("button");
  useBtn.type = "button";
  useBtn.className = "dev-mini-btn";
  useBtn.textContent = "Use in F13";
  useBtn.addEventListener("click", () => {
    actions.onUseSuggestion(loop.drawingPromptSuggestion);
  });

  const spawnBtn = document.createElement("button");
  spawnBtn.type = "button";
  spawnBtn.className = "dev-mini-btn";
  spawnBtn.textContent = "Spawn Ink NPC & Run";
  spawnBtn.addEventListener("click", () => {
    spawnBtn.disabled = true;
    spawnBtn.textContent = "Spawning…";
    void actions.onSpawnWithLoop(loop).finally(() => {
      spawnBtn.disabled = false;
      spawnBtn.textContent = "Spawn Ink NPC & Run";
    });
  });

  btnGroup.append(useBtn, spawnBtn);

  if (actions.onAttachToSelectedNpc) {
    const attachHandler = actions.onAttachToSelectedNpc;
    const attachBtn = document.createElement("button");
    attachBtn.type = "button";
    attachBtn.className = "dev-mini-btn";
    attachBtn.textContent = "Attach to NPC";
    attachBtn.addEventListener("click", () => {
      attachHandler(loop);
    });
    btnGroup.appendChild(attachBtn);
  }

  suggestionRow.appendChild(btnGroup);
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

export function setupDevTestPanel({
  stage,
  parchmentLayer,
}: DevTestPanelOptions): () => void {
  const triggerBtn = document.createElement("button");
  triggerBtn.type = "button";
  triggerBtn.id = "dev-api-toggle";
  triggerBtn.className = "dev-trigger-btn";
  triggerBtn.setAttribute("aria-expanded", "false");
  triggerBtn.setAttribute("aria-controls", "dev-api-panel");
  triggerBtn.dataset["tooltip"] = "Open API, sandbox & cache dev panel";
  triggerBtn.dataset["tooltipPos"] = "top-right";
  triggerBtn.textContent = "API Test";

  const panel = document.createElement("aside");
  panel.id = "dev-api-panel";
  panel.className = "dev-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "API verification panel");

  const header = document.createElement("div");
  header.className = "dev-panel-header";
  const title = document.createElement("h2");
  title.className = "dev-panel-title";
  title.textContent = "Cartographer API & Parchment";
  const closeBtn = document.createElement("button");
  closeBtn.type = "button";
  closeBtn.className = "dev-mini-btn";
  closeBtn.textContent = "Close";
  header.append(title, closeBtn);

  const statusBar = document.createElement("div");
  statusBar.className = "dev-status-bar";
  statusBar.textContent = "Checking API status...";

  // --- Progression & Dev Sandbox Override Section ---
  const sandboxSection = document.createElement("section");
  sandboxSection.className = "dev-section";

  const sandboxRow = document.createElement("div");
  sandboxRow.className = "dev-flags-row";

  const sandboxCheck = document.createElement("input");
  sandboxCheck.type = "checkbox";
  sandboxCheck.id = "dev-sandbox-toggle";
  const sandboxLabel = document.createElement("label");
  sandboxLabel.className = "dev-checkbox";
  sandboxLabel.append(
    sandboxCheck,
    document.createTextNode("Sandbox (free build & all scales)"),
  );

  const grantFundsBtn = document.createElement("button");
  grantFundsBtn.type = "button";
  grantFundsBtn.className = "dev-mini-btn";
  grantFundsBtn.textContent = "+100 Resources";

  sandboxRow.append(sandboxLabel, grantFundsBtn);

  const progressionMeta = document.createElement("div");
  progressionMeta.className = "dev-meta";

  sandboxSection.append(sandboxRow, progressionMeta);

  // --- F13 Espresso Section ---
  const espressoSection = document.createElement("section");
  espressoSection.className = "dev-section";

  const espressoHeadingRow = document.createElement("div");
  espressoHeadingRow.className = "dev-section-head";
  const espressoHeading = document.createElement("h3");
  espressoHeading.className = "dev-section-title";
  espressoHeading.textContent = "F13 Espresso · Parchment SVG";

  const quickRow = document.createElement("div");
  quickRow.className = "dev-quick-row";

  const quickTownBtn = document.createElement("button");
  quickTownBtn.type = "button";
  quickTownBtn.className = "dev-mini-btn";
  quickTownBtn.textContent = "Quick: Tavern";
  quickTownBtn.title = "Generate and place a monochrome town tavern structure";

  const quickMapBtn = document.createElement("button");
  quickMapBtn.type = "button";
  quickMapBtn.className = "dev-mini-btn";
  quickMapBtn.textContent = "Quick: Map";
  quickMapBtn.title = `Generate and place a monochrome map of "${QUICK_MAP_PROMPT}"`;

  const quickNpcBtn = document.createElement("button");
  quickNpcBtn.type = "button";
  quickNpcBtn.className = "dev-mini-btn";
  quickNpcBtn.textContent = "Quick: NPC";
  quickNpcBtn.title = `Generate and place a monochrome "${QUICK_NPC_PROMPT}"`;

  quickRow.append(quickTownBtn, quickMapBtn, quickNpcBtn);
  espressoHeadingRow.append(espressoHeading, quickRow);

  const espressoControls = document.createElement("div");
  espressoControls.className = "dev-row";

  const kindSelect = document.createElement("select");
  kindSelect.className = "dev-select";
  kindSelect.setAttribute("aria-label", "Drawing kind");
  for (const kind of ["auto", "drawing", "map", "npc", "diagram", "chart"] as const) {
    const opt = document.createElement("option");
    opt.value = kind;
    opt.textContent = kind;
    kindSelect.appendChild(opt);
  }

  const promptInput = document.createElement("input");
  promptInput.type = "text";
  promptInput.className = "dev-input";
  promptInput.value = "tavern";
  promptInput.placeholder = "Describe a town structure, map, or NPC...";
  promptInput.setAttribute("aria-label", "F13 Espresso prompt");

  espressoControls.append(kindSelect, promptInput);

  const espressoFlags = document.createElement("div");
  espressoFlags.className = "dev-flags-row";

  const autoPlaceCheck = document.createElement("input");
  autoPlaceCheck.type = "checkbox";
  autoPlaceCheck.checked = true;
  const autoPlaceLabel = document.createElement("label");
  autoPlaceLabel.className = "dev-checkbox";
  autoPlaceLabel.append(autoPlaceCheck, document.createTextNode("Auto-place"));

  const inkStyleCheck = document.createElement("input");
  inkStyleCheck.type = "checkbox";
  inkStyleCheck.checked = true;
  const inkStyleLabel = document.createElement("label");
  inkStyleLabel.className = "dev-checkbox";
  inkStyleLabel.append(inkStyleCheck, document.createTextNode("Monochrome ink"));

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

  const placeStructureBtn = document.createElement("button");
  placeStructureBtn.type = "button";
  placeStructureBtn.className = "dev-mini-btn";
  placeStructureBtn.textContent = "Place Structure";
  placeStructureBtn.hidden = true;

  const placeMapBtn = document.createElement("button");
  placeMapBtn.type = "button";
  placeMapBtn.className = "dev-mini-btn";
  placeMapBtn.textContent = "Place Map";
  placeMapBtn.hidden = true;

  const placeNpcBtn = document.createElement("button");
  placeNpcBtn.type = "button";
  placeNpcBtn.className = "dev-mini-btn";
  placeNpcBtn.textContent = "Place NPC";
  placeNpcBtn.hidden = true;

  espressoFlags.append(
    autoPlaceLabel,
    inkStyleLabel,
    labelsLabel,
    bypassLabel,
    drawBtn,
    placeStructureBtn,
    placeMapBtn,
    placeNpcBtn,
  );

  const espressoOutput = document.createElement("div");
  espressoOutput.className = "dev-output";

  espressoSection.append(
    espressoHeadingRow,
    espressoControls,
    espressoFlags,
    espressoOutput,
  );

  // --- Placed Parchment Layers Section ---
  const placedSection = document.createElement("section");
  placedSection.className = "dev-section";

  const placedHead = document.createElement("div");
  placedHead.className = "dev-section-head";
  const placedHeading = document.createElement("h3");
  placedHeading.className = "dev-section-title";
  placedHeading.textContent = "Placed on Parchment (Multiply)";

  const clearParchmentBtn = document.createElement("button");
  clearParchmentBtn.type = "button";
  clearParchmentBtn.className = "dev-mini-btn";
  clearParchmentBtn.textContent = "Clear all";
  clearParchmentBtn.hidden = true;

  placedHead.append(placedHeading, clearParchmentBtn);

  const placedList = document.createElement("div");
  placedList.className = "dev-placed-list";
  placedSection.append(placedHead, placedList);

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

  panel.append(
    header,
    statusBar,
    sandboxSection,
    espressoSection,
    placedSection,
    geminiSection,
  );
  stage.append(triggerBtn, panel);

  let latestDrawResult: EspressoDrawResult | undefined;
  let latestSubject = "";
  let isOpen = false;

  const renderPlacedList = (
    items: ReadonlyArray<ParchmentItemSnapshot>,
    selectedId: string | null,
  ): void => {
    placedList.replaceChildren();
    clearParchmentBtn.hidden = items.length === 0;

    if (items.length === 0) {
      const empty = document.createElement("div");
      empty.className = "dev-meta";
      empty.textContent =
        "No drawings placed yet. Drag a region on the parchment or generate above.";
      placedList.appendChild(empty);
      return;
    }

    for (const item of items) {
      const row = document.createElement("div");
      row.className =
        item.id === selectedId ? "dev-placed-row dev-placed-row-selected" : "dev-placed-row";

      const selectBtn = document.createElement("button");
      selectBtn.type = "button";
      selectBtn.className = "dev-placed-select";
      const tierTag = item.role === "structure" ? ` T${item.tier}` : "";
      const loopTag =
        item.hasLoop && item.loopStatus
          ? ` ${item.loopStatus === "playing" ? "▸" : item.loopStatus === "completed" ? "✓" : "‖"}`
          : "";
      selectBtn.textContent = `[${item.role.toUpperCase()}${tierTag}${loopTag}] ${item.label} (${Math.round(item.scale * 100)}%)`;
      selectBtn.addEventListener("click", () => {
        parchmentLayer.selectItem(item.id);
      });

      const removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "dev-mini-btn";
      removeBtn.textContent = "×";
      removeBtn.setAttribute("aria-label", `Remove ${item.label}`);
      removeBtn.addEventListener("click", () => {
        parchmentLayer.removeItem(item.id);
      });

      row.append(selectBtn, removeBtn);
      placedList.appendChild(row);
    }
  };

  const unsubscribeParchment = parchmentLayer.subscribe(renderPlacedList);
  const unsubscribeProgression = parchmentLayer.subscribeProgression((snap) => {
    sandboxCheck.checked = snap.sandboxMode;
    progressionMeta.textContent = `Ink ${snap.resources.ink} · Coins ${snap.resources.coins} · Supplies ${snap.resources.supplies} · Housing ${snap.housingUsed}/${snap.housingCapacity} · Renown ${snap.renown} · Unlocked: ${snap.unlockedScales.join(", ")}`;
  });

  sandboxCheck.addEventListener("change", () => {
    parchmentLayer.setSandboxMode(sandboxCheck.checked);
  });

  grantFundsBtn.addEventListener("click", () => {
    parchmentLayer.grantDevResources({ ink: 100, coins: 100, supplies: 100 });
  });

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

  const placeLatestOnParchment = (role: ParchmentLayerRole): void => {
    if (!latestDrawResult) {
      return;
    }
    const subject = latestSubject || latestDrawResult.prompt;
    try {
      parchmentLayer.placeSvg({
        svg: latestDrawResult.svg,
        subject,
        label: formatStructureLabel(subject, 1),
        role,
        scaleLevel: parchmentLayer.getScale(),
        tier: 1,
        cacheKey: latestDrawResult.cacheKey,
        monochromeInk: inkStyleCheck.checked,
      });
    } catch (error) {
      espressoOutput.className = "dev-output dev-output-error";
      espressoOutput.textContent =
        error instanceof Error ? error.message : "Failed to sanitize SVG for parchment.";
    }
  };

  const renderEspressoResult = (
    data: EspressoDrawResult,
    subject: string,
    elapsedMs: number,
    explicitRole?: ParchmentLayerRole,
  ): void => {
    espressoOutput.replaceChildren();
    latestDrawResult = data;
    latestSubject = subject;
    placeStructureBtn.hidden = false;
    placeMapBtn.hidden = false;
    placeNpcBtn.hidden = false;

    let sanitizedDataUrl: string;
    let sizeTag = "";
    try {
      const prepared = prepareSvgForParchment(data.svg, {
        monochromeInk: inkStyleCheck.checked,
      });
      sanitizedDataUrl = prepared.dataUrl;
      sizeTag = ` · ${Math.round(prepared.intrinsicWidth)}×${Math.round(prepared.intrinsicHeight)}`;
    } catch (error) {
      espressoOutput.className = "dev-output dev-output-error";
      espressoOutput.textContent =
        error instanceof Error ? error.message : "Received invalid SVG markup.";
      return;
    }

    if (autoPlaceCheck.checked || explicitRole !== undefined) {
      const role = explicitRole ?? inferLayerRole(data.kind, subject);
      placeLatestOnParchment(role);
    }

    const meta = document.createElement("div");
    meta.className = "dev-meta";
    const cacheTag = data.cached ? `CACHE (${data.cacheLayer.toUpperCase()})` : "LIVE";
    meta.textContent = `${cacheTag} · ${elapsedMs}ms · ${Math.round(data.svg.length / 1024)} KB${sizeTag} · key ${data.cacheKey.slice(0, 10)}…`;
    espressoOutput.appendChild(meta);

    const previewBox = document.createElement("div");
    previewBox.className = "dev-svg-preview";
    const img = document.createElement("img");
    img.src = sanitizedDataUrl;
    img.alt = subject;
    img.draggable = false;
    previewBox.appendChild(img);
    espressoOutput.appendChild(previewBox);
  };

  const runDraw = async (explicitRole?: ParchmentLayerRole): Promise<void> => {
    drawBtn.disabled = true;
    quickTownBtn.disabled = true;
    quickMapBtn.disabled = true;
    quickNpcBtn.disabled = true;
    espressoOutput.className = "dev-output";
    espressoOutput.textContent =
      "Generating monochrome ink SVG via F13 Espresso (rate-limited to 2 req/s, max_retries: 0)...";
    const started = performance.now();
    const rawSubject = promptInput.value.trim();
    const selectedKind = kindSelect.value as DrawingKind;

    let requestPrompt = rawSubject;
    let requestKind = selectedKind;
    if (inkStyleCheck.checked && rawSubject.length > 0) {
      const built = buildInkPrompt({
        subject: rawSubject,
        scale:
          explicitRole === "map" || selectedKind === "map"
            ? "region"
            : parchmentLayer.getScale(),
        tier: 1,
        kind:
          explicitRole === "map"
            ? "map"
            : explicitRole === "npc"
              ? "npc"
              : selectedKind,
      });
      requestPrompt = built.prompt;
      requestKind = built.kind;
    }

    try {
      const result = await generateDrawing({
        prompt: requestPrompt,
        kind: requestKind,
        labels: labelsCheck.checked,
        bypassCache: bypassCheck.checked,
      });
      const elapsedMs = Math.round(performance.now() - started);
      if (result.ok) {
        renderEspressoResult(
          result.data,
          rawSubject || result.data.prompt,
          elapsedMs,
          explicitRole,
        );
      } else {
        espressoOutput.className = "dev-output dev-output-error";
        espressoOutput.textContent = formatError(result.error);
      }
      void refreshStatus();
    } finally {
      drawBtn.disabled = false;
      quickTownBtn.disabled = false;
      quickMapBtn.disabled = false;
      quickNpcBtn.disabled = false;
    }
  };

  const onToggleClick = (): void => {
    setOpen(!isOpen);
  };

  const onCloseClick = (): void => {
    setOpen(false);
  };

  const onCompileClick = async (): Promise<void> => {
    compileBtn.disabled = true;
    geminiOutput.className = "dev-output";
    geminiOutput.textContent = "Compiling structured NPC behavior loop via Gemini...";
    const started = performance.now();
    const mapContext = parchmentLayer.getMapContext();
    try {
      const result = await compileNpcLoop({
        npcName: npcNameInput.value,
        role: npcRoleInput.value,
        instruction: npcInstructionInput.value,
        ...(mapContext !== undefined ? { mapContext } : {}),
      });
      const elapsedMs = Math.round(performance.now() - started);
      if (result.ok) {
        const selectedNpcId = parchmentLayer.getSelectedId();
        const selectedItem = parchmentLayer
          .getItems()
          .find((item) => item.id === selectedNpcId && item.role === "npc");
        const fallbackNpc =
          selectedItem ??
          parchmentLayer
            .getItems()
            .filter((item) => item.role === "npc")
            .at(-1);

        renderCompiledLoop(
          geminiOutput,
          result.data.loop,
          result.data.model,
          elapsedMs,
          {
            onUseSuggestion: (suggestedPrompt) => {
              kindSelect.value = "npc";
              promptInput.value = suggestedPrompt;
              promptInput.focus();
            },
            onSpawnWithLoop: async (compiled) => {
              await parchmentLayer.spawnNpc({
                name: compiled.npcName,
                npcRole: compiled.role,
                appearance: compiled.drawingPromptSuggestion || compiled.role,
                instruction: npcInstructionInput.value,
                compiledLoop: compiled,
                autoPlayLoop: true,
                bypassEconomy: true,
              });
              void refreshStatus();
            },
            ...(fallbackNpc
              ? {
                  onAttachToSelectedNpc: (compiled: CompiledNpcLoop) => {
                    parchmentLayer.attachNpcLoop(
                      fallbackNpc.id,
                      compiled,
                      npcInstructionInput.value,
                      true,
                    );
                    parchmentLayer.selectItem(fallbackNpc.id);
                  },
                }
              : {}),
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
  placeStructureBtn.addEventListener("click", () => {
    placeLatestOnParchment("structure");
  });
  placeMapBtn.addEventListener("click", () => {
    placeLatestOnParchment("map");
  });
  placeNpcBtn.addEventListener("click", () => {
    placeLatestOnParchment("npc");
  });
  quickTownBtn.addEventListener("click", () => {
    kindSelect.value = "drawing";
    promptInput.value = QUICK_TOWN_PROMPT;
    void runDraw("structure");
  });
  quickMapBtn.addEventListener("click", () => {
    kindSelect.value = "map";
    promptInput.value = QUICK_MAP_PROMPT;
    void runDraw("map");
  });
  quickNpcBtn.addEventListener("click", () => {
    kindSelect.value = "npc";
    promptInput.value = QUICK_NPC_PROMPT;
    void runDraw("npc");
  });
  clearParchmentBtn.addEventListener("click", () => {
    parchmentLayer.clear();
  });
  drawBtn.addEventListener("click", () => {
    void runDraw();
  });
  compileBtn.addEventListener("click", () => {
    void onCompileClick();
  });
  window.addEventListener("keydown", onKeyDown);

  return () => {
    unsubscribeParchment();
    unsubscribeProgression();
    window.removeEventListener("keydown", onKeyDown);
    triggerBtn.remove();
    panel.remove();
  };
}
