# Stile

**A minimal floating companion keypad for Windows.**  
Click any key on Stile and it sends that recorded shortcut straight into the app you were just using.

[![Platform: Windows x64](https://img.shields.io/badge/platform-Windows%20x64-1c1d22?style=flat-square)](https://github.com/eect13/stile/releases)
[![Tauri v2](https://img.shields.io/badge/built%20with-Tauri%20v2-24C8DB?style=flat-square)](https://v2.tauri.app/)
[![License: MIT](https://img.shields.io/badge/license-MIT-3a3b42?style=flat-square)](LICENSE)

---

## Features

- **Record any shortcut:** Supports `Ctrl`, `Shift`, `Alt`, and `Win` combinations, function keys (`F1`–`F24`), numpad, navigation, media, volume, and browser keys.
- **Instant focus handoff:** Tracks your previously focused window via Win32 `EVENT_SYSTEM_FOREGROUND` (ignoring the taskbar and desktop shell), restores focus cleanly, and sends the keystroke via `SendInput`.
- **Customizable layout:** Starts with 8 keys and scales up to 32 keys in 2, 3, or 4 columns. Add, remove, reorder, or give any key a custom label (up to 48 characters).
- **Float or sit normally:** Keep Stile pinned above other windows (on by default), or turn **Float** off in Settings.
- **Smooth window dragging & position memory:** Grab the top grip bar (or any empty surface) to move Stile; position is saved and clamped safely across monitors.
- **Clean window controls & system tray:**
  - **Minimize (`-`)** sends Stile to the taskbar while keeping it running.
  - **Close (`×`)**, `Alt+F4`, or taskbar **Close window** exits Stile immediately.
  - System tray icon lets you **Show Stile** or **Quit** at any time.
- **Pad arming toggle:** Turn the pad off with the power icon so accidental clicks don't send keys.
- **Start with Windows:** Optional launch-at-login toggle synced directly with Windows startup state.
- **Single instance:** Launching Stile again brings the existing window to the front.

## Download & Install

Download the latest Windows x64 installer (`Stile_*_x64-setup.exe`) from [GitHub Releases](https://github.com/eect13/stile/releases).

The installer is a per-user NSIS setup package and automatically bootstraps WebView2 if it is not already installed.

## Usage

### Dragging & Window Controls

- Drag the top grip bar (or any empty space around the keys) to reposition Stile.
- Click **Minimize (`-`)** to keep Stile running in the taskbar/tray.
- Click **Close (`×`)** — or press `Alt+F4` / choose **Quit** in Settings or the tray menu — to exit completely.

### Assigning Keys

1. Click **Edit keys** (pencil icon) — or click any blank key directly to jump straight into recording.
2. Select a key and click **Record key**, then press the shortcut.
   - Press `Esc` to cancel recording.
   - Press `Backspace` to clear the shortcut and label.
   - Use **Assign Esc key** or **Assign Backspace key** to bind plain `Esc` or `Backspace`.
3. Optionally enter a **Label** (empty labels display the shortcut automatically).
4. Use **Add**, **Remove**, **Move left**, **Move right**, or right-click any key for quick actions. Changes save automatically.

### Triggering Keys

Exit edit mode and click any assigned key. Stile brings your previously focused program back to the front and presses the shortcut into it.

- If the pad is turned off, clicks won't fire and Stile shows `"Pad is off"`.
- If a key isn't mappable on Windows, the previous window closed, or Windows blocks input into an elevated (Administrator) window, Stile shows a subtle denied cue and sends nothing.

## Known Limits

These `KeyboardEvent.code` values have no stable Windows virtual-key code, so Stile cannot send them:

`Fn`, `FnLock`, `MediaFastForward`, `MediaRewind`, `MediaRecord`, `Power`, `WakeUp`, `NumpadEqual`, `NumpadComma`, `IntlRo`, `IntlYen`

- `MediaPlay`, `MediaPause`, and `MediaPlayPause` all send Windows' `VK_MEDIA_PLAY_PAUSE` toggle.
- Sending `Sleep` puts Windows to sleep.
- Windows UIPI blocks non-elevated apps from sending synthetic input into Administrator windows.

## Project Structure

```text
├── docs/                 # GitHub Pages product landing website (static HTML/CSS/JS)
├── public/               # Static app icon assets
├── scripts/              # Tauri pre-build frontend verification script
├── src/
│   ├── main.tsx          # React entry point
│   ├── styles.css        # Tailwind v4 theme & animations
│   ├── components/       # Modular UI (StileApp, HeaderBar, KeyGrid, KeyEditor, PadMenu, SettingsPanel)
│   ├── store/            # Zustand state & localStorage persistence (pad-store.ts)
│   └── lib/              # Key mapping, Win32 bridge, positioning, unit tests
└── src-tauri/
    ├── tauri.conf.json   # Window config, strict CSP/devCsp, NSIS bundler
    └── src/              # Rust backend (async SendInput, foreground hook, tray, autostart)
```

## Build from Source

### Prerequisites

- **Node.js** 22+
- **Rust** 1.77+ (`rust-version` in `src-tauri/Cargo.toml`)
- **Visual Studio C++ Build Tools** and **WebView2** (required by Tauri v2 on Windows)

### Commands

```bash
npm install
npm run desktop        # Run the Tauri Windows app in dev mode
npm run desktop:build  # Build release binary + Windows NSIS installer
npm run dev            # Lightweight browser preview on http://127.0.0.1:1420
npm run typecheck      # TypeScript check
npm run lint           # ESLint check
npm test               # Frontend unit tests
```

Rust checks (from `src-tauri/`):

```bash
cargo test --no-default-features
cargo clippy --no-default-features --all-targets
```

## Website

The product landing site lives in [`docs/`](docs/) and is ready to publish directly with **GitHub Pages** (`Settings → Pages → Deploy from a branch → main / docs`).

## License

[MIT](LICENSE) © 2026 Eric Emerson Tan
