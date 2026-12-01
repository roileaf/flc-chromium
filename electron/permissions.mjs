// What Foundry pages may use. Audio/video chat needs the camera, microphone and screen sharing;
// Foundry also uses fullscreen, the clipboard, notifications and pointer lock. Anything else, and any
// request from a page that is not a web page, is refused.
export const FOUNDRY_PERMISSIONS = new Set([
	"media",
	"display-capture",
	"speaker-selection",
	"fullscreen",
	"pointerLock",
	"keyboardLock",
	"notifications",
	"clipboard-read",
	"clipboard-sanitized-write",
	"window-management"
]);

export function allowPermission(permission, origin) {
	if (!FOUNDRY_PERMISSIONS.has(permission)) return false;
	try {
		const { protocol } = new URL(origin);
		return protocol === "http:" || protocol === "https:";
	} catch {
		return false;
	}
}
