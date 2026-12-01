import type { Nodeserver } from "#lib/scripts/nodeservers.svelte.js";


const DEFAULT_PORT = 30000;

class NodeLauncher {
	value = $state<Nodeserver>({
		id: "",
		label: "",
		notes: "",
		foundryPath: "",
		dataPath: "",
		port: DEFAULT_PORT,
		args: ""
	});

	reset() {
		this.value = {
			id: "",
			label: "",
			notes: "",
			foundryPath: "",
			dataPath: "",
			port: DEFAULT_PORT,
			args: ""
		};
	}
}

class NodeStatus {
	value = $state({
		launched: false,
		status: "",
		stdoutData: "",
		stderrData: ""
	});

	reset() {
		this.value = {
			launched: false,
			status: "",
			stdoutData: "",
			stderrData: ""
		};
	}
}

export const nodeLauncher = new NodeLauncher();
export const nodeStatus = new NodeStatus();

// The server runs in the Electron main process, which builds FLC's node arguments and forwards its
// output here. Only the current server reports, so a replaced one never marks the new one stopped.
if (typeof window !== "undefined" && window.flc) {
	window.flc.node.onEvent((event) => {
		if (event.type === "stdout") nodeStatus.value.stdoutData += event.data ?? "";
		else if (event.type === "stderr") nodeStatus.value.stderrData += event.data ?? "";
		else if (event.type === "close") {
			nodeStatus.value.status = `Node process finished`;
			nodeStatus.value.launched = false;
		} else if (event.type === "error") {
			nodeStatus.value.status = `Command error: "${event.data}"`;
			nodeStatus.value.launched = false;
		}
	});
}

export async function launchNodeserver() {
	nodeStatus.reset();

	const server = nodeLauncher.value;

	try {
		await window.flc.node.start($state.snapshot(server));
	} catch (error) {
		nodeStatus.value.status = `Command error: "${error}"`;
		return;
	}

	nodeStatus.value.status = `FOUNDRY VTT SERVER "${server.label}" STARTED`;
	nodeStatus.value.launched = true;
}

export async function stopNodeserver() {
	await window.flc.node.stop();

	nodeStatus.reset();
}
