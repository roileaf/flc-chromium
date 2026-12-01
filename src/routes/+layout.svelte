<script lang="ts">
	import "../app.css";
	import "@ui-sdk/core/web.css";

	import { Preferences } from "@ui-sdk/svelte/preferences";
	import { Tabs } from "@ui-sdk/svelte/tabs";

	import { colorScheme } from "#lib/stores/color-scheme.js";
	import Header from "#lib/components/Header.svelte";

	let { children } = $props();
</script>

<Preferences preferences={[colorScheme]}>
	<Tabs
		defaultValue="join"
		class="app">
		<Header />
		{@render children?.()}
	</Tabs>
</Preferences>

<style>
	:global(.app[data-slot="tabs"]) {
		min-height: 100svh;
	}
</style>
