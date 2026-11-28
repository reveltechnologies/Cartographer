import { spawn } from "node:child_process";
import electronPath from "electron";
import { createServer } from "vite";

const viteServer = await createServer({
  configFile: "./vite.config.ts",
});

await viteServer.listen();
const devServerUrl = viteServer.resolvedUrls?.local[0] ?? "http://localhost:5173/";

const env = { ...process.env, VITE_DEV_SERVER_URL: devServerUrl };
delete env.ELECTRON_RUN_AS_NODE;

const electronProcess = spawn(String(electronPath), ["."], {
  stdio: "inherit",
  env,
});

let closing = false;
const shutdown = async (exitCode = 0) => {
  if (closing) {
    return;
  }
  closing = true;
  if (!electronProcess.killed) {
    electronProcess.kill();
  }
  await viteServer.close();
  process.exit(exitCode);
};

electronProcess.on("exit", (code) => {
  if (closing) {
    return;
  }
  closing = true;
  void viteServer.close().finally(() => {
    process.exit(code ?? 0);
  });
});

process.on("SIGINT", () => {
  void shutdown(0);
});

process.on("SIGTERM", () => {
  void shutdown(0);
});
