// First launch: bring over FLC's saved lists. FLC's own folder is only read.
import { access, copyFile, mkdir } from "node:fs/promises";
import path from "node:path";

export const FLC_FILES = ["settings.json", "servers.json", "nodeservers.json"];
const exists = (p) => access(p).then(() => true, () => false);

export async function migrateFromFlc({ flcDir, userDir, files = FLC_FILES }) {
  const copied = [];
  for (const file of files) {
    const from = path.join(flcDir, file), to = path.join(userDir, file);
    if (!(await exists(from)) || (await exists(to))) continue;
    await mkdir(userDir, { recursive: true });
    await copyFile(from, to);
    copied.push(file);
  }
  return copied;
}
