// Bring in a new FLC release: `pnpm sync-flc` (latest release) or `pnpm sync-flc flc-v9.1.0`.
//
// upstream.json records the FLC release this interface was last synced to. The script downloads that
// release and the new one, and applies the difference between them to src/ and static/ with a
// three-way merge, so our bridge changes are kept and only a real clash is left as conflict markers.
// It then lists what it cannot apply by itself: dependency changes and changes to FLC's Rust (Tauri)
// side, which may need porting to electron/. On a clean merge it bumps the version, tests and builds.
import { execFileSync, execSync } from "node:child_process";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const upstreamFile = path.join(root, "upstream.json");
const upstream = JSON.parse(await readFile(upstreamFile, "utf8"));

const run = (cmd, args, opts = {}) =>
	execFileSync(cmd, args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], ...opts });
const git = (args, opts) => run("git", args, opts);
const sh = (command) => execSync(command, { cwd: root, stdio: "inherit" });

async function latestTag() {
	const res = await fetch(`https://api.github.com/repos/${upstream.repo}/releases/latest`, {
		headers: { "User-Agent": "flc-chromium-sync", Accept: "application/vnd.github+json" }
	});
	if (!res.ok) throw new Error(`GitHub answered ${res.status} for the latest release`);
	return (await res.json()).tag_name;
}

async function download(tag, dir) {
	const res = await fetch(`https://codeload.github.com/${upstream.repo}/tar.gz/refs/tags/${tag}`);
	if (!res.ok) throw new Error(`Could not download ${tag} (${res.status})`);
	const archive = `${dir}.tgz`;
	await writeFile(archive, Buffer.from(await res.arrayBuffer()));
	await mkdir(dir);
	// Relative paths: Git's GNU tar reads "C:\..." as a remote host.
	run("tar", ["-xzf", path.basename(archive), "-C", path.basename(dir), "--strip-components=1"], { cwd: path.dirname(dir) });
}

if (git(["status", "--porcelain", "--", ...upstream.paths]).trim())
	throw new Error(`Commit or stash your changes in ${upstream.paths.join(", ")} first.`);

const from = upstream.tag;
const to = process.argv[2] ?? (await latestTag());
if (to === from) {
	console.log(`Already on ${from}.`);
	process.exit(0);
}
console.log(`FLC ${from} -> ${to}`);

const work = await mkdtemp(path.join(tmpdir(), "flc-sync-"));
try {
	const oldDir = path.join(work, "old");
	const newDir = path.join(work, "new");
	await Promise.all([download(from, oldDir), download(to, newDir)]);

	// A throwaway repo holding both releases as commits: its diff has clean paths, and once fetched
	// here its blobs let `git apply --3way` merge instead of failing on our edited files.
	const repo = path.join(work, "repo");
	const inRepo = (args) => git(["-C", repo, ...args]);
	git(["init", "-q", repo]);
	inRepo(["config", "core.autocrlf", "false"]);
	const commit = (dir, message) => {
		inRepo(["--work-tree", dir, "add", "-A", "--", "."]);
		inRepo(["-c", "user.name=sync", "-c", "user.email=sync@localhost", "commit", "-q", "--allow-empty", "-m", message]);
	};
	commit(oldDir, from);
	commit(newDir, to);

	const changed = inRepo(["diff", "--name-status", "HEAD~1", "HEAD"]).trim().split("\n").filter(Boolean);
	const exclude = upstream.removed.map((p) => `:(exclude)${p}`);
	const patch = inRepo(["diff", "--binary", "HEAD~1", "HEAD", "--", ...upstream.paths, ...exclude]);
	git(["fetch", "-q", repo, "HEAD"]);

	let conflicts = false;
	if (patch.trim()) {
		const patchFile = path.join(work, "flc.patch");
		await writeFile(patchFile, patch);
		try {
			git(["apply", "--3way", "--whitespace=nowarn", patchFile]);
		} catch (e) {
			conflicts = true;
			console.log(String(e.stderr || e.message).trim());
		}
		git(["reset", "-q"]); // --3way stages what it applied; leave everything unstaged for review
	}

	const inPaths = (line) => upstream.paths.some((p) => line.split("\t").at(-1).startsWith(`${p}/`));
	const onRemoved = changed.filter((l) => upstream.removed.includes(l.split("\t").at(-1)));
	const tauri = changed.filter((l) => l.split("\t").at(-1).startsWith("src-tauri/"));
	const other = changed.filter((l) => !inPaths(l) && !l.split("\t").at(-1).startsWith("src-tauri/"));

	console.log(`\nApplied ${changed.filter(inPaths).length - onRemoved.length} interface file change(s).`);
	if (onRemoved.length) console.log(`\nChanged upstream in files we removed (check by hand):\n  ${onRemoved.join("\n  ")}`);
	if (tauri.length) console.log(`\nFLC's Tauri side changed (may need porting to electron/):\n  ${tauri.join("\n  ")}`);
	if (other.length) console.log(`\nOther upstream files changed (package.json, configs):\n  ${other.join("\n  ")}`);

	const pkg = (dir) => readFile(path.join(dir, "package.json"), "utf8").then(JSON.parse);
	const [oldPkg, newPkg] = await Promise.all([pkg(oldDir), pkg(newDir)]);
	const deps = (p) => ({ ...p.dependencies, ...p.devDependencies });
	const [oldDeps, newDeps] = [deps(oldPkg), deps(newPkg)];
	const depChanges = [...new Set([...Object.keys(oldDeps), ...Object.keys(newDeps)])]
		.filter((d) => oldDeps[d] !== newDeps[d])
		.map((d) => `${d}: ${oldDeps[d] ?? "(new)"} -> ${newDeps[d] ?? "(removed)"}`);
	if (depChanges.length) console.log(`\nUpstream dependency changes (not applied):\n  ${depChanges.join("\n  ")}`);

	if (conflicts) {
		console.log("\nSome changes clashed with ours: fix the conflict markers, then run this again.");
		console.log("upstream.json and the version were left unchanged.");
		process.exitCode = 1;
	} else {
		upstream.tag = to;
		await writeFile(upstreamFile, `${JSON.stringify(upstream, null, 2)}\n`);
		const version = to.replace(/^flc-v/, "");
		const ownPkgFile = path.join(root, "package.json");
		const ownPkg = await readFile(ownPkgFile, "utf8");
		await writeFile(ownPkgFile, ownPkg.replace(/"version": "[^"]+"/, `"version": "${version}"`));
		console.log(`\nMerged cleanly. Version set to ${version}. Testing and building...`);
		sh("pnpm test");
		sh("pnpm build");
		console.log("\nDone. Review `git diff`, then `pnpm dist` / `pnpm installer` with the app closed.");
	}
} finally {
	await rm(work, { recursive: true, force: true });
}
