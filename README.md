# FLC Chromium

A personal build of [Foundry Lightweight Client (FLC)](https://github.com/phenomen/flc) by Phenomen,
running Foundry VTT in Chromium (Electron 45.1.0, Chromium 156) instead of Edge WebView2 (Tauri).

Same interface and features as FLC 9.0.4: server list with live status, import/export, a window per
server (incognito sessions on request), saved server passwords with a copy button, Ctrl+F11 fullscreen, zoom keys, and the Node server launcher.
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
pnpm release     # zip to share: release/FLC-Chromium-<version>-win-x64.zip
```

## Sharing

`pnpm release` makes a zip anyone on 64-bit Windows can unzip and run (`FLC Chromium.exe`), no
install or admin rights. The exe is not code-signed, so Windows SmartScreen shows "Windows protected
your PC" on first launch: **More info → Run anyway**. Each user's data stays in their own
`%APPDATA%\FLC Chromium\`; on first launch it imports their FLC server list if FLC is installed.

## Credit

The interface is FLC's, taken from tag `flc-v9.0.4` and changed only where it called Tauri.
FLC is © 2024 Phenomen, MIT License (see `LICENSE.md`).
