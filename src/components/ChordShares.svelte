<script>
	import raw from "$data/charts/chord-shares.csv";
	import {
		paletteById,
		styleOf
	} from "$routes/demo/design/chord-viz/chordPalettes.js";
	import ProgressionShareBar from "$components/hexmap/components/ProgressionShareBar.svelte";
	import Chord from "$components/Chord.svelte";
	import { shownChord } from "$runes/chordNotation.svelte";

	const FEATURED = ["I", "IV", "V"];
	// How many of the biggest other chords get their name on the bar (each
	// hides when its sliver gets too narrow for it).
	const NAMED_OTHER_COUNT = 5;
	// Other chords that also get their percent under the bar.
	const PERCENT_LABELED_OTHERS = ["vi"];
	const palette = paletteById("journey-from-home");

	const percentByChord = new Map(raw.map((d) => [d.chord, +d.percent]));

	// Biggest first, like the gray slivers after them. Named on the bar,
	// with just the percent under it.
	const featured = FEATURED.map((chord) => {
		const percent = percentByChord.get(chord) ?? 0;
		const { fill, text } = styleOf(palette, "major", chord).colors;
		return {
			name: chord,
			percent,
			color: fill,
			labelText: `${Math.round(percent)}%`,
			barLabel: chord,
			barLabelColor: text
		};
	}).sort((a, b) => b.percent - a.percent);
	const featuredPercent = featured.reduce((sum, d) => sum + d.percent, 0);

	// Every other chord as its own gray sliver, biggest first; only the
	// first few are named, on the bar.
	const segments = $derived(
		[
			...featured,
			...raw
				.filter((d) => !FEATURED.includes(d.chord))
				.map((d, i) => ({
					name: d.chord,
					percent: +d.percent,
					color: "var(--color-gray-600)",
					labeled: PERCENT_LABELED_OTHERS.includes(d.chord),
					labelText: `${Math.round(+d.percent)}%`,
					labelColor: "white",
					barLabel: i < NAMED_OTHER_COUNT ? d.chord : undefined,
					barLabelColor: "var(--color-fg)"
				}))
		].map((d) => ({ ...d, barLabel: d.barLabel && shownChord(d.barLabel) }))
	);
</script>

<figure id="chord-shares">
	<div class="chart-title">
		{Math.round(featuredPercent)}% of all chords used are
		<span class="title-chord"><Chord chord="I" /></span>,
		<span class="title-chord"><Chord chord="IV" /></span>
		or <span class="title-chord"><Chord chord="V" /></span>
	</div>

	<div class="bar">
		<ProgressionShareBar {segments} labelRowCount={1} labelAlign="start" />
	</div>
</figure>

<style>
	figure {
		max-width: var(--col-width);
		padding-top: 1rem;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	/* the chord drawings sit inline in the title's text */
	.title-chord {
		font-family: var(--font-mono);
		white-space: nowrap;
	}

	/* same sizing as the inline chords in the slide text (app.css) */
	.title-chord :global(svg) {
		display: inline-block;
		width: 2.5em;
		height: 2.5em;
		margin: -0.75em -0.5em;
		vertical-align: middle;
		/* the slide text's dark glow (.frosted) smudges the chord labels */
		mix-blend-mode: normal;
		text-shadow: none;
	}

	.bar {
		--bar-height: 1.5rem;
		--label-size-px: 12px;
		--track-color: transparent;
		font-family: var(--font-mono);
		/* the slide text's dark glow (.frosted) muddies the colored labels */
		text-shadow: none;
	}

	/* The slivers fill the whole bar, so let them give up the room the gaps
	   between them take instead of pushing the smallest off the end. */
	.bar :global(.segment) {
		flex-shrink: 1;
	}
</style>
