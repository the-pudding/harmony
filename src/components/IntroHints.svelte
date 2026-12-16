<script lang="ts">
	import { fade } from "svelte/transition";
	import { audio } from "$runes/audio.svelte";

	// Past the title slide (which says itself that there'll be sound), while
	// the sound is muted, a note by the mute toggle that it matters. On slide
	// 1, a note by the right arrow on how to step through.
	let { slideI }: { slideI: number } = $props();

	const showAudio = $derived(slideI !== 0 && audio.muted);
	const showNav = $derived(slideI === 1);
</script>

{#if showNav}
	<div class="hint nav" transition:fade={{ duration: 400 }}>
		<div class="bubble">
			Click the arrows to advance, or use the keyboard arrows
		</div>
	</div>
{/if}

{#if showAudio}
	<div class="hint audio" transition:fade={{ duration: 400 }}>
		<div class="bubble">Sound is recommended!</div>
	</div>
{/if}

<style>
	.hint {
		position: fixed;
		z-index: calc(var(--z-overlay) + 1);
		pointer-events: none;
		font-family: var(--font-sans);
	}

	.bubble {
		position: relative;
		line-height: 1.35;
		text-wrap: balance;
	}

	.bubble::after {
		content: "";
		position: absolute;
		width: 0.625rem;
		height: 0.625rem;
		background: inherit;
		border: inherit;
		clip-path: polygon(100% 0, 100% 100%, 0 100%);
	}

	/* above the mute toggle (2.5rem square, 1rem from the corner) */
	.audio {
		right: 1rem;
		bottom: calc(1rem + 2.5rem + 0.75rem);
		max-width: min(13rem, calc(100vw - 2rem));
	}

	.audio .bubble {
		padding: 0.5rem 0.75rem;
		border-radius: 0.5rem;
		background: rgb(24 24 27 / 0.78);
		backdrop-filter: blur(8px);
		border: 1px solid var(--color-gray-700);
		color: var(--color-gray-300);
		font-size: 0.8125rem;
	}

	/* left of the right arrow's tab (40px wide, vertically centered) */
	.nav {
		right: calc(40px + 0.75rem);
		top: 50%;
		translate: 0 -50%;
		max-width: min(12rem, calc(100vw - 40px - 2rem));
		text-align: right;
	}

	.nav .bubble {
		color: var(--color-gray-300);
		font-size: 0.8125rem;
	}

	/* narrow screens: beside the tab it reaches the opening song's dot at the
	   center, so it goes under the tab (3.5rem tall), right-aligned with it */
	@media (max-width: 730px) {
		.nav {
			right: 0.5rem;
			top: calc(50% + 1.75rem + 0.5rem);
			translate: none;
			max-width: min(10rem, calc(100vw - 1rem));
		}
	}

	.audio .bubble::after {
		bottom: -0.34rem;
		right: 0.875rem;
		rotate: 45deg;
		background: rgb(24 24 27 / 0.9);
		border: 0;
		clip-path: polygon(100% 0, 100% 100%, 0 100%);
		border-right: 1px solid var(--color-gray-700);
	}
</style>
