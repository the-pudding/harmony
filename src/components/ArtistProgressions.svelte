<script>
	// The artist panel's chart, where a cluster's beeswarm goes: one bar
	// splitting all of an artist's songs by matched progression, as
	// EffectiveProgressions splits one song. Each sliver is a progression's
	// average share of their songs, so the bar's empty tail is unmatched chords.
	import { onMount } from "svelte";
	import ProgressionShareBar from "$components/hexmap/components/ProgressionShareBar.svelte";
	import { loadHexMapSnapshot } from "$data/hexMapSnapshot.js";
	import { decodeSnapshotCoverage } from "$data/hexMapClusters.js";
	import { mapColors } from "$runes/mapColors.svelte.js";

	// Map clusters under this share, and progressions that aren't map
	// clusters, go in one gray "other" sliver at the end.
	const MIN_SHOWN_PERCENT = 1;
	const OTHER_NAME = "other";

	let { songKeys = [] } = $props();

	let snapshot = $state.raw(null);
	let hovered = $state(null);

	onMount(() => {
		let active = true;
		void loadHexMapSnapshot().then((loaded) => {
			if (active) snapshot = loaded;
		});
		return () => {
			active = false;
		};
	});

	const indexBySongKey = $derived(
		snapshot ? new Map(snapshot.songKeys.map((key, i) => [key, i])) : null
	);

	const songIndexes = $derived(
		indexBySongKey
			? songKeys.flatMap((key) => {
					const i = indexBySongKey.get(key);
					return i === undefined ? [] : [i];
				})
			: []
	);

	const segments = $derived.by(() => {
		if (songIndexes.length === 0) return [];
		const totals = new Map();
		for (const i of songIndexes) {
			for (const { name, coveragePercent } of decodeSnapshotCoverage(
				snapshot,
				i
			)) {
				totals.set(name, (totals.get(name) ?? 0) + coveragePercent);
			}
		}
		const shares = [...totals]
			.map(([name, total]) => ({
				name,
				percent: total / songIndexes.length,
				color: mapColors.byProgression.get(name)
			}))
			.sort((a, b) => b.percent - a.percent);
		// Only map clusters get their own sliver (every color is a place on the
		// map); the rest, and a prolific artist's hairline clusters, are one.
		const shown = shares.filter(
			({ percent, color }) =>
				color !== undefined && percent >= MIN_SHOWN_PERCENT
		);
		const restPercent = shares
			.filter((share) => !shown.includes(share))
			.reduce((sum, { percent }) => sum + percent, 0);
		if (restPercent === 0) return shown;
		return [
			...shown,
			{
				name: OTHER_NAME,
				percent: restPercent,
				labeled: true,
				labelText: `${Math.round(restPercent)}% ${OTHER_NAME}`
			}
		];
	});
</script>

{#if segments.length > 0}
	<figure class="artist-progressions">
		<figcaption>
			Progressions across {songIndexes.length === 1
				? "their song"
				: `their ${songIndexes.length} songs`}
		</figcaption>
		<div class="bar">
			<ProgressionShareBar
				{segments}
				highlightedName={hovered}
				onHoverName={(name) => (hovered = name)}
			/>
		</div>
	</figure>
{/if}

<style>
	.artist-progressions {
		width: 100%;
		max-width: 36rem;
		margin: 0.25rem auto 0;
		padding: 0 1rem;
		box-sizing: border-box;
		font-family: var(--font-mono);
	}

	figcaption {
		margin-bottom: 0.5rem;
		font-size: 0.6875rem;
		color: rgba(255, 255, 255, 0.5);
	}

	.bar {
		--bar-height: 1.5rem;
		--label-size-px: 12px;
	}
</style>
