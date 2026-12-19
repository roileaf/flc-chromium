import { test, expect } from "vitest";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { isNewer, pickUpdate, downloadUpdate, isInstalledCopy, INSTALL_ARGS } from "../updater.mjs";

const setup = (version, extra = {}) => ({
	name: `FLC-Chromium-${version}-setup.exe`,
	browser_download_url: `https://github.com/x/y/releases/download/v${version}/FLC-Chromium-${version}-setup.exe`,
	size: 3,
	digest: null,
	...extra
});
const release = (tag, assets, extra = {}) => ({ tag_name: tag, body: "notes", draft: false, prerelease: false, assets, ...extra });

test("version order compares each number, not the text", () => {
	expect(isNewer("9.0.10", "9.0.9")).toBe(true);
	expect(isNewer("9.1.0", "9.0.12")).toBe(true);
	expect(isNewer("9.0.8", "9.0.8")).toBe(false);
	expect(isNewer("9.0.7", "9.0.8")).toBe(false);
	expect(isNewer("v9.0.9", "9.0.8")).toBe(true);
});

test("our own revisions (-r1, -r2) of one FLC version come after it and before the next", () => {
	expect(isNewer("9.0.8-r1", "9.0.8")).toBe(true);
	expect(isNewer("9.0.8-r2", "9.0.8-r1")).toBe(true);
	expect(isNewer("9.0.8-r10", "9.0.8-r9")).toBe(true);
	expect(isNewer("9.0.8", "9.0.8-r1")).toBe(false);
	expect(isNewer("9.0.9", "9.0.8-r3")).toBe(true);
	expect(isNewer("9.0.8-r3", "9.0.9")).toBe(false);
});

test("a newer release with an installer is an update", () => {
	const u = pickUpdate(release("v9.0.9", [{ name: "FLC-Chromium-9.0.9-win-x64.zip" }, setup("9.0.9")]), "9.0.8");
	expect(u).toEqual({ version: "9.0.9", notes: "notes", name: "FLC-Chromium-9.0.9-setup.exe", url: setup("9.0.9").browser_download_url, size: 3, sha256: null });
});

test("the same version, an older one, a draft, a pre-release or one without an installer is not", () => {
	expect(pickUpdate(release("v9.0.8", [setup("9.0.8")]), "9.0.8")).toBeNull();
	expect(pickUpdate(release("v9.0.7", [setup("9.0.7")]), "9.0.8")).toBeNull();
	expect(pickUpdate(release("v9.0.9", [setup("9.0.9")], { draft: true }), "9.0.8")).toBeNull();
	expect(pickUpdate(release("v9.0.9", [setup("9.0.9")], { prerelease: true }), "9.0.8")).toBeNull();
	expect(pickUpdate(release("v9.0.9", [{ name: "FLC-Chromium-9.0.9-win-x64.zip" }]), "9.0.8")).toBeNull();
	expect(pickUpdate(null, "9.0.8")).toBeNull();
});

test("GitHub's sha256 digest is kept for checking the download", () => {
	const u = pickUpdate(release("v9.0.9", [setup("9.0.9", { digest: "sha256:ABCDEF" })]), "9.0.8");
	expect(u.sha256).toBe("abcdef");
});

const body = Buffer.from("abc");
const fakeFetch = (bytes = body) => async () => new Response(bytes, { status: 200, headers: { "content-length": String(bytes.length) } });

test("the download lands in the folder and reports progress", async () => {
	const dir = mkdtempSync(path.join(tmpdir(), "flc-upd-"));
	const seen = [];
	const u = { name: "FLC-Chromium-9.0.9-setup.exe", url: "https://x/setup.exe", size: 3, sha256: createHash("sha256").update(body).digest("hex") };
	const file = await downloadUpdate(u, dir, { fetch: fakeFetch(), onProgress: (p) => seen.push(p) });
	expect(file).toBe(path.join(dir, u.name));
	expect(readFileSync(file, "utf8")).toBe("abc");
	expect(seen.at(-1)).toBe(1);
});

test("a download that does not match its checksum is refused and removed", async () => {
	const dir = mkdtempSync(path.join(tmpdir(), "flc-upd-"));
	const u = { name: "FLC-Chromium-9.0.9-setup.exe", url: "https://x/setup.exe", size: 3, sha256: "00".repeat(32) };
	await expect(downloadUpdate(u, dir, { fetch: fakeFetch() })).rejects.toThrow(/checksum/i);
	expect(readdirSync(dir)).toEqual([]);
});

test("a failed request is an error, not an empty installer", async () => {
	const dir = mkdtempSync(path.join(tmpdir(), "flc-upd-"));
	const u = { name: "a-setup.exe", url: "https://x/a", size: 3, sha256: null };
	await expect(downloadUpdate(u, dir, { fetch: async () => new Response("no", { status: 404 }) })).rejects.toThrow(/404/);
	expect(existsSync(path.join(dir, u.name))).toBe(false);
});

test("an installed copy has the uninstaller beside it; an unzipped copy does not", () => {
	const exe = "C:/Apps/FLC Chromium/FLC Chromium.exe";
	expect(isInstalledCopy(exe, (p) => p === path.join("C:/Apps/FLC Chromium", "Uninstall FLC Chromium.exe"))).toBe(true);
	expect(isInstalledCopy(exe, () => false)).toBe(false);
});

test("the installer runs silently and starts the app again", () => {
	expect(INSTALL_ARGS).toEqual(["/S", "--force-run"]);
});
