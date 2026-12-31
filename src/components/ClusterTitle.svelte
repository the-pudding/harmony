<script>
	import { shownName } from "$runes/chordNotation.svelte";
	import SyncedChords from "$components/SyncedChords.svelte";
	import {
		SMALL_TITLE_ZOOM,
		clusterLabelWeight
	} from "$components/hexmap/components/scatter/constants.js";
	import { TITLE_NAME_LINE_HEIGHT } from "$components/hexmap/components/scatter/clusterTitles.js";

	// A cluster's name over its progression's chords: the player's header
	// at full size, and every cluster's label on the map at dot zoom at
	// small size, so the two look the same. Given onPlay, a pulsing speaker
	// on the name's corner starts its examples; once one plays (playing), labeled
	// arrows (given onPrev/onNext) step through them instead. A playable
	// title on the map (inside its own button) shows the speaker alone.
	let {
		cluster,
		// shown instead of the cluster's name (e.g. an artist's), over the
		// cluster's chords
		title = undefined,
		// [{ seconds, roman }] for the playing song, lighting up its chord
		chords = undefined,
		currentTime = 0,
		size = "full",
		playing = false,
		onPlay = null,
		// the speaker's label (e.g. an artist's count of examples)
		playLabel = "play examples",
		onPrev = null,
		onNext = null,
		playable = false,
		// false: no room kept for chords under a title (none will play)
		reserveChords = true,
		// At small size: the name's size in px on screen, like its cluster's
		// hex label (sized and weighted by its song count), at
		// TITLE_NAME_LINE_HEIGHT; null keeps the usual size.
		namePx = null
	} = $props();

	const showPlay = $derived(onPlay !== null && !playing);
	const showArrows = $derived(playing && (onPrev !== null || onNext !== null));
</script>

<div
	class="cluster-title"
	class:small={size === "small"}
	style:zoom={size === "small" ? SMALL_TITLE_ZOOM : null}
>
	<div class="header" class:bare={!reserveChords}>
		<div class="side start">
			{#if showArrows && onPrev}
				<div class="control">
					<button aria-label="Previous song" onclick={onPrev}>&larr;</button>
					<span class="label" aria-hidden="true">previous song</span>
				</div>
			{/if}
		</div>
		<div
			class="name"
			style:font-size={size === "small" && namePx !== null
				? `${namePx / SMALL_TITLE_ZOOM}px`
				: null}
			style:font-weight={size === "small" && namePx !== null
				? clusterLabelWeight(namePx)
				: null}
			style:line-height={size === "small" && namePx !== null
				? TITLE_NAME_LINE_HEIGHT
				: null}
		>
			{title ?? shownName(cluster ?? "")}
			{#if showPlay}
				<button class="play" aria-label={playLabel} onclick={onPlay}>
					<span class="speaker" aria-hidden="true">🔊</span>
					<span class="label" aria-hidden="true">{playLabel}</span>
				</button>
			{:else if playable && !playing}
				<span class="play" aria-hidden="true">
					<span class="speaker">🔊</span>
				</span>
			{/if}
		</div>
		<div class="side end">
			{#if showArrows && onNext}
				<div class="control">
					<button aria-label="Next song" onclick={onNext}>&rarr;</button>
					<span class="label" aria-hidden="true">next song</span>
				</div>
			{/if}
		</div>
	</div>
	<!-- under a title, the chords come and go with the song, so their row
	     keeps its room and nothing below shifts -->
	<div class="chords-row" class:reserve={title !== undefined && reserveChords}>
		<SyncedChords {cluster} {chords} {currentTime} />
	</div>
</div>

<style>
	.cluster-title {
		display: flex;
		flex-direction: column;
		align-items: center;
	}

	/* Scaled down whole (by SMALL_TITLE_ZOOM) via the zoom style. It inherits
	   pointer-events from its wrapper (ClusterTitles), so the chords take
	   clicks along with the name when the wrapper is a button. */

	/* SyncedChords' row: 40px swatches, 56px tall */
	.chords-row {
		opacity: var(--chords-fade, 1);
	}

	.chords-row.reserve {
		font-size: var(--40px);
		min-height: 1.4em;
	}

	/* Equal sides keep the name centered whether a control sits on one
	   side, both or neither. */
	.header {
		display: grid;
		grid-template-columns: 1fr auto 1fr;
		align-items: center;
		gap: 1rem;
		margin-bottom: 1rem;
	}

	.header.bare {
		margin-bottom: 0;
	}

	.side {
		display: flex;
	}

	.side.start {
		justify-content: flex-end;
	}

	.side.end {
		justify-content: flex-start;
	}

	/* The label hangs over its button, so it doesn't shift the name. */
	.control {
		position: relative;
		display: flex;
	}

	.label {
		position: absolute;
		bottom: calc(100% + 0.25rem);
		left: 50%;
		transform: translateX(-50%);
		font-family: var(--font-sans);
		font-size: 0.5625rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		white-space: nowrap;
		color: #fff;
		opacity: 0.6;
		pointer-events: none;
		text-shadow: 0 0 6px #09090b;
	}

	.name {
		position: relative;
		font-family: var(--font-cluster);
		font-weight: var(--font-cluster-weight);
		font-size: var(--32px);
		white-space: nowrap;
		/* Faded by ClusterTitles while a map label glides into place. */
		opacity: var(--name-fade, 1);
		text-shadow:
			0 0 6px #09090b,
			0 0 12px #09090b;
	}

	/* Just the speaker, no button frame, just past the name's top right
	   corner (so it doesn't shift the name). */
	.play {
		position: absolute;
		top: 0;
		left: 100%;
		display: inline-block;
		transform: translate(0, -50%);
		padding: 0.125rem;
		background: none;
		border: none;
	}

	.play:hover {
		background: none;
	}

	/* The button runs taller than the speaker glyph, so this tucks the
	   label down to the same visible gap as over the arrows' frames. */
	.play .label {
		bottom: calc(100% - 5px);
	}

	.speaker {
		display: inline-block;
		font-size: 1.75rem;
		line-height: 1;
		animation: pulse 0.8s ease-in-out infinite;
	}

	@keyframes pulse {
		0%,
		100% {
			transform: scale(1);
			opacity: 0.85;
		}
		50% {
			transform: scale(1.18);
			opacity: 1;
		}
	}

	/* The map's titles hold still: only the open player's speaker pulses. */
	.small .speaker {
		animation: none;
	}

	@media (prefers-reduced-motion: reduce) {
		.speaker {
			animation: none;
		}
	}
</style>
