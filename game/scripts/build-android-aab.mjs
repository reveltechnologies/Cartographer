import { execFileSync, execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const gameRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(gameRoot, "..");
const androidDir = path.join(gameRoot, "android");

function resolveAndroidSdk() {
  const candidates = [
    process.env["ANDROID_HOME"],
    process.env["ANDROID_SDK_ROOT"],
    process.env["LOCALAPPDATA"]
      ? path.join(process.env["LOCALAPPDATA"], "Android", "Sdk")
      : undefined,
  ].filter(Boolean);

  for (const dir of candidates) {
    if (dir && fs.existsSync(dir)) {
      return dir;
    }
  }
  throw new Error(
    "Android SDK not found. Set ANDROID_HOME or install Android SDK in %LOCALAPPDATA%\\Android\\Sdk.",
  );
}

function resolveJava21Home() {
  try {
    const javaBin = execSync(process.platform === "win32" ? "where java" : "which java", {
      encoding: "utf8",
    })
      .split(/\r?\n/)[0]
      ?.trim();
    if (javaBin) {
      const candidate = path.resolve(path.dirname(javaBin), "..");
      if (fs.existsSync(path.join(candidate, "bin", process.platform === "win32" ? "javac.exe" : "javac"))) {
        return candidate;
      }
    }
  } catch {
    // fallback to existing JAVA_HOME
  }
  return process.env["JAVA_HOME"];
}

const sdkDir = resolveAndroidSdk();
const javaHome = resolveJava21Home();
const env = {
  ...process.env,
  ANDROID_HOME: sdkDir,
  ANDROID_SDK_ROOT: sdkDir,
  ...(javaHome ? { JAVA_HOME: javaHome } : {}),
};

const localPropsPath = path.join(androidDir, "local.properties");
const escapedSdk = sdkDir.replace(/\\/g, "\\\\").replace(/:/g, "\\:");
fs.writeFileSync(localPropsPath, `sdk.dir=${escapedSdk}\n`, "utf8");

if (!fs.existsSync(path.join(repoRoot, "keystore.properties"))) {
  console.log("No keystore.properties found — generating release keystore at repo root...");
  execFileSync(process.execPath, [path.join(__dirname, "generate-android-keystore.mjs")], {
    cwd: gameRoot,
    env,
    stdio: "inherit",
  });
}

console.log("1/4 Type-checking TypeScript...");
execFileSync(process.execPath, [path.join(gameRoot, "node_modules/typescript/bin/tsc"), "--noEmit"], {
  cwd: gameRoot,
  env,
  stdio: "inherit",
});

console.log("2/4 Building Vite production bundle...");
execFileSync(process.execPath, [path.join(gameRoot, "node_modules/vite/bin/vite.js"), "build"], {
  cwd: gameRoot,
  env,
  stdio: "inherit",
});

console.log("3/4 Syncing Capacitor Android assets...");
execFileSync(
  process.execPath,
  [path.join(gameRoot, "node_modules/@capacitor/cli/bin/capacitor"), "sync", "android"],
  {
    cwd: gameRoot,
    env,
    stdio: "inherit",
  },
);

console.log("4/4 Building signed release AAB (bundleRelease)...");
const isWin = process.platform === "win32";
const gradlew = isWin ? "gradlew.bat" : "./gradlew";
execSync(`${gradlew} bundleRelease`, {
  cwd: androidDir,
  env,
  stdio: "inherit",
});

const aabPath = path.join(androidDir, "app", "build", "outputs", "bundle", "release", "app-release.aab");
if (!fs.existsSync(aabPath)) {
  throw new Error(`Expected AAB output not found at ${aabPath}`);
}
const rootAabPath = path.join(repoRoot, "cartographer-release.aab");
fs.copyFileSync(aabPath, rootAabPath);
const sizeMb = (fs.statSync(rootAabPath).size / (1024 * 1024)).toFixed(2);
console.log(`\nSigned Google Play AAB ready:\n  ${rootAabPath} (${sizeMb} MB)`);
