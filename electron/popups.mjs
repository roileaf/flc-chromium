// What a Foundry page may open. Foundry's own pop-outs (sheets, journals, images) come from the same
// server and stay in the app, in the same session. A link to anywhere else (a wiki link in chat) goes
// to the user's normal browser, so it never runs inside the app with the Foundry login.
const isWeb = (u) => u.protocol === "http:" || u.protocol === "https:";

export function popupAction(openerUrl, targetUrl) {
	// Blank and blob windows are filled by the opening page itself (detached apps, image pop-outs).
	if (!targetUrl || targetUrl === "about:blank" || targetUrl.startsWith("blob:")) return "allow";
	try {
		const target = new URL(targetUrl);
		if (!isWeb(target)) return "deny";
		const opener = new URL(openerUrl);
		return isWeb(opener) && opener.origin === target.origin ? "allow" : "external";
	} catch {
		return "deny";
	}
}
