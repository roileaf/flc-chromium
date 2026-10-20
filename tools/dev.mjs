// Interface dev server plus the app pointed at it. Ctrl+C or closing the app stops both.
import { spawn } from "node:child_process";
import path from "node:path";
import electronPath from "electron";

const root = path.resolve(import.meta.dirname, "..");
const vite = spawn("pnpm", ["dev"], { cwd: root, stdio: "inherit", shell: true });

async function waitForServer(url, tries = 60) {
	for (let i = 0; i < tries; i++) {
		try {
			if ((await fetch(url)).ok) return;
		} catch {
			/* not up yet */
		}
		await new Promise((r) => setTimeout(r, 500));
	}
	throw new Error(`Dev server did not start at ${url}`);
}

const url = "http://localhost:1420/";
await waitForServer(url);
const app = spawn(electronPath, ["."], { cwd: root, stdio: "inherit", env: { ...process.env, ELECTRON_DEV_URL: url } });
const stop = () => {
	app.kill();
	vite.kill();
	process.exit(0);
};
app.on("close", stop);
process.on("SIGINT", stop);
