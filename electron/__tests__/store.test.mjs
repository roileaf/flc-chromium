import { test, expect, beforeEach } from "vitest";
import { mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { readStore, writeStore } from "../store.mjs";

let dir;
beforeEach(async () => { dir = await mkdtemp(path.join(tmpdir(), "flc-store-")); });

test("readStore returns {} for a missing file", async () => {
  expect(await readStore(dir, "servers.json")).toEqual({});
});

test("readStore returns {} for invalid JSON", async () => {
  await writeFile(path.join(dir, "servers.json"), "{oops");
  expect(await readStore(dir, "servers.json")).toEqual({});
});

test("writeStore then readStore round-trips a server list", async () => {
  const data = { servers: [{ id: "a", label: "Foundry", url: "https://localhost:30000" }] };
  await writeStore(path.join(dir, "nested"), "servers.json", data);
  expect(await readStore(path.join(dir, "nested"), "servers.json")).toEqual(data);
});
