#!/usr/bin/env node
// One double-click Windows setup file. The folder you run this from does not matter.
//
//   node scripts/deploy.mjs
//   node scripts/deploy.mjs --out D:\StileBuild

import { spawn } from "node:child_process";
import { cp, mkdir, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT_MARK = "\n---STILE-SCRIPT---\n";
const PAYLOAD_MARK = "\n---STILE-PAYLOAD---\n";

function argOut() {
  const index = process.argv.indexOf("--out");
  if (index === -1) return path.join(root, "release");
  const value = process.argv[index + 1];
  if (!value || value.startsWith("--")) throw new Error("Pass a folder after --out.");
  return path.resolve(value);
}

function assertSafeOut(outDir) {
  const out = path.resolve(outDir);
  if (out === path.parse(out).root) throw new Error("Refusing to write the installer onto the disk root.");
  const rel = path.relative(root, out);
  const insideProject = rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel));
  if (insideProject && rel !== "release" && !rel.startsWith(`release${path.sep}`)) {
    throw new Error("Inside the project, the installer can only go in release/.");
  }
  const back = path.relative(out, root);
  if (back === "" || (!back.startsWith("..") && !path.isAbsolute(back))) {
    throw new Error("That folder contains the project. Pick release/ or a folder outside it.");
  }
  return out;
}

function run(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, stdio: "inherit", shell: false });
    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`${command} ${args.join(" ")} exited ${code}`));
    });
  });
}

const LAUNCH_SH = `#!/bin/sh
cd "$(CDPATH= cd -- "$(dirname "$0")" && pwd)" || exit 1
exec node "./node_modules/srvx/bin/srvx.mjs" serve --prod --host=127.0.0.1 --port=4173 --static=../../static "./functions/__server.func/index.mjs"
`;

const LAUNCH_CMD = [
  "@echo off",
  'cd /d "%~dp0"',
  "powershell -NoProfile -ExecutionPolicy Bypass -Command \"try { $r = Invoke-WebRequest -UseBasicParsing -TimeoutSec 1 http://127.0.0.1:4173/; if ($r.StatusCode -eq 200) { exit 0 } else { exit 1 } } catch { exit 1 }\"",
  "if %ERRORLEVEL%==0 (",
  "  start \"\" http://127.0.0.1:4173/",
  "  exit /b 0",
  ")",
  "start \"\" cmd /c \"ping -n 3 127.0.0.1 >nul & start http://127.0.0.1:4173/\"",
  "node \".\\node_modules\\srvx\\bin\\srvx.mjs\" serve --prod --host=127.0.0.1 --port=4173 --static=../../static \".\\functions\\__server.func\\index.mjs\"",
  "",
].join("\r\n");

const INSTALL_PS = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem

function Fail([string]$Message) {
  Write-Host ''
  Write-Host $Message
  Write-Host 'Press any key to close.'
  cmd /c pause > $null
  exit 1
}

$node = Get-Command node -ErrorAction SilentlyContinue
if (-not $node) {
  Write-Host ''
  Write-Host 'Stile needs Node.js. The download page will open.'
  Write-Host 'Install Node, then double-click this setup again.'
  Start-Process 'https://nodejs.org/en/download'
  Fail 'Node.js is not installed.'
}

Write-Host ''
Write-Host 'Installing Stile...'

Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
  $_.CommandLine -and (
    $_.CommandLine -like '*\\Stile\\node_modules\\srvx\\*' -or
    $_.CommandLine -like '*\\Stile\\Stile.cmd*'
  )
} | ForEach-Object {
  Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue
}

$dest = Join-Path $env:LOCALAPPDATA 'Stile'
New-Item -ItemType Directory -Force -Path $dest | Out-Null

$zipAt = $pe + $pm.Length
$len = $b.Length - $zipAt
$payload = New-Object byte[] $len
[System.Buffer]::BlockCopy($b, $zipAt, $payload, 0, $len)
$ms = New-Object System.IO.MemoryStream(,$payload)
$zip = New-Object System.IO.Compression.ZipArchive($ms)
foreach ($entry in $zip.Entries) {
  $name = $entry.FullName.Replace('\\', '/')
  if (-not $name -or $name.EndsWith('/')) { continue }
  if ($name.StartsWith('/') -or $name.Split('/') -contains '..') { Fail 'This setup file is damaged.' }
  $target = $dest.TrimEnd('\\') + '\\' + ($name -replace '/', '\\')
  $folder = Split-Path -Parent $target
  if ($folder) { New-Item -ItemType Directory -Force -Path $folder | Out-Null }
  $stream = $entry.Open()
  $file = [System.IO.File]::Create($target)
  $stream.CopyTo($file)
  $file.Dispose()
  $stream.Dispose()
}
$zip.Dispose()
$ms.Dispose()

$shell = New-Object -ComObject WScript.Shell
$desktop = [Environment]::GetFolderPath('Desktop')
$startMenu = Join-Path $env:APPDATA 'Microsoft\\Windows\\Start Menu\\Programs'
foreach ($link in @((Join-Path $desktop 'Stile.lnk'), (Join-Path $startMenu 'Stile.lnk'))) {
  $cut = $shell.CreateShortcut($link)
  $cut.TargetPath = Join-Path $dest 'Stile.cmd'
  $cut.WorkingDirectory = $dest
  $cut.WindowStyle = 7
  $cut.Description = 'Stile'
  $cut.Save()
}

Write-Host 'Stile is on the desktop.'
Start-Process -FilePath (Join-Path $dest 'Stile.cmd')
`.trim();

function stub() {
  const command = [
    "$b=[IO.File]::ReadAllBytes($env:STILE_SETUP)",
    "$nl=[char]10",
    "$a=[Text.Encoding]::ASCII",
    "$sm=$a.GetBytes($nl+'---STILE-SCRIPT---'+$nl)",
    "$pm=$a.GetBytes($nl+'---STILE-PAYLOAD---'+$nl)",
    "$ss=-1",
    "$pe=-1",
    "for($i=0;$i -le $b.Length-$sm.Length;$i++){$ok=$true;for($j=0;$j -lt $sm.Length;$j++){if($b[$i+$j] -ne $sm[$j]){$ok=$false;break}};if($ok){$ss=$i;break}}",
    "for($i=0;$i -le $b.Length-$pm.Length;$i++){$ok=$true;for($j=0;$j -lt $pm.Length;$j++){if($b[$i+$j] -ne $pm[$j]){$ok=$false;break}};if($ok){$pe=$i;break}}",
    "if($ss -lt 0 -or $pe -lt 0 -or $pe -le $ss){Write-Host 'This Stile setup file is damaged.'; exit 1}",
    "$code=[Text.Encoding]::UTF8.GetString($b,$ss+$sm.Length,$pe-($ss+$sm.Length))",
    "iex $code",
  ].join("; ");
  return ["@echo off", "setlocal", 'set "STILE_SETUP=%~f0"', `powershell -NoProfile -ExecutionPolicy Bypass -Command "${command}"`, "exit /b %ERRORLEVEL%", ""].join("\r\n");
}

function zipFiles(files) {
  const parts = [];
  const centrals = [];
  let offset = 0;
  for (const file of files) {
    const mode = file.mode & 0o777;
    const name = Buffer.from(file.name, "utf8");
    const data = file.data;
    const compressed = deflateRawSync(data);
    const sum = crc32(data) >>> 0;
    const local = Buffer.alloc(30 + name.length);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(sum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(name.length, 26);
    name.copy(local, 30);
    const central = Buffer.alloc(46 + name.length);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE((3 << 8) | 20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(sum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(name.length, 28);
    central.writeUInt32LE(mode << 16, 38);
    central.writeUInt32LE(offset, 42);
    name.copy(central, 46);
    centrals.push(central);
    parts.push(local, compressed);
    offset += local.length + compressed.length;
  }
  const centralSize = centrals.reduce((total, part) => total + part.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralSize, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, ...centrals, end]);
}

async function filesIn(dir, base = dir) {
  const found = [];
  for (const name of await readdir(dir)) {
    const full = path.join(dir, name);
    const info = await stat(full);
    if (info.isDirectory()) found.push(...(await filesIn(full, base)));
    else {
      found.push({
        name: path.relative(base, full).split(path.sep).join("/"),
        data: await readFile(full),
        mode: info.mode,
      });
    }
  }
  return found;
}

function setupBytes(payloadZip) {
  if (!INSTALL_PS.includes(String.raw`*\Stile\node_modules\srvx\*`)) {
    throw new Error("Installer script lost its Windows paths.");
  }
  if (!INSTALL_PS.includes(String.raw`*\Stile\Stile.cmd*`)) {
    throw new Error("Installer script lost its shortcut path.");
  }
  if (INSTALL_PS.includes("---STILE-PAYLOAD---") || INSTALL_PS.includes("---STILE-SCRIPT---")) {
    throw new Error("Installer script collides with its own markers.");
  }
  const head = Buffer.from(stub() + SCRIPT_MARK + INSTALL_PS + PAYLOAD_MARK, "utf8");
  if (head.includes(Buffer.from("---STILE-PAYLOAD---")) === false) throw new Error("Setup header is incomplete.");
  const marks = head.indexOf(PAYLOAD_MARK);
  if (head.indexOf(PAYLOAD_MARK, marks + 1) !== -1) throw new Error("Setup header repeats its payload mark.");
  return Buffer.concat([head, payloadZip]);
}

async function main() {
  const out = assertSafeOut(argOut());
  const staging = path.join(out, ".staging");
  const setup = path.join(out, "Stile-setup.cmd");
  const partial = `${setup}.partial`;
  await mkdir(out, { recursive: true });
  await rm(staging, { recursive: true, force: true });
  await rm(partial, { force: true });
  await rm(path.join(out, "Stile-setup.zip"), { force: true });
  try {
    await mkdir(staging, { recursive: true });
    const npm = process.platform === "win32" ? "npm.cmd" : "npm";
    await run(npm, ["run", "build"]);

    const built = path.join(root, ".vercel", "output");
    await cp(path.join(built, "functions"), path.join(staging, "functions"), { recursive: true });
    await cp(path.join(built, "static"), path.join(staging, "static"), { recursive: true });
    await cp(path.join(built, "nitro.json"), path.join(staging, "nitro.json"));
    const srvxOut = path.join(staging, "node_modules", "srvx");
    await mkdir(srvxOut, { recursive: true });
    for (const part of ["package.json", "bin", "dist"]) {
      await cp(path.join(root, "node_modules", "srvx", part), path.join(srvxOut, part), { recursive: true });
    }
    await writeFile(path.join(staging, "Stile.sh"), LAUNCH_SH, { mode: 0o755 });
    await writeFile(path.join(staging, "Stile.cmd"), LAUNCH_CMD);

    const packed = setupBytes(zipFiles(await filesIn(staging)));
    if (packed.subarray(packed.indexOf(PAYLOAD_MARK) + Buffer.byteLength(PAYLOAD_MARK), packed.indexOf(PAYLOAD_MARK) + Buffer.byteLength(PAYLOAD_MARK) + 4).readUInt32LE(0) !== 0x04034b50) {
      throw new Error("Setup payload is not a zip.");
    }
    await writeFile(partial, packed);
    await rm(setup, { force: true });
    await rename(partial, setup);
  } finally {
    await rm(staging, { recursive: true, force: true });
    await rm(partial, { force: true });
  }
  const names = await readdir(out);
  for (const junk of [".staging", "Stile-setup.cmd.partial", "Stile-setup.zip"]) {
    if (names.includes(junk)) throw new Error(`Installer left ${junk} behind.`);
  }
  console.log(setup);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
