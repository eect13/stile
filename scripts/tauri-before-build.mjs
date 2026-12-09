#!/usr/bin/env node
// Packs the Stile frontend into dist/ before Tauri bundles the Windows app.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const distDir = join(root, "dist");
const index = join(distDir, "index.html");

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

const built = spawnSync(
  process.execPath,
  [join(root, "node_modules", "vite", "bin", "vite.js"), "build"],
  { cwd: root, stdio: "inherit" },
);
if ((built.status ?? 1) !== 0) fail("Desktop UI build failed.");
if (!existsSync(index)) {
  const listing = existsSync(distDir) ? readdirSync(distDir).join(", ") : "(none)";
  fail(`dist/index.html is missing. Found: ${listing}`);
}
const html = readFileSync(index, "utf8");
if (
  !html.includes('id="root"') ||
  !/assets\/[^"' ]+\.js/.test(html) ||
  !/assets\/[^"' ]+\.css/.test(html)
) {
  fail("dist/index.html does not load the Stile app bundle.");
}
console.log("Stile frontend built.");
