import { CartographerApiService } from "./apiService.js";
import { loadServerConfig } from "./env.js";
import { startApiHttpServer } from "./httpServer.js";

async function main(): Promise<void> {
  const config = loadServerConfig({ cwd: process.cwd() });
  const service = new CartographerApiService({ config });
  const handle = await startApiHttpServer(service, {
    host: "127.0.0.1",
    port: config.port,
  });

  const status = service.getStatus();
  console.log(
    `[Cartographer API] Listening on ${handle.url} ` +
      `(espresso=${status.espressoConfigured ? "ready" : "missing"}, ` +
      `gemini=${status.geminiConfigured ? "ready" : "missing"}, ` +
      `cacheDir=${status.cache.cacheDir})`,
  );

  const shutdown = (): void => {
    void handle.close().finally(() => {
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

void main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[Cartographer API] Failed to start: ${message}`);
  process.exit(1);
});
