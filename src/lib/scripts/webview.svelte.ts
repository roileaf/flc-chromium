import { incognito } from "#lib/scripts/settings.svelte.js";

// Each call opens a new Foundry window (Electron main process); the id FLC passes is not needed.
export async function openWebview(url: string, _id: string, title: string) {
	try {
		await window.flc.openFoundry(url, title, incognito.current);
	} catch (error) {
		console.error("Failed to open webview:", error);
		throw error;
	}
}
