<script>
	// The methods over the whole page, opened by an info button (where
	// showButton) or by setting open (the copy's #methods links).
	import { fade } from "svelte/transition";
	import Methods from "$components/Methods.svelte";

	let { open = $bindable(false), showButton = true } = $props();

	let closeEl = $state();
	// focus goes back where it was when the methods close
	let returnFocusEl = null;

	$effect(() => {
		if (!open) return;
		returnFocusEl = document.activeElement;
		closeEl?.focus();
		return () => returnFocusEl?.focus?.();
	});

	const hide = () => (open = false);

	const onKeyDown = (event) => {
		if (open && event.key === "Escape") hide();
	};
</script>

<svelte:window onkeydown={onKeyDown} />

{#if showButton}
	<button
		class="info"
		aria-label="Methods"
		aria-haspopup="dialog"
		onclick={() => (open = true)}
		transition:fade={{ duration: 300 }}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<circle cx="12" cy="12" r="10" />
			<path d="M12 16v-5" />
			<circle class="dot" cx="12" cy="7.75" r="0.6" />
		</svg>
	</button>
{/if}

{#if open}
	<div
		class="modal"
		role="dialog"
		aria-modal="true"
		aria-label="Methods"
		transition:fade={{ duration: 250 }}
	>
		<button
			class="close"
			aria-label="Close methods"
			bind:this={closeEl}
			onclick={hide}
		>
			<svg viewBox="0 0 24 24" aria-hidden="true">
				<path d="M6 6l12 12M18 6L6 18" />
			</svg>
		</button>
		<div class="body">
			<Methods />
		</div>
	</div>
{/if}

<style>
	button {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 2.5rem;
		height: 2.5rem;
		padding: 0.4rem;
		border: none;
		border-radius: 50%;
		background: none;
		color: inherit;
		opacity: 0.6;
		cursor: pointer;
		transition: opacity 0.2s;
	}

	button:hover {
		background: none;
		color: inherit;
		opacity: 1;
	}

	svg {
		width: 100%;
		height: 100%;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.75;
		stroke-linecap: round;
	}

	svg .dot {
		fill: currentColor;
	}

	/* top right, under the chapter bar */
	.info {
		position: fixed;
		top: 3.5rem;
		right: 0.75rem;
		z-index: var(--z-overlay);
	}

	.modal {
		position: fixed;
		inset: 0;
		z-index: var(--z-modal);
		background: var(--color-bg);
		padding: 0 1.5rem;
	}

	.close {
		position: absolute;
		top: 1rem;
		right: 1rem;
		z-index: 1;
	}

	.body {
		height: 100%;
	}
</style>
