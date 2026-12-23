<script lang="ts">
	import { onMount } from "svelte";
	import { Tween } from "svelte/motion";
	import { cubicOut, linear } from "svelte/easing";
	import { reducedMotion } from "./motifs";

	// compact (chapter titles) renders tiny, so the chord names get bigger
	let { compact = false, delay = 400 } = $props();

	const NAMES = ["C", "G", "Am", "F"];
	const MEASURE = 31.5;
	const BARS = [1, 32.5, 64, 95.5, 127];

	// bar lines appear first, then the chords are written in, left to right
	const bars = new Tween(0, { duration: 450, easing: cubicOut });
	const write = new Tween(0, { duration: 1400, easing: linear });

	// each chord fades in over its quarter of the write
	const chordOpacity = (i: number) =>
		Math.min(1, Math.max(0, write.current * NAMES.length - i));

	onMount(() => {
		if (reducedMotion.current) {
			bars.set(1, { duration: 0 });
			write.set(1, { duration: 0 });
			return;
		}
		const a = setTimeout(() => bars.set(1), delay);
		const b = setTimeout(() => write.set(1), delay + 400);
		return () => {
			clearTimeout(a);
			clearTimeout(b);
		};
	});
</script>

<!-- a one-line lead sheet: four measures, one chord each -->
<svg viewBox="0 0 128 30" overflow="visible">
	<g
		stroke="currentColor"
		stroke-width="1.5"
		stroke-linecap="round"
		opacity={0.55 * bars.current}
	>
		{#each BARS as x}
			<path d="M{x},6 V26" />
		{/each}
	</g>
	<g class="label" class:compact fill="currentColor" text-anchor="middle">
		{#each NAMES as name, i}
			<text
				x={16.75 + i * MEASURE}
				y={compact ? 22 : 20.5}
				opacity={chordOpacity(i)}>{name}</text
			>
		{/each}
	</g>
</svg>

<style>
	svg {
		display: block;
		height: 1.5em;
		width: auto;
		aspect-ratio: 128 / 30;
	}
	.label {
		font-family: var(--font-mono);
		font-size: 12px;
	}
	.label.compact {
		font-size: 17px;
	}
</style>
