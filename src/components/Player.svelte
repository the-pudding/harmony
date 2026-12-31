<script>
	import ClusterTitle from "$components/ClusterTitle.svelte";
	import { shownName } from "$runes/chordNotation.svelte";
	import { committedSyncedSongs } from "$data/syncedSongs";
	import {
		featuredClusterOf,
		featuredSongsOf
	} from "$data/featuredClusters.js";
	import { attachAudio, audio } from "$runes/audio.svelte";
	import { clipOffsetSeconds } from "$data/syncedSongClips.js";

	let {
		cluster = undefined,
		// Overrides cluster's songs (only those with clips), each with its own
		// featured cluster's tonality; cluster is then only the title's.
		songKeys = undefined,
		// The header's name instead of cluster's (e.g. an artist's); its
		// chords are then the playing song's cluster's, or chordsCluster's
		// while none plays.
		title = undefined,
		chordsCluster = undefined,
		// Audio elements only, played once; the playing dot's progress ring is the UI.
		headless = false,
		playingSongKey = $bindable(),
		// where to draw the header and chords instead of in place, in
		// viewport pixels (top center), e.g. under the cluster on the map
		anchor = null,
		// the player's height, so its slot can keep the space while anchored
		height = $bindable(0),
		// whether the playing song's full chords are open
		chordsOpen = false,
		// with this, a button under the chords opens the playing song's
		// full chords (and hides while they're open)
		onToggleChords = null,
		// The room kept under the name for chords, in px (see lowered below).
		lowerBy = $bindable(0)
	} = $props();

	let audioEls = $state({});
	let currentTime = $state(0);
	const songs = $derived(
		(songKeys
			? songKeys.flatMap((songKey) => {
					const songCluster = featuredClusterOf(songKey);
					const row = featuredSongsOf(songCluster).find(
						(d) => d.songKey === songKey
					);
					return row ? [{ ...row, songCluster }] : [];
				})
			: featuredSongsOf(cluster).map((d) => ({ ...d, songCluster: cluster }))
		).map((d) => ({ ...d, data: committedSyncedSongs[d.songKey] }))
	);
	const currentSong = $derived(songs.find((d) => d.songKey === playingSongKey));
	// The cluster whose chords show under the name, if any.
	const chordsShownCluster = $derived(
		title === undefined ? cluster : (currentSong?.songCluster ?? chordsCluster)
	);

	// Under a title (an artist's), with songs to play but no chords showing
	// yet, the player sits lowered by the empty room under its name, so the
	// name rests just over whatever follows; it rises as chords appear. The
	// room stays reserved, so nothing around it moves.
	let playerEl = $state();
	const lowered = $derived(
		title !== undefined && songs.length > 0 && chordsShownCluster === undefined
	);
	$effect(() => {
		void height;
		const header = playerEl?.querySelector(".header");
		// (both move together when lowered, so their gap is the same)
		lowerBy = header
			? Math.max(
					0,
					playerEl.getBoundingClientRect().bottom -
						header.getBoundingClientRect().bottom
				)
			: 0;
	});
	const currentTimeData = $derived(currentSong?.data?.chords);

	// Each song's audio is a clip starting partway into it (see
	// syncedSongClips.ts); its times, and currentTime, are the song's.
	const songTimeOf = (song) =>
		audioEls[song.songKey].currentTime + clipOffsetSeconds(song.songKey);
	const seekTo = (song, seconds) => {
		audioEls[song.songKey].currentTime =
			seconds - clipOffsetSeconds(song.songKey);
	};

	const playFromStart = (song) => {
		const audioEl = audioEls[song.songKey];
		seekTo(song, song.startSeconds);
		currentTime = song.startSeconds;
		// a browser may refuse to play before the reader has interacted
		audioEl.play().catch(() => {});
	};

	const playCurrentSong = () => {
		for (const song of songs) {
			const audioEl = audioEls[song.songKey];
			if (!audioEl) continue;
			if (song.songKey === playingSongKey) {
				playFromStart(song);
			} else {
				audioEl.pause();
				seekTo(song, song.startSeconds);
			}
		}
	};

	const step = (dir) => {
		const i = songs.findIndex((d) => d.songKey === playingSongKey);
		const next = songs[(i + dir + songs.length) % songs.length];

		if (next.songKey === playingSongKey) playFromStart(next);
		else playingSongKey = next.songKey;
	};

	const playNext = () => step(1);
	const advance = () => {
		if (headless) playingSongKey = undefined;
		else playNext();
	};
	const playPrev = () => step(-1);
	// The speaker beside the name: an explicit ask to hear, so it unmutes.
	const playExamples = () => {
		audio.muted = false;
		playingSongKey = songs[0].songKey;
	};

	const stopAtEnd = (song) => {
		const audioEl = audioEls[song.songKey];
		if (song.songKey !== playingSongKey) return;
		if (songTimeOf(song) >= song.endSeconds) {
			audioEl.pause();
			advance();
		}
	};

	$effect(playCurrentSong);

	$effect(() => {
		const audioEl = audioEls[playingSongKey];
		if (!audioEl) {
			audio.clipProgressFraction = 0;
			return;
		}
		let frame;
		const tick = () => {
			currentTime = currentSong ? songTimeOf(currentSong) : 0;
			audio.clipProgressFraction = currentSong
				? Math.min(
						1,
						Math.max(
							0,
							(currentTime - currentSong.startSeconds) /
								(currentSong.endSeconds - currentSong.startSeconds)
						)
					)
				: 0;
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	});
</script>

{#snippet audios()}
	{#each songs as song (song.songKey)}
		<audio
			{@attach attachAudio}
			bind:this={audioEls[song.songKey]}
			src={`assets/audio/synced-songs/${song.songKey}.mp3`}
			ontimeupdate={() => stopAtEnd(song)}
			onended={advance}
		></audio>
	{/each}
{/snippet}

{#if headless}
	{@render audios()}
{:else}
	<div
		class="player"
		class:anchored={anchor !== null}
		class:lowered
		style:left={anchor ? `${anchor.x}px` : null}
		style:top={anchor ? `${anchor.y}px` : null}
		style:--lower-by={`${lowerBy}px`}
		bind:this={playerEl}
		bind:clientHeight={height}
	>
		<ClusterTitle
			cluster={chordsShownCluster}
			title={title ?? (cluster && shownName(cluster))}
			chords={currentTimeData}
			{currentTime}
			playing={currentSong !== undefined}
			onPlay={songs.length > 0 ? playExamples : null}
			playLabel={title === undefined
				? undefined
				: `play ${songs.length} example${songs.length === 1 ? "" : "s"}`}
			onPrev={songs.length > 1 ? playPrev : null}
			onNext={songs.length > 1 ? playNext : null}
			reserveChords={title === undefined || songs.length > 0}
		/>

		{#if onToggleChords && songs.length > 0}
			<!-- always takes its space, so nothing shifts when a song starts or
			     its chords open -->
			{@const shown = currentSong && !chordsOpen}
			<button
				class="full-chords"
				class:hidden={!shown}
				aria-hidden={!shown}
				tabindex={shown ? 0 : -1}
				onclick={() => shown && onToggleChords(currentSong.songKey)}
			>
				show full chords
			</button>
		{/if}

		{@render audios()}
	</div>
{/if}

<style>
	.player {
		display: flex;
		flex-direction: column;
		align-items: center;
		transition: transform 400ms cubic-bezier(0.65, 0, 0.35, 1);
	}

	.player.lowered {
		transform: translateY(var(--lower-by));
	}

	@media (prefers-reduced-motion: reduce) {
		.player {
			transition: none;
		}
	}

	/* Under its cluster on the map; only the arrows take clicks, so the
	   map can still be dragged from behind it. */
	.player.anchored {
		position: fixed;
		transform: translateX(-50%);
		pointer-events: none;
	}

	.player.anchored :global(button) {
		pointer-events: auto;
	}

	.full-chords {
		/* clear of the playing chord's swatch, which grows past its row */
		margin-top: 1.25rem;
		padding: 0.25rem 0.625rem;
		font-size: 0.6875rem;
		color: rgba(255, 255, 255, 0.4);
		background: rgba(9, 9, 11, 0.6);
		border: 1px solid rgba(255, 255, 255, 0.25);
		border-radius: var(--radius-md);
		cursor: pointer;
		transition:
			color 150ms ease,
			background 150ms ease,
			border-color 150ms ease;
	}

	.full-chords.hidden {
		visibility: hidden;
	}

	.full-chords:hover {
		color: rgba(255, 255, 255, 0.8);
		background: rgba(39, 39, 42, 0.85);
		border-color: rgba(255, 255, 255, 0.5);
	}

	.full-chords:focus-visible {
		outline: 2px solid #fff;
		outline-offset: 2px;
	}
</style>
