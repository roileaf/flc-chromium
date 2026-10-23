import { test, expect } from "vitest";
import { menuTemplate } from "../menu.mjs";

const items = () => menuTemplate({ toggleFullscreen: () => {} })[0].submenu;
const byKey = (accelerator) => items().find((i) => i.accelerator === accelerator);

test("reload keys work like a browser: F5 and Ctrl+R reload", () => {
	expect(items().find((i) => i.role === "reload" && !i.accelerator)).toBeTruthy(); // Ctrl+R, Electron's default
	expect(byKey("F5")?.role).toBe("reload");
});

test("hard refresh keys bypass the cache: Ctrl+Shift+R and Ctrl+F5", () => {
	expect(byKey("CommandOrControl+Shift+R")?.role).toBe("forceReload");
	expect(byKey("CommandOrControl+F5")?.role).toBe("forceReload");
});

test("FLC's own hotkeys stay: zoom, devtools, Ctrl+F11 fullscreen", () => {
	for (const role of ["zoomIn", "zoomOut", "resetZoom", "toggleDevTools"]) expect(items().some((i) => i.role === role)).toBe(true);
	expect(byKey("CommandOrControl+=")?.role).toBe("zoomIn");
	expect(byKey("F12")?.role).toBe("toggleDevTools");
	expect(typeof byKey("CommandOrControl+F11")?.click).toBe("function");
});
