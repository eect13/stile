# Contributing to Stile

Thanks for helping improve Stile!

## Development Setup

1. Install **Node.js 22+**, **Rust 1.77+**, and the **Visual Studio C++ Build Tools** (Desktop development with C++).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the desktop app in development mode:
   ```bash
   npm run desktop
   ```
   Or run the browser-only UI preview:
   ```bash
   npm run dev
   ```

## Before Opening a Pull Request

Please run the full check suite and verify there are no errors or warnings:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

And for Rust changes (from `src-tauri/`):

```bash
cargo test --no-default-features
cargo clippy --no-default-features --all-targets -- -D warnings
```

## Guidelines

- Keep the UI compact, keyboard-accessible, and focused on fast shortcut triggering.
- Any changes to Win32 key mapping (`src-tauri/src/keys.rs`) or focus rules (`src-tauri/src/focus.rs`) should include platform-neutral unit tests.
- Keep `src-tauri/tauri.conf.json` production `csp` strict (dev-only rules belong in `devCsp`).
