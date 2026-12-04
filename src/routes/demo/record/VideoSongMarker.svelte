<script lang="ts">
	import { AXIS_MEDLEY, videoCues } from "$data/videoCues.js";
	import {
		savedVideoSongMarks,
		VIDEO_MARKS_DIRECTORY,
		type VideoSongMarks
	} from "$data/videoSongMarks.js";

	// Marks where each of Axis of Awesome's medley songs starts in the full
	// video, by tapping as it plays. The video stays local (full-videos/), so
	// it's picked from disk rather than served.
	const VIDEO = "axis-full";
	const SEEK_STEP_SECONDS = 3;
	// Opens just before the examples clip ends, where the marking picks up.
	// The story's examples clip is an exact cut of the full video, from here
	// to where Mika's "Happy Ending" comes in.
	const EXAMPLES_START_IN_FULL_SECONDS = 51.56;
	const EXAMPLES_END_IN_FULL_SECONDS = 84.8;
	const START_AT_SECONDS = EXAMPLES_END_IN_FULL_SECONDS - 3;

	// A mark: seconds, "skip" (not heard), or null (not marked yet).
	type Mark = number | "skip" | null;

	const saved = savedVideoSongMarks[VIDEO];
	// The examples clip is an exact cut of the full video, so its cues give
	// the first songs' starts.
	const examplesStart = (songKeyOrTitle: string) => {
		const cue = videoCues.examples.find(
			(cue) => cue.songKey === songKeyOrTitle || cue.song === songKeyOrTitle
		);
		return cue
			? Number((EXAMPLES_START_IN_FULL_SECONDS + cue.startSeconds).toFixed(2))
			: null;
	};

	const rows = [
		...AXIS_MEDLEY.map(({ artist, song, songKey }) => ({
			artist,
			song,
			label: `${artist} – ${song}`,
			inData: songKey !== null
		})),
		{ artist: "", song: "(medley ends)", label: "(medley ends)", inData: false }
	];
	const END_ROW = rows.length - 1;

	let marks = $state<Mark[]>([
		...AXIS_MEDLEY.map(
			({ song, songKey }, i) =>
				saved?.songs[i]?.startSeconds ?? examplesStart(songKey ?? song)
		),
		saved?.endSeconds ?? null
	]);
	let cursor = $state(Math.max(0, marks.indexOf(null)));
	let history = $state<{ row: number; previous: Mark }[]>([]);

	let videoUrl = $state<string | null>(null);
	let videoEl = $state<HTMLVideoElement>();
	let currentTime = $state(0);
	let paused = $state(true);
	let saveMessage = $state("");

	const pickVideo = (event: Event) => {
		const file = (event.currentTarget as HTMLInputElement).files?.[0];
		if (!file) return;
		if (videoUrl) URL.revokeObjectURL(videoUrl);
		videoUrl = URL.createObjectURL(file);
	};

	const seek = (seconds: number) => {
		if (videoEl) videoEl.currentTime = Math.max(0, seconds);
	};

	const setMark = (mark: Mark) => {
		if (cursor > END_ROW) return;
		history = [...history, { row: cursor, previous: marks[cursor] }];
		marks[cursor] = mark;
		cursor += 1;
		saveMessage = "";
	};

	const undo = () => {
		const last = history.at(-1);
		if (!last) return;
		history = history.slice(0, -1);
		marks[last.row] = last.previous;
		cursor = last.row;
		saveMessage = "";
	};

	// The row playing now: the last one marked at or before the playhead.
	const playingRow = $derived(
		marks.reduce<number>(
			(playing, mark, i) =>
				typeof mark === "number" && mark <= currentTime + 0.01 ? i : playing,
			-1
		)
	);

	const onKeydown = (event: KeyboardEvent) => {
		if (!videoEl || event.metaKey || event.ctrlKey || event.altKey) return;
		const target = event.target as HTMLElement | null;
		if (target?.closest?.("input, textarea, select")) return;
		const key = event.key.toLowerCase();
		if (key === " ") paused = !paused;
		else if (key === "m" || key === "enter")
			setMark(Number(videoEl.currentTime.toFixed(2)));
		else if (key === "s") setMark("skip");
		else if (key === "backspace" || key === "u") undo();
		else if (key === "arrowleft") seek(videoEl.currentTime - SEEK_STEP_SECONDS);
		else if (key === "arrowright")
			seek(videoEl.currentTime + SEEK_STEP_SECONDS);
		else return;
		event.preventDefault();
	};

	const toSeconds = (mark: Mark) => (typeof mark === "number" ? mark : null);

	const save = async () => {
		const file: VideoSongMarks = {
			video: VIDEO,
			songs: AXIS_MEDLEY.map(({ artist, song, songKey }, i) => ({
				artist,
				song,
				songKey,
				startSeconds: toSeconds(marks[i])
			})),
			endSeconds: toSeconds(marks[END_ROW])
		};
		saveMessage = "Saving…";
		try {
			const response = await fetch("/demo/record/api/marks", {
				method: "POST",
				headers: { "content-type": "application/json" },
				body: JSON.stringify(file)
			});
			const result = await response.json();
			saveMessage = response.ok
				? `Saved ${result.path}`
				: `Couldn't save: ${result.error}`;
		} catch (error) {
			saveMessage = `Couldn't save (is npm run dev serving this?): ${error}`;
		}
	};

	const format = (seconds: number) => {
		const minutes = Math.floor(seconds / 60);
		return `${minutes}:${(seconds - minutes * 60).toFixed(2).padStart(5, "0")}`;
	};

	const marked = $derived(marks.filter((mark) => mark !== null).length);
</script>

<svelte:window onkeydown={onKeydown} />

<div class="marker">
	<div class="how-to">
		<p class="how-to-heading">How to mark songs</p>
		<ol>
			<li>
				Pick <code>full-videos/axis-full.mp4</code>. It opens just before the
				examples clip ends; the songs in that clip are marked already.
			</li>
			<li>
				Play it and press <kbd>M</kbd> (or <kbd>Enter</kbd>) the moment the
				<strong>next</strong> song starts. <kbd>S</kbd> skips a song you don't
				hear, <kbd>Backspace</kbd> undoes. Mark
				<em>(medley ends)</em> when the last song stops.
			</li>
			<li>
				Click a row to jump there and re-mark from it. <strong>Save</strong>
				writes <code>{VIDEO_MARKS_DIRECTORY}/{VIDEO}.json</code>.
			</li>
		</ol>
		<p class="keys">
			<kbd>space</kbd> play / pause · <kbd>←</kbd> <kbd>→</kbd>
			{SEEK_STEP_SECONDS}s · <kbd>M</kbd> mark · <kbd>S</kbd> skip ·
			<kbd>Backspace</kbd> undo
		</p>
	</div>

	<label class="pick">
		<span>Video</span>
		<input type="file" accept="video/mp4" onchange={pickVideo} />
	</label>

	{#if videoUrl}
		<div class="workspace">
			<div class="player">
				<!-- svelte-ignore a11y_media_has_caption -->
				<video
					bind:this={videoEl}
					src={videoUrl}
					controls
					bind:currentTime
					bind:paused
					onloadedmetadata={() => seek(START_AT_SECONDS)}
				></video>
				<div class="queue">
					<div class="slot">
						<span class="slot-heading">Playing</span>
						{#if rows[playingRow]}
							<span class="slot-song">{rows[playingRow].song}</span>
							<span class="slot-artist">{rows[playingRow].artist}</span>
						{:else}
							<span class="slot-song muted">—</span>
						{/if}
					</div>
					<div class="slot up-next">
						<span class="slot-heading">
							Up next · press <kbd>M</kbd> when it starts
						</span>
						{#if rows[cursor]}
							<span class="slot-song">{rows[cursor].song}</span>
							<span class="slot-artist">{rows[cursor].artist}</span>
						{:else}
							<span class="slot-song">All marked</span>
							<span class="slot-artist">Save when you're done</span>
						{/if}
					</div>
					<div class="slot">
						<span class="slot-heading">Then</span>
						{#if rows[cursor + 1]}
							<span class="slot-song">{rows[cursor + 1].song}</span>
							<span class="slot-artist">{rows[cursor + 1].artist}</span>
						{:else}
							<span class="slot-song muted">—</span>
						{/if}
					</div>
				</div>
				<p class="now">{format(currentTime)}</p>
				<div class="actions">
					<button onclick={save}>Save</button>
					<span class="progress">{marked} / {rows.length} marked</span>
					{#if saveMessage}<span class="message">{saveMessage}</span>{/if}
				</div>
			</div>

			<ol class="songs">
				{#each rows as row, i (i)}
					{@const mark = marks[i]}
					<li
						class:next={i === cursor}
						class:playing={i === playingRow}
						class:dim={!row.inData}
					>
						<button
							onclick={() => {
								cursor = i;
								const previous = marks
									.slice(0, i + 1)
									.findLast((m) => typeof m === "number");
								if (typeof previous === "number") seek(previous - 2);
							}}
						>
							<span class="time">
								{typeof mark === "number"
									? format(mark)
									: mark === "skip"
										? "skip"
										: "—"}
							</span>
							<span class="label">{row.label}</span>
						</button>
					</li>
				{/each}
			</ol>
		</div>
	{/if}
</div>

<style>
	.marker {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		font-size: 0.75rem;
	}

	.how-to {
		max-width: 48rem;
		padding: 0.75rem 1rem;
		border: 1px solid rgba(63, 63, 70, 0.9);
		border-radius: 0.5rem;
		background: rgba(24, 24, 27, 0.6);
		line-height: 1.6;
		color: #a1a1aa;
	}

	.how-to-heading {
		margin: 0 0 0.375rem;
		font-size: 0.625rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #71717a;
	}

	ol {
		margin: 0;
		padding-left: 1.25rem;
	}

	.keys {
		margin: 0.5rem 0 0;
	}

	kbd {
		padding: 0 0.3em;
		border: 1px solid #52525b;
		border-radius: 3px;
		color: #f4f4f5;
		font: inherit;
	}

	strong,
	em {
		color: #f4f4f5;
	}

	code {
		color: #d4d4d8;
	}

	.pick {
		display: flex;
		gap: 0.75rem;
		align-items: center;
		color: #a1a1aa;
	}

	.workspace {
		display: grid;
		grid-template-columns: minmax(0, 3fr) minmax(16rem, 2fr);
		gap: 1.5rem;
		align-items: start;
	}

	.player {
		position: sticky;
		top: calc(var(--top-nav-height, 0px) + 1rem);
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	video {
		width: 100%;
		border-radius: 0.375rem;
		background: #000;
	}

	.queue {
		display: grid;
		grid-template-columns: 1fr 1.4fr 1fr;
		gap: 0.5rem;
	}

	.slot {
		display: flex;
		flex-direction: column;
		gap: 0.125rem;
		min-width: 0;
		padding: 0.625rem 0.75rem;
		border: 1px solid rgba(63, 63, 70, 0.9);
		border-radius: 0.5rem;
		background: rgba(24, 24, 27, 0.6);
		color: #a1a1aa;
	}

	.slot.up-next {
		border-color: #facc15;
		background: rgba(250, 204, 21, 0.08);
	}

	.slot-heading {
		font-size: 0.625rem;
		text-transform: uppercase;
		letter-spacing: 0.05em;
		color: #71717a;
	}

	.up-next .slot-heading {
		color: #facc15;
	}

	.slot-song {
		font-size: 0.875rem;
		font-weight: 600;
		color: #d4d4d8;
		overflow-wrap: anywhere;
	}

	.up-next .slot-song {
		font-size: 1.25rem;
		color: #f4f4f5;
	}

	.slot-song.muted {
		color: #52525b;
	}

	.now {
		margin: 0;
		color: #a1a1aa;
		font-variant-numeric: tabular-nums;
	}

	.actions {
		display: flex;
		gap: 0.75rem;
		align-items: center;
	}

	.actions button {
		padding: 0.375rem 0.875rem;
		border: 1px solid #52525b;
		border-radius: 0.375rem;
		background: #27272a;
		color: #f4f4f5;
		font: inherit;
		cursor: pointer;
	}

	.progress,
	.message {
		color: #a1a1aa;
	}

	.songs {
		list-style: none;
		padding: 0;
		display: flex;
		flex-direction: column;
	}

	.songs button {
		display: flex;
		gap: 0.75rem;
		width: 100%;
		padding: 0.25rem 0.5rem;
		border: 0;
		border-left: 2px solid transparent;
		background: none;
		color: #d4d4d8;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.songs button:hover {
		background: rgba(63, 63, 70, 0.4);
	}

	.dim button {
		color: #71717a;
	}

	.playing button {
		background: rgba(63, 63, 70, 0.6);
	}

	.next button {
		border-left-color: #facc15;
	}

	.time {
		flex: none;
		width: 4.5rem;
		font-variant-numeric: tabular-nums;
		color: #a1a1aa;
	}
</style>
