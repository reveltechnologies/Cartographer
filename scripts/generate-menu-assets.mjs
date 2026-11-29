import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { loadServerConfig } from "../build/electron/api/env.js";
import {
  ESPRESSO_RATE_LIMIT_PER_SECOND,
  ESPRESSO_RATE_LIMIT_WINDOW_MS,
  EspressoClient,
} from "../build/electron/api/espressoClient.js";
import {
  AudioPromptCache,
  GradiumClient,
  GRADIUM_MEDIEVAL_VOICES,
} from "../build/electron/api/gradiumClient.js";
import { SlidingWindowRateLimiter } from "../build/electron/api/rateLimiter.js";
import { SvgPromptCache } from "../build/electron/api/svgCache.js";
import { buildInkPrompt } from "../src/inkStyle.ts";
import { sanitizeSvgMarkup } from "../src/svgSanitizer.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");

const PREBUILT_ITEMS = [
  { id: "castle", filename: "castle.svg", kind: "drawing", category: "structure", subject: "grand medieval stone royal castle keep with crenellated towers, banners, and arched gatehouse" },
  { id: "cottage-1", filename: "cottage-1.svg", kind: "drawing", category: "structure", subject: "cozy medieval half-timbered cottage house with thatched pitched roof, stone chimney, and wooden door" },
  { id: "cottage-2", filename: "cottage-2.svg", kind: "drawing", category: "structure", subject: "quaint medieval stone village house with gabled shingled roof, shutters, and wooden doorway" },
  { id: "tavern", filename: "tavern.svg", kind: "drawing", category: "structure", subject: "medieval wooden tavern inn exterior with steep timber roof, hanging signboard, and arched doorway" },
  { id: "farm", filename: "farm.svg", kind: "drawing", category: "structure", subject: "medieval wooden farm barn with hayloft, low timber fence, and bundled wheat sheaves" },
  { id: "windmill", filename: "windmill.svg", kind: "drawing", category: "structure", subject: "medieval timber and stone windmill tower with four lattice cloth sails" },
  { id: "well", filename: "well.svg", kind: "drawing", category: "landmark", subject: "medieval stone village well with pitched wooden roof and rope bucket" },
  { id: "oak-tree", filename: "oak-tree.svg", kind: "drawing", category: "nature", subject: "ancient gnarled medieval oak tree with leafy crown and spreading roots" },
  { id: "npc-king", filename: "npc-king.svg", kind: "npc", category: "creative", subject: "noble medieval king wearing a crown and long royal cloak holding a scepter" },
  { id: "npc-baker", filename: "npc-baker.svg", kind: "npc", category: "creative", subject: "friendly medieval village baker in an apron carrying a warm loaf of bread" },
  { id: "npc-farmer", filename: "npc-farmer.svg", kind: "npc", category: "creative", subject: "medieval village farmer in tunic and straw hat holding a wooden pitchfork" },
  { id: "npc-guard", filename: "npc-guard.svg", kind: "npc", category: "creative", subject: "medieval town guard in tunic and helmet holding a tall halberd spear" },
];

const PREBUILT_VOICES = [
  { id: "king-greet", filename: "king-greet.wav", voiceId: GRADIUM_MEDIEVAL_VOICES[0].id, text: "Good morrow, citizen!" },
  { id: "king-reply", filename: "king-reply.wav", voiceId: GRADIUM_MEDIEVAL_VOICES[0].id, text: "May the realm prosper!" },
  { id: "baker-greet", filename: "baker-greet.wav", voiceId: GRADIUM_MEDIEVAL_VOICES[2].id, text: "Oh, hi there!" },
  { id: "baker-reply", filename: "baker-reply.wav", voiceId: GRADIUM_MEDIEVAL_VOICES[2].id, text: "Fresh loaves out of the oven!" },
  { id: "farmer-greet", filename: "farmer-greet.wav", voiceId: GRADIUM_MEDIEVAL_VOICES[7].id, text: "Fine weather for the harvest!" },
  { id: "guard-reply", filename: "guard-reply.wav", voiceId: GRADIUM_MEDIEVAL_VOICES[5].id, text: "Hi back! All is well in town!" },
];

function isValidSvg(filePath) {
  try {
    const content = fs.readFileSync(filePath, "utf8");
    return /<svg\b/i.test(content) && /<\/svg>/i.test(content);
  } catch {
    return false;
  }
}

function isValidWav(filePath) {
  try {
    return fs.statSync(filePath).size > 200;
  } catch {
    return false;
  }
}

async function main() {
  const force = process.argv.includes("--force");
  const env = loadServerConfig({ cwd: projectRoot });
  const prebuiltDir = path.join(projectRoot, "public", "assets", "menu", "prebuilt");
  const voicesDir = path.join(projectRoot, "public", "assets", "menu", "voices");
  fs.mkdirSync(prebuiltDir, { recursive: true });
  fs.mkdirSync(voicesDir, { recursive: true });

  const svgCache = new SvgPromptCache({ cacheDir: env.cacheDir });
  const rateLimiter = new SlidingWindowRateLimiter({
    maxRequests: ESPRESSO_RATE_LIMIT_PER_SECOND,
    windowMs: ESPRESSO_RATE_LIMIT_WINDOW_MS,
  });
  const espresso = new EspressoClient({
    apiKey: env.espressoApiKey,
    baseUrl: env.espressoBaseUrl,
    cache: svgCache,
    rateLimiter,
  });

  const audioCache = new AudioPromptCache({ cacheDir: env.audioCacheDir });
  const gradium = new GradiumClient({
    apiKey: env.gradiumApiKey ?? "",
    baseUrl: env.gradiumBaseUrl,
    cache: audioCache,
  });

  console.log(`[generate-menu-assets] Generating ${PREBUILT_ITEMS.length} F13 prebuilt town structures & NPCs…`);
  for (const spec of PREBUILT_ITEMS) {
    const outPath = path.join(prebuiltDir, spec.filename);
    if (!force && isValidSvg(outPath)) {
      console.log(`  ✓ ${spec.id}: exists`);
      continue;
    }
    const built = buildInkPrompt({
      subject: spec.subject,
      scale: "town",
      tier: 1,
      kind: spec.kind,
      category: spec.category,
    });
    const res = await espresso.generateDrawing({ prompt: built.prompt, kind: built.kind });
    const sanitized = sanitizeSvgMarkup(res.svg, {
      monochromeInk: true,
      silhouetteCutout: true,
    });
    fs.writeFileSync(outPath, sanitized.svg, "utf8");
    console.log(`  ✓ ${spec.id}: generated → ${spec.filename}`);
  }

  console.log(`[generate-menu-assets] Generating ${PREBUILT_VOICES.length} Gradium prebuilt NPC voice clips…`);
  for (const spec of PREBUILT_VOICES) {
    const outPath = path.join(voicesDir, spec.filename);
    if (!force && isValidWav(outPath)) {
      console.log(`  ✓ voice '${spec.id}': exists`);
      continue;
    }
    if (!gradium.isConfigured()) {
      console.warn(`  ! voice '${spec.id}': GRADIUM_API_KEY missing; skipped`);
      continue;
    }
    const res = await gradium.synthesizeSpeech({
      text: spec.text,
      voiceId: spec.voiceId,
    });
    const commaIdx = res.audioDataUrl.indexOf(",");
    const wavBuf = Buffer.from(res.audioDataUrl.slice(commaIdx + 1), "base64");
    fs.writeFileSync(outPath, wavBuf);
    console.log(`  ✓ voice '${spec.id}': generated (${wavBuf.byteLength} bytes) → ${spec.filename}`);
  }

  console.log("[generate-menu-assets] All main-menu assets saved permanently to public/assets/menu/!");
}

await main();
