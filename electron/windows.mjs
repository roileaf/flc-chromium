// Foundry windows, as FLC opens them: one per click, sharing a saved session unless incognito.
import electron from "electron";

export function foundryWindowOptions({ title, incognito, seq }) {
  return {
    title: `Foundry VTT - ${title}`,
    // FLC sizes the page area (inner size), not the frame: same page size in both clients.
    width: 1280,
    height: 800,
    useContentSize: true,
    center: true,
    resizable: true,
    minimizable: true,
    maximizable: true,
    closable: true,
    show: true,
    autoHideMenuBar: true,
    backgroundColor: "#000000",
    webPreferences: {
      // A partition without "persist:" lives in memory only: each incognito window is a fresh browser.
      partition: incognito ? `incognito-${seq}` : "persist:foundry",
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
    },
  };
}

export const foundryWindows = new Set();
let seq = 0;

export function openFoundryWindow(url, title, incognito) {
  const { BrowserWindow } = electron;
  const win = new BrowserWindow(foundryWindowOptions({ title, incognito, seq: ++seq }));
  foundryWindows.add(win);
  win.on("closed", () => foundryWindows.delete(win));
  // FLC keeps "Foundry VTT - <label>" whatever the page calls itself.
  win.on("page-title-updated", (event) => event.preventDefault());
  // Foundry pops out journals, sheets and images: let them open, in the same session.
  win.webContents.setWindowOpenHandler(() => ({ action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true } }));
  win.focus();
  return win.loadURL(url);
}

export function toggleFoundryFullscreen() {
  for (const win of foundryWindows) if (!win.isDestroyed()) win.setFullScreen(!win.isFullScreen());
}
