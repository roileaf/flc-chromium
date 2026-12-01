import { test, expect, beforeEach } from "vitest";
import { chmod, mkdtemp, readdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { readStore, renameWithRetry, writeStore } from "../store.mjs";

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

test("overlapping writes to one file never corrupt it and the last one wins", async () => {
	const long = { servers: Array.from({ length: 200 }, (_, i) => ({ id: `s${i}`, label: "Foundry server with a long name" })) };
	const short = { servers: [{ id: "only" }] };
	for (let i = 0; i < 25; i++) {
		await Promise.all([writeStore(dir, "servers.json", long), writeStore(dir, "servers.json", short)]);
		expect(await readStore(dir, "servers.json")).toEqual(short);
	}
});

const busy = (code) => Object.assign(new Error(code), { code });

test("a briefly locked file is renamed on a later try", async () => {
  let calls = 0;
  const renameFn = async () => { if (++calls < 3) throw busy("EPERM"); };
  await renameWithRetry("a", "b", { delay: 1, renameFn });
  expect(calls).toBe(3);
});

test("a lasting or unrelated error is reported, not retried forever", async () => {
  let calls = 0;
  await expect(renameWithRetry("a", "b", { tries: 4, delay: 1, renameFn: async () => { calls++; throw busy("EBUSY"); } })).rejects.toThrow("EBUSY");
  expect(calls).toBe(4);
  calls = 0;
  await expect(renameWithRetry("a", "b", { delay: 1, renameFn: async () => { calls++; throw busy("ENOENT"); } })).rejects.toThrow("ENOENT");
  expect(calls).toBe(1);
});

test("a failed save reports the error and leaves no temp file behind", async () => {
  await writeStore(dir, "servers.json", { servers: [] });
  await chmod(path.join(dir, "servers.json"), 0o444);
  await expect(writeStore(dir, "servers.json", { servers: [1] })).rejects.toThrow();
  await chmod(path.join(dir, "servers.json"), 0o644);
  expect((await readdir(dir)).filter((f) => f.endsWith(".tmp"))).toEqual([]);
  expect(await readStore(dir, "servers.json")).toEqual({ servers: [] });
});
