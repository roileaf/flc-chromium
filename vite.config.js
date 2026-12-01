// FLC's SvelteKit setup (adapter-static, prerendered), served to Electron as app://flc/.
import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { defineConfig } from "vite";
import { sveltekit } from "@sveltejs/kit/vite";

export default defineConfig({
	plugins: [
		sveltekit({
			preprocess: vitePreprocess(),
			compilerOptions: { experimental: { async: true } },
			adapter: adapter()
		})
	],
	clearScreen: false,
	// Electron loads the dev server from this fixed port (ELECTRON_DEV_URL in "dev:app").
	server: { port: 1420, strictPort: true }
});
