<script>
	import { getContext, untrack } from "svelte";
	import Chord from "$components/Chord.svelte";
	import { shownChord } from "$runes/chordNotation.svelte";

	let {
		degree,
		roman,
		tonality = "major",
		letter,
		marker,
		symbols = "chords",
		// a click shows the other face
		flippable = true
	} = $props();

	const slides = getContext("state");
	const slide = $derived(slides?.slideI);

	// a click shows the other face; entering any slide resets to that slide's `symbols`
	let flipped = $state(false);
	const showNumeral = $derived((symbols === "numerals") !== flipped);

	// entering numerals from a chords slide flips the cards in turn; everything
	// else is immediate
	let prevSymbols = untrack(() => symbols);
	let delayFlip = $state(false);
	$effect.pre(() => {
		slide;
		flipped = false;
		delayFlip = prevSymbols === "chords" && symbols === "numerals";
		prevSymbols = symbols;
	});

	// seconds; I flips first, right away, then ii, iii… each a bit later
	const FLIP_DELAY = 0;
	const FLIP_STAGGER = 0.3;

	// watercolor filters are costly, so only mount them once they're first needed
	let numeralMounted = $state(false);
	$effect(() => {
		if (showNumeral) numeralMounted = true;
	});
</script>

<!-- always a button, disabled when it can't flip: swapping the element
     would replace the card and skip the flip into the next slide -->
<button
	class="card"
	class:numeral={showNumeral}
	class:flippable
	style:transition-delay={delayFlip && showNumeral
		? `${FLIP_DELAY + (degree - 1) * FLIP_STAGGER}s`
		: null}
	disabled={!flippable}
	aria-label="{showNumeral ? shownChord(roman) : `${letter}${marker}`}{flippable
		? ', click to flip'
		: ''}"
	onclick={() => {
		delayFlip = false;
		flipped = !flipped;
	}}
>
	<span class="face name" aria-hidden="true"
		><span class="letter">{letter}</span><span class="marker">{marker}</span
		></span
	>
	<span class="face watercolor" aria-hidden="true">
		{#if numeralMounted}
			<Chord chord={degree} {tonality} />
		{/if}
	</span>
</button>

<style>
	.card {
		display: grid;
		width: 100%;
		height: 100%;
		padding: 0;
		border: none;
		background: none;
		color: inherit;
		font: inherit;
		transform-style: preserve-3d;
		transform: perspective(600px) rotateY(180deg);
		transition: transform 0.6s cubic-bezier(0.4, 0, 0.2, 1);
	}

	.card.flippable {
		cursor: pointer;
	}

	.card:hover,
	.card:disabled {
		background: none;
		color: inherit;
		opacity: 1;
	}

	.card:disabled {
		cursor: default;
	}

	.card.numeral {
		transform: perspective(600px) rotateY(0deg);
	}
	.face {
		grid-area: 1 / 1;
		display: flex;
		align-items: center;
		justify-content: center;
		backface-visibility: hidden;
	}

	/* pre-turned so it faces out when the card is at 180° */
	.name {
		transform: rotateY(180deg);
		white-space: nowrap;
	}

	.letter {
		font-weight: bold;
	}

	.marker {
		font-size: 0.58em;
		opacity: 0.6;
	}

	/* the swatch overflows its card, so the numeral reads at small circle
	   sizes without moving the card, the home outline or the arrows */
	.watercolor :global(svg) {
		--chord-label-size: 1.65rem;
		width: 150%;
		height: 150%;
		margin: -25%;
	}

	/* phone-sized circles need more still */
	@container (max-width: 180px) {
		.watercolor :global(svg) {
			--chord-label-size: 1.75rem;
			width: 180%;
			height: 180%;
			margin: -40%;
		}
	}

	/* four characters on the smallest blob */
	.card .watercolor :global(svg[aria-label="vii°"]) {
		--chord-label-size: 1.35rem;
	}

	@media (prefers-reduced-motion: reduce) {
		.card {
			transition: none;
		}
	}
</style>
