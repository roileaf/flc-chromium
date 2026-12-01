// The screen picker's bridge: list what can be shared, report the choice (null = cancel).
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("picker", {
	sources: () => ipcRenderer.invoke("picker:sources"),
	choose: (id) => ipcRenderer.invoke("picker:choose", id)
});
