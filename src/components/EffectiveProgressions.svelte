<script>
	import { base } from "$app/paths";
	import { getContext, untrack } from "svelte";
	import { audio, createAudio, onStopAll } from "$runes/audio.svelte";
	import {
		committedSyncedSongs,
		SYNCED_SONG_AUDIO_DIRECTORY
	} from "$data/syncedSongs";
	import { clipOffsetSeconds } from "$data/syncedSongClips.js";
	import coreProgressionsData from "$data/core-progressions.js";
	import { loadShardedSong } from "$data/hexMapSnapshot";
	import { matchSongV2 } from "$routes/demo/match-algo-v2/match-algo-v2-logic/matchSongV2";
	import { DEFAULT_WEIGHTS } from "$routes/demo/match-algo-v2/match-algo-v2-logic/weights";
	import {
		computeSongHomogeneity,
		formatEffectiveProgressionCount
	} from "$routes/demo/shared/progressionHomogeneity";
	import SongAnchor from "$components/SongAnchor.svelte";
	import { songDots } from "$runes/songDots.svelte";
	import { holdTextFor } from "$runes/textGate.svelte";
	import { cubicInOut } from "svelte/easing";
	import { prefersReducedMotion, Tween } from "svelte/motion";
	import FullChordsOfASong from "$components/song-chords-drawer/FullChordsOfASong.svelte";
	import ProgressionShareBar from "$components/hexmap/components/ProgressionShareBar.svelte";
	import { mapColors } from "$runes/mapColors.svelte";

	// Lets the previous stage fade out before the dots leave it.
	const ARRIVAL_TRAVEL_DELAY_MS = 150;
	// The stage's own fade in, once the dots land (.stage-slot in Index).
	const STAGE_FADE_MS = 400;
	const LATER_SONGS_FADE_MS = 400;

	let { songs = [], showEffective = true, arrivingForward = false } = $props();

	const effectiveVisible = $derived(
		showEffective !== false && showEffective !== "false"
	);

	// Arriving, the songs already on screen travel here first, whatever their
	// place in the list, and their bars fade in with the stage. The others
	// follow, mark and all, in the room kept for them.
	const laterSongs = untrack(() => {
		if (!arrivingForward || prefersReducedMotion.current) return [];
		const later = songs.filter((songKey) => !songDots.anchors.has(songKey));
		return later.length < songs.length ? later : [];
	});
	const laterOpacity = new Tween(laterSongs.length > 0 ? 0 : 1, {
		delay: STAGE_FADE_MS,
		duration: LATER_SONGS_FADE_MS,
		easing: cubicInOut
	});
	$effect(() => {
		if (!songDots.arrived || laterOpacity.target === 1) return;
		laterOpacity.target = 1;
		holdTextFor(STAGE_FADE_MS + LATER_SONGS_FADE_MS);
	});
	const opacityOf = (songKey) =>
		laterSongs.includes(songKey) ? laterOpacity.current : 1;

	// Songs with a synced clip play from their dot; others stay inert.
	const clipFor = (songKey) => {
		const synced = committedSyncedSongs[songKey];
		if (!synced) return null;
		return {
			src: `${base}/${SYNCED_SONG_AUDIO_DIRECTORY}/${synced.audioFile}`,
			startSeconds: synced.region.startSeconds,
			endSeconds: synced.region.endSeconds,
			fileOffsetSeconds: clipOffsetSeconds(songKey)
		};
	};

	let playingKey = $state(null);
	let playTime = $state(null);
	const audioBySong = new Map();

	const audioFor = (songKey) => {
		const { src } = clipFor(songKey);
		let el = audioBySong.get(songKey);
		if (!el) {
			el = createAudio(src);
			el.onended = () => {
				if (playingKey === songKey) playingKey = null;
			};
			audioBySong.set(songKey, el);
		}
		return el;
	};

	const stopAll = () =>
		audioBySong.forEach((el) => {
			el.pause();
			el.currentTime = 0;
		});

	const stop = () => {
		stopAll();
		playingKey = null;
	};

	const toggle = (songKey) => {
		stopAll();
		if (playingKey === songKey) {
			playingKey = null;
			return;
		}
		audio.muted = false;
		playingKey = songKey;
		const { startSeconds, fileOffsetSeconds } = clipFor(songKey);
		const el = audioFor(songKey);
		el.currentTime = startSeconds - fileOffsetSeconds;
		el.play().catch(() => {
			if (playingKey === songKey) playingKey = null;
		});
	};

	const progressOf = (songKey) => {
		if (playingKey !== songKey || playTime === null) return 0;
		const { startSeconds, endSeconds } = clipFor(songKey);
		return Math.min(1, playTime / (endSeconds - startSeconds));
	};

	$effect(() => {
		const { muted } = audio;
		audioBySong.forEach((el) => (el.muted = muted));
	});

	// track the clock for the progress ring; stop at the clip's end
	$effect(() => {
		if (!playingKey) return;
		const songKey = playingKey;
		const el = audioFor(songKey);
		const { startSeconds, endSeconds, fileOffsetSeconds } = clipFor(songKey);
		let frame;
		const tick = () => {
			const seconds = el.currentTime + fileOffsetSeconds;
			if (seconds >= endSeconds) {
				untrack(stop);
				return;
			}
			playTime = seconds - startSeconds;
			frame = requestAnimationFrame(tick);
		};
		tick();
		return () => {
			cancelAnimationFrame(frame);
			playTime = null;
		};
	});

	$effect(() => stopAll);
	onStopAll(stop);

	const appState = getContext("state");
	$effect(() => {
		appState?.slideI;
		untrack(stop);
	});

	let loaded = $state({});
	let expanded = $state({});
	// Per song, the progression hovered in its bar or its chords,
	// highlighted in both.
	let hovered = $state({});

	$effect(() => {
		let active = true;
		for (const songKey of songs) {
			if (songKey in loaded) continue;
			loadShardedSong(songKey).then((song) => {
				if (active) loaded[songKey] = song;
			});
		}
		return () => (active = false);
	});

	let analyses = $derived(
		songs.map((songKey) => {
			const song = loaded[songKey];
			if (!song) return { songKey, song };
			const result = matchSongV2(song, coreProgressionsData, DEFAULT_WEIGHTS);
			return {
				songKey,
				song,
				result,
				homogeneity: computeSongHomogeneity(result.matches)
			};
		})
	);

	const colorByName = $derived(mapColors.byProgression);

	// label only the biggest slice that's a map cluster (shares come sorted)
	const segmentsFor = ({ result, homogeneity }) => {
		const shares = homogeneity?.progressionShares ?? [];
		const labeledName = shares.find(({ name }) => colorByName.has(name))?.name;
		return shares.map(({ name, share }) => ({
			name,
			percent: share * result.explainedPercent,
			color: colorByName.get(name),
			labeled: name === labeledName
		}));
	};
</script>

<figure id="effective-progressions">
	{#each analyses as analysis (analysis.songKey)}
		{@const { songKey, song, homogeneity } = analysis}
		<section class="song" style:opacity={opacityOf(songKey)}>
			<header>
				<div class="title-row">
					<SongAnchor
						{songKey}
						size="title"
						label="beside"
						labelPx={20}
						onclick={clipFor(songKey) ? () => toggle(songKey) : undefined}
						playing={playingKey === songKey}
						progress={progressOf(songKey)}
						travelDelayMs={arrivingForward ? ARRIVAL_TRAVEL_DELAY_MS : 0}
						opacity={opacityOf(songKey)}
					/>
				</div>
				{#if effectiveVisible && homogeneity}
					<div class="count">
						<strong
							>{formatEffectiveProgressionCount(
								homogeneity.effectiveProgressionCount
							)}</strong
						>
						<span class="muted">effective progressions</span>
					</div>
				{/if}
			</header>

			{#if song === null}
				<p class="muted">Couldn’t find {songKey}</p>
			{:else}
				<!-- there from the start, so nothing moves when the song loads -->
				<div class="bar">
					<ProgressionShareBar
						segments={song ? segmentsFor(analysis) : []}
						highlightedName={hovered[songKey] ?? null}
						onHoverName={(name) => (hovered[songKey] = name)}
					/>
				</div>

				<button
					class="toggle"
					disabled={!song}
					aria-expanded={!!expanded[songKey]}
					onclick={() => (expanded[songKey] = !expanded[songKey])}
				>
					{expanded[songKey] ? "Hide" : "Show"} chords
				</button>

				{#if song && expanded[songKey]}
					<div class="chords">
						<FullChordsOfASong
							{song}
							annotations={analysis.result.annotations}
							highlightedName={hovered[songKey] ?? null}
							onHoverName={(name) => (hovered[songKey] = name)}
						/>
					</div>
				{/if}
			{/if}
		</section>
	{/each}
</figure>

<style>
	figure {
		height: 100%;
		max-width: var(--col-width);
		margin: 0 auto;
		padding: 2rem 1rem 1rem;
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 3.5rem;
		overflow-y: auto;
		/* the article is pointer-events: none; let the chords scroll */
		pointer-events: auto;
	}

	.song {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	header {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 1rem;
	}

	.title-row {
		flex: 1;
		min-width: 0;
	}

	.muted {
		color: var(--color-gray-500);
		font-size: var(--14px);
	}

	.count {
		display: flex;
		align-items: baseline;
		gap: 0.375rem;
		white-space: nowrap;
	}

	.count strong {
		font-family: var(--font-mono);
		font-size: var(--28px);
	}

	.bar {
		--bar-height: 1.5rem;
		--label-size-px: 12px;
		/* the bar, then its label's gap and line (see ProgressionShareBar) */
		min-height: calc(var(--bar-height) + 0.25rem + 9.6px * 1.4);
		font-family: var(--font-mono);
	}

	.toggle {
		align-self: flex-start;
		font-family: var(--font-mono);
		font-size: var(--14px);
	}

	/* a rule down the side sets the opened chords apart from the song */
	.chords {
		margin-top: 0.5rem;
		padding-left: 0.75rem;
		border-left: 1px solid var(--color-border);
	}
</style>
