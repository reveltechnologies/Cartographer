import { defineConfig } from "vite";

const apiPort = process.env["PORT"]?.trim() || "3000";

export default defineConfig({
  base: "./",
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: `http://127.0.0.1:${apiPort}`,
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
