import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.reveltechnologies.cartographer",
  appName: "Cartographer",
  webDir: "dist",
  android: {
    backgroundColor: "#f4e6c6",
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
