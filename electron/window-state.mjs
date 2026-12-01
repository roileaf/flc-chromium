// Each server's Foundry window reopens where it was left: size, position, maximized, fullscreen.
// Remembered per server address (not per label), in windows.json beside FLC's stores.
export const WINDOW_STATE_FILE = "windows.json";

export function windowKey(url) {
	try {
		const u = new URL(url);
		return `${u.origin}${u.pathname.replace(/\/+$/, "")}`;
	} catch {
		return String(url);
	}
}

// Saved bounds are used only if enough of the window lands on a screen that still exists (a monitor
// may have been unplugged since), otherwise the window opens centred at its default size. A window
// larger than its screen is shrunk to fit and kept on it.
export function restoreBounds(saved, workAreas, minVisible = 100) {
	const b = saved?.bounds;
	if (!b || ![b.x, b.y, b.width, b.height].every(Number.isFinite) || b.width < 200 || b.height < 150) return null;
	const area = workAreas.find((a) => {
		const w = Math.min(b.x + b.width, a.x + a.width) - Math.max(b.x, a.x);
		const h = Math.min(b.y + b.height, a.y + a.height) - Math.max(b.y, a.y);
		return w >= minVisible && h >= minVisible;
	});
	if (!area) return null;
	const width = Math.min(b.width, area.width);
	const height = Math.min(b.height, area.height);
	const x = Math.min(Math.max(b.x, area.x), area.x + area.width - width);
	const y = Math.min(Math.max(b.y, area.y), area.y + area.height - height);
	return { x, y, width, height };
}

// Display scaling rounds a window's size by a pixel or two between opening and closing: keep the
// restored bounds unless the window really moved, so it does not creep larger every session.
export function settledBounds(current, restored, tolerance = 2) {
	if (!restored) return current;
	const same = ["x", "y", "width", "height"].every((k) => Math.abs(current[k] - restored[k]) <= tolerance);
	return same ? restored : current;
}

export function captureState(win) {
	return {
		bounds: win.getNormalBounds(),
		maximized: win.isMaximized(),
		fullscreen: win.isFullScreen()
	};
}
