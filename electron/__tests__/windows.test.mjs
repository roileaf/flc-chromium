import { test, expect } from "vitest";
import { foundryWindowOptions } from "../windows.mjs";

test("foundry windows use FLC's size and title", () => {
  const o = foundryWindowOptions({ title: "Kingmaker" });
  expect(o).toMatchObject({ width: 1280, height: 800, useContentSize: true, center: true, resizable: true, title: "Foundry VTT - Kingmaker" });
});

test("normal windows share one saved session", () => {
  expect(foundryWindowOptions({ title: "A" }).webPreferences.partition).toBe("persist:foundry");
});

test("incognito windows use the in-memory session they are given", () => {
  expect(foundryWindowOptions({ title: "A", partition: "incognito-3" }).webPreferences.partition).toBe("incognito-3");
});

test("foundry pages get no Node and no bridge", () => {
  const w = foundryWindowOptions({ title: "A" }).webPreferences;
  expect(w).toMatchObject({ sandbox: true, contextIsolation: true, nodeIntegration: false });
  expect(w.preload).toBeUndefined();
});

test("foundry windows keep full speed when covered or unfocused", () => {
  expect(foundryWindowOptions({ title: "A" }).webPreferences.backgroundThrottling).toBe(false);
});

test("a remembered window opens at its saved place and outer size", () => {
  const bounds = { x: 10, y: 20, width: 1600, height: 900 };
  const o = foundryWindowOptions({ title: "A", bounds });
  expect(o).toMatchObject(bounds);
  expect(o.useContentSize).toBe(false);
  expect(o.center).toBeUndefined();
});
