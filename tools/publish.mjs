// pnpm publish-release: builds the installer and zip, then publishes them as GitHub release v<version>
// of roileaf/flc-chromium. Installed copies see it through the launcher's Update button.
// Needs the GitHub CLI signed in (gh auth login). Builds into release/, so a running copy from dist/ can stay open.
import { execFileSync, execSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const upstream = JSON.parse(readFileSync("upstream.json", "utf8"));
const tag = `v${pkg.version}`;
const REPO = "roileaf/flc-chromium";
const gh = (...args) => execFileSync("gh", args, { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] });

try {
	gh("release", "view", tag, "-R", REPO);
	console.error(`${tag} is already released. Bump the version in package.json first.`);
	process.exit(1);
} catch {
	/* not released yet: go on */
}

execSync("pnpm build", { stdio: "inherit" });
execSync("npx electron-builder --win nsis zip --config.directories.output=release", { stdio: "inherit" });
const files = [`release/FLC-Chromium-${pkg.version}-setup.exe`, `release/FLC-Chromium-${pkg.version}-win-x64.zip`];
for (const f of files) if (!existsSync(f)) throw new Error(`Missing ${f}`);

// Upstream's changelog for the FLC version this one is built on.
let upstreamNotes = "";
try {
	upstreamNotes = gh("release", "view", upstream.tag, "-R", upstream.repo, "--json", "body", "-q", ".body");
	upstreamNotes = upstreamNotes.split(/^## Changelog\s*$/m)[1]?.trim() ?? "";
} catch {
	/* upstream unreachable: publish without its notes */
}
const notes = [
	`Built on [FLC ${upstream.tag.replace(/^flc-/, "")}](https://github.com/${upstream.repo}/releases/tag/${upstream.tag}).`,
	upstreamNotes && `### From FLC\n\n${upstreamNotes}`,
	"### Install\n\nDownload `FLC-Chromium-" + pkg.version + "-setup.exe` and run it. Installed copies update themselves from the Update button in the launcher. The zip is the same app without an installer (it cannot update itself)."
]
	.filter(Boolean)
	.join("\n\n");

gh("release", "create", tag, ...files, "-R", REPO, "--title", `FLC Chromium ${pkg.version}`, "--notes", notes);
console.log(`Published ${tag}: https://github.com/${REPO}/releases/tag/${tag}`);
