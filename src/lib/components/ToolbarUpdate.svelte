<script lang="ts">
	import { onMount } from "svelte";
	import { ArrowDownToLineIcon, CircleCheckIcon, LoaderCircleIcon, TriangleAlertIcon } from "@lucide/svelte";
	import { Button } from "@ui-sdk/svelte/button";

	import Tip from "#lib/components/ui/Tip.svelte";

	// "Up to date" until a newer FLC Chromium is released, then "Update". Checks at start and every
	// six hours; clicking "Up to date" checks again. Hidden when run from source.
	const CHECK_EVERY = 6 * 60 * 60 * 1000;

	let info = $state<FlcUpdate | null>(null);
	let checking = $state(false);
	let progress = $state<number | null>(null);
	let error = $state("");

	const message = (e: unknown) =>
		e instanceof Error ? e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") : String(e);

	async function check() {
		checking = true;
		try {
			info = await window.flc.update.check();
			error = "";
		} catch (e) {
			error = message(e);
		} finally {
			checking = false;
		}
	}

	async function install() {
		error = "";
		progress = 0;
		try {
			await window.flc.update.install();
		} catch (e) {
			progress = null;
			error = message(e);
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

	const available = $derived(info?.status === "available" ? info : null);

	const label = $derived(
		error
			? available
				? "Update failed"
				: "Could not check for updates"
			: available
				? `FLC Chromium ${available.version} is available`
				: `FLC Chromium ${info?.version ?? ""} is the latest version`
	);
	const description = $derived(
		error
			? `${error} Click to try again.`
			: available
				? available.installed
					? "FLC closes, installs the new version and opens again. Open Foundry windows close too."
					: "Installs FLC Chromium on this PC (replacing this unzipped copy for updates) and opens it. Open Foundry windows close too."
				: "Checks again every six hours. Click to check now."
	);
</script>

{#if info?.status !== "off" && (info || error)}
	<Tip
		{label}
		{description}>
		{#snippet children(props)}
			<Button
				{...props}
				data-variant={available ? "solid" : "ghost"}
				data-size="sm"
				class="update"
				disabled={progress !== null || checking}
				onclick={available ? install : check}>
				{#if error}
					<TriangleAlertIcon aria-hidden="true" />
					{available ? "Retry update" : "Can't check"}
				{:else if progress !== null}
					<ArrowDownToLineIcon aria-hidden="true" />
					{progress < 1 ? `Downloading ${Math.round(progress * 100)}%` : "Installing…"}
				{:else if available}
					<ArrowDownToLineIcon aria-hidden="true" />
					Update
				{:else if checking}
					<LoaderCircleIcon
						class="spin"
						aria-hidden="true" />
					Checking…
				{:else}
					<CircleCheckIcon aria-hidden="true" />
					Up to date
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

	:global(.update[data-slot="button"][data-variant="ghost"]) {
		color: var(--muted-foreground);
	}

	:global(.update[data-slot="button"] svg) {
		width: 0.95rem;
		height: 0.95rem;
	}

	:global(.update .spin) {
		animation: update-spin 1s linear infinite;
	}

	@keyframes update-spin {
		to {
			transform: rotate(360deg);
		}
	}
</style>
