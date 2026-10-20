# FLC Chromium — design

## Intent

A personal copy of Foundry Lightweight Client (FLC, https://github.com/phenomen/flc, MIT) that runs
Foundry VTT in Chromium 152 through Electron 44, instead of Edge WebView2 through Tauri.

Why: Foundry stutters in FLC (WebView2, Edge 155) on UI actions such as switching sidebar tabs. The
same Foundry world measured smoother in a Chromium 152 browser (the Claude desktop app's built-in
browser), though that test window was also half the size. This client exists to compare like for like
at the same window size and, if Chromium is smoother, to replace FLC for daily play.

Who: one person (the author), on one Windows 11 PC (RTX 5070 Ti, 125% display scaling), as GM running
a local Foundry server and as a player joining other servers.

## Goals

- Feature for feature with FLC 8.0.0. Same interface, same behaviour:
  - **Join tab:** server list as cards (label, URL, notes, order), add/edit/delete, live server status
    from `<url>/api/status` (world, system, version, users, partner host), import/export of the list
    as JSON (replace or merge, as FLC does).
  - **Opening a server:** each server opens in its own window titled `Foundry VTT - <label>`, 1280×800,
    centred, resizable, focused, devtools available, pop-ups allowed, zoom keys (Ctrl +, Ctrl -,
    Ctrl 0), Ctrl+F11 toggles fullscreen of Foundry windows. Several windows may be open at once,
    including the same server twice.
  - **Incognito toggle:** when on, new Foundry windows get a fresh, non-shared, non-persistent session,
    so the user can log in as different users on the same server (GM window normal, player window
    incognito). When off, all Foundry windows share one persistent session (logins and Foundry client
    settings remembered across restarts).
  - **Light/dark switch, WebGL check** (WebGL2 available, high-performance GPU), **hotkeys help.**
  - **Launch tab:** Node server entries (label, notes, Foundry path, data path, port, extra arguments),
    add/edit/delete, launch one at a time with live stdout/stderr and status, stop it. Launch runs
    `node <foundry main.js> --dataPath=<data> --port=<port> <args>` exactly as FLC does, including its
    path normalisation (a path to `main.js` is used as is; otherwise `resources/app/main.js` is
    appended).
- GPU and network behaviour equivalent to FLC's WebView2 flags: prefer the high-performance GPU, accept
  the self-signed certificate of a local Foundry server, allow mixed content.
- First launch imports FLC's saved data from `%APPDATA%\com.phenomen.flc\` (`servers.json`,
  `nodeservers.json`, `settings.json`) when the new app has none yet. FLC's files are only read, never
  changed, so both apps can stay installed.

## Non-goals

- Auto-updater, release pipeline, installer, code signing (FLC has an updater; this app is rebuilt
  locally when wanted).
- macOS and Linux builds.
- Carrying over FLC's WebView2 browser data (Foundry logins, per-client Foundry settings). Foundry
  treats the new client as a fresh browser.
- New features beyond FLC.

## Anti-goals

- Diverging from FLC's look or flows: it must feel like the same app.
- Accepting invalid certificates from any host but a local one (localhost, 127.0.0.1, ::1).
- Giving web content (Foundry pages) access to Node or the launcher bridge.

## Constraints

- Electron 44.x (ships Chromium 152.0.7977.x). Pin an exact 44.x release that is at least two weeks old.
- Windows 11. Node.js is on PATH (the launcher spawns `node`, as FLC does).
- FLC's code is MIT: keep its LICENSE with Phenomen's copyright, and credit FLC in the README.
- Project lives in `D:\Coding\flc-chromium`, a local git repository. No GitHub remote required.

## Decided

- **Reuse FLC's frontend.** Take FLC's Svelte 5 / SvelteKit (static adapter) / Tailwind / shadcn-svelte
  source at a pinned FLC commit and change only what touches Tauri. The Tauri calls are replaced by an
  Electron preload bridge with the same shape, so components stay as they are:
  - `@tauri-apps/plugin-store` → JSON files in Electron's `userData` folder, same file names and keys.
  - `invoke("open_webview")` → IPC to the main process, which creates the Foundry window.
  - `invoke("read_text_file" / "write_text_file")` and `@tauri-apps/plugin-dialog` → IPC to main
    (native open/save dialogs, file read/write) for import/export.
  - `@tauri-apps/plugin-shell` Command → `child_process.spawn` in main, with stdout, stderr, close and
    error forwarded to the window; one child at a time; killed on stop and when the app quits.
  - `@tauri-apps/plugin-global-shortcut` (Ctrl+F11) → a shortcut that works when a Foundry window is
    focused (FLC registers it globally; app-wide is enough here: it toggles fullscreen on Foundry
    windows, not on the launcher window).
  - `@tauri-apps/plugin-updater` and its UI → removed.
- **Sessions.** Normal Foundry windows use one persistent partition. Incognito windows each get their
  own in-memory partition.
- **Status fetch** for server cards goes through the main process (or a session that applies the same
  local-certificate rule), so `https://localhost` status works with Foundry's self-signed certificate.
- **Build output:** a local unpacked Windows build (or portable exe) plus a desktop shortcut. No
  installer.
- **App identity:** name "FLC Chromium", its own `userData` folder, so it never shares storage with FLC.
- **FLC source pinned** at tag `flc-v8.0.0` (commit `3bd875a`). *(builder's finding, my call)*
- **Electron pinned** to the newest 44.x released on or before 2026-10-06 (no 44.x is two weeks old
  yet otherwise). *(my call)*
- **Other Tauri calls to replace:** `Header.svelte` uses `getVersion` (→ `app.getVersion()`) and the
  shell plugin's `open` for external links (→ `shell.openExternal`, http(s) only);
  `NodeServerForm.svelte` uses the dialog plugin's folder/file picker (→ `dialog.showOpenDialog`).
- **Ctrl+F11** toggles fullscreen on every open Foundry window at once, as FLC does.
- **Foundry window size** is the content size: 1280×800 logical pixels (`useContentSize`), matching
  FLC's `inner_size`, so both clients show the same page size. *(my call)*
- **Light/dark choice** is not migrated (FLC keeps it in WebView2 storage); it defaults to the system
  theme. *(my call)*
- **Comparison measurement** is the existing devtools console snippet already run in FLC (three Chat
  Log ↔ Combat Tracker round trips; reports the synchronous switch time, rAF frame gaps over 40 ms and
  long-animation-frame durations). The app only needs devtools (F12 / Ctrl+Shift+I) in Foundry
  windows; no measurement tool is built in. *(answered in conversation)*

## Left to the builder

- Electron tooling (electron-vite, electron-forge, electron-builder, or a plain setup) and package
  manager (FLC uses bun; npm or pnpm are fine).
- How the SvelteKit static build is loaded (file URL or a custom app protocol), and how dev mode runs.
- Exact Chromium switches used to match FLC's WebView2 flags.
- Test approach: unit tests for the bridge pieces (store, migration, launcher argument building,
  certificate rule) and a smoke run that opens a Foundry window against the local server.
- Window behaviour details FLC does not define (remembering size, what happens to the launcher window
  when Foundry windows are open).

## Success

- Opens the user's Kingmaker server on `https://localhost:30000` without certificate prompts, logs in,
  and plays like FLC.
- The tab-switch measurement (Chat Log ↔ Combat Tracker, long-animation-frame entries and frame gaps)
  can be run in both clients at the same window size, giving a fair comparison.
- Imported FLC server and launcher entries appear on first launch.
