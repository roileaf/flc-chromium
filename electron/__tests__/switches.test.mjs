import { test, expect } from "vitest";
import { applySwitches, SWITCHES } from "../switches.mjs";

test("covered and unfocused foundry windows are not slowed down", () => {
	const names = SWITCHES.map(([n]) => n);
	expect(names).toEqual(expect.arrayContaining(["disable-renderer-backgrounding", "disable-background-timer-throttling", "disable-backgrounding-occluded-windows"]));
	expect(SWITCHES).toContainEqual(["disable-features", "CalculateNativeWinOcclusion"]);
});

test("switches with and without values are passed as given", () => {
	const calls = [];
	applySwitches({ appendSwitch: (...a) => calls.push(a) }, [["a"], ["b", "1"]]);
	expect(calls).toEqual([["a"], ["b", "1"]]);
});
