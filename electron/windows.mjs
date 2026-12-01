// Foundry windows, as FLC opens them: one per click, sharing a saved session unless incognito.
import electron from "electron";
import { enableScreenShare } from "./capture.mjs";
import { IncognitoPool, wipeSession } from "./incognito.mjs";
import { allowPermission } from "./permissions.mjs";
import { popupAction } from "./popups.mjs";
import { readStore, writeStore } from "./store.mjs";
import { captureState, restoreBounds, settledBounds, windowKey, WINDOW_STATE_FILE } from "./window-state.mjs";

export function foundryWindowOptions({ title, partition = "persist:foundry", bounds = null }) {
	return {
		title: `Foundry VTT - ${title}`,
		// FLC sizes the page area (inner size), not the frame: same page size in both clients.
		width: 1280,
		height: 800,
		useContentSize: !bounds,
		...(bounds ?? { center: true }),
		resizable: true,
		minimizable: true,
		maximizable: true,
		closable: true,
		// Shown once the saved maximized/fullscreen state is applied, so it never jumps.
		show: false,
		autoHideMenuBar: true,
		backgroundColor: "#000000",
		webPreferences: {
			// "persist:foundry" is the saved session; incognito windows get an in-memory one (incognito.mjs).
			partition,
			contextIsolation: true,
			sandbox: true,
			nodeIntegration: false,
			spellcheck: false,
			// Keep full frame rate and timers when the window is behind another one or unfocused
			// (a GM's second monitor). Pop-outs inherit this.
			backgroundThrottling: false
		}
	};
}

export const foundryWindows = new Set();
const incognitoPool = new IncognitoPool();
let userDir = null;
let states = null; // windows.json, loaded once

export function configureWindows(options) {
	userDir = options.userDir;
}

async function loadStates() {
	if (!states) states = userDir ? await readStore(userDir, WINDOW_STATE_FILE) : {};
	return states;
}

function saveState(key, win, restored) {
	if (!userDir || !states || win.isDestroyed()) return;
	const state = captureState(win);
	states[key] = { ...state, bounds: settledBounds(state.bounds, restored) };
	writeStore(userDir, WINDOW_STATE_FILE, states).catch((e) => console.error("Saving window state failed:", e));
}

// Camera, microphone, screen sharing and the rest Foundry needs, set once per session.
const configured = new WeakSet();
function configureSession(session) {
	if (configured.has(session)) return;
	configured.add(session);
	session.setPermissionRequestHandler((wc, permission, callback, details) =>
		callback(allowPermission(permission, details.requestingUrl ?? wc.getURL()))
	);
	session.setPermissionCheckHandler((_wc, permission, origin) => allowPermission(permission, origin));
	enableScreenShare(session);
}

// Foundry pop-outs stay in the app; other links open in the normal browser.
function guardPage(win) {
	const { shell } = electron;
	const wc = win.webContents;
	wc.setWindowOpenHandler(({ url }) => {
		const action = popupAction(wc.getURL(), url);
		if (action === "external") void shell.openExternal(url);
		if (action !== "allow") return { action: "deny" };
		return { action: "allow", overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: "#000000" } };
	});
	wc.on("did-create-window", (child) => guardPage(child));
	wc.on("render-process-gone", (_e, details) => offerReload(win, details.reason));
}

// A crashed or killed page would otherwise stay a blank window.
async function offerReload(win, reason) {
	if (reason === "clean-exit" || win.isDestroyed()) return;
	const { dialog } = electron;
	const { response } = await dialog.showMessageBox(win, {
		type: "warning",
		title: "Foundry page stopped",
		message: "This Foundry page stopped working.",
		detail: `Reason: ${reason}. Reloading reconnects to the game.`,
		buttons: ["Reload", "Close window"],
		defaultId: 0,
		cancelId: 1,
		noLink: true
	});
	if (win.isDestroyed()) return;
	if (response === 0) win.webContents.reload();
	else win.close();
}

// An incognito session goes back to the pool once no window uses it (its pop-outs share it).
function releaseWhenUnused(partition, session) {
	const { BrowserWindow } = electron;
	const users = BrowserWindow.getAllWindows().filter((w) => {
		try {
			return !w.isDestroyed() && w.webContents.session === session;
		} catch {
			return false; // a window mid-close
		}
	});
	if (users.length) {
		for (const w of users) w.once("closed", () => releaseWhenUnused(partition, session));
		return;
	}
	wipeSession(session)
		.then(() => incognitoPool.give(partition))
		.catch((e) => console.error("Clearing an incognito session failed; not reusing it:", e));
}

export async function openFoundryWindow(url, title, incognito) {
	const { BrowserWindow, screen } = electron;
	const key = windowKey(url);
	const saved = (await loadStates())[key];
	const bounds = restoreBounds(saved, screen.getAllDisplays().map((d) => d.workArea));
	const partition = incognito ? incognitoPool.take() : "persist:foundry";
	const win = new BrowserWindow(foundryWindowOptions({ title, partition, bounds }));
	const session = win.webContents.session;
	configureSession(session);
	foundryWindows.add(win);
	win.on("close", () => saveState(key, win, bounds));
	win.on("closed", () => {
		foundryWindows.delete(win);
		if (incognito) releaseWhenUnused(partition, session);
	});
	// FLC keeps "Foundry VTT - <label>" whatever the page calls itself.
	win.on("page-title-updated", (event) => event.preventDefault());
	guardPage(win);
	// Set again once created: at fractional display scaling the constructor's size is a few pixels off.
	if (bounds) win.setBounds(bounds);
	if (bounds && saved.maximized) win.maximize();
	win.show();
	if (bounds && saved.fullscreen) win.setFullScreen(true);
	win.focus();
	return win.loadURL(url);
}

export function toggleFoundryFullscreen() {
	for (const win of foundryWindows) if (!win.isDestroyed()) win.setFullScreen(!win.isFullScreen());
}
