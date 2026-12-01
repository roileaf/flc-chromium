import { test, expect } from "vitest";
import { popupAction } from "../popups.mjs";

const GAME = "https://localhost:30000/game";

test("foundry's own pop-outs stay in the app", () => {
	expect(popupAction(GAME, "https://localhost:30000/journal/abc")).toBe("allow");
	expect(popupAction(GAME, "about:blank")).toBe("allow");
	expect(popupAction(GAME, "")).toBe("allow");
	expect(popupAction(GAME, "blob:https://localhost:30000/1234")).toBe("allow");
});

test("links to other sites open in the normal browser", () => {
	expect(popupAction(GAME, "https://2e.aonprd.com/Spells.aspx?ID=1")).toBe("external");
	expect(popupAction(GAME, "https://localhost:30001/")).toBe("external");
	expect(popupAction(GAME, "http://localhost:30000/")).toBe("external");
});

test("anything that is not a web page is refused", () => {
	for (const u of ["file:///C:/x.html", "javascript:alert(1)", "app://flc/", "not a url"]) expect(popupAction(GAME, u)).toBe("deny");
});
