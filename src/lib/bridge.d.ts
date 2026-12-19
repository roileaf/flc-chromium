// window.flc: the Electron bridge (electron/preload.cjs) that replaces FLC's Tauri calls.
type FlcFilter = { name: string; extensions: string[] };
type FlcNodeEvent = { type: "stdout" | "stderr" | "close" | "error"; data?: string };
type FlcUpdate =
	| { status: "off" | "current"; version: string }
	| { status: "available"; version: string; notes: string; installed: boolean };
type FlcNodeserver = {
	id?: string;
	label?: string;
	notes?: string;
	foundryPath: string;
	dataPath?: string;
	port: number;
	args?: string;
};

interface FlcBridge {
	store: {
		get(file: string): Promise<Record<string, unknown>>;
		set(file: string, data: Record<string, unknown>): Promise<void>;
	};
	openFoundry(url: string, title: string, incognito: boolean): Promise<void>;
	dialog: {
		open(opts: { directory?: boolean; filters?: FlcFilter[] }): Promise<string | null>;
		save(opts: { defaultPath?: string; filters?: FlcFilter[] }): Promise<string | null>;
	};
	files: { read(path: string): Promise<string>; write(path: string, contents: string): Promise<void> };
	node: {
		start(server: FlcNodeserver): Promise<void>;
		stop(): Promise<void>;
		onEvent(cb: (event: FlcNodeEvent) => void): () => void;
	};
	app: { version(): Promise<string> };
	update: {
		check(): Promise<FlcUpdate>;
		install(): Promise<void>;
		onProgress(cb: (progress: number) => void): () => void;
	};
	shell: { openExternal(url: string): Promise<void> };
}

interface Window {
	flc: FlcBridge;
}
