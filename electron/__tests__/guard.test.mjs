import { test, expect } from "vitest";
import { isLauncherUrl } from "../guard.mjs";

test("the launcher may only show its own interface", () => {
	expect(isLauncherUrl("app://flc/")).toBe(true);
	expect(isLauncherUrl("app://flc/_app/immutable/x.js")).toBe(true);
	expect(isLauncherUrl("http://localhost:1420/", "http://localhost:1420/")).toBe(true);
});

test("a dropped link or file never replaces the launcher", () => {
	for (const u of ["https://evil.example/", "file:///C:/Users/User/Desktop/x.html", "app://other/", "http://localhost:1420/"])
		expect(isLauncherUrl(u)).toBe(false);
	expect(isLauncherUrl("http://localhost:14200/", "http://localhost:1420/")).toBe(false);
});
