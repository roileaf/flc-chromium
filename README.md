# FLC Chromium

A personal build of [Foundry Lightweight Client (FLC)](https://github.com/phenomen/flc) by Phenomen,
running Foundry VTT in Chromium (Electron 44.6.0, Chromium 152) instead of Edge WebView2 (Tauri).

Same interface and features as FLC 8.0.0: server list with live status, import/export, a window per
server (incognito sessions on request), Ctrl+F11 fullscreen, zoom keys, and the Node server launcher.
No auto-updater: rebuild to update.

On first launch it copies FLC's saved lists from `%APPDATA%\com.phenomen.flc\` (FLC's own files are
only read). Its data lives in `%APPDATA%\FLC Chromium\`.

## Build and run

Requires Node.js 24+ and pnpm.

```bash
pnpm install
pnpm start       # build the interface and run the app
pnpm dev:app     # interface dev server (port 1420) + app, with live reload of the interface
pnpm test        # main-process unit tests
pnpm dist        # Windows build in dist/win-unpacked
```

## Credit

The interface is FLC's, taken from tag `flc-v8.0.0` and changed only where it called Tauri.
FLC is © 2024 Phenomen, MIT License (see `LICENSE.md`).
