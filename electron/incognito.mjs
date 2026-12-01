// Incognito sessions. Electron cannot delete a session once made, so a new one per incognito window
// kept ~5 MB each for the life of the app (measured). A session whose windows have all closed is
// wiped and reused instead: every incognito window still starts as a fresh browser, and the number
// of sessions is never more than the most incognito windows open at once.
export class IncognitoPool {
	#free = [];
	#seq = 0;

	take() {
		return this.#free.pop() ?? `incognito-${++this.#seq}`;
	}

	// Only after the session is wiped.
	give(partition) {
		if (!this.#free.includes(partition)) this.#free.push(partition);
	}

	get size() {
		return this.#seq;
	}
}

// Everything a page could have left behind: cookies, storage, caches, open connections.
export async function wipeSession(session) {
	await Promise.all([
		session.clearStorageData(),
		session.clearCache(),
		session.clearAuthCache(),
		session.clearHostResolverCache(),
		session.closeAllConnections?.()
	]);
}
