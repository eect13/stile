# Changelog

All notable changes to Stile are documented in this file.

## [1.0.0] - 2026-12-09

### Added
- Floating companion keypad for Windows 64-bit built with Tauri v2, React 19, and Tailwind CSS v4.
- Shortcut recorder supporting `Ctrl`, `Shift`, `Alt`, `Win`, function keys (`F1`–`F24`), numpad, navigation, media, volume, and browser keys.
- Customizable 2, 3, or 4 column grid with up to 32 keys, custom labels, reordering, and right-click context menu.
- Dedicated header grip bar for smooth window dragging and native multi-monitor window position persistence.
- Header **Close (`×`)** button and clean exit on `Alt+F4` / taskbar Close, alongside **Minimize (`-`)** and system tray controls.
- Always-on-top **Float** toggle, pad arming switch, single-instance guard, and **Start with Windows** autostart sync.
- Product landing page in `docs/` (GitHub Pages ready) with an interactive keypad preview.
- GitHub Actions CI and automated Windows NSIS Release workflows.

### Fixed
- Eliminated double-drag race condition between `data-tauri-drag-region` and `start_dragging`.
- Made `press_combo` asynchronous via `spawn_blocking` so focus switching never blocks the UI thread.
- Filtered Windows taskbar and desktop shell classes (`Shell_TrayWnd`, `Progman`, `WorkerW`, etc.) from overwriting the target window, and validated closed/minimized windows before sending input.
- Tightened production CSP in `tauri.conf.json` by separating `devCsp` from production `csp`.
- Removed unused web/server/auth template scaffolding and ~45 unused dependencies.
