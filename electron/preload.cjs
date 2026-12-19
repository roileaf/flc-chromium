// The bridge FLC's interface uses in place of Tauri. Only the launcher window gets it.
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("flc", {
	store: {
		get: (file) => ipcRenderer.invoke("store:get", file),
		set: (file, data) => ipcRenderer.invoke("store:set", file, data)
	},
	openFoundry: (url, title, incognito) => ipcRenderer.invoke("foundry:open", url, title, incognito),
	dialog: {
		open: (opts) => ipcRenderer.invoke("dialog:open", opts),
		save: (opts) => ipcRenderer.invoke("dialog:save", opts)
	},
	files: {
		read: (path) => ipcRenderer.invoke("files:read", path),
		write: (path, contents) => ipcRenderer.invoke("files:write", path, contents)
	},
	node: {
		start: (server) => ipcRenderer.invoke("node:start", server),
		stop: () => ipcRenderer.invoke("node:stop"),
		onEvent: (cb) => {
			const listener = (_e, event) => cb(event);
			ipcRenderer.on("node:event", listener);
			return () => ipcRenderer.removeListener("node:event", listener);
		}
	},
	app: { version: () => ipcRenderer.invoke("app:version") },
	update: {
		check: () => ipcRenderer.invoke("update:check"),
		install: () => ipcRenderer.invoke("update:install"),
		onProgress: (cb) => {
			const listener = (_e, progress) => cb(progress);
			ipcRenderer.on("update:progress", listener);
			return () => ipcRenderer.removeListener("update:progress", listener);
		}
	},
	shell: { openExternal: (url) => ipcRenderer.invoke("shell:openExternal", url) }
});
