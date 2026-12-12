<script lang="ts">
	// The key for the hex density coloring: a gradient bar sampled from the
	// same createDensityFill the hexes use, so the two can't drift apart.
	// Absolutely positioned bottom-left of its (positioned) parent.
	import { createDensityFill } from "./scatter/paint/densityFill.js";

	let {
		base,
		color,
		gamma,
		opacity
	}: {
		base: string;
		color: string;
		gamma: number;
		opacity: number;
	} = $props();

	const STOPS = 16;

	const gradient = $derived.by(() => {
		const fill = createDensityFill({ base, color, gamma });
		const stops = Array.from({ length: STOPS }, (_, i) => {
			const t = i / (STOPS - 1);
			return `${fill(t)} ${(t * 100).toFixed(1)}%`;
		});
		return `linear-gradient(to right, ${stops.join(", ")})`;
	});
</script>

<div class="hex-density-legend" style:opacity aria-hidden="true">
	<div class="bar" style:background={gradient}></div>
	<div class="ends">
		<span>0%</span>
		<span>100%</span>
	</div>
	<div class="caption">
		Share of songs in each hex that use at least one recombination of axis of
		awesome
	</div>
</div>

<style>
	.hex-density-legend {
		position: absolute;
		left: 0.75rem;
		bottom: 0.75rem;
		width: min(14rem, 45%);
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		padding: 0.4rem 0.5rem;
		border-radius: var(--radius-sm);
		background: color-mix(in srgb, var(--color-bg) 70%, transparent);
		color: color-mix(in srgb, var(--color-fg) 75%, transparent);
		font-size: 0.7rem;
		line-height: 1.2;
		pointer-events: none;
	}

	.bar {
		height: 0.5rem;
		border-radius: 999px;
		box-shadow: 0 0 0 1px color-mix(in srgb, var(--color-fg) 20%, transparent);
	}

	.ends {
		display: flex;
		justify-content: space-between;
		font-variant-numeric: tabular-nums;
	}

	.caption {
		font-size: 0.65rem;
		opacity: 0.85;
	}

	@media (max-width: 600px) {
		.hex-density-legend {
			left: 0.4rem;
			bottom: 0.4rem;
			width: min(9rem, 45%);
			padding: 0.25rem 0.35rem;
			font-size: 0.6rem;
		}

		.caption {
			font-size: 0.55rem;
		}
	}
</style>
