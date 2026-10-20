# FLC Chromium Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** FLC 8.0.0, feature for feature, running Foundry in Electron 44 (Chromium 152) instead of Tauri/WebView2.

**Architecture:** FLC's SvelteKit static frontend is imported unchanged except where it calls Tauri; those calls go to `window.flc`, a preload bridge. The Electron main process (plain ESM in `electron/`) owns stores, FLC data import, dialogs and files, the Node server child process, and Foundry windows. Main-process logic lives in small pure modules with injected dependencies so it is unit-tested with vitest in Node.

**Tech Stack:** Electron 44.6.0, SvelteKit 2 + adapter-static, Svelte 5, Tailwind 4, shadcn-svelte (all from FLC), pnpm, vitest, electron-builder (`--win dir`).

**Spec:** `docs/superpowers/specs/2026-10-20-flc-chromium-design.md`

## Global Constraints

- Electron exactly `44.6.0` (Chromium 152.0.7977.130, released 2026-10-05).
- FLC source from tag `flc-v8.0.0` (commit `3bd875a56b0d2a3761ed4a8d10069073f7c72d67`); keep `LICENSE.md` (MIT, Copyright (c) 2024 Phenomen) and credit FLC in `README.md`.
- App name `FLC Chromium`, appId `local.flc-chromium`; its own `userData` folder (Electron default for that name).
- Store files and keys identical to FLC: `settings.json` {incognito}, `servers.json` {servers}, `nodeservers.json` {nodeservers}.
- FLC data source (read only): `%APPDATA%\com.phenomen.flc\`.
- Foundry windows: title `Foundry VTT - <label>`, content size 1280×800 (`useContentSize: true`), centred, resizable, focused; no preload, `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`.
- Self-signed certificates accepted only for hosts `localhost`, `127.0.0.1`, `::1`.
- Windows 11 only; `node` taken from PATH.
- Package manager pnpm (bun is not installed).

## Review Focus

- Foundry path containing spaces (`C:\Program Files\...`) — launch must pass it as one argument. Test in Task 1 (`buildNodeArgs keeps paths with spaces whole`).
- A remote https server with a bad certificate, or a look-alike host (`localhost.evil.com`) — must be rejected. Test in Task 1 (`isLocalHost rejects remote and look-alike hosts`).
- A corrupted or hand-edited store file — app starts with the default value instead of crashing. Test in Task 1 (`readStore returns {} for invalid JSON`).
- Pressing Launch while a server already runs — the old process is killed first. Test in Task 1 (`NodeProcess.start kills the running child first`).
- Quitting the app while the server runs — the child is killed. Test in Task 1 (`NodeProcess.dispose kills the child`), wired in Task 2.

---

### Task 1: Project scaffold and main-process modules

**Files:**
- Create: `package.json`, `.gitignore`, `vitest.config.mjs`
- Create: `electron/store.mjs`, `electron/migrate.mjs`, `electron/certs.mjs`, `electron/launcher.mjs`
- Test: `electron/__tests__/store.test.mjs`, `migrate.test.mjs`, `certs.test.mjs`, `launcher.test.mjs`

**Interfaces:**
- Produces:
  - `readStore(dir: string, file: string): Promise<object>` — `{}` when missing or invalid JSON.
  - `writeStore(dir: string, file: string, data: object): Promise<void>` — writes pretty JSON atomically (temp file + rename), creates `dir`.
  - `migrateFromFlc({ flcDir: string, userDir: string, files?: string[] }): Promise<string[]>` — copies each of `settings.json`, `servers.json`, `nodeservers.json` from `flcDir` to `userDir` only when absent in `userDir` and present in `flcDir`; returns copied names; never writes into `flcDir`.
  - `isLocalHost(url: string): boolean`
  - `buildNodeArgs(server: { foundryPath: string, dataPath?: string, port: number, args?: string }): string[]`
  - `class NodeProcess { constructor({ spawn, onEvent }); start(server): void; stop(): void; dispose(): void; get running(): boolean }` — `onEvent({ type: 'stdout'|'stderr'|'close'|'error', data?: string })`.

- [ ] **Step 1: Scaffold** — `package.json` with `"type": "module"`, `"name": "flc-chromium"`, `"productName": "FLC Chromium"`, `"main": "electron/main.mjs"`, devDependencies `electron@44.6.0`, `electron-builder`, `vitest`; script `"test": "vitest run"`. `.gitignore`: `node_modules`, `build`, `.svelte-kit`, `dist`. Run `pnpm install`.

- [ ] **Step 2: Write the failing tests**

```js
// store.test.mjs
test('readStore returns {} for a missing file');
test('readStore returns {} for invalid JSON', async () => { /* write "{oops" */ expect(await readStore(dir,'servers.json')).toEqual({}); });
test('writeStore then readStore round-trips {servers:[{id:"a",label:"Foundry",url:"https://localhost:30000"}]}');
// migrate.test.mjs
test('copies FLC files the app does not have yet', async () => { expect(await migrateFromFlc({flcDir,userDir})).toEqual(['settings.json','servers.json','nodeservers.json']); });
test('never overwrites an existing app file and never writes to flcDir'); // existing servers.json kept; flcDir mtimes/contents unchanged
test('missing flcDir copies nothing', async () => expect(await migrateFromFlc({flcDir:'C:/nope',userDir})).toEqual([]));
// certs.test.mjs
test('isLocalHost accepts local hosts', () => ['https://localhost:30000','https://127.0.0.1:30000/game','https://[::1]:30000'].forEach(u=>expect(isLocalHost(u)).toBe(true)));
test('isLocalHost rejects remote and look-alike hosts', () => ['https://192.168.1.5:30000','https://localhost.evil.com','https://evil.com/localhost','not a url'].forEach(u=>expect(isLocalHost(u)).toBe(false)));
// launcher.test.mjs
test('buildNodeArgs uses a main.js path as is', () => expect(buildNodeArgs({foundryPath:'C:\\Program Files\\Foundry Virtual Tabletop\\resources\\app\\main.js',port:30000})).toEqual(['C:\\Program Files\\Foundry Virtual Tabletop\\resources\\app\\main.js','--port=30000']));
test('buildNodeArgs appends resources/app/main.js to an install folder', () => expect(buildNodeArgs({foundryPath:'D:\\FVTT',port:30001})[0]).toBe(path.join('D:\\FVTT','resources','app','main.js')));
test('buildNodeArgs adds --dataPath and the extra args as one argument', () => expect(buildNodeArgs({foundryPath:'D:\\FVTT\\main.js',dataPath:'D:\\Data',port:30000,args:'--world=test --noupnp'})).toEqual(['D:\\FVTT\\main.js','--dataPath=D:\\Data','--port=30000','--world=test --noupnp']));
test('buildNodeArgs keeps paths with spaces whole'); // no element split on spaces
test('NodeProcess forwards stdout, stderr and close'); // fake spawn emitting data
test('NodeProcess.start kills the running child first');
test('NodeProcess.dispose kills the child');
```

- [ ] **Step 3: Run** `pnpm test` — Expected: FAIL (modules missing).

- [ ] **Step 4: Implement the four modules.** `buildNodeArgs` mirrors FLC: path used as is when it includes `main.js`, else `path.join(p,'resources','app','main.js')`; `--dataPath=` only when given; extra args as one element only when non-empty (FLC passes empty strings; dropping them is our call). `NodeProcess.start` calls `spawn('node', buildNodeArgs(server), { windowsHide: true })`, decodes chunks as UTF-8 text. `isLocalHost` uses `new URL(u).hostname` compared to `localhost`, `127.0.0.1`, `[::1]`.

- [ ] **Step 5: Run** `pnpm test` — Expected: all PASS.

- [ ] **Step 6: Commit** — `feat: main-process store, FLC import, certificate rule and node launcher`

### Task 2: Electron main process, windows and preload bridge

**Files:**
- Create: `electron/main.mjs`, `electron/windows.mjs`, `electron/preload.cjs`, `src/lib/bridge.d.ts`
- Test: `electron/__tests__/windows.test.mjs`

**Interfaces:**
- Consumes: Task 1 modules.
- Produces:
  - `foundryWindowOptions({ title: string, incognito: boolean, seq: number }): BrowserWindowConstructorOptions` — partition `persist:foundry` when not incognito, `incognito-<seq>` (in-memory) when incognito; other values from Global Constraints.
  - `window.flc` (typed in `src/lib/bridge.d.ts`):
    - `store.get(file: string): Promise<object>`, `store.set(file: string, data: object): Promise<void>`
    - `openFoundry(url: string, title: string, incognito: boolean): Promise<void>`
    - `dialog.open(opts: { directory?: boolean, filters?: {name:string, extensions:string[]}[] }): Promise<string|null>`
    - `dialog.save(opts: { defaultPath?: string, filters?: … }): Promise<string|null>`
    - `files.read(path: string): Promise<string>`, `files.write(path: string, contents: string): Promise<void>`
    - `node.start(server: Nodeserver): Promise<void>`, `node.stop(): Promise<void>`, `node.onEvent(cb: (e: {type, data?}) => void): () => void`
    - `app.version(): Promise<string>`, `shell.openExternal(url: string): Promise<void>` (http/https only)

- [ ] **Step 1: Write the failing tests** — `foundryWindowOptions` returns `width:1280,height:800,useContentSize:true,center:true,title:'Foundry VTT - Kingmaker'`, `webPreferences.partition==='persist:foundry'` for `incognito:false`, `'incognito-3'` for `{incognito:true,seq:3}`, and `webPreferences` has `sandbox:true`, `contextIsolation:true`, `nodeIntegration:false`, no `preload`.
- [ ] **Step 2: Run** `pnpm test` — Expected: FAIL.
- [ ] **Step 3: Implement `electron/windows.mjs`** (options plus `openFoundryWindow(url,title,incognito)`: creates the window, keeps the given title by preventing `page-title-updated`, `setWindowOpenHandler(() => ({ action: 'allow' }))`, tracks windows in a `Set` for Ctrl+F11).
- [ ] **Step 4: Implement `electron/main.mjs`** — before `ready`: `app.setName('FLC Chromium')`, switches `force_high_performance_gpu` and `allow-running-insecure-content`, register privileged scheme `app` (standard, secure, supportFetchAPI). On `ready`: `migrateFromFlc` from `%APPDATA%\com.phenomen.flc` into `app.getPath('userData')`; serve `build/` on `app://flc/` (fall back to `index.html`); launcher window 1000×800 loading `ELECTRON_DEV_URL` when set, else `app://flc/`, with `preload.cjs`; `app.on('certificate-error', (e, wc, url, err, cert, cb) => { e.preventDefault(); cb(isLocalHost(url)); })`; hidden application menu (`autoHideMenuBar`) with roles `zoomIn` (also `CommandOrControl+=`), `zoomOut`, `resetZoom`, `toggleDevTools` (also `F12`) and an item `CommandOrControl+F11` toggling fullscreen on every tracked Foundry window; `ipcMain.handle` for each bridge call; `NodeProcess` events sent to the launcher window on channel `node:event`; `before-quit` → `nodeProcess.dispose()`.
- [ ] **Step 5: Implement `electron/preload.cjs`** with `contextBridge.exposeInMainWorld('flc', …)` matching the interface above, and `src/lib/bridge.d.ts` declaring it on `Window`.
- [ ] **Step 6: Run** `pnpm test` — Expected: PASS. Then `pnpm exec electron .` with `ELECTRON_DEV_URL=about:blank` — Expected: a window opens, no errors in the terminal; quit.
- [ ] **Step 7: Commit** — `feat: Electron main process, Foundry windows and preload bridge`

### Task 3: Import FLC's frontend onto the bridge

**Files:**
- Create (copied from tag `flc-v8.0.0`): `src/**`, `static/**`, `svelte.config.js`, `vite.config.js`, `tsconfig.json`, `components.json`, `app-icon.png`, `LICENSE.md`, `eslint.config.js`, `prettier.config.js`
- Modify: `package.json` (merge FLC's devDependencies minus every `@tauri-apps/*`; scripts `dev`, `build`, `check` from FLC plus `"start": "pnpm build && electron ."`, `"dev:app"` running vite and Electron with `ELECTRON_DEV_URL=http://localhost:5173`)
- Modify: `src/lib/scripts/storage.svelte.ts` (load/save through `window.flc.store`, whole file per store, same keys and localStorage migration)
- Modify: `src/lib/scripts/webview.svelte.ts` (`window.flc.openFoundry`)
- Modify: `src/lib/scripts/server-list.svelte.ts` (`window.flc.dialog` / `window.flc.files`)
- Modify: `src/lib/scripts/nodelauncher.svelte.ts` (`window.flc.node`; status/stdout/stderr state unchanged; path building now in main)
- Modify: `src/lib/components/NodeServerForm.svelte` (`window.flc.dialog.open`)
- Modify: `src/lib/components/Header.svelte` (`window.flc.app.version`, `window.flc.shell.openExternal`)
- Modify: `src/routes/+layout.svelte` (drop `registerShortcuts` and `<Updater />`)
- Delete: `src/lib/components/Updater.svelte`, `src/lib/scripts/shortcuts.svelte.ts`
- Create: `README.md` (what it is, how to build, credit and link to FLC under MIT)

**Interfaces:**
- Consumes: `window.flc` from Task 2.

- [ ] **Step 1: Copy the listed FLC files** from tag `flc-v8.0.0` (`gh api repos/phenomen/flc/tarball/flc-v8.0.0`), excluding `src-tauri/`, `.github/`, `bun.lock`.
- [ ] **Step 2: Replace each Tauri import** as listed; no other component changes.
- [ ] **Step 3: Verify no Tauri remains** — Run: `git grep -n "@tauri-apps"` — Expected: no output.
- [ ] **Step 4: Run** `pnpm install && pnpm check && pnpm build` — Expected: svelte-check 0 errors; `build/index.html` exists.
- [ ] **Step 5: Run** `pnpm test` — Expected: PASS.
- [ ] **Step 6: Smoke run** `pnpm start` with the user's Foundry server up — Expected: Join tab shows the imported server "Foundry" (`https://localhost:30000`) with its live status; Launch tab shows the imported Node entry; light/dark, WebGL and hotkeys toolbar items work; export then import of the server list round-trips.
- [ ] **Step 7: Commit** — `feat: FLC frontend on the Electron bridge`

### Task 4: Foundry window behaviour, packaging and shortcut

**Files:**
- Modify: `package.json` (`"build": { "appId": "local.flc-chromium", "productName": "FLC Chromium", "files": ["electron/**", "build/**", "package.json"], "win": { "target": "dir", "icon": "app-icon.png" } }`, script `"dist": "pnpm build && electron-builder --win dir"`)
- Create: `tools/shortcut.ps1` (desktop shortcut `FLC Chromium.lnk` → `dist\win-unpacked\FLC Chromium.exe`)

- [ ] **Step 1: Run** `pnpm dist` — Expected: `dist/win-unpacked/FLC Chromium.exe`.
- [ ] **Step 2: Run** `powershell -File tools/shortcut.ps1` — Expected: shortcut on the desktop.
- [ ] **Step 3: Manual checks against `https://localhost:30000`** (record results in the task report):
  - opens with no certificate prompt, title `Foundry VTT - Foundry`, page area 1280×800 (`innerWidth`×`innerHeight` in devtools at 125% scaling)
  - `navigator.userAgent` contains `Chrome/152.0.7977.130`
  - Ctrl+= / Ctrl+- / Ctrl+0 zoom; F12 devtools; Ctrl+F11 fullscreen on all Foundry windows
  - incognito on: a second window logs in as a different user; off: login persists after app restart
  - a pop-up from Foundry (e.g. a journal popped out) opens
  - Launch tab: start and stop the Node entry (with the user's own Foundry closed), live output appears; quitting the app stops the server
- [ ] **Step 4: Commit** — `build: Windows dir build and desktop shortcut`
