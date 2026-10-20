// electron-builder afterPack: give the exe FLC's icon and this app's name and version.
// Done here with rcedit instead of electron-builder's own step, whose toolkit needs Windows
// symlink rights to unpack (see "signAndEditExecutable": false in package.json).
const path = require("node:path");

exports.default = async function afterPack(context) {
	if (context.electronPlatformName !== "win32") return;
	const { rcedit } = await import("rcedit");
	const { appInfo } = context.packager;
	const { productFilename } = appInfo;
	const exe = path.join(context.appOutDir, `${productFilename}.exe`);
	const version = appInfo.version;
	await rcedit(exe, {
		icon: path.join(context.packager.projectDir, "app-icon.ico"),
		"file-version": version,
		"product-version": version,
		"version-string": {
			ProductName: appInfo.productName,
			FileDescription: appInfo.productName,
			CompanyName: "FLC Chromium (unofficial build of FLC by Phenomen)",
			LegalCopyright: "FLC © 2024 Phenomen, MIT License",
			OriginalFilename: `${productFilename}.exe`
		}
	});
};
