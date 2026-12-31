<script>
	// Switches every chord between roman numerals and Nashville numbers.
	import Switch from "$components/ui/Switch.svelte";
	import { chordNotation } from "$runes/chordNotation.svelte";

	let { label = "Use numbers" } = $props();
</script>

<div class="notation-toggle">
	<Switch
		labelText={label}
		bind:checked={
			() => chordNotation.nashville, (on) => (chordNotation.nashville = on)
		}
	/>
</div>

<style>
	.notation-toggle {
		margin: 0.5em 0 0.25em;
	}

	/* the shared switch's colors are for light pages */
	.notation-toggle :global([data-switch-root]) {
		--height: 1rem;
		--padding: 0.1875rem;
		background: var(--color-gray-700);
	}

	.notation-toggle :global([data-switch-root][data-state="checked"]) {
		background: var(--color-gray-100);
	}

	.notation-toggle :global([data-switch-thumb]) {
		background: var(--color-gray-300);
	}

	.notation-toggle :global([data-state="checked"] [data-switch-thumb]) {
		background: var(--color-gray-900);
	}

	.notation-toggle :global([data-switch-root]:focus-visible) {
		outline: 2px solid var(--color-fg);
		outline-offset: 2px;
	}

	.notation-toggle :global(label) {
		cursor: pointer;
	}
</style>
