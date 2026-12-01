// Screen sharing for Foundry's audio/video chat. Electron has no built-in screen picker on Windows:
// without this handler "share screen" fails. The picker is a small window of thumbnails.
import electron from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pickers = new Map(); // picker webContents id -> { sources, resolve }
let ipcReady = false;

function registerPickerIpc() {
	if (ipcReady) return;
	ipcReady = true;
	const { ipcMain } = electron;
	const pickerOf = (event) => {
		const p = pickers.get(event.sender.id);
		if (!p) throw new Error("Not a screen picker");
		return p;
	};
	ipcMain.handle("picker:sources", (event) =>
		pickerOf(event).sources.map((s) => ({
			id: s.id,
			name: s.name,
			screen: s.id.startsWith("screen:"),
			thumbnail: s.thumbnail.toDataURL()
		}))
	);
	ipcMain.handle("picker:choose", (event, id) => pickerOf(event).resolve(id ?? null));
}

function pickSource(parent, sources) {
	const { BrowserWindow } = electron;
	registerPickerIpc();
	return new Promise((resolve) => {
		const win = new BrowserWindow({
			parent: parent ?? undefined,
			modal: Boolean(parent),
			width: 760,
			height: 560,
			title: "Share your screen",
			autoHideMenuBar: true,
			minimizable: false,
			maximizable: false,
			backgroundColor: "#18181b",
			webPreferences: {
				preload: path.join(here, "picker-preload.cjs"),
				contextIsolation: true,
				sandbox: true,
				nodeIntegration: false
			}
		});
		const id = win.webContents.id;
		let done = false;
		const finish = (choice) => {
			if (done) return;
			done = true;
			pickers.delete(id);
			resolve(sources.find((s) => s.id === choice) ?? null);
			if (!win.isDestroyed()) win.close();
		};
		pickers.set(id, { sources, resolve: finish });
		win.on("closed", () => finish(null));
		win.webContents.on("will-navigate", (e) => e.preventDefault());
		void win.loadFile(path.join(here, "picker.html"));
	});
}

export function enableScreenShare(session) {
	const { BrowserWindow, desktopCapturer, webContents } = electron;
	session.setDisplayMediaRequestHandler(async (request, callback) => {
		try {
			// Hidden helper windows (tray apps) come back with an empty picture and cannot be captured.
			const sources = (
				await desktopCapturer.getSources({ types: ["screen", "window"], thumbnailSize: { width: 320, height: 180 } })
			).filter((s) => s.id.startsWith("screen:") || !s.thumbnail.isEmpty());
			const opener = request.frame ? webContents.fromFrame(request.frame) : null;
			const parent = (opener && BrowserWindow.fromWebContents(opener)) || BrowserWindow.getFocusedWindow();
			const source = await pickSource(parent, sources);
			if (!source) return callback({});
			callback(request.audioRequested ? { video: source, audio: "loopback" } : { video: source });
		} catch (e) {
			console.error("Screen share failed:", e);
			callback({});
		}
	});
}
