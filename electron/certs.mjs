// Foundry run locally serves a self-signed certificate; any other host must have a valid one.
const LOCAL = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isLocalHost(url) {
  try {
    return LOCAL.has(new URL(url).hostname);
  } catch {
    return false;
  }
}
