import { test, expect } from "vitest";
import { allowPermission } from "../permissions.mjs";

test("foundry pages get camera, microphone, screen sharing and the basics", () => {
	for (const p of ["media", "display-capture", "fullscreen", "notifications", "clipboard-sanitized-write", "pointerLock"])
		expect(allowPermission(p, "https://localhost:30000/game")).toBe(true);
});

test("permissions foundry does not use are refused", () => {
	for (const p of ["geolocation", "midi", "midiSysex", "hid", "serial", "usb", "openExternal"])
		expect(allowPermission(p, "https://localhost:30000/")).toBe(false);
});

test("only web pages may ask", () => {
	for (const o of ["app://flc/", "file:///C:/", "", "nonsense"]) expect(allowPermission("media", o)).toBe(false);
});
