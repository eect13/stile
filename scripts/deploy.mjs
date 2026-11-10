#!/usr/bin/env node
// Windows NSIS packer, same path as Atrium.
//   Double-click deploy.bat
//   node scripts/deploy.mjs
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { homedir, platform } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { copyToVibeInstallers } from "./vibe-installers.mjs";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const windows = platform() === "win32";
const out = join(root, "deploy", "windows");
const nsis = join(root, "src-tauri", "target", "release", "bundle", "nsis");

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

if (!windows) {
  fail("Stile's setup.exe is built on Windows, the same way as Atrium.\nDouble-click deploy.bat on that PC. It needs Node and Rust.");
}

function run(command, args, env = process.env) {
  const result = spawnSync(command, args, { cwd: root, stdio: "inherit", env, shell: true, windowsHide: true });
  return result.status ?? 1;
}

const cargoBin = join(homedir(), ".cargo", "bin");
const env = {
  ...process.env,
  PATH: `${cargoBin};${process.env.PATH || ""}`,
};

const npm = "npm.cmd";
const npx = "npx.cmd";
const cli = join(root, "node_modules", "@tauri-apps", "cli");

if (!existsSync(cli)) {
  console.log("npm install...");
  if (run(npm, ["install"], env) !== 0) fail("npm install failed");
}
if (!existsSync(cli)) fail("The Tauri CLI did not install.");

console.log("\nStile — Windows NSIS\n");
// Local bin is already named tauri. Args start at build, same as Atrium.
if (run(npx, ["tauri", "build", "--bundles", "nsis"], env) !== 0) {
  fail("tauri build failed");
}

mkdirSync(out, { recursive: true });
if (!existsSync(nsis)) fail("No NSIS output. The Windows build did not finish.");
const exes = readdirSync(nsis).filter((name) => name.endsWith("-setup.exe") || name.endsWith("_x64-setup.exe"));
if (!exes.length) fail("No setup exe in the NSIS folder.");
for (const name of exes) {
  const dest = join(out, name.replace(/ /g, "-"));
  copyFileSync(join(nsis, name), dest);
  console.log(`  ${dest}`);
  try {
    const copied = copyToVibeInstallers(dest);
    if (copied.kept) console.log(`  kept older file as ${copied.kept}`);
    console.log(copied.same ? `  already in Vibe Installers (same file): ${copied.dest}` : `  ${copied.dest}`);
  } catch (error) {
    console.error(`  could not copy to Desktop\\Vibe Installers: ${error instanceof Error ? error.message : error}`);
  }
}
console.log("\nDone. Install from Desktop\\Vibe Installers.");
