// FLC Chromium: FLC's interface and Foundry windows on Electron (Chromium) instead of Tauri (WebView2).
import electron from "electron";
import { spawn } from "node:child_process";
import { appendFileSync, existsSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isLocalHost } from "./certs.mjs";
import { isLauncherUrl } from "./guard.mjs";
import { NodeProcess } from "./launcher.mjs";
import { menuTemplate } from "./menu.mjs";
import { FLC_FILES, migrateFromFlc } from "./migrate.mjs";
import { readStore, writeStore } from "./store.mjs";
import { applySwitches } from "./switches.mjs";
import { INSTALL_ARGS, LATEST_RELEASE_URL, downloadUpdate, isInstalledCopy, pickUpdate } from "./updater.mjs";
import { configureWindows, openFoundryWindow, toggleFoundryFullscreen } from "./windows.mjs";

const { app, BrowserWindow, Menu, dialog, ipcMain, net, protocol, shell } = electron;
const here = path.dirname(fileURLToPath(import.meta.url));
const buildDir = path.join(here, "..", "build");
const devUrl = process.env.ELECTRON_DEV_URL;

app.setName("FLC Chromium");
// A separate profile for testing next to the everyday copy (its own saved data and instance lock).
if (process.env.FLC_USER_DATA) app.setPath("userData", process.env.FLC_USER_DATA);
// One copy at a time: a second launch brings the first forward. Two copies would share the saved
// Foundry login and overwrite each other's server lists.
if (!app.requestSingleInstanceLock()) {
	app.quit();
	process.exit(0);
}
// FLC_NO_SWITCHES=1 starts without them, to measure what they change.
if (!process.env.FLC_NO_SWITCHES) applySwitches(app.commandLine);
protocol.registerSchemesAsPrivileged([
	{ scheme: "app", privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } }
]);

let launcher = null;
const isWebUrl = (url) => {
	try {
		return ["http:", "https:"].includes(new URL(url).protocol);
	} catch {
		return false;
	}
};
const storeFile = (file) => {
	if (!FLC_FILES.includes(file)) throw new Error(`Unknown store: ${file}`);
	return file;
};
const userDir = () => app.getPath("userData");

const nodeProcess = new NodeProcess({
	spawn,
	onEvent: (event) => {
		if (launcher && !launcher.isDestroyed()) launcher.webContents.send("node:event", event);
	}
});

// The built interface, served as app://flc/ so its absolute /_app/ paths resolve.
function serveBuild() {
	protocol.handle("app", (request) => {
		const rel = decodeURIComponent(new URL(request.url).pathname).replace(/^\/+/, "");
		let file = path.normalize(path.join(buildDir, rel));
		if (rel === "" || !file.startsWith(buildDir) || !existsSync(file)) file = path.join(buildDir, "index.html");
		return net.fetch(pathToFileURL(file).toString());
	});
}

// Hidden menu bar; its accelerators are the app's hotkeys (see menu.mjs).
const menu = () => Menu.buildFromTemplate(menuTemplate({ toggleFullscreen: toggleFoundryFullscreen }));

// Failures of bridge calls (a server list that would not save) go to flc.log in the data folder.
function logError(channel, error) {
	try {
		appendFileSync(path.join(userDir(), "flc.log"), `${new Date().toISOString()} ${channel}: ${error?.stack ?? error}
`);
	} catch {
		/* nowhere left to report it */
	}
}

// Every bridge call must come from FLC's own interface in the launcher window.
function handle(channel, fn) {
	ipcMain.handle(channel, async (event, ...args) => {
		try {
			const frameUrl = event.senderFrame?.url ?? "";
			if (!launcher || event.sender !== launcher.webContents || !isLauncherUrl(frameUrl, devUrl))
				throw new Error(`Refused ${channel} from ${frameUrl || "an unknown page"}`);
			return await fn(event, ...args);
		} catch (error) {
			logError(channel, error);
			throw error;
		}
	});
}

// The update the last check found. Install only ever uses this, never an address from the page.
let pendingUpdate = null;
// FLC_UPDATE_CURRENT=9.0.0 pretends to be an older version, to try the Update button from source.
const currentVersion = () => process.env.FLC_UPDATE_CURRENT || app.getVersion();

// "off" when run from source (nothing to update), "current" when no newer release exists.
async function checkForUpdate() {
	const current = { status: "current", version: currentVersion() };
	if (!app.isPackaged && !process.env.FLC_UPDATE_CURRENT) return { status: "off", version: currentVersion() };
	const response = await net.fetch(LATEST_RELEASE_URL, { headers: { Accept: "application/vnd.github+json" } });
	if (response.status === 404) return current; // nothing released yet
	if (!response.ok) throw new Error(`Update check failed: HTTP ${response.status}`);
	pendingUpdate = pickUpdate(await response.json(), currentVersion());
	if (!pendingUpdate) return current;
	const { version, notes } = pendingUpdate;
	return { status: "available", version, notes, installed: isInstalledCopy(process.execPath, existsSync) };
}

async function installUpdate() {
	if (!pendingUpdate) throw new Error("No update to install.");
	const send = (progress) => {
		if (launcher && !launcher.isDestroyed()) launcher.webContents.send("update:progress", progress);
	};
	const file = await downloadUpdate(pendingUpdate, app.getPath("temp"), { fetch: (url) => net.fetch(url), onProgress: send });
	spawn(file, INSTALL_ARGS, { detached: true, stdio: "ignore" }).unref();
	setTimeout(() => app.quit(), 300);
}

function registerIpc() {
	handle("store:get", (_e, file) => readStore(userDir(), storeFile(file)));
	handle("store:set", (_e, file, data) => writeStore(userDir(), storeFile(file), data));
	handle("foundry:open", (_e, url, title, incognito) => {
		if (!isWebUrl(url)) throw new Error(`Not a web address: ${url}`);
		return openFoundryWindow(url, String(title ?? ""), Boolean(incognito));
	});
	handle("dialog:open", async (_e, { directory = false, filters } = {}) => {
		const r = await dialog.showOpenDialog(launcher, { properties: [directory ? "openDirectory" : "openFile"], filters });
		return r.canceled ? null : (r.filePaths[0] ?? null);
	});
	handle("dialog:save", async (_e, { defaultPath, filters } = {}) => {
		const r = await dialog.showSaveDialog(launcher, { defaultPath, filters });
		return r.canceled ? null : (r.filePath ?? null);
	});
	handle("files:read", (_e, file) => readFile(file, "utf8"));
	handle("files:write", (_e, file, contents) => writeFile(file, contents, "utf8"));
	handle("node:start", (_e, server) => nodeProcess.start(server));
	handle("node:stop", () => nodeProcess.stop());
	handle("app:version", () => app.getVersion());
	handle("update:check", () => checkForUpdate());
	handle("update:install", () => installUpdate());
	handle("shell:openExternal", (_e, url) => {
		if (isWebUrl(url)) return shell.openExternal(url);
	});
}

function createLauncher() {
	launcher = new BrowserWindow({
		title: "FLC Chromium",
		width: 800,
		height: 650,
		minWidth: 800,
		minHeight: 650,
		center: true,
		autoHideMenuBar: true,
		webPreferences: {
			preload: path.join(here, "preload.cjs"),
			contextIsolation: true,
			sandbox: true,
			nodeIntegration: false
		}
	});
	launcher.on("page-title-updated", (event) => event.preventDefault());
	// A link or file dropped onto the window must not replace FLC's interface (and inherit the bridge).
	launcher.webContents.on("will-navigate", (event, url) => {
		if (!isLauncherUrl(url, devUrl)) event.preventDefault();
	});
	launcher.webContents.setWindowOpenHandler(({ url }) => {
		if (isWebUrl(url)) void shell.openExternal(url);
		return { action: "deny" };
	});
	launcher.on("closed", () => {
		launcher = null;
	});
	void launcher.loadURL(devUrl || "app://flc/");
}

// A local Foundry server's self-signed certificate is accepted; any other bad certificate is refused.
app.on("certificate-error", (event, _wc, url, _error, _cert, callback) => {
	event.preventDefault();
	callback(isLocalHost(url));
});

app.on("second-instance", () => {
	if (!launcher) return createLauncher();
	if (launcher.isMinimized()) launcher.restore();
	launcher.show();
	launcher.focus();
});

app.whenReady().then(async () => {
	await migrateFromFlc({ flcDir: path.join(app.getPath("appData"), "com.phenomen.flc"), userDir: userDir() }).catch(
		(e) => console.error("FLC import failed:", e)
	);
	configureWindows({ userDir: userDir() });
	serveBuild();
	Menu.setApplicationMenu(menu());
	registerIpc();
	createLauncher();
});

app.on("before-quit", () => nodeProcess.dispose());
app.on("window-all-closed", () => app.quit());
