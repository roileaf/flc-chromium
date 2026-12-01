import { test, expect } from "vitest";
import { restoreBounds, settledBounds, windowKey } from "../window-state.mjs";

const SCREENS = [{ x: 0, y: 0, width: 2560, height: 1400 }];

test("windows are remembered per server address", () => {
	expect(windowKey("https://localhost:30000/game")).toBe("https://localhost:30000/game");
	expect(windowKey("https://localhost:30000/")).toBe("https://localhost:30000");
	expect(windowKey("https://localhost:30000")).toBe(windowKey("https://localhost:30000/"));
	expect(windowKey("https://a.example/join")).not.toBe(windowKey("https://b.example/join"));
});

test("saved bounds on a present screen are used", () => {
	const bounds = { x: 100, y: 50, width: 1600, height: 900 };
	expect(restoreBounds({ bounds }, SCREENS)).toEqual(bounds);
});

test("a window left on an unplugged monitor opens at the default place", () => {
	expect(restoreBounds({ bounds: { x: 3000, y: 0, width: 1600, height: 900 } }, SCREENS)).toBeNull();
	expect(restoreBounds({ bounds: { x: 2500, y: 0, width: 1600, height: 900 } }, SCREENS)).toBeNull();
});

test("missing or broken saved state is ignored", () => {
	expect(restoreBounds(undefined, SCREENS)).toBeNull();
	expect(restoreBounds({}, SCREENS)).toBeNull();
	expect(restoreBounds({ bounds: { x: 0, y: 0, width: "big", height: 900 } }, SCREENS)).toBeNull();
	expect(restoreBounds({ bounds: { x: 0, y: 0, width: 50, height: 50 } }, SCREENS)).toBeNull();
});

test("a window larger than its screen is shrunk to fit and kept on it", () => {
	expect(restoreBounds({ bounds: { x: 200, y: 150, width: 1500, height: 52429 } }, SCREENS)).toEqual({ x: 200, y: 0, width: 1500, height: 1400 });
	expect(restoreBounds({ bounds: { x: 2000, y: 100, width: 1600, height: 900 } }, SCREENS)).toEqual({ x: 960, y: 100, width: 1600, height: 900 });
});

test("scaling round-off does not grow the window each session", () => {
	const restored = { x: 200, y: 150, width: 1500, height: 850 };
	expect(settledBounds({ x: 200, y: 150, width: 1502, height: 851 }, restored)).toBe(restored);
	const moved = { x: 400, y: 150, width: 1500, height: 850 };
	expect(settledBounds(moved, restored)).toBe(moved);
	expect(settledBounds(moved, null)).toBe(moved);
});
