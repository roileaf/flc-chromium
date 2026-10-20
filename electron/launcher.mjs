// FLC's Node server launcher: one Foundry server at a time, run with the node on PATH.
import path from "node:path";

// Same paths as FLC: a path to main.js is used as is, an install folder gets resources/app/main.js.
export function buildNodeArgs({ foundryPath, dataPath, port, args }) {
	const main = foundryPath.includes("main.js")
		? path.normalize(foundryPath)
		: path.join(foundryPath, "resources", "app", "main.js");
	const out = [main];
	if (dataPath) out.push(`--dataPath=${path.normalize(dataPath)}`);
	out.push(`--port=${port}`);
	// FLC passes the extra arguments as one argument; empty ones are dropped.
	if (args?.trim()) out.push(args.trim());
	return out;
}

export class NodeProcess {
	#child = null;
	constructor({ spawn, onEvent }) {
		this.spawn = spawn;
		this.onEvent = onEvent;
	}
	get running() {
		return this.#child !== null;
	}
	// Resolves once node is running; rejects when it cannot start (node missing from PATH), so the
	// launcher never reports a server that is not there.
	start(server) {
		this.stop();
		const child = this.spawn("node", buildNodeArgs(server), { windowsHide: true });
		this.#child = child;
		// A replaced or stopped server is not the one on screen: only the current child reports.
		const current = () => this.#child === child;
		let spawned = false;
		const started = new Promise((resolve, reject) => {
			child.once("spawn", () => {
				spawned = true;
				resolve();
			});
			child.once("error", (e) => {
				if (spawned) return;
				if (current()) this.#child = null;
				reject(e instanceof Error ? e : new Error(String(e)));
			});
		});
		child.stdout?.setEncoding?.("utf8");
		child.stderr?.setEncoding?.("utf8");
		const send = (type, data) => {
			if (current()) this.onEvent({ type, data });
		};
		child.stdout?.on("data", (d) => send("stdout", String(d)));
		child.stderr?.on("data", (d) => send("stderr", String(d)));
		const end = (type, data) => {
			if (!current()) return;
			this.#child = null;
			this.onEvent({ type, data });
		};
		child.on("error", (e) => {
			if (spawned) end("error", String(e?.message ?? e));
		});
		child.on("close", (code) => end("close", String(code)));
		return started;
	}
	stop() {
		const child = this.#child;
		this.#child = null;
		if (child && !child.killed) child.kill();
	}
	dispose() {
		this.stop();
	}
}
