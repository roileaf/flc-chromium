// The launcher window carries the bridge (files, dialogs, the node launcher): it may only ever show
// FLC's own interface, never a page dropped or linked onto it.
export function isLauncherUrl(url, devUrl) {
	try {
		const u = new URL(url);
		if (u.protocol === "app:" && u.host === "flc") return true;
		return Boolean(devUrl) && u.origin === new URL(devUrl).origin;
	} catch {
		return false;
	}
}
