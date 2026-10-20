// FLC's stores, one JSON file each in the app's data folder (same names and keys as FLC).
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export async function readStore(dir, file) {
	try {
		const data = JSON.parse(await readFile(path.join(dir, file), "utf8"));
		return data && typeof data === "object" && !Array.isArray(data) ? data : {};
	} catch {
		// Missing or unreadable: the app starts from its defaults rather than failing.
		return {};
	}
}

// Written beside the target and renamed over it, so a crash never leaves half a file. Writes to one
// file run one after another (FLC saves twice in a row when it edits then re-sorts a list): the last
// call wins, and two writes never share a temp file.
const queues = new Map();

export function writeStore(dir, file, data) {
	const target = path.join(dir, file);
	const text = `${JSON.stringify(data, null, 2)}\n`;
	const write = async () => {
		await mkdir(dir, { recursive: true });
		const temp = `${target}.${randomUUID()}.tmp`;
		await writeFile(temp, text, "utf8");
		await rename(temp, target);
	};
	const next = (queues.get(target) ?? Promise.resolve()).then(write, write);
	queues.set(target, next);
	next.then(
		() => queues.get(target) === next && queues.delete(target),
		() => queues.get(target) === next && queues.delete(target)
	);
	return next;
}
