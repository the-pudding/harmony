<script lang="ts">
	import type { VizChord } from "./diatonicChords.js";
	import {
		CHORD_SIZE,
		CHORD_VIEWBOX,
		watercolorFilterIdsFor,
		type WatercolorSettings
	} from "./watercolor.js";
	import { appearanceFor } from "./chordAppearanceLookup.js";
	import type { ChordPalette } from "./chordPalettes.js";
	import WatercolorFilters from "./WatercolorFilters.svelte";
	import { shownChord } from "$runes/chordNotation.svelte.js";

	type Props = {
		chord: VizChord;
		settings: WatercolorSettings;
		palette: ChordPalette;
		// text shown on the chord instead of its numeral (e.g. "Am")
		label?: string;
	};

	let { chord, settings, palette, label }: Props = $props();

	const uid = $props.id();
	const ids = watercolorFilterIdsFor(uid);

	const appearance = $derived(
		appearanceFor(chord.tonality, chord.roman, palette)
	);
	// The numeral, or the number for readers who chose those; the color and
	// shape above always come from the numeral.
	const text = $derived(label ?? shownChord(chord.roman));
</script>

<svg
	class="chord"
	viewBox={CHORD_VIEWBOX}
	style:--chord-size="{CHORD_SIZE}px"
	role="img"
	aria-label={text}
>
	<defs>
		<WatercolorFilters {ids} seed={chord.seed} {settings} />
	</defs>
	<g filter="url(#{ids.splotch})">
		<path
			d={appearance.path}
			fill={appearance.colors.fill}
			filter="url(#{ids.threshold})"
		/>
	</g>
	<path class="pencil" d={appearance.path} filter="url(#{ids.pencil})" />
	<text class="label" fill={appearance.colors.text}>{text}</text>
</svg>

<style>
	.chord {
		width: var(--chord-size);
		height: var(--chord-size);
		flex: none;
		overflow: visible;
		mix-blend-mode: multiply;
	}

	/* hidden for now: it used to fade in on hover */
	.pencil {
		fill: none;
		stroke: #18181b;
		stroke-width: 1.25px;
		stroke-linejoin: round;
		opacity: 0;
	}

	.label {
		/* the story sets this larger where its swatches are small */
		font-size: var(--chord-label-size, 1.125rem);
		font-weight: 600;
		text-anchor: middle;
		dominant-baseline: central;
		pointer-events: none;
	}
</style>
