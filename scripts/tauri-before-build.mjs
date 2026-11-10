#!/usr/bin/env node
// Packs the desktop window. This is not the website build.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const index = join(root, "dist-desktop", "index.html");

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

const built = spawnSync(
  process.execPath,
  [join(root, "node_modules", "vite", "bin", "vite.js"), "build", "--config", "vite.desktop.config.ts"],
  { cwd: root, stdio: "inherit" },
);
if ((built.status ?? 1) !== 0) fail("Desktop UI pack failed.");
if (!existsSync(index)) {
  const listing = existsSync(join(root, "dist-desktop")) ? readdirSync(join(root, "dist-desktop")).join(", ") : "(none)";
  fail(`dist-desktop/index.html is missing. Found: ${listing}`);
}
const html = readFileSync(index, "utf8");
if (!html.includes('id="root"') || !/assets\/[^"' ]+\.js/.test(html) || !/assets\/[^"' ]+\.css/.test(html)) {
  fail("Desktop index.html does not load the Stile window.");
}
console.log("Desktop window packed.");
