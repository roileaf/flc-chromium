import { defineConfig } from "vite";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
	plugins: [tailwindcss(), sveltekit()],
	clearScreen: false,
	// Electron loads the dev server from this fixed port (ELECTRON_DEV_URL in "dev:app").
	server: { port: 1420, strictPort: true }
});
