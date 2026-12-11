import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const gameRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(gameRoot, "..");
const androidDir = path.join(gameRoot, "android");
const keystorePath = path.join(repoRoot, "cartographer-release.keystore");
const propsPath = path.join(repoRoot, "keystore.properties");
const force = process.argv.includes("--force");

function generateRandomPassword(length = 32) {
  const charset =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#%^&*-_=+";
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += charset[bytes[i] % charset.length];
  }
  return out;
}

if (!fs.existsSync(androidDir)) {
  throw new Error("game/android directory not found. Run `cap add android` first.");
}

if (!force && (fs.existsSync(keystorePath) || fs.existsSync(propsPath))) {
  console.log("Release keystore/properties already exist. Pass --force to regenerate.");
  process.exit(0);
}

if (force && fs.existsSync(keystorePath)) {
  fs.unlinkSync(keystorePath);
}

const storePassword = generateRandomPassword(32);
// PKCS12 keystores share the same password for store and key.
const keyPassword = storePassword;
const keyAlias = "cartographer";

execFileSync(
  "keytool",
  [
    "-genkeypair",
    "-v",
    "-storetype",
    "PKCS12",
    "-keystore",
    keystorePath,
    "-alias",
    keyAlias,
    "-keyalg",
    "RSA",
    "-keysize",
    "4096",
    "-validity",
    "10000",
    "-storepass",
    storePassword,
    "-keypass",
    keyPassword,
    "-dname",
    "CN=Cartographer, OU=Revel Technologies, O=Revel Technologies, L=Unknown, ST=Unknown, C=US",
  ],
  { stdio: "inherit" },
);

const propsContent = [
  `storeFile=cartographer-release.keystore`,
  `storePassword=${storePassword}`,
  `keyAlias=${keyAlias}`,
  `keyPassword=${keyPassword}`,
  "",
].join("\n");

fs.writeFileSync(propsPath, propsContent, { encoding: "utf8", mode: 0o600 });
console.log(`Generated release keystore: ${keystorePath}`);
console.log(`Generated signing properties: ${propsPath}`);
