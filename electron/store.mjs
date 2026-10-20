// FLC's stores, one JSON file each in the app's data folder (same names and keys as FLC).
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

// Written beside the target and renamed over it, so a crash never leaves half a file.
export async function writeStore(dir, file, data) {
  await mkdir(dir, { recursive: true });
  const target = path.join(dir, file);
  const temp = `${target}.${process.pid}.tmp`;
  await writeFile(temp, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  await rename(temp, target);
}
