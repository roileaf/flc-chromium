import { test, expect } from "vitest";
import { IncognitoPool, wipeSession } from "../incognito.mjs";

test("each open incognito window gets its own session", () => {
	const pool = new IncognitoPool();
	expect([pool.take(), pool.take(), pool.take()]).toEqual(["incognito-1", "incognito-2", "incognito-3"]);
});

test("a wiped session is reused, so sessions never pile up", () => {
	const pool = new IncognitoPool();
	for (let i = 0; i < 50; i++) pool.give(pool.take());
	expect(pool.size).toBe(1);
	const a = pool.take();
	const b = pool.take();
	expect(a).not.toBe(b);
	pool.give(a);
	pool.give(a);
	expect(pool.take()).toBe(a);
	expect(pool.take()).toBe("incognito-3");
});

test("wiping clears storage, cache, logins and connections", async () => {
	const calls = [];
	const fake = new Proxy({}, { get: (_t, name) => async () => calls.push(name) });
	await wipeSession(fake);
	expect(calls.sort()).toEqual(["clearAuthCache", "clearCache", "clearHostResolverCache", "clearStorageData", "closeAllConnections"]);
});
