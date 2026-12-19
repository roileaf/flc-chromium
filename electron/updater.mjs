// Updates from this project's GitHub releases: each release carries the Windows installer, and the
// launcher's Update button downloads it, checks it against GitHub's checksum and runs it silently.
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { rename, rm } from "node:fs/promises";
import path from "node:path";

export const UPDATE_REPO = "roileaf/flc-chromium";
export const LATEST_RELEASE_URL = `https://api.github.com/repos/${UPDATE_REPO}/releases/latest`;
// electron-builder's installer: /S installs over the existing copy without questions,
// --force-run starts the app again when it is done.
export const INSTALL_ARGS = ["/S", "--force-run"];

// Versions follow FLC's (9.0.8); our own fixes between FLC releases are revisions: 9.0.8-r1, -r2…
// The revision is compared as a last number, so 9.0.8 < 9.0.8-r1 < 9.0.8-r2 < 9.0.9.
const parts = (v) => {
	const [base, rev] = String(v).replace(/^v/, "").split("-r");
	return [...base.split(".").map((n) => parseInt(n, 10) || 0).concat([0, 0, 0]).slice(0, 3), parseInt(rev, 10) || 0];
};

export function isNewer(candidate, current) {
	const a = parts(candidate);
	const b = parts(current);
	for (let i = 0; i < Math.max(a.length, b.length); i++) {
		if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
	}
	return false;
}

// The update a GitHub "latest release" answer offers over `current`, or null.
export function pickUpdate(release, current) {
	if (!release || release.draft || release.prerelease) return null;
	const version = String(release.tag_name ?? "").replace(/^v/, "");
	if (!version || !isNewer(version, current)) return null;
	const asset = (release.assets ?? []).find((a) => /-setup\.exe$/i.test(a.name ?? ""));
	if (!asset) return null;
	const digest = /^sha256:([0-9a-f]{64}|[0-9a-f]+)$/i.exec(asset.digest ?? "");
	return {
		version,
		notes: release.body ?? "",
		name: asset.name,
		url: asset.browser_download_url,
		size: asset.size ?? 0,
		sha256: digest ? digest[1].toLowerCase() : null
	};
}

// Downloads the installer into `dir` and returns its path. A part file is renamed into place only
// after the whole download matched its checksum; anything else is removed.
export async function downloadUpdate(update, dir, { fetch, onProgress = () => {} }) {
	const file = path.join(dir, path.basename(update.name));
	const part = `${file}.part`;
	const response = await fetch(update.url);
	if (!response.ok || !response.body) throw new Error(`Download failed: HTTP ${response.status}`);
	const total = Number(response.headers.get("content-length")) || update.size || 0;
	const hash = createHash("sha256");
	const out = createWriteStream(part);
	let done = 0;
	try {
		for await (const chunk of response.body) {
			hash.update(chunk);
			done += chunk.length;
			if (!out.write(chunk)) await new Promise((r) => out.once("drain", r));
			if (total) onProgress(Math.min(1, done / total));
		}
		await new Promise((resolve, reject) => out.end((err) => (err ? reject(err) : resolve())));
		if (update.sha256 && hash.digest("hex") !== update.sha256) throw new Error("The download does not match its checksum.");
		await rename(part, file);
		onProgress(1);
		return file;
	} catch (error) {
		out.destroy();
		await rm(part, { force: true });
		throw error;
	}
}

// A copy set up by the installer has the uninstaller next to its exe; an unzipped copy does not.
export function isInstalledCopy(exePath, exists) {
	return exists(path.join(path.dirname(exePath), "Uninstall FLC Chromium.exe"));
}
