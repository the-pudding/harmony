<script>
	import { base } from "$app/paths";
	import { untrack } from "svelte";
	import { prefersReducedMotion } from "svelte/motion";
	import { fade } from "svelte/transition";
	import SongAnchor from "$components/SongAnchor.svelte";
	import {
		committedSyncedSongs,
		SYNCED_SONG_AUDIO_DIRECTORY
	} from "$data/syncedSongs";
	import {
		attachAudio,
		audio,
		createAudio,
		onStopAll
	} from "$runes/audio.svelte";
	import { clipOffsetSeconds } from "$data/syncedSongClips.js";
	import { songDots } from "$runes/songDots.svelte";
	import dontStopBelievinSvg from "$svg/ug/dont-stop-believin.svg";
	import letItBeSvg from "$svg/ug/let-it-be.svg";
	import wagonWheelSvg from "$svg/ug/wagon-wheel.svg";

	// The sheets (537×638) have 46px of white above the title but 27px at the
	// sides: crop the top so it matches. Overlays keep the sheet's own
	// coordinates and share its cropped viewBox.
	const SHEET_W = 537;
	const SHEET_H = 638;
	const CROP_TOP = 20;
	const IMAGE_W = SHEET_W;
	const IMAGE_H = SHEET_H - CROP_TOP;
	const VIEW_BOX = `0 ${CROP_TOP} ${IMAGE_W} ${IMAGE_H}`;

	// Sized to the card. The sheets' own highlight rects (id "highlight",
	// "highlight-1"…) are dropped: CHORD_BOXES mark the chords instead.
	const prepareSheet = (svg) =>
		svg
			.replace(
				/<svg([^>]*?) width="[\d.]+" height="[\d.]+" viewBox="[^"]*"/,
				`<svg$1 width="100%" height="100%" viewBox="${VIEW_BOX}" preserveAspectRatio="none"`
			)
			.replace(/<rect id="highlight(?:-\d+)?"[^>]*\/>\s*/g, "");
	const SHEETS = {
		"dont-stop-believin": prepareSheet(dontStopBelievinSvg),
		"let-it-be": prepareSheet(letItBeSvg),
		"wagon-wheel": prepareSheet(wagonWheelSvg)
	};

	let {
		songs = 3,
		arrivingForward = false,
		// sweep a highlighter over one run of each card's progression
		highlightChords = false
	} = $props();

	const SONG_KEY = "journey__don-t-stop-believin";
	const song = committedSyncedSongs[SONG_KEY];
	// the first two lines of [Verse 1], one box per chord in song.chords
	const chordBoxes = [
		{ x: 26, y: 217, w: 13, h: 16 },
		{ x: 95, y: 217, w: 13, h: 16 },
		{ x: 211, y: 217, w: 35, h: 16 },
		{ x: 321, y: 217, w: 15, h: 16 },
		{ x: 26, y: 254, w: 13, h: 16 },
		{ x: 136, y: 254, w: 14, h: 16 },
		{ x: 287, y: 254, w: 35, h: 16 },
		{ x: 324, y: 254, w: 15, h: 16 }
	];

	// each phrase fills left to right while it's sung (start/end in clip time)
	const LYRIC_Y = [235, 272];
	const LYRIC_H = 16;
	const lyrics = [
		{ line: 0, x: 46, w: 161, start: 1.2, end: 3.6 }, // Just a small town girl,
		{ line: 0, x: 232, w: 169, start: 5.0, end: 7.7 }, // livin' in a lonely world
		{ line: 1, x: 46, w: 190, start: 9.3, end: 10.8 }, // She took the midnight train
		{ line: 1, x: 239, w: 100, start: 10.8, end: 14.3 } // going anywhere
	];

	// While playing, everything outside the lines we hear is dimmed and
	// blurred. A mask cuts a soft-edged hole for both chord rows + lyrics.
	const FOCUS = { x: 16, y: 209, w: 394, h: 86 };
	const FOCUS_FEATHER = 6;
	const focusMask = `url("data:image/svg+xml,${encodeURIComponent(
		`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW_BOX}" preserveAspectRatio="none">` +
			`<defs><filter id="f" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="${FOCUS_FEATHER}"/></filter>` +
			`<mask id="m"><rect y="${CROP_TOP}" width="${IMAGE_W}" height="${IMAGE_H}" fill="white"/>` +
			`<rect x="${FOCUS.x}" y="${FOCUS.y}" width="${FOCUS.w}" height="${FOCUS.h}" rx="4" fill="black" filter="url(#f)"/></mask></defs>` +
			`<rect y="${CROP_TOP}" width="${IMAGE_W}" height="${IMAGE_H}" mask="url(#m)"/></svg>`
	)}")`;

	// the stems are a clip of the full song starting here (found by
	// cross-correlating all.mp3 against the full track)
	const CLIP_START = 17.466;
	const CLIP_END = song.region.endSeconds - CLIP_START;
	const stemSrc = (stem) =>
		`${base}/assets/audio/dont-stop-believin/${stem}.mp3`;

	let audioEl = $state();
	let paused = $state(true);
	let currentTime = $state(0);
	// which parts we hear: chords only, melody only, or both
	const MODES = [
		{ value: "chords", label: "Just chords" },
		{ value: "both", label: "Both" },
		{ value: "melody", label: "Just melody" }
	];
	let mode = $state("both");
	let chordsOn = $derived(mode !== "melody");
	let melodyOn = $derived(mode !== "chords");
	let stem = $derived(
		mode === "both" ? "all" : mode === "chords" ? "instrumental" : "vocals"
	);

	let progress = $derived(Math.min(currentTime / CLIP_END, 1));

	// the selected pill slides between options, so measure where each one sits
	let modeEls = $state([]);
	let modesWidth = $state(0);
	let pill = $derived.by(() => {
		modesWidth; // re-measure when the control resizes (e.g. fonts load)
		const el = modeEls[MODES.findIndex((m) => m.value === mode)];
		return el ? { x: el.offsetLeft, w: el.offsetWidth } : null;
	});

	// swap stems without losing our place
	$effect(() => {
		if (!audioEl) return;
		const src = stemSrc(stem);
		if (audioEl.src.endsWith(src)) return;
		const time = audioEl.currentTime;
		const wasPlaying = !audioEl.paused;
		audioEl.src = src;
		if (!time && !wasPlaying) return;
		audioEl.addEventListener(
			"loadedmetadata",
			() => {
				audioEl.currentTime = time;
				if (wasPlaying) audioEl.play().catch(() => {});
			},
			{ once: true }
		);
		audioEl.load();
	});

	let activeChordIndex = $derived.by(() => {
		if (paused) return null;
		let index = null;
		song.chords.forEach((d, i) => {
			if (d.seconds <= currentTime + CLIP_START) index = i;
		});
		return index;
	});

	const lyricProgress = (d) =>
		Math.min(Math.max((currentTime - d.start) / (d.end - d.start), 0), 1);

	const togglePlay = () => {
		if (!audioEl) return;
		if (!audioEl.paused) {
			audioEl.pause();
			return;
		}
		if (audioEl.ended || audioEl.currentTime >= CLIP_END)
			audioEl.currentTime = 0;
		audioEl.play();
	};

	onStopAll(() => {
		stopCardSong();
		if (!audioEl) return;
		audioEl.pause();
		audioEl.currentTime = 0;
	});

	// With all three cards, each song's dot plays its synced clip (see
	// RomanNumerals); clicking the playing one stops it.
	let playingSongKey = $state(null);
	let songProgress = $state(0);
	// where the playing card's song is, in seconds into the full song
	let songSeconds = $state(0);
	const songAudio = new Map();
	const audioFor = (songKey) => {
		let el = songAudio.get(songKey);
		if (!el) {
			const synced = committedSyncedSongs[songKey];
			el = createAudio(
				`${base}/${SYNCED_SONG_AUDIO_DIRECTORY}/${synced.audioFile}`
			);
			el.onended = () => {
				if (playingSongKey === songKey) stopCardSong();
			};
			songAudio.set(songKey, el);
		}
		return el;
	};
	// Cards whose song has played: their chord boxes stay as they ended,
	// lit, rather than leaving or sweeping in again.
	let playedSongKeys = $state([]);
	function stopCardSong() {
		if (playingSongKey && !playedSongKeys.includes(playingSongKey))
			playedSongKeys = [...playedSongKeys, playingSongKey];
		songAudio.forEach((el) => {
			el.pause();
			el.currentTime = 0;
		});
		playingSongKey = null;
		songProgress = 0;
		songSeconds = 0;
	}
	const toggleCardSong = (songKey) => {
		const wasPlaying = playingSongKey === songKey;
		stopCardSong();
		if (wasPlaying) return;
		// the card song replaces the stems playing in the single view
		audioEl?.pause();
		audio.muted = false;
		playingSongKey = songKey;
		const el = audioFor(songKey);
		el.muted = false;
		el.currentTime =
			committedSyncedSongs[songKey].region.startSeconds -
			clipOffsetSeconds(songKey);
		el.play().catch(() => {
			if (playingSongKey === songKey) stopCardSong();
		});
	};
	$effect(() => {
		const { muted } = audio;
		songAudio.forEach((el) => (el.muted = muted));
	});
	$effect(() => {
		if (!playingSongKey) return;
		const songKey = playingSongKey;
		const el = audioFor(songKey);
		const { startSeconds, endSeconds } = committedSyncedSongs[songKey].region;
		const offset = clipOffsetSeconds(songKey);
		let frame;
		const tick = () => {
			const seconds = el.currentTime + offset;
			if (seconds >= endSeconds) {
				stopCardSong();
				return;
			}
			songProgress = (seconds - startSeconds) / (endSeconds - startSeconds);
			songSeconds = seconds;
			frame = requestAnimationFrame(tick);
		};
		tick();
		return () => cancelAnimationFrame(frame);
	});
	$effect(() => stopCardSong);

	const stopAtEnd = () => {
		if (audioEl.currentTime < CLIP_END) return;
		audioEl.pause();
		audioEl.currentTime = 0;
	};

	$effect(() => {
		if (paused || !audioEl) return;
		let frame;
		const tick = () => {
			currentTime = audioEl.currentTime;
			frame = requestAnimationFrame(tick);
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	});

	$effect(() => {
		if (!single) audioEl?.pause();
		else untrack(stopCardSong);
	});

	const images = [
		{
			id: "let-it-be",
			songKey: "the-beatles__let-it-be",
			aspect: IMAGE_W / IMAGE_H,
			rotate: -6,
			yOff: 0.04,
			z: 1
		},
		{
			id: "dont-stop-believin",
			songKey: SONG_KEY,
			aspect: IMAGE_W / IMAGE_H,
			rotate: 0,
			yOff: 0.02,
			z: 3
		},
		{
			id: "wagon-wheel",
			songKey: "darius-rucker__wagon-wheel",
			aspect: IMAGE_W / IMAGE_H,
			rotate: 5,
			yOff: 0.05,
			z: 4
		}
	];
	const FEATURED = "dont-stop-believin";
	const SONG_LABEL_PX = 14;
	const PAD_Y = 24;
	const PAD_X = 72; // keep clear of the 64px left/right tap arrows
	const FLY_OUT = 48; // how far past the edge the outer cards travel when hidden
	const STEP = 0.55; // horizontal offset between cards, as a fraction of card width

	let width = $state(0);
	let height = $state(0);
	// how many cards have started flying in
	let enteredCount = $state(0);

	let single = $derived(+songs === 1);

	// Sweeps each sheet's chord boxes in (see CHORD_BOXES), each card a beat
	// after the one before, each box a little after the one before.
	let showProgressionHighlight = $derived(
		!single && (highlightChords === true || highlightChords === "true")
	);
	const HIGHLIGHT_CARD_MS = 250;

	// A box around each of the four chords in each sheet's progression, in
	// the song's synced order (I V vi IV), as [x, y, w, h] in image pixels
	// (Let It Be's are around C G Am Fmaj7, not Am/G or F6). With
	// highlightChords they're all shown; while a card's song plays its are
	// faint, each lighting up in full when the music gets to its chord, and
	// staying lit.
	const CHORD_BOXES = {
		"dont-stop-believin": [
			[25, 214, 15, 21],
			[93, 214, 16, 21],
			[210, 214, 37, 21],
			[320, 214, 17, 21]
		],
		"let-it-be": [
			[72, 215, 17, 21],
			[176, 215, 16, 21],
			[300, 215, 27, 21],
			[396, 215, 56, 21]
		],
		"wagon-wheel": [
			[51, 495, 17, 21],
			[204, 495, 16, 21],
			[25, 532, 36, 21],
			[155, 532, 16, 21]
		]
	};
	// How many of the playing card's chords its song has reached.
	let playingChordsReached = $derived.by(() => {
		if (!playingSongKey) return 0;
		return committedSyncedSongs[playingSongKey].chords.filter(
			(chord) => chord.seconds <= songSeconds
		).length;
	});
	const HIGHLIGHT_BOX_MS = 120;

	let layout = $derived.by(() => {
		const availW = Math.max(width - PAD_X * 2, 0);
		const availH = Math.max(height - PAD_Y * 2, 0);
		const avgAspect =
			images.reduce((sum, d) => sum + d.aspect, 0) / images.length;
		const cardH = Math.min(
			availH * 0.76,
			availW / (avgAspect * (1 + 2 * STEP)) / 1.05
		);
		const dx = cardH * avgAspect * STEP;

		return images.map((d, i) => {
			if (single) {
				if (d.id === FEATURED) {
					// no bottom padding when featured on its own
					const h = Math.min(height - PAD_Y, availW / d.aspect);
					const w = h * d.aspect;
					return {
						w,
						h,
						x: (width - w) / 2,
						y: PAD_Y + (height - PAD_Y - h) / 2,
						rotate: 0,
						opacity: 1
					};
				}
				// fly out to the side it sits on
				const h = cardH;
				const w = h * d.aspect;
				const dir = i < 1 ? -1 : 1;
				return {
					w,
					h,
					x: dir < 0 ? -w - FLY_OUT : width + FLY_OUT,
					y: (height - h) / 2 + h * d.yOff,
					rotate: d.rotate + dir * 20,
					opacity: 0
				};
			}

			const h = cardH;
			const w = h * d.aspect;
			return {
				w,
				h,
				x: width / 2 + (i - 1) * dx - w / 2,
				y: (height - h) / 2 + h * d.yOff,
				rotate: d.rotate,
				opacity: 1
			};
		});
	});

	const slotTransform = (pos) =>
		`translate(${pos.x}px, ${pos.y}px) rotate(${pos.rotate}deg)`;

	const transformFor = (pos, i) => {
		if (i < enteredCount) return slotTransform(pos);
		// start below the stage, tilted, before the intro
		const tilt = (i - 1) * 18 + (i === 1 ? -8 : 0);
		return `translate(${pos.x}px, ${height + 80}px) rotate(${tilt}deg)`;
	};

	// Stagger the intro with timers rather than transition-delay: the stage
	// resizes while the text box animates, and every retarget would re-apply
	// the delay, stalling the later cards until the resizing stops.
	const STAGGER = 90;
	let introStarted = false;
	let introTimers = [];

	// Arriving, the songs hold their place on the map while everything else
	// leaves it, then their dots travel to the cards' corners; the cards fly
	// in once the dots are there.
	const TAG_TRAVEL_DELAY_MS = 700;
	let tagTravelDelayMs = $derived(arrivingForward ? TAG_TRAVEL_DELAY_MS : 0);

	$effect(() => {
		// wait for a measured layout + painted start position before flying in
		if (!width || !height || introStarted) return;
		if (arrivingForward && !songDots.arrived) return;
		introStarted = true;
		requestAnimationFrame(() => {
			requestAnimationFrame(() => {
				introTimers = images.map((_, i) =>
					setTimeout(() => (enteredCount = i + 1), i * STAGGER)
				);
			});
		});
	});

	$effect(() => () => introTimers.forEach(clearTimeout));

	let controlsFade = $derived(
		prefersReducedMotion.current
			? { duration: 0 }
			: { duration: 300, delay: 500 }
	);
</script>

<div class="ultimate-guitar">
	{#if +songs === 1}
		<div class="controls">
			<div class="play">
				<SongAnchor
					songKey={SONG_KEY}
					size="play"
					onclick={togglePlay}
					playing={!paused}
					{progress}
				/>
				<span class="caption" aria-hidden="true" in:fade={controlsFade}>
					{paused ? "Play" : "Pause"}
				</span>
			</div>

			<div
				in:fade={controlsFade}
				class="modes"
				role="radiogroup"
				aria-label="Parts to hear"
				bind:clientWidth={modesWidth}
			>
				{#if pill}
					<span
						class="pill {mode}"
						style:transform="translateX({pill.x}px)"
						style:width="{pill.w}px"
						aria-hidden="true"
					>
						<span class="half left"></span>
						<span class="half right"></span>
					</span>
				{/if}
				{#each MODES as m, i}
					<button
						class="mode {m.value}"
						role="radio"
						aria-checked={mode === m.value}
						bind:this={modeEls[i]}
						onclick={() => (mode = m.value)}
					>
						{#if m.value !== "both"}
							<span class="swatch" aria-hidden="true"></span>
						{/if}
						{m.label}
					</button>
				{/each}
			</div>
		</div>
	{/if}

	<div class="stage" bind:clientWidth={width} bind:clientHeight={height}>
		<!-- each song's dot and label sit just above its card's top edge, at
		     the card's angle, where the card lands, so the dot can get there
		     before the card flies in -->
		{#each images as d, i (d.id)}
			{#if !single || d.id !== FEATURED}
				{@const slot = layout[i]}
				<div
					class="slot"
					style:width="{slot.w}px"
					style:height="{slot.h}px"
					style:transform={slotTransform(slot)}
				>
					<span class="corner">
						<SongAnchor
							songKey={d.songKey}
							size="title"
							label="beside"
							align="center"
							labelPx={SONG_LABEL_PX}
							onclick={() => toggleCardSong(d.songKey)}
							playing={playingSongKey === d.songKey}
							progress={playingSongKey === d.songKey ? songProgress : 0}
							travelDelayMs={tagTravelDelayMs}
						/>
					</span>
				</div>
			{/if}
		{/each}

		{#if width && height}
			{#each images as d, i (d.id)}
				{@const pos = layout[i]}
				<div
					class="card"
					style:width="{pos.w}px"
					style:height="{pos.h}px"
					style:transform={transformFor(pos, i)}
					style:opacity={i < enteredCount ? pos.opacity : 0}
					style:z-index={playingSongKey === d.songKey ? 10 : d.z}
				>
					<div class="sheet">
						{@html SHEETS[d.id]}
					</div>

					{#if !single && (showProgressionHighlight || playingSongKey === d.songKey || playedSongKeys.includes(d.songKey))}
						<svg
							class="highlights"
							viewBox={VIEW_BOX}
							preserveAspectRatio="none"
							aria-hidden="true"
							transition:fade={{ duration: 200 }}
						>
							{#each CHORD_BOXES[d.id] as [x, y, w, h], j}
								<rect
									class="chord-box"
									class:playing={playingSongKey === d.songKey}
									class:played={playedSongKeys.includes(d.songKey)}
									class:reached={j < playingChordsReached}
									style:animation-delay="{i * HIGHLIGHT_CARD_MS +
										j * HIGHLIGHT_BOX_MS}ms"
									{x}
									{y}
									width={w}
									height={h}
									rx="2"
								/>
							{/each}
						</svg>
					{/if}

					<!-- playback overlays only exist on their own: an idle backdrop
					     blur or blend on a moving card makes the images flicker -->
					{#if single && d.id === FEATURED}
						<div
							class="focus-veil"
							class:visible={single && !paused}
							style:mask-image={focusMask}
							style:-webkit-mask-image={focusMask}
						></div>

						<svg
							class="highlights"
							viewBox={VIEW_BOX}
							preserveAspectRatio="none"
							aria-hidden="true"
						>
							{#each chordBoxes as box, j}
								<rect
									class="chord"
									x={box.x}
									y={box.y}
									width={box.w}
									height={box.h}
									data-chord={song.chords[j]?.chord}
									class:active={chordsOn && j === activeChordIndex}
								/>
							{/each}

							{#if melodyOn && !paused}
								{#each lyrics as d}
									<rect
										class="lyric"
										x={d.x}
										y={LYRIC_Y[d.line]}
										width={d.w * lyricProgress(d)}
										height={LYRIC_H}
									/>
								{/each}
							{/if}
						</svg>
					{/if}
				</div>
			{/each}
		{/if}
	</div>

	<audio
		{@attach attachAudio}
		bind:this={audioEl}
		bind:paused
		preload="none"
		ontimeupdate={stopAtEnd}
		onended={() => (audioEl.currentTime = 0)}
	></audio>
</div>

<style>
	.ultimate-guitar {
		--color-chords: #ffe0ae;
		--color-melody: #7edef6;
		display: flex;
		flex-direction: column;
		isolation: isolate;
		box-sizing: border-box;
		width: 100%;
		height: 100%;
		/* the 1rem side gutter every stage component keeps (Index.svelte) */
		padding-inline: 1rem;
	}

	.stage {
		position: relative;
		flex: 1;
		min-height: 0;
	}
	.card {
		position: absolute;
		top: 0;
		left: 0;
		transform-origin: center;
		/* paper lifted off the page: a tight contact shadow plus a soft,
		   lower one */
		box-shadow:
			0 1px 2px rgba(0, 0, 0, 0.3),
			0 4px 8px rgba(0, 0, 0, 0.25),
			0 12px 28px rgba(0, 0, 0, 0.35);
		will-change: transform;
		transition:
			transform 900ms cubic-bezier(0.22, 1, 0.36, 1),
			width 900ms cubic-bezier(0.22, 1, 0.36, 1),
			height 900ms cubic-bezier(0.22, 1, 0.36, 1),
			opacity 600ms ease;
	}

	/* the card's box, without the card */
	.slot {
		position: absolute;
		top: 0;
		left: 0;
		transform-origin: center;
		pointer-events: none;
		transition:
			transform 900ms cubic-bezier(0.22, 1, 0.36, 1),
			width 900ms cubic-bezier(0.22, 1, 0.36, 1),
			height 900ms cubic-bezier(0.22, 1, 0.36, 1);
	}

	/* centered above the card's top edge, turned with it */
	.corner {
		position: absolute;
		bottom: 100%;
		left: 0;
		width: 100%;
		margin-bottom: 1.5rem;
		pointer-events: auto;
	}

	.sheet,
	.sheet :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.focus-veil {
		position: absolute;
		inset: 0;
		background: rgba(255, 255, 255, 0.7);
		backdrop-filter: blur(4px);
		-webkit-backdrop-filter: blur(4px);
		mask-size: 100% 100%;
		-webkit-mask-size: 100% 100%;
		opacity: 0;
		pointer-events: none;
		transition: opacity 500ms ease;
	}

	.focus-veil.visible {
		opacity: 1;
	}

	.highlights {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		pointer-events: none;
	}

	/* multiply keeps the dark text on top readable; one blend per svg */
	.highlights {
		mix-blend-mode: multiply;
	}

	.highlights .chord {
		fill: transparent;
	}

	.highlights .chord.active {
		fill: var(--color-chords);
	}

	.highlights .lyric {
		fill: var(--color-melody);
	}

	/* swept in, left to right, one after another */
	.highlights .chord-box {
		fill: var(--color-chords);
		transform-box: fill-box;
		transform-origin: left center;
		transition: opacity 200ms ease;
		animation: sweep 500ms cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	@keyframes sweep {
		from {
			transform: scaleX(0);
		}
	}

	/* the playing card's: faint until the music gets to each */
	.highlights .chord-box.played {
		animation: none;
	}

	.highlights .chord-box.playing {
		opacity: 0.35;
		animation: none;
	}

	.highlights .chord-box.playing.reached {
		opacity: 1;
	}

	.controls {
		position: relative;
		z-index: 10;
		flex-shrink: 0;
		display: flex;
		justify-content: center;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.75rem 1rem;
		margin: 0 auto;
		padding: 0 1rem 0.5rem;
		font-family: var(--font-mono);
	}

	.play {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.4rem;
	}

	.caption {
		margin-top: 4px;
		color: var(--color-gray-50, #fff);
		font-size: var(--12px, 0.75rem);
		line-height: 1;
		letter-spacing: 0.08em;
		text-transform: uppercase;
	}

	/* one segmented control for the three listening modes */
	.modes {
		position: relative;
		display: flex;
		padding: 3px;
		gap: 2px;
		border-radius: 999px;
		background: var(--color-gray-800);
		border: 1px solid rgba(255, 255, 255, 0.15);
	}

	.mode {
		position: relative;
		display: flex;
		align-items: center;
		gap: 0.4rem;
		padding: 0.4rem 0.8rem;
		border: none;
		border-radius: 999px;
		background: transparent;
		color: var(--color-gray-300);
		font-family: inherit;
		font-size: var(--14px, 0.875rem);
		line-height: 1;
		white-space: nowrap;
		opacity: 0.45;
		cursor: pointer;
		transition:
			color 0.3s ease,
			opacity 0.3s ease;
	}

	.mode.chords {
		--part: var(--color-chords);
	}

	.mode.melody {
		--part: var(--color-melody);
	}

	.swatch {
		width: 0.6rem;
		height: 0.6rem;
		border-radius: 50%;
		background: var(--part);
		flex-shrink: 0;
		transition: opacity 0.3s ease;
	}

	.mode:hover {
		opacity: 0.8;
	}

	.mode[aria-checked="true"] {
		color: #09090b;
		opacity: 1;
	}

	.mode[aria-checked="true"] .swatch {
		opacity: 0;
	}

	/* slides under the selected option; each half recolors so "Both"
	   can blend from gold to blue while the pill moves */
	.pill {
		position: absolute;
		top: 3px;
		bottom: 3px;
		left: 0;
		display: flex;
		border-radius: 999px;
		overflow: hidden;
		pointer-events: none;
		transition:
			transform 0.35s cubic-bezier(0.22, 1, 0.36, 1),
			width 0.35s cubic-bezier(0.22, 1, 0.36, 1);
	}

	.half {
		flex: 1;
		transition: background-color 0.35s ease;
	}

	.pill.chords .half,
	.pill.both .left {
		background-color: var(--color-chords);
	}

	.pill.melody .half,
	.pill.both .right {
		background-color: var(--color-melody);
	}

	@media (prefers-reduced-motion: reduce) {
		.card {
			transition: opacity 300ms ease;
		}

		.slot {
			transition: none;
		}

		.pill,
		.half {
			transition: none;
		}

		.highlights .chord-box {
			animation: none;
		}
	}
</style>
