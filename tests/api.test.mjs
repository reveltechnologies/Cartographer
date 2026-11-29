import assert from "node:assert/strict";
import fsp from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import {
  AudioPromptCache,
  GradiumClient,
  GRADIUM_MEDIEVAL_VOICES,
} from "../build/electron/api/gradiumClient.js";
import { CartographerApiService } from "../build/electron/api/apiService.js";
import { loadServerConfig, parseDotEnv, redactSecrets } from "../build/electron/api/env.js";
import {
  ESPRESSO_MAX_RETRIES,
  EspressoClient,
} from "../build/electron/api/espressoClient.js";
import { GeminiNpcCompiler } from "../build/electron/api/geminiClient.js";
import { startApiHttpServer } from "../build/electron/api/httpServer.js";
import { SlidingWindowRateLimiter } from "../build/electron/api/rateLimiter.js";
import { SvgPromptCache } from "../build/electron/api/svgCache.js";
import { ApiServiceError } from "../build/electron/api/types.js";

async function withTempDir(fn) {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), "cartographer-api-test-"));
  try {
    return await fn(dir);
  } finally {
    await fsp.rm(dir, { recursive: true, force: true });
  }
}

test("env loader parses .env cleanly, ignores placeholders, and redacts secrets", async () => {
  const sampleEsp = ["test", "esp", "alpha"].join("-");
  const sampleGem = ["test", "gem", "beta"].join("-");
  const parsed = parseDotEnv(`
    # comment line
    ESPRESSO_API_KEY="${sampleEsp}"
    export GEMINI_API_KEY='${sampleGem}'
    PORT=3456 # inline comment
  `);
  assert.equal(parsed.ESPRESSO_API_KEY, sampleEsp);
  assert.equal(parsed.GEMINI_API_KEY, sampleGem);
  assert.equal(parsed.PORT, "3456");

  await withTempDir(async (dir) => {
    const envPath = path.join(dir, ".env");
    const sampleLoadedGem = ["fixture", "gem", "gamma"].join("-");
    await fsp.writeFile(
      envPath,
      `ESPRESSO_API_KEY=your_f13_espresso_api_key_here\nGEMINI_API_KEY=${sampleLoadedGem}\nPORT=4123\n`,
      "utf8",
    );
    const targetEnv = {};
    const cfg = loadServerConfig({ cwd: dir, envPath, env: targetEnv });
    assert.equal(cfg.espressoApiKey, "");
    assert.equal(cfg.geminiApiKey, sampleLoadedGem);
    assert.equal(cfg.port, 4123);

    const redacted = redactSecrets(
      `Upstream rejected ${sampleLoadedGem} with token ${sampleEsp}`,
      [sampleLoadedGem, sampleEsp],
    );
    assert.equal(redacted.includes(sampleLoadedGem), false);
    assert.equal(redacted.includes(sampleEsp), false);
  });
});

test("sliding-window rate limiter enforces 2 requests/second and respects cooldown", async () => {
  let now = 10_000;
  const acquiredAt = [];
  const limiter = new SlidingWindowRateLimiter({
    maxRequests: 2,
    windowMs: 1_000,
    now: () => now,
    sleep: async (ms) => {
      // Yield a microtask so already-granted callers observe their grant timestamp first.
      await Promise.resolve();
      now += ms;
    },
  });

  await Promise.all([
    limiter.acquire().then(() => acquiredAt.push(now)),
    limiter.acquire().then(() => acquiredAt.push(now)),
    limiter.acquire().then(() => acquiredAt.push(now)),
    limiter.acquire().then(() => acquiredAt.push(now)),
    limiter.acquire().then(() => acquiredAt.push(now)),
  ]);

  assert.deepEqual(acquiredAt, [10_000, 10_000, 11_000, 11_000, 12_000]);

  limiter.applyCooldown(2_500);
  await limiter.acquire();
  assert.equal(now, 14_500);
});

test("EspressoClient enforces max_retries: 0 and cleanly maps 422, 429, 502, 504 errors", async () => {
  await withTempDir(async (dir) => {
    const cache = new SvgPromptCache({ cacheDir: path.join(dir, "svg") });
    const statuses = [
      {
        status: 422,
        headers: { "content-type": "application/json" },
        body: {
          error: {
            code: "unsupported_request",
            message: "This request can't be drawn.",
            param: "messages",
          },
        },
        expectedCode: "unsupported_request",
        expectedRetryable: false,
      },
      {
        status: 429,
        headers: { "content-type": "application/json", "retry-after": "3" },
        body: {
          error: {
            code: "rate_limit_exceeded",
            message: "Too many requests for fixture-esp-429",
          },
        },
        expectedCode: "rate_limit_exceeded",
        expectedRetryable: true,
        expectedRetryAfter: 3,
      },
      {
        status: 502,
        headers: { "content-type": "application/json" },
        body: {
          error: {
            code: "generation_failed",
            message: "Picture could not be made.",
          },
        },
        expectedCode: "generation_failed",
        expectedRetryable: true,
      },
      {
        status: 504,
        headers: { "content-type": "application/json" },
        body: {
          error: {
            code: "timeout",
            message: "Picture took too long.",
          },
        },
        expectedCode: "timeout",
        expectedRetryable: true,
      },
    ];

    for (const scenario of statuses) {
      let callCount = 0;
      const client = new EspressoClient({
        apiKey: "fixture-esp-429",
        maxRetries: ESPRESSO_MAX_RETRIES,
        cache,
        rateLimiter: new SlidingWindowRateLimiter({
          maxRequests: 2,
          windowMs: 1_000,
          sleep: async () => {},
        }),
        fetchImpl: async () => {
          callCount += 1;
          return new Response(JSON.stringify(scenario.body), {
            status: scenario.status,
            headers: scenario.headers,
          });
        },
      });

      assert.equal(client.maxRetries, 0);
      await assert.rejects(
        () => client.generateDrawing({ prompt: `test prompt ${scenario.status}` }),
        (err) => {
          assert.ok(err instanceof ApiServiceError);
          assert.equal(err.status, scenario.status);
          assert.equal(err.code, scenario.expectedCode);
          assert.equal(err.retryable, scenario.expectedRetryable);
          assert.equal(err.message.includes("fixture-esp-429"), false);
          if (scenario.expectedRetryAfter !== undefined) {
            assert.equal(err.retryAfterSeconds, scenario.expectedRetryAfter);
          }
          return true;
        },
      );
      // Verify zero automatic retries.
      assert.equal(callCount, 1);
    }
  });
});

test("EspressoClient caches SVGs in memory and disk by normalized prompt key", async () => {
  await withTempDir(async (dir) => {
    const cacheDir = path.join(dir, "svg-cache");
    let fetchCalls = 0;
    const mockFetch = async (_url, init) => {
      fetchCalls += 1;
      const parsedBody = JSON.parse(String(init?.body ?? "{}"));
      assert.equal(parsedBody.model, "espresso");
      assert.equal(parsedBody.messages[0].content, "map of Iceland with Reykjavík marked");
      return new Response(
        JSON.stringify({
          id: "chatcmpl-1",
          model: "espresso",
          choices: [
            {
              index: 0,
              message: {
                role: "assistant",
                content:
                  '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120"><circle cx="60" cy="60" r="40"/></svg>',
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    };

    const cache1 = new SvgPromptCache({ cacheDir });
    const client1 = new EspressoClient({
      apiKey: "esp-live-key",
      cache: cache1,
      fetchImpl: mockFetch,
    });

    // First call hits upstream.
    const live = await client1.generateDrawing({
      prompt: "Iceland   with Reykjavík marked",
      kind: "map",
    });
    assert.equal(live.cached, false);
    assert.equal(live.cacheLayer, "none");
    assert.equal(fetchCalls, 1);

    // Second call hits in-memory cache with normalized whitespace.
    const memHit = await client1.generateDrawing({
      prompt: "map of Iceland with Reykjavík marked",
      kind: "map",
    });
    assert.equal(memHit.cached, true);
    assert.equal(memHit.cacheLayer, "memory");
    assert.equal(memHit.cacheKey, live.cacheKey);
    assert.equal(fetchCalls, 1);

    // Fresh cache instance loads from disk cache without calling fetch.
    const cache2 = new SvgPromptCache({ cacheDir });
    const client2 = new EspressoClient({
      apiKey: "esp-live-key",
      cache: cache2,
      fetchImpl: mockFetch,
    });
    const diskHit = await client2.generateDrawing({
      prompt: "Iceland with Reykjavík marked",
      kind: "map",
    });
    assert.equal(diskHit.cached, true);
    assert.equal(diskHit.cacheLayer, "disk");
    assert.equal(diskHit.svg, live.svg);
    assert.equal(fetchCalls, 1);
  });
});

test("GeminiNpcCompiler compiles structured NPC behavior loop via x-goog-api-key header", async () => {
  let capturedUrl = "";
  let capturedApiKeyHeader = null;
  const compiler = new GeminiNpcCompiler({
    apiKey: "fixture-gem-loop",
    model: "gemini-3.8-flash",
    fetchImpl: async (url, init) => {
      capturedUrl = String(url);
      capturedApiKeyHeader = new Headers(init?.headers).get("x-goog-api-key");
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      npcName: "Alden",
                      role: "ferryman",
                      summary: "Runs dawn dock checks and river crossings.",
                      loopMode: "repeat",
                      tickScale: "game_minutes",
                      steps: [
                        {
                          id: "dock_check",
                          order: 1,
                          action: "patrol",
                          target: "North Dock",
                          summary: "Inspect mooring lines",
                          durationTicks: 10,
                        },
                        {
                          id: "ferry_run",
                          order: 2,
                          action: "move_to",
                          target: "South Bank",
                          summary: "Ferry passengers across",
                          durationTicks: 25,
                        },
                      ],
                      reactions: [
                        {
                          trigger: "River storm",
                          response: "Secure boat and shelter at tavern",
                          priority: "high",
                        },
                      ],
                      drawingPromptSuggestion:
                        "a medieval harbor ferryman holding a brass lantern",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    },
  });

  const result = await compiler.compileNpcLoop({
    npcName: "Alden",
    role: "ferryman",
    instruction: "Inspect North Dock then ferry travelers to South Bank.",
  });

  assert.equal(capturedUrl.includes("fixture-gem-loop"), false);
  assert.equal(capturedApiKeyHeader, "fixture-gem-loop");
  assert.equal(result.model, "gemini-3.8-flash");
  assert.equal(result.loop.steps.length, 2);
  assert.equal(result.loop.steps[0]?.action, "patrol");
  assert.equal(result.loop.reactions[0]?.priority, "high");
});

test("GeminiNpcCompiler evaluates structure economy and drafts NPCs via structured JSON", async () => {
  let callIndex = 0;
  const compiler = new GeminiNpcCompiler({
    apiKey: "fixture-gem-eval",
    model: "gemini-3.8-flash",
    fetchImpl: async (_url, init) => {
      callIndex += 1;
      assert.equal(new Headers(init?.headers).get("x-goog-api-key"), "fixture-gem-eval");
      if (callIndex === 1) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        cost: { ink: 18, coins: 26, supplies: 10 },
                        housingSlots: 4,
                        visitYield: { ink: 4, coins: 14, supplies: 5 },
                        sizeCategory: "large",
                        summary: "Large town tavern with guest rooms and lively ale trade.",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      npcName: "Bram",
                      role: "tavern keeper",
                      appearance: "medieval tavern keeper wiping a wooden mug",
                      cost: { ink: 8, coins: 14, supplies: 2 },
                      housingCost: 1,
                      summary: "Runs the tavern bar and fetches water.",
                      loopMode: "repeat",
                      tickScale: "game_minutes",
                      steps: [
                        {
                          id: "s1",
                          order: 1,
                          action: "trade",
                          target: "Tavern",
                          summary: "Serve travelers",
                          durationTicks: 10,
                        },
                      ],
                      reactions: [],
                      drawingPromptSuggestion: "medieval tavern keeper wiping a mug",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    },
  });

  const evalRes = await compiler.evaluateStructure({
    subject: "tavern",
    scale: "town",
    tier: 1,
    regionAreaRatio: 0.13,
    widthPx: 360,
    heightPx: 260,
  });
  assert.equal(evalRes.evaluation.housingSlots, 4);
  assert.equal(evalRes.evaluation.cost.coins, 26);
  assert.equal(evalRes.evaluation.visitYield.coins, 14);
  assert.equal(evalRes.evaluation.sizeCategory, "large");
  assert.equal(evalRes.evaluation.concealsInside, true);

  const draftRes = await compiler.draftNpc({
    prompt: "tavern keeper",
    scale: "town",
    mapContext: "Drawn landmarks on parchment: Tavern",
  });
  assert.equal(draftRes.draft.npcName, "Bram");
  assert.equal(draftRes.draft.housingCost, 1);
  assert.equal(draftRes.draft.cost.coins, 14);
  assert.equal(draftRes.draft.canWork, true);
  assert.equal(draftRes.draft.grantsWorkYield, true);
  assert.equal(draftRes.draft.loop.steps[0]?.target, "Tavern");
});

test("GeminiNpcCompiler normalizes single edited steps and flags playful non-working NPCs", async () => {
  let callIndex = 0;
  const compiler = new GeminiNpcCompiler({
    apiKey: "fixture-gem-step",
    model: "gemini-3.8-flash",
    fetchImpl: async () => {
      callIndex += 1;
      if (callIndex === 1) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        id: "home_step",
                        order: 2,
                        action: "wait",
                        target: "Garden of Home 2",
                        summary: "Stay at the garden of Home 2",
                        durationTicks: 8,
                        entersInterior: false,
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      }
      return new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      npcName: "Pip",
                      role: "town joker",
                      appearance: "medieval jester juggling wooden balls",
                      cost: { ink: 6, coins: 8, supplies: 0 },
                      housingCost: 1,
                      canWork: false,
                      grantsWorkYield: false,
                      summary: "Wanders, sings, and jokes with no economic output.",
                      loopMode: "repeat",
                      tickScale: "game_minutes",
                      steps: [
                        {
                          id: "s1",
                          order: 1,
                          action: "interact",
                          target: "Tavern",
                          summary: "Tell jokes outside the tavern",
                          durationTicks: 6,
                          entersInterior: false,
                        },
                      ],
                      reactions: [],
                      drawingPromptSuggestion: "medieval town joker juggling",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      );
    },
  });

  const normalized = await compiler.normalizeNpcStep({
    npcName: "Bram",
    role: "tavern keeper",
    stepIndex: 1,
    currentStep: {
      id: "home_step",
      order: 2,
      action: "rest",
      target: "Home 1",
      summary: "Rest inside Home 1",
      durationTicks: 8,
      entersInterior: true,
    },
    editText: "stay at the garden of home 2",
    mapContext: "Drawn landmarks on parchment: Home 1, Home 2, Tavern",
  });
  assert.equal(normalized.step.id, "home_step");
  assert.equal(normalized.step.order, 2);
  assert.equal(normalized.step.action, "wait");
  assert.equal(normalized.step.target, "Garden of Home 2");
  assert.equal(normalized.step.entersInterior, false);

  const joker = await compiler.draftNpc({
    prompt: "town joker who sings and jokes",
    scale: "town",
  });
  assert.equal(joker.draft.canWork, false);
  assert.equal(joker.draft.grantsWorkYield, false);
  assert.equal(joker.draft.loop.canWork, false);
  assert.equal(joker.draft.loop.grantsWorkYield, false);
});

test("HTTP server exposes health, F13 draw, and Gemini NPC endpoints without leaking keys", async () => {
  await withTempDir(async (dir) => {
    const service = new CartographerApiService({
      config: {
        espressoApiKey: "TOP-SECRET-ESPRESSO-KEY",
        geminiApiKey: "TOP-SECRET-GEMINI-KEY",
        espressoBaseUrl: "https://example.invalid/v1",
        geminiBaseUrl: "https://example.invalid/v1beta",
        geminiModel: "gemini-3.8-flash",
        port: 0,
        cacheDir: path.join(dir, "cache"),
        envFilePath: undefined,
      },
      espressoFetch: async () =>
        new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content:
                    '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64"/></svg>',
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
      geminiFetch: async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        npcName: "Mira",
                        role: "scout",
                        summary: "Patrols ridge and reports to keep.",
                        loopMode: "repeat",
                        tickScale: "phases",
                        steps: [
                          {
                            id: "s1",
                            order: 1,
                            action: "patrol",
                            target: "East Ridge",
                            summary: "Scan valley roads",
                            durationTicks: 15,
                          },
                        ],
                        reactions: [],
                        drawingPromptSuggestion: "a hooded medieval scout with a spyglass",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    });

    const handle = await startApiHttpServer(service, { host: "127.0.0.1", port: 0 });
    try {
      const healthRes = await fetch(`${handle.url}/api/health`);
      assert.equal(healthRes.status, 200);
      const healthText = await healthRes.text();
      assert.equal(healthText.includes("TOP-SECRET-ESPRESSO-KEY"), false);
      assert.equal(healthText.includes("TOP-SECRET-GEMINI-KEY"), false);
      const healthJson = JSON.parse(healthText);
      assert.equal(healthJson.ok, true);
      assert.equal(healthJson.data.espressoConfigured, true);
      assert.equal(healthJson.data.geminiConfigured, true);
      assert.equal(healthJson.data.espressoMaxRetries, 0);
      assert.equal(healthJson.data.espressoRateLimitPerSecond, 2);

      const drawRes = await fetch(`${handle.url}/api/espresso/draw`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: "a wooden watchtower" }),
      });
      assert.equal(drawRes.status, 200);
      const drawJson = await drawRes.json();
      assert.equal(drawJson.ok, true);
      assert.equal(drawJson.data.cached, false);
      assert.ok(drawJson.data.svg.includes("<svg"));

      const loopRes = await fetch(`${handle.url}/api/gemini/compile-npc-loop`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          npcName: "Mira",
          role: "scout",
          instruction: "Patrol East Ridge and report back.",
        }),
      });
      assert.equal(loopRes.status, 200);
      const loopJson = await loopRes.json();
      assert.equal(loopJson.ok, true);
      assert.equal(loopJson.data.loop.npcName, "Mira");
    } finally {
      await handle.close();
    }
  });
});

test("EspressoClient & GeminiNpcCompiler support base64 PNG/JPEG reference images with validation and caching", async () => {
  await withTempDir(async (dir) => {
    const samplePngA =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII=";
    const samplePngB =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

    const capturedPayloads = [];
    const client = new EspressoClient({
      apiKey: "fixture-espresso-ref",
      baseUrl: "https://example.invalid/v1",
      cache: new SvgPromptCache({ cacheDir: path.join(dir, "ref-cache") }),
      fetchImpl: async (_url, init) => {
        capturedPayloads.push(JSON.parse(String(init?.body ?? "{}")));
        return new Response(
          JSON.stringify({
            choices: [
              {
                message: {
                  content: `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><path d="M10 10 L118 118" fill="none" stroke="#111"/></svg>`,
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
    });

    // Reference image + optional text sends OpenAI multimodal content array
    const first = await client.generateDrawing({
      prompt: "stone watchtower matching this reference sketch",
      referenceImage: samplePngA,
      kind: "drawing",
    });
    assert.equal(first.cached, false);
    assert.equal(capturedPayloads.length, 1);
    const firstContent = capturedPayloads[0].messages[0].content;
    assert.ok(Array.isArray(firstContent));
    assert.equal(firstContent[0].type, "image_url");
    assert.equal(firstContent[0].image_url.url, samplePngA);
    assert.equal(firstContent[1].type, "text");

    // Same reference image + prompt hits memory cache
    const cachedHit = await client.generateDrawing({
      prompt: "stone watchtower matching this reference sketch",
      referenceImage: samplePngA,
      kind: "drawing",
    });
    assert.equal(cachedHit.cached, true);
    assert.equal(capturedPayloads.length, 1);

    // Reference image only (empty prompt) is accepted and does not collide with different sketch
    const sketchOnly = await client.generateDrawing({
      referenceImage: samplePngB,
      kind: "drawing",
    });
    assert.equal(sketchOnly.cached, false);
    assert.notEqual(sketchOnly.cacheKey, first.cacheKey);
    const secondContent = capturedPayloads[1].messages[0].content;
    assert.ok(Array.isArray(secondContent));
    assert.equal(secondContent.length, 1);
    assert.equal(secondContent[0].type, "image_url");

    // Rejects empty/shape-less SVG responses explicitly instead of caching or substituting a placeholder
    const emptySvgClient = new EspressoClient({
      apiKey: "fixture-espresso-empty-svg",
      cache: new SvgPromptCache({ cacheDir: path.join(dir, "empty-svg-cache") }),
      rateLimiter: new SlidingWindowRateLimiter({ maxRequests: 10, windowMs: 1000 }),
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            choices: [{ message: { content: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    });
    await assert.rejects(
      () => emptySvgClient.generateDrawing({ prompt: "empty svg check" }),
      (err) => err instanceof ApiServiceError && err.status === 502 && err.code === "invalid_svg_response",
    );
    assert.equal(emptySvgClient.cache.getStats().memoryEntries, 0);
    assert.equal(emptySvgClient.cache.getStats().diskEntries, 0);

    // Rejects invalid MIME type cleanly with 400
    await assert.rejects(
      () => client.generateDrawing({ referenceImage: "data:image/gif;base64,R0lGODlhAQABAAAAACw=" }),
      (err) => err instanceof ApiServiceError && err.status === 400 && err.param === "referenceImage",
    );

    // Rejects >5 MB reference image with 413
    const hugeBase64 = Buffer.alloc(5 * 1024 * 1024 + 64, 1).toString("base64");
    await assert.rejects(
      () => client.generateDrawing({ referenceImage: `data:image/png;base64,${hugeBase64}` }),
      (err) => err instanceof ApiServiceError && err.status === 413 && err.param === "referenceImage",
    );

    // Gemini evaluateStructure sends inlineData and returns inferredSubject when subject is empty
    let capturedGeminiBody;
    const compiler = new GeminiNpcCompiler({
      apiKey: "fixture-gemini-ref",
      model: "gemini-3.8-flash",
      fetchImpl: async (_url, init) => {
        capturedGeminiBody = JSON.parse(String(init?.body ?? "{}"));
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        cost: { ink: 14, coins: 12, supplies: 4 },
                        housingSlots: 0,
                        visitYield: { ink: 6, coins: 2, supplies: 4 },
                        sizeCategory: "large",
                        category: "nature",
                        concealsInside: false,
                        inferredSubject: "Magical Lantern Tree",
                        drawingPrompt:
                          "giant ancient gnarled tree with spreading branches and glowing lanterns hanging from the boughs",
                        summary: "Ancient glowing tree hung with lanterns that inspires passing townsfolk.",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
    });

    const evalRes = await compiler.evaluateStructure({
      referenceImage: samplePngA,
      scale: "town",
      tier: 1,
      regionAreaRatio: 0.1,
      widthPx: 260,
      heightPx: 240,
    });
    assert.equal(evalRes.evaluation.category, "nature");
    assert.equal(evalRes.evaluation.inferredSubject, "Magical Lantern Tree");
    assert.match(evalRes.evaluation.drawingPrompt ?? "", /glowing lanterns/i);
    assert.equal(evalRes.evaluation.housingSlots, 0);
    assert.equal(evalRes.evaluation.concealsInside, false);
    assert.equal(evalRes.evaluation.catalogCategory, "Other");
    const geminiParts = capturedGeminiBody.contents[0].parts;
    assert.equal(geminiParts[0].inlineData.mimeType, "image/png");
    assert.ok(geminiParts[0].inlineData.data.length > 10);

    // Gemini categorizeBlueprint returns dynamic shelf category when online and falls back to "Other" on failure
    const catOkCompiler = new GeminiNpcCompiler({
      apiKey: "fixture-gemini-cat",
      model: "gemini-3.8-flash",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: JSON.stringify({ category: "Workshops" }) }],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    });
    const catOk = await catOkCompiler.categorizeBlueprint({
      kind: "structure",
      label: "Blacksmith",
      subject: "blacksmith",
      existingCategories: ["Housing"],
    });
    assert.equal(catOk.category, "Workshops");
    assert.equal(catOk.source, "gemini");

    const catFailCompiler = new GeminiNpcCompiler({
      apiKey: "fixture-gemini-cat",
      model: "gemini-3.8-flash",
      fetchImpl: async () => new Response("error", { status: 503 }),
    });
    const catFail = await catFailCompiler.categorizeBlueprint({
      kind: "structure",
      label: "Mysterious Obelisk",
    });
    assert.equal(catFail.category, "Other");
    assert.equal(catFail.source, "fallback");

    // Gemini draftNpc supports sketch-only & sketch+text via inlineData, validates missing/bad input, and forwards over HTTP
    let capturedNpcDraftBody;
    const npcSketchCompiler = new GeminiNpcCompiler({
      apiKey: "fixture-gemini-npc-sketch",
      model: "gemini-3.8-flash",
      fetchImpl: async (_url, init) => {
        capturedNpcDraftBody = JSON.parse(String(init?.body ?? "{}"));
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        npcName: "Bramble",
                        role: "lantern watchman",
                        appearance: "medieval lantern watchman in a broad cloak holding a brass lamp",
                        cost: { ink: 8, coins: 14, supplies: 2 },
                        housingCost: 1,
                        canWork: true,
                        grantsWorkYield: true,
                        catalogCategory: "Guards",
                        summary: "Patrols lantern posts and checks the town gate.",
                        loopMode: "repeat",
                        tickScale: "game_minutes",
                        steps: [
                          {
                            id: "s1",
                            order: 1,
                            action: "patrol",
                            target: "Town Gate",
                            summary: "Check gate lanterns",
                            durationTicks: 8,
                            entersInterior: false,
                          },
                          {
                            id: "s2",
                            order: 2,
                            action: "interact",
                            target: "Tavern",
                            summary: "Warm hands inside",
                            durationTicks: 6,
                            entersInterior: true,
                          },
                        ],
                        reactions: [
                          { trigger: "nightfall", response: "Raise lantern high", priority: "normal" },
                        ],
                        drawingPromptSuggestion: "medieval watchman carrying a brass lantern",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
    });

    const sketchOnlyNpc = await npcSketchCompiler.draftNpc({
      referenceImage: samplePngA,
      scale: "town",
      mapContext: "Tavern, Town Gate",
      existingCategories: ["Guards"],
    });
    assert.equal(sketchOnlyNpc.draft.npcName, "Bramble");
    assert.equal(sketchOnlyNpc.draft.catalogCategory, "Guards");
    assert.equal(sketchOnlyNpc.draft.housingCost, 1);
    assert.equal(sketchOnlyNpc.draft.canWork, true);
    assert.equal(capturedNpcDraftBody.contents[0].parts[0].inlineData.mimeType, "image/png");

    await assert.rejects(
      () => npcSketchCompiler.draftNpc({}),
      (err) => err instanceof ApiServiceError && err.status === 400 && err.code === "invalid_request",
    );
    await assert.rejects(
      () => npcSketchCompiler.draftNpc({ referenceImage: "data:image/gif;base64,R0lGODlhAQABAAAAACw=" }),
      (err) => err instanceof ApiServiceError && err.status === 400 && err.param === "referenceImage",
    );

    // Gemini evaluateStructureRedraw sends both prior & revised inline images and clamps negative deltaCost >= 0
    let capturedRedrawBody;
    const redrawCompiler = new GeminiNpcCompiler({
      apiKey: "fixture-gemini-redraw",
      model: "gemini-3.8-flash",
      fetchImpl: async (_url, init) => {
        capturedRedrawBody = JSON.parse(String(init?.body ?? "{}"));
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        evaluation: {
                          cost: { ink: 10, coins: 12, supplies: 0 },
                          housingSlots: 2,
                          visitYield: { ink: 0, coins: 0, supplies: 0 },
                          workRoles: [],
                          supportsRest: true,
                          sizeCategory: "small",
                          category: "structure",
                          catalogCategory: "Housing",
                          concealsInside: true,
                          inferredSubject: "Trimmed Cottage",
                          drawingPrompt: "small stone cottage with timber door",
                          summary: "Smaller shelter (+2 housing, no work yield).",
                        },
                        deltaCost: { ink: 3, coins: -15, supplies: -8 },
                        changeSummary: "Removed tavern wing, now a modest cottage.",
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
    });

    const redrawRes = await redrawCompiler.evaluateStructureRedraw({
      previousSubject: "Tavern",
      previousCost: { ink: 18, coins: 28, supplies: 8 },
      previousHousingSlots: 2,
      previousReferenceImage: samplePngA,
      revisedReferenceImage: samplePngB,
      editText: "erase side wing into a small cottage",
      scale: "town",
      regionAreaRatio: 0.05,
    });
    assert.deepEqual(redrawRes.deltaCost, { ink: 3, coins: 0, supplies: 0 });
    assert.equal(redrawRes.evaluation.housingSlots, 2);
    assert.deepEqual(redrawRes.evaluation.visitYield, { ink: 0, coins: 0, supplies: 0 });
    assert.equal(capturedRedrawBody.contents[0].parts.length, 3); // 2 inline images + text prompt
    assert.equal(capturedRedrawBody.contents[0].parts[0].inlineData.mimeType, "image/png");
    assert.equal(capturedRedrawBody.contents[0].parts[1].inlineData.mimeType, "image/png");

    // Gemini evaluateNpcFit evaluates common-sense work & rest readiness
    const fitCompiler = new GeminiNpcCompiler({
      apiKey: "fixture-gemini-fit",
      model: "gemini-3.8-flash",
      fetchImpl: async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        workableStructureIds: [],
                        canWorkNow: false,
                        workIssue: "Orin (blacksmith) needs a forge or smithy to work.",
                        canRestNow: false,
                        restIssue: "Orin has no Rest step in his behavior loop.",
                        stepVerdicts: [
                          {
                            order: 1,
                            structureId: "s-cottage",
                            fitsWork: false,
                            reason: "Cannot forge metal in a plain cottage.",
                          },
                        ],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    });

    const fitRes = await fitCompiler.evaluateNpcFit({
      npcName: "Orin",
      role: "blacksmith",
      canWork: true,
      steps: [{ order: 1, action: "craft", target: "Cottage", summary: "Forge iron" }],
      structures: [
        {
          id: "s-cottage",
          label: "Cottage",
          subject: "cottage",
          housingSlots: 2,
          concealsInside: true,
          supportsRest: true,
          hasWorkYield: false,
          hasPatronConversion: false,
          hasWorkerConversion: false,
        },
      ],
    });
    assert.equal(fitRes.canWorkNow, false);
    assert.match(fitRes.workIssue ?? "", /forge/i);
    assert.equal(fitRes.canRestNow, false);
    assert.match(fitRes.restIssue ?? "", /rest/i);

    // Main Building evaluation guarantees >= +1 all resources, door anchors, recommendedScale & themeAllowed;
    // Off-theme evaluation returns themeAllowed=false with clear warning;
    // locateStructureAnchors returns normalized door/work/rest coordinates over HTTP.
    const medievalService = new CartographerApiService({
      config: {
        espressoApiKey: "test-espresso",
        geminiApiKey: "test-gemini",
        espressoBaseUrl: "https://example.invalid/v1",
        geminiBaseUrl: "https://example.invalid/v1beta",
        geminiModel: "gemini-3.8-flash",
        port: 0,
        cacheDir: path.join(dir, "medieval-cache"),
        envFilePath: undefined,
      },
      geminiFetch: async (_url, init) => {
        const bodyStr = String(init?.body ?? "");
        let payload;
        if (bodyStr.includes("Player Request Text: glass skyscraper")) {
          payload = {
            cost: { ink: 10, coins: 10, supplies: 0 },
            housingSlots: 0,
            visitYield: { ink: 0, coins: 0, supplies: 0 },
            workRoles: [],
            supportsRest: false,
            sizeCategory: "grand",
            recommendedScale: 1.5,
            anchors: { door: { x: 0.5, y: 0.88 } },
            themeAllowed: false,
            themeWarning: "Outside the medieval realm: glass skyscrapers do not belong here.",
            category: "structure",
            catalogCategory: "Other",
            concealsInside: true,
            inferredSubject: "Skyscraper",
            drawingPrompt: "modern skyscraper",
            summary: "Off-theme modern tower.",
          };
        } else if (bodyStr.includes("Locate the normalized")) {
          payload = {
            door: { x: 0.34, y: 0.87 },
            workSpot: { x: 0.34, y: 0.9 },
            restSpot: { x: 0.78, y: 0.88 },
          };
        } else {
          payload = {
            cost: { ink: 35, coins: 40, supplies: 15 },
            housingSlots: 1,
            visitYield: { ink: 0, coins: 2, supplies: 0 },
            workRoles: ["guard"],
            supportsRest: false,
            sizeCategory: "large",
            recommendedScale: 1.35,
            anchors: { door: { x: 0.48, y: 0.87 } },
            themeAllowed: true,
            category: "structure",
            catalogCategory: "Civic",
            concealsInside: true,
            inferredSubject: "Royal Keep",
            drawingPrompt: "flat 2D front elevation of a medieval stone keep with arched doorway",
            summary: "Founding stone keep.",
          };
        }
        return new Response(
          JSON.stringify({
            candidates: [{ content: { parts: [{ text: JSON.stringify(payload) }] } }],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        );
      },
    });

    const handle = await startApiHttpServer(medievalService, { host: "127.0.0.1", port: 0 });
    try {
      const mainRes = await fetch(`${handle.url}/api/gemini/evaluate-structure`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: "Royal Keep",
          scale: "town",
          regionAreaRatio: 0.1,
          isMainBuilding: true,
        }),
      });
      const mainJson = await mainRes.json();
      assert.equal(mainJson.ok, true);
      assert.equal(mainJson.data.evaluation.isMainBuilding, true);
      assert.ok(mainJson.data.evaluation.visitYield.ink >= 1);
      assert.ok(mainJson.data.evaluation.visitYield.coins >= 1);
      assert.ok(mainJson.data.evaluation.visitYield.supplies >= 1);
      assert.ok(mainJson.data.evaluation.housingSlots >= 2);
      assert.equal(mainJson.data.evaluation.supportsRest, true);
      assert.deepEqual(mainJson.data.evaluation.anchors.door, { x: 0.48, y: 0.87 });

      const offRes = await fetch(`${handle.url}/api/gemini/evaluate-structure`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: "glass skyscraper",
          scale: "town",
          regionAreaRatio: 0.1,
        }),
      });
      const offJson = await offRes.json();
      assert.equal(offJson.ok, true);
      assert.equal(offJson.data.evaluation.themeAllowed, false);
      assert.match(offJson.data.evaluation.themeWarning, /medieval/i);

      const anchorRes = await fetch(`${handle.url}/api/gemini/locate-anchors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: "Tavern",
          concealsInside: true,
          imageDataUrl: samplePngA,
        }),
      });
      const anchorJson = await anchorRes.json();
      assert.equal(anchorJson.ok, true);
      assert.deepEqual(anchorJson.data.anchors.door, { x: 0.34, y: 0.87 });
      assert.deepEqual(anchorJson.data.anchors.restSpot, { x: 0.78, y: 0.88 });

      // City scale passes cleanly through HTTP server to Gemini evaluation
      const cityRes = await fetch(`${handle.url}/api/gemini/evaluate-structure`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: "Grand Guildhall",
          scale: "city",
          regionAreaRatio: 0.12,
        }),
      });
      const cityJson = await cityRes.json();
      assert.equal(cityJson.ok, true);
      assert.equal(cityJson.data.evaluation.themeAllowed, true);
    } finally {
      await handle.close();
    }
  });
});

test("GeminiNpcCompiler strips all NPC resource yields, housing, work roles, and conversions outside towns", async () => {
  const compiler = new GeminiNpcCompiler({
    apiKey: "gemini-wild-test-key",
    model: "gemini-3.8-flash",
    fetchImpl: async () =>
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      cost: { ink: 14, coins: 18, supplies: 4 },
                      housingSlots: 2,
                      visitYield: { ink: 5, coins: 4, supplies: 6 },
                      conversion: {
                        input: { ink: 0, coins: 0, supplies: 2 },
                        output: { ink: 0, coins: 8, supplies: 0 },
                        trigger: "worker",
                        description: "2 Food -> 8 Coins",
                      },
                      workRoles: ["woodcutter", "ranger"],
                      supportsRest: true,
                      concealsInside: true,
                      sizeCategory: "large",
                      category: "nature",
                      themeAllowed: true,
                      inferredSubject: "Ancient Pine Forest",
                      drawingPrompt: "flat 2D front elevation of a dense medieval pine forest",
                      summary: "Produces timber and shelters rangers.",
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
  });

  for (const zone of ["wilderness", "sea"]) {
    const res = await compiler.evaluateStructure({
      subject: zone === "sea" ? "sea serpent" : "ancient pine forest",
      scale: "region",
      regionAreaRatio: 0.08,
      placementZone: zone,
    });
    assert.deepEqual(res.evaluation.visitYield, { ink: 0, coins: 0, supplies: 0 });
    assert.equal(res.evaluation.housingSlots, 0);
    assert.deepEqual(res.evaluation.workRoles, []);
    assert.equal(res.evaluation.supportsRest, false);
    assert.equal(res.evaluation.concealsInside, false);
    assert.equal(res.evaluation.conversion, undefined);
  }
});

test("GradiumClient synthesizes WAV via x-api-key, caches audio on memory & disk, and exposes HTTP endpoints", async () => {
  await withTempDir(async (dir) => {
    const fakeWav = Buffer.concat([
      Buffer.from("RIFF", "ascii"),
      Buffer.alloc(64, 7),
    ]);
    let gradiumCalls = 0;
    let capturedKey = null;
    let capturedBody = null;

    const gradiumFetch = async (_url, init) => {
      gradiumCalls += 1;
      capturedKey = new Headers(init?.headers).get("x-api-key");
      capturedBody = JSON.parse(String(init?.body ?? "{}"));
      return new Response(fakeWav, {
        status: 200,
        headers: { "content-type": "audio/wav" },
      });
    };

    const audioCache1 = new AudioPromptCache({ cacheDir: path.join(dir, "audio-cache") });
    const mockGradiumToken = "fixture-gradium-token";
    const client1 = new GradiumClient({
      apiKey: mockGradiumToken,
      cache: audioCache1,
      fetchImpl: gradiumFetch,
    });

    const first = await client1.synthesizeSpeech({
      text: "Oh, hi there!",
      voiceId: GRADIUM_MEDIEVAL_VOICES[0].id,
    });
    assert.equal(first.cached, false);
    assert.equal(first.cacheLayer, "none");
    assert.equal(capturedKey, mockGradiumToken);
    assert.equal(capturedBody.voice_id, GRADIUM_MEDIEVAL_VOICES[0].id);
    assert.equal(capturedBody.output_format, "wav");
    assert.equal(capturedBody.only_audio, true);
    assert.ok(first.audioDataUrl.startsWith("data:audio/wav;base64,"));
    assert.equal(gradiumCalls, 1);

    // Second call with different casing/spacing reuses memory cache (0 Gradium credits!)
    const memHit = await client1.synthesizeSpeech({
      text: "  oh,   hi there! ",
      voiceId: GRADIUM_MEDIEVAL_VOICES[0].id,
    });
    assert.equal(memHit.cached, true);
    assert.equal(memHit.cacheLayer, "memory");
    assert.equal(gradiumCalls, 1);

    // Fresh instance loads from persistent disk cache without hitting Gradium API
    const audioCache2 = new AudioPromptCache({ cacheDir: path.join(dir, "audio-cache") });
    const client2 = new GradiumClient({
      apiKey: mockGradiumToken,
      cache: audioCache2,
      fetchImpl: gradiumFetch,
    });
    const diskHit = await client2.synthesizeSpeech({
      text: "Oh, hi there!",
      voiceId: GRADIUM_MEDIEVAL_VOICES[0].id,
    });
    assert.equal(diskHit.cached, true);
    assert.equal(diskHit.cacheLayer, "disk");
    assert.equal(gradiumCalls, 1);

    // Full HTTP server exposes /api/gradium/voices, /api/gradium/tts, and /api/gemini/script-npc-voices
    const voiceService = new CartographerApiService({
      config: {
        espressoApiKey: "fixture-esp",
        geminiApiKey: "fixture-gem",
        gradiumApiKey: mockGradiumToken,
        espressoBaseUrl: "https://example.invalid/v1",
        geminiBaseUrl: "https://example.invalid/v1beta",
        geminiModel: "gemini-3.8-flash",
        gradiumBaseUrl: "https://example.invalid/api",
        port: 0,
        cacheDir: path.join(dir, "svg-cache"),
        audioCacheDir: path.join(dir, "http-audio-cache"),
        envFilePath: undefined,
      },
      gradiumFetch,
      geminiFetch: async () =>
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        voiceId: GRADIUM_MEDIEVAL_VOICES[1].id,
                        greet: "Good morrow, neighbor!",
                        reply: "Well met, friend!",
                        work: "Fresh herbs ready!",
                        idle: "Peaceful day in town.",
                        stepLines: [{ order: 1, text: "Opening the herb stall!" }],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "content-type": "application/json" } },
        ),
    });

    const handle = await startApiHttpServer(voiceService, { host: "127.0.0.1", port: 0 });
    try {
      const voicesRes = await fetch(`${handle.url}/api/gradium/voices`);
      const voicesJson = await voicesRes.json();
      assert.equal(voicesJson.ok, true);
      assert.equal(voicesJson.data.configured, true);
      assert.ok(voicesJson.data.voices.length >= 6);

      const scriptRes = await fetch(`${handle.url}/api/gemini/script-npc-voices`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          npcName: "Elara",
          role: "Herbalist",
          steps: [{ order: 1, action: "trade", target: "Market", summary: "Open stall" }],
        }),
      });
      const scriptJson = await scriptRes.json();
      assert.equal(scriptJson.ok, true);
      assert.equal(scriptJson.data.voiceId, GRADIUM_MEDIEVAL_VOICES[1].id);
      assert.equal(scriptJson.data.lines.greet, "Good morrow, neighbor!");
      assert.equal(scriptJson.data.stepLines[0].text, "Opening the herb stall!");

      const ttsRes = await fetch(`${handle.url}/api/gradium/tts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: "Good morrow, neighbor!",
          voiceId: GRADIUM_MEDIEVAL_VOICES[1].id,
        }),
      });
      const ttsJson = await ttsRes.json();
      assert.equal(ttsJson.ok, true);
      assert.ok(ttsJson.data.audioDataUrl.startsWith("data:audio/wav;base64,"));
    } finally {
      await handle.close();
    }
  });
});

