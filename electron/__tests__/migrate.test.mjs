import { test, expect, beforeEach } from "vitest";
import { mkdtemp, writeFile, readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { migrateFromFlc } from "../migrate.mjs";

let flcDir, userDir;
beforeEach(async () => {
  flcDir = await mkdtemp(path.join(tmpdir(), "flc-src-"));
  userDir = await mkdtemp(path.join(tmpdir(), "flc-user-"));
  await writeFile(path.join(flcDir, "settings.json"), '{"incognito":false}');
  await writeFile(path.join(flcDir, "servers.json"), '{"servers":[{"id":"s"}]}');
  await writeFile(path.join(flcDir, "nodeservers.json"), '{"nodeservers":[]}');
});

test("copies FLC files the app does not have yet", async () => {
  expect(await migrateFromFlc({ flcDir, userDir })).toEqual(["settings.json", "servers.json", "nodeservers.json"]);
  expect(await readFile(path.join(userDir, "servers.json"), "utf8")).toBe('{"servers":[{"id":"s"}]}');
});

test("never overwrites an existing app file and never writes to flcDir", async () => {
  await writeFile(path.join(userDir, "servers.json"), '{"servers":[]}');
  const before = (await stat(path.join(flcDir, "servers.json"))).mtimeMs;
  expect(await migrateFromFlc({ flcDir, userDir })).toEqual(["settings.json", "nodeservers.json"]);
  expect(await readFile(path.join(userDir, "servers.json"), "utf8")).toBe('{"servers":[]}');
  expect((await stat(path.join(flcDir, "servers.json"))).mtimeMs).toBe(before);
  expect(await readFile(path.join(flcDir, "servers.json"), "utf8")).toBe('{"servers":[{"id":"s"}]}');
});

test("missing flcDir copies nothing", async () => {
  expect(await migrateFromFlc({ flcDir: path.join(flcDir, "nope"), userDir })).toEqual([]);
});
