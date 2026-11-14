# Stile

Stile is a companion key pad for other programs. It is a small floating pad of your own keys. Click a key, and Stile presses that shortcut in the program that had focus.

## Features

- Record a shortcut onto a key, including Ctrl, Shift, Alt, and Win.
- Click a key to send that shortcut into the program that had focus.
- Optional custom labels, up to 48 characters. A key with no label shows its shortcut.
- Media, volume, and browser keys show short names such as Volume Mute. The stored key codes stay the same.
- Add, remove, and reorder keys. The pad starts with 8 keys and can hold up to 32.
- Arrange keys in 2, 3, or 4 columns.
- Float keeps the pad above other windows, or turn it off so the pad sits with normal apps.
- Start with Windows opens the pad when you sign in.
- A system tray icon can show the pad or quit the app.
- The **Minimize** button sends the pad to the taskbar. There is no close button. To exit, use Quit in Settings or the tray.
- Turn the pad off so clicks do not send keys.
- Keys and settings are kept between sessions.
- If Stile can't send a key — for example Fn, or if the other window can't be focused — the key shows a short failure cue and nothing is sent.
- Starting Stile again shows the existing window instead of opening a second one.

## Install

The Windows installer is on the GitHub Releases page of [eect13/stile](https://github.com/eect13/stile/releases).

No release is published there yet.

The packaged installer is a Windows setup program (NSIS) for the current user. The app uses WebView2; the installer can install it if it is missing.

## Usage

Drag anywhere that is not a key to move the pad.

### Assign keys

1. Click **Edit keys**.
2. Select a key. In edit mode, clicking a key only selects it. Outside edit mode, clicking a blank key opens the editor and starts recording.
3. Click **Record key**, then press the shortcut. **Esc** cancels. **Backspace** clears the shortcut and label. To assign plain Esc or Backspace, click the **Esc** or **Backspace** buttons (Ctrl+Backspace can also be recorded by pressing it).
4. Optionally type a **Label**. If you leave it empty, the key shows the shortcut.
5. Use **Add** and **Remove**, or **Move left** / **Move right**, to change the pad. You can also right-click a key to edit, record, clear, move, add, or remove it.

### Trigger keys

Turn editing off, then click a key that has a shortcut. Stile brings the program that had focus back to the front and sends the shortcut into it.

Key sending works only in the 64-bit Windows app.

If the pad is off, the click does not send and the key reports "Pad is off". If Stile can't focus the other program, or can't send the key, the key reports that the shortcut couldn't be sent and nothing is typed.

A Sleep key can be assigned, and sending it really puts Windows to sleep.

### Float

Open **Settings**. **Float** (on by default) keeps Stile above other windows. Turn it off and the pad sits with normal apps.

### Tray

Stile adds a tray icon. Left-click the icon, or choose **Show Stile**, to show and focus the pad. Choose **Quit** to exit.

The **Minimize** button sends the pad to the taskbar. The window has no close button. Minimize, Alt+F4, or Close window from the taskbar all minimize Stile to the taskbar; it keeps running. To exit, use **Quit** in Settings or in the tray menu.

### Start with Windows

Open **Settings**. **Start with Windows** (off by default) opens Stile when you sign in. This setting applies in the Windows app.

Settings also lets you choose 2, 3, or 4 columns, reset the pad and settings, and quit.

## Known limits

These keys have no stable Windows virtual-key code, so Stile cannot send them:

- Fn
- FnLock
- MediaFastForward
- MediaRewind
- MediaRecord
- Power
- WakeUp
- NumpadEqual
- NumpadComma
- IntlRo
- IntlYen

`MediaPlay`, `MediaPause`, and `MediaPlayPause` all send the Windows play/pause toggle.

A Sleep key really puts Windows to sleep.

## Build from source

### Prerequisites

- Node.js (the repo does not pin a Node version)
- Rust 1.77 or newer (`rust-version` in `src-tauri/Cargo.toml`)
- The Visual Studio C++ build tools and WebView2, which Tauri needs to build and run the Windows app

### Versions

- Product version **1.0.0**, from `src-tauri/tauri.conf.json` (`version`) and `src-tauri/Cargo.toml` (`package.version`). `package.json` does not declare a version.
- `@tauri-apps/cli` is declared as `^2.5.0` in `package.json` and locked at **2.12.4** in `package-lock.json`.
- The `tauri` crate is declared as `2` in `src-tauri/Cargo.toml` and locked at **2.12.5** in `src-tauri/Cargo.lock`.

### Commands

Scripts below are from `package.json`.

```bash
npm ci
npm run desktop
```

`desktop` runs `tauri dev`.

```bash
npm run desktop:build
```

`desktop:build` runs `tauri build --bundles nsis` and produces a Windows NSIS installer.
