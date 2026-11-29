import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { buildInkPrompt } from "../src/inkStyle.ts";
import { ALL_PREBUILT_ASSETS } from "../src/prebuiltLibrary.ts";
import { sanitizeSvgMarkup } from "../src/svgSanitizer.ts";
import { INK_ICON_DIR_RELATIVE, INK_UI_ICONS } from "../src/uiIcons.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

const DEFAULT_ESPRESSO_BASE_URL =
  "https://ls-espresso-openai-yezmxbhcwq-ew.a.run.app/v1";

const ICON_STYLE_SUFFIX =
  "calligraphic dip pen black ink icon drawing with expressive curves, fine pen hatching, open white interior, no grey shading";
const BOLD_ICON_STYLE_SUFFIX =
  "bold calligraphic dip pen black ink emblem icon with thick expressive ink outlines, open white interior, no grey shading";
const ROAD_TILE_STYLE_SUFFIX =
  "bold hand-inked dip pen black ink illustration, crisp dark outlines, open unshaded white spaces, clear gaps between lines, sparse curved ink hatching, no grey shading, no solid black fills, no people";

const SVG_DRAWABLE_RE =
  /<(?:path|rect|circle|ellipse|polygon|polyline|line|text)\b/i;

function loadDotEnv(envPath) {
  const vars = {};
  if (!fs.existsSync(envPath)) {
    return vars;
  }
  const text = fs.readFileSync(envPath, "utf8");
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const cleaned = line.startsWith("export ") ? line.slice(7).trim() : line;
    const eq = cleaned.indexOf("=");
    if (eq <= 0) continue;
    const key = cleaned.slice(0, eq).trim();
    let val = cleaned.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    } else {
      const commentIdx = val.search(/\s+#/);
      if (commentIdx >= 0) val = val.slice(0, commentIdx).trim();
    }
    vars[key] = val;
  }
  return vars;
}

function isValidSvgFile(filePath) {
  try {
    const content = fs.readFileSync(filePath, "utf8");
    const start = content.search(/<svg\b/i);
    const end = content.search(/<\/svg>/i);
    return (
      start >= 0 &&
      end > start &&
      SVG_DRAWABLE_RE.test(content.slice(start, end)) &&
      content.length > 350
    );
  } catch {
    return false;
  }
}

function extractSvgFromResponse(body) {
  if (!body || typeof body !== "object") return undefined;
  const fromChoice = body?.choices?.[0]?.message?.content;
  if (typeof fromChoice === "string" && /<svg\b/i.test(fromChoice) && /<\/svg>/i.test(fromChoice)) {
    return fromChoice;
  }
  const fromImg = body?.generated_image?.svg;
  if (typeof fromImg === "string" && /<svg\b/i.test(fromImg) && /<\/svg>/i.test(fromImg)) {
    return fromImg;
  }
  return undefined;
}

function parseSvgDimensions(svgText) {
  const vbMatch = svgText.match(/viewBox=["']\s*([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s*["']/i);
  if (vbMatch) {
    const w = Number.parseFloat(vbMatch[3]);
    const h = Number.parseFloat(vbMatch[4]);
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      return { intrinsicWidth: w, intrinsicHeight: h, aspectRatio: Number((w / h).toFixed(4)) };
    }
  }
  const wMatch = svgText.match(/\bwidth=["']\s*([\d.]+)/i);
  const hMatch = svgText.match(/\bheight=["']\s*([\d.]+)/i);
  const w = wMatch ? Number.parseFloat(wMatch[1]) : 1024;
  const h = hMatch ? Number.parseFloat(hMatch[1]) : 1024;
  return {
    intrinsicWidth: Number.isFinite(w) && w > 0 ? w : 1024,
    intrinsicHeight: Number.isFinite(h) && h > 0 ? h : 1024,
    aspectRatio: Number(((w || 1024) / (h || 1024)).toFixed(4)),
  };
}

function buildPrimaryPrompt(spec) {
  switch (spec.promptMode) {
    case "icon":
      return `${spec.subject}, ${ICON_STYLE_SUFFIX}`;
    case "bold-icon":
      return `${spec.subject}, ${BOLD_ICON_STYLE_SUFFIX}`;
    case "road-swatch":
      return `${spec.subject}, ${ROAD_TILE_STYLE_SUFFIX}`;
    case "npc":
      return buildInkPrompt({
        subject: spec.subject,
        scale: spec.scale ?? "town",
        tier: spec.tier ?? 1,
        kind: "npc",
      }).prompt;
    case "sea":
      return buildInkPrompt({
        subject: spec.subject,
        scale: spec.scale ?? "town",
        tier: spec.tier ?? 1,
        kind: "drawing",
        placementZone: "sea",
      }).prompt;
    case "nature":
      return buildInkPrompt({
        subject: spec.subject,
        scale: spec.scale ?? "town",
        tier: spec.tier ?? 1,
        kind: "drawing",
        category: "nature",
      }).prompt;
    case "landmark":
      return buildInkPrompt({
        subject: spec.subject,
        scale: spec.scale ?? "town",
        tier: spec.tier ?? 1,
        kind: "drawing",
        category: "landmark",
      }).prompt;
    case "building":
    default:
      return buildInkPrompt({
        subject: spec.subject,
        scale: spec.scale ?? "town",
        tier: spec.tier ?? 1,
        kind: "drawing",
        category: "structure",
      }).prompt;
  }
}

function buildSimplifiedFallbackPrompt(spec) {
  const safeSubject = spec.subject.replace(/\bmaps?\b/gi, "atlas").replace(/\bcharts?\b/gi, "drawing");
  if (spec.promptMode === "icon" || spec.promptMode === "bold-icon") {
    return `${safeSubject}, black ink dip pen icon illustration, crisp outlines, white background`;
  }
  if (spec.promptMode === "npc") {
    return `full-body standing ${safeSubject}, front view, bold black ink pen illustration, white background`;
  }
  if (spec.promptMode === "road-swatch") {
    return `${safeSubject}, black ink pen drawing, crisp outlines, white background`;
  }
  return `${safeSubject}, flat 2D front elevation medieval black ink dip pen drawing, crisp outlines, white background, no people`;
}

function sanitizeForSpec(rawSvg, spec) {
  if (spec.promptMode === "icon" || spec.promptMode === "bold-icon") {
    return sanitizeSvgMarkup(rawSvg, {
      monochromeInk: true,
      strokeScale: 1.25,
      tightSquareCrop: true,
      iconMode: true,
    });
  }
  if (spec.promptMode === "road-swatch") {
    return sanitizeSvgMarkup(rawSvg, {
      monochromeInk: true,
      silhouetteCutout: false,
    });
  }
  return sanitizeSvgMarkup(rawSvg, {
    monochromeInk: true,
    silhouetteCutout: true,
  });
}

class GlobalRateGate {
  constructor(minIntervalMs = 680) {
    this.minIntervalMs = minIntervalMs;
    this.nextAllowedAt = 0;
    this.chain = Promise.resolve();
  }

  cooldown(ms) {
    const target = Date.now() + ms;
    if (target > this.nextAllowedAt) {
      this.nextAllowedAt = target;
    }
  }

  acquire() {
    const p = this.chain.then(async () => {
      const now = Date.now();
      const wait = Math.max(0, this.nextAllowedAt - now);
      if (wait > 0) {
        await new Promise((r) => setTimeout(r, wait));
      }
      this.nextAllowedAt = Date.now() + this.minIntervalMs;
    });
    this.chain = p.catch(() => {});
    return p;
  }
}

async function callEspresso({ apiKey, baseUrl, prompt, gate, timeoutMs = 180000 }) {
  await gate.acquire();
  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "espresso",
      messages: [{ role: "user", content: prompt }],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : undefined;
  } catch {
    json = undefined;
  }
  if (!res.ok) {
    const retryAfterHeader = res.headers.get("retry-after");
    const retryAfterSec = retryAfterHeader ? Number.parseFloat(retryAfterHeader) : undefined;
    const msg = json?.error?.message ?? text.slice(0, 240);
    const err = new Error(`HTTP ${res.status}: ${msg}`);
    err.status = res.status;
    err.retryAfterSec = Number.isFinite(retryAfterSec) ? retryAfterSec : undefined;
    throw err;
  }
  const svg = extractSvgFromResponse(json);
  if (!svg) {
    const err = new Error("Espresso returned 200 without valid drawable SVG");
    err.status = 502;
    throw err;
  }
  return svg;
}

function writeAtomic(filePath, content) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tmpPath, content, "utf8");
  fs.renameSync(tmpPath, filePath);
}

async function main() {
  const args = process.argv.slice(2);
  const force = args.includes("--force");
  const onlyArg = args.find((a) => a.startsWith("--only="));
  const onlyGroup = onlyArg ? onlyArg.slice("--only=".length).trim() : null;
  const concArg = args.find((a) => a.startsWith("--concurrency="));
  const concurrency = Math.max(1, Math.min(20, Number.parseInt(concArg?.slice("--concurrency=".length) ?? "12", 10) || 12));
  const limitArg = args.find((a) => a.startsWith("--limit="));
  const limit = limitArg ? Number.parseInt(limitArg.slice("--limit=".length), 10) : Infinity;

  const dotEnv = loadDotEnv(path.join(projectRoot, ".env"));
  const apiKey = (process.env.ESPRESSO_API_KEY || dotEnv.ESPRESSO_API_KEY || "").trim();
  const baseUrl = (process.env.ESPRESSO_BASE_URL || dotEnv.ESPRESSO_BASE_URL || DEFAULT_ESPRESSO_BASE_URL).replace(/\/+$/, "");

  if (!apiKey) {
    console.error("[generate-library] ESPRESSO_API_KEY is missing in .env!");
    process.exitCode = 1;
    return;
  }

  const rawCacheDir = path.join(projectRoot, ".cache", "svg", "library-raw");
  fs.mkdirSync(rawCacheDir, { recursive: true });

  // Build combined work queue: any missing core INK_UI_ICONS first + ALL_PREBUILT_ASSETS.
  const coreIconJobs = INK_UI_ICONS.map((icon) => ({
    id: `core-icon:${icon.id}`,
    name: icon.label,
    group: "core-icon",
    subcategory: "Core UI",
    publicRelativePath: path.join("assets", "ink-icons", icon.filename).replace(/\\/g, "/"),
    assetPath: icon.assetPath,
    subject: icon.prompt,
    promptMode: "icon",
    rawPromptOverride: icon.prompt,
    summary: `Core UI icon: ${icon.label}`,
  }));

  const libraryJobs = ALL_PREBUILT_ASSETS.map((spec) => ({
    ...spec,
  }));

  let allJobs = [...coreIconJobs, ...libraryJobs];
  if (onlyGroup) {
    allJobs = allJobs.filter((j) => j.group === onlyGroup);
  }

  const pending = [];
  let skippedExisting = 0;
  for (const job of allJobs) {
    const outPath = path.join(projectRoot, "public", job.publicRelativePath);
    if (!force && isValidSvgFile(outPath)) {
      skippedExisting += 1;
      continue;
    }
    pending.push(job);
    if (pending.length >= limit) break;
  }

  console.log(
    `[generate-library] Total catalog=${allJobs.length} | existing=${skippedExisting} | to_generate=${pending.length} | concurrency=${concurrency}`,
  );

  const gate = new GlobalRateGate(700);
  let completed = 0;
  let failed = 0;
  const failures = [];
  let cursor = 0;
  const startedAt = Date.now();

  async function processJob(job) {
    const outPath = path.join(projectRoot, "public", job.publicRelativePath);
    const rawCachePath = path.join(rawCacheDir, `${job.id.replace(/[^a-z0-9_-]/gi, "_")}.svg`);
    const primaryPrompt = job.rawPromptOverride ?? buildPrimaryPrompt(job);

    let lastErr;
    let promptToUse = primaryPrompt;
    let usedFallback = false;

    for (let attempt = 1; attempt <= 4; attempt += 1) {
      const t0 = Date.now();
      try {
        const rawSvg = await callEspresso({
          apiKey,
          baseUrl,
          prompt: promptToUse,
          gate,
          timeoutMs: 180000,
        });
        writeAtomic(rawCachePath, rawSvg);
        const sanitized = sanitizeForSpec(rawSvg, job);
        writeAtomic(outPath, sanitized.svg);
        completed += 1;
        const sec = ((Date.now() - t0) / 1000).toFixed(1);
        const totalDone = completed + failed;
        const pct = ((totalDone / pending.length) * 100).toFixed(1);
        console.log(
          `  [${totalDone}/${pending.length} ${pct}%] ✓ ${job.group}/${job.id} (${sec}s, ${(sanitized.svg.length / 1024).toFixed(1)}KB${usedFallback ? ", fallback" : ""})`,
        );
        return;
      } catch (err) {
        lastErr = err;
        const status = err?.status;
        if (status === 401) {
          throw err;
        }
        if (status === 422 && !usedFallback) {
          usedFallback = true;
          promptToUse = buildSimplifiedFallbackPrompt(job);
          console.warn(`  ! ${job.id}: 422 on primary prompt; retrying simplified prompt...`);
          continue;
        }
        if (status === 429) {
          const waitSec = Math.max(2, err.retryAfterSec ?? 3);
          gate.cooldown(waitSec * 1000);
          console.warn(`  ! ${job.id}: 429 rate-limited; cooling down ${waitSec}s (attempt ${attempt}/4)`);
          await new Promise((r) => setTimeout(r, waitSec * 1000));
          continue;
        }
        if (attempt < 4) {
          const backoffMs = attempt * 2500;
          console.warn(`  ! ${job.id}: ${err.message} — retrying in ${(backoffMs / 1000).toFixed(1)}s (${attempt}/4)`);
          await new Promise((r) => setTimeout(r, backoffMs));
          continue;
        }
      }
    }

    failed += 1;
    failures.push({ id: job.id, group: job.group, error: lastErr?.message ?? String(lastErr) });
    console.error(`  ✗ ${job.group}/${job.id}: FAILED — ${lastErr?.message ?? lastErr}`);
  }

  let fatalAuthError = null;
  async function worker() {
    while (!fatalAuthError) {
      const idx = cursor;
      cursor += 1;
      if (idx >= pending.length) return;
      try {
        await processJob(pending[idx]);
      } catch (err) {
        if (err?.status === 401) {
          fatalAuthError = err;
          return;
        }
      }
    }
  }

  if (pending.length > 0) {
    const workers = Array.from({ length: Math.min(concurrency, pending.length) }, () => worker());
    await Promise.all(workers);
  }

  if (fatalAuthError) {
    console.error(`[generate-library] FATAL 401 auth error: ${fatalAuthError.message}`);
    process.exitCode = 1;
  }

  // Build manifest.json from all present library assets on disk!
  const manifestItems = [];
  const countsByGroup = {};
  let missingCount = 0;

  for (const spec of ALL_PREBUILT_ASSETS) {
    const filePath = path.join(projectRoot, "public", spec.publicRelativePath);
    if (!isValidSvgFile(filePath)) {
      missingCount += 1;
      continue;
    }
    const svgText = fs.readFileSync(filePath, "utf8");
    const dims = parseSvgDimensions(svgText);
    countsByGroup[spec.group] = (countsByGroup[spec.group] ?? 0) + 1;
    manifestItems.push({
      id: spec.id,
      name: spec.name,
      group: spec.group,
      subcategory: spec.subcategory,
      assetPath: spec.assetPath,
      publicRelativePath: spec.publicRelativePath,
      sizeBytes: Buffer.byteLength(svgText, "utf8"),
      ...dims,
      ...(spec.scale ? { scale: spec.scale } : {}),
      ...(spec.tier !== undefined ? { tier: spec.tier } : {}),
      ...(spec.category ? { category: spec.category } : {}),
      ...(spec.sizeCategory ? { sizeCategory: spec.sizeCategory } : {}),
      ...(spec.recommendedScale !== undefined ? { recommendedScale: spec.recommendedScale } : {}),
      ...(spec.isMainBuilding ? { isMainBuilding: true } : {}),
      ...(spec.isRuler ? { isRuler: true } : {}),
      ...(spec.concealsInside !== undefined ? { concealsInside: spec.concealsInside } : {}),
      ...(spec.supportsRest !== undefined ? { supportsRest: spec.supportsRest } : {}),
      ...(spec.canWork !== undefined ? { canWork: spec.canWork } : {}),
      ...(spec.grantsWorkYield !== undefined ? { grantsWorkYield: spec.grantsWorkYield } : {}),
      ...(spec.cost ? { cost: spec.cost } : {}),
      ...(spec.housingSlots !== undefined ? { housingSlots: spec.housingSlots } : {}),
      ...(spec.housingCost !== undefined ? { housingCost: spec.housingCost } : {}),
      ...(spec.foodUpkeep !== undefined ? { foodUpkeep: spec.foodUpkeep } : {}),
      ...(spec.visitYield ? { visitYield: spec.visitYield } : {}),
      ...(spec.workRoles ? { workRoles: spec.workRoles } : {}),
      ...(spec.npcRole ? { npcRole: spec.npcRole } : {}),
      ...(spec.defaultRoutine ? { defaultRoutine: spec.defaultRoutine } : {}),
      ...(spec.roadStyleKind ? { roadStyleKind: spec.roadStyleKind } : {}),
      summary: spec.summary,
    });
  }

  const manifestPath = path.join(projectRoot, "public", "assets", "library", "manifest.json");
  const manifest = {
    version: 1,
    generatedAt: new Date().toISOString(),
    generator: "F13 Espresso",
    totalAssets: manifestItems.length,
    missingAssets: missingCount,
    countsByGroup,
    items: manifestItems,
  };
  writeAtomic(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);

  const elapsedSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(
    `\n[generate-library] Done in ${elapsedSec}s! generated=${completed}, skipped=${skippedExisting}, failed=${failed}, manifest_total=${manifestItems.length}, missing=${missingCount}`,
  );
  console.log(`[generate-library] Counts by group:`, countsByGroup);
  if (failures.length > 0) {
    console.error("[generate-library] Failures:", failures);
    process.exitCode = 1;
  }
}

await main();
