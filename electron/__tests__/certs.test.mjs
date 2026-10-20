import { test, expect } from "vitest";
import { isLocalHost } from "../certs.mjs";

test("isLocalHost accepts local hosts", () => {
  for (const u of ["https://localhost:30000", "https://127.0.0.1:30000/game", "https://[::1]:30000"]) expect(isLocalHost(u)).toBe(true);
});

test("isLocalHost rejects remote and look-alike hosts", () => {
  for (const u of ["https://192.168.1.5:30000", "https://localhost.evil.com", "https://evil.com/localhost", "not a url"]) expect(isLocalHost(u)).toBe(false);
});
