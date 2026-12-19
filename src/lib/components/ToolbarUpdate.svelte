<script lang="ts">
	import { onMount } from "svelte";
	import { ArrowDownToLineIcon, TriangleAlertIcon } from "@lucide/svelte";
	import { Button } from "@ui-sdk/svelte/button";

	import Tip from "#lib/components/ui/Tip.svelte";

	// Shown only when a newer FLC Chromium is released. Checks at start and every six hours.
	const CHECK_EVERY = 6 * 60 * 60 * 1000;

	let update = $state<FlcUpdate | null>(null);
	let progress = $state<number | null>(null);
	let error = $state("");

	async function check() {
		try {
			update = await window.flc.update.check();
		} catch {
			/* offline or GitHub unreachable: try again at the next check */
		}
	}

	async function install() {
		error = "";
		progress = 0;
		try {
			await window.flc.update.install();
		} catch (e) {
			progress = null;
			error = e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") : String(e);
		}
	}

	onMount(() => {
		check();
		const timer = setInterval(check, CHECK_EVERY);
		const stop = window.flc.update.onProgress((p) => (progress = p));
		return () => {
			clearInterval(timer);
			stop();
		};
	});

	const description = $derived(
		error
			? `${error} Click to try again.`
			: update?.installed
				? "FLC closes, installs the new version and opens again. Open Foundry windows close too."
				: "Installs FLC Chromium on this PC (replacing this unzipped copy for updates) and opens it. Open Foundry windows close too."
	);
</script>

{#if update}
	<Tip
		label={error ? "Update failed" : `FLC Chromium ${update.version} is available`}
		{description}>
		{#snippet children(props)}
			<Button
				{...props}
				data-variant="solid"
				data-size="sm"
				class="update"
				disabled={progress !== null}
				onclick={install}>
				{#if error}
					<TriangleAlertIcon aria-hidden="true" />
					Retry update
				{:else if progress !== null}
					<ArrowDownToLineIcon aria-hidden="true" />
					{progress < 1 ? `Downloading ${Math.round(progress * 100)}%` : "Installing…"}
				{:else}
					<ArrowDownToLineIcon aria-hidden="true" />
					Update
				{/if}
			</Button>
		{/snippet}
	</Tip>
{/if}

<style>
	:global(.update[data-slot="button"]) {
		gap: 0.375rem;
		margin-inline-end: 0.25rem;
		font-variant-numeric: tabular-nums;
	}

	:global(.update[data-slot="button"] svg) {
		width: 0.95rem;
		height: 0.95rem;
	}
</style>
