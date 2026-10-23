// The hidden application menu. In Electron, browser keyboard shortcuts exist only as menu items:
// these are the hotkeys FLC lists plus the reload keys every browser (and WebView2) has.
export function menuTemplate({ toggleFullscreen }) {
	return [
		{
			label: "View",
			submenu: [
				{ role: "reload" },
				{ role: "reload", accelerator: "F5", visible: false },
				// Hard refresh: reload without the cache, e.g. after a module update.
				{ role: "forceReload", accelerator: "CommandOrControl+Shift+R" },
				{ role: "forceReload", accelerator: "CommandOrControl+F5", visible: false },
				{ type: "separator" },
				{ role: "zoomIn" },
				{ role: "zoomIn", accelerator: "CommandOrControl+=", visible: false },
				{ role: "zoomOut" },
				{ role: "resetZoom" },
				{ type: "separator" },
				{ label: "Toggle Fullscreen", accelerator: "CommandOrControl+F11", click: toggleFullscreen },
				{ role: "toggleDevTools" },
				{ role: "toggleDevTools", accelerator: "F12", visible: false }
			]
		}
	];
}
