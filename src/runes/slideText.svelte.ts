// When a slide's text comes in (see textArrives in copy.ts): by default, last,
// once the map, the songs' marks and the stage are at rest. It stays in if
// they move again (e.g. the user explores).
import type { CopySlide } from "$data/copy";
import { createTextGate } from "./textGate.svelte.js";

// How long a leading first block is read over the previous slide's map.
const FIRST_BLOCK_HOLD_MS = 1700;
// The longest "afterVideo" text waits for its video, e.g. one stalled on a bad
// connection: a little over slide 3's 5.7 seconds.
const MAX_VIDEO_WAIT_MS = 7000;

export const createSlideText = (input: {
	readonly arrives: CopySlide["textArrives"];
	// The slide was reached from the one just before it.
	readonly steppedForward: boolean;
	// The stage's video ended, was paused or couldn't play.
	readonly videoStopped: boolean;
	// The map or the songs' marks.
	readonly moving: boolean;
	readonly stageEl: Element | null | undefined;
	// The map may show this slide's scene: at once, or after the hold.
	onMapReleased: () => void;
}) => {
	// The first block is read over the previous slide's map.
	const holdsMap = $derived(
		input.arrives === "firstBlockFirst" && input.steppedForward
	);
	const firstBlockLeads = $derived(
		holdsMap || input.arrives === "firstBlockNow"
	);
	let mapHeld = $state(false);
	let holdTimer: ReturnType<typeof setTimeout> | undefined;
	let videoOverdue = $state(false);
	let videoTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => () => {
		clearTimeout(holdTimer);
		clearTimeout(videoTimer);
	});
	const videoPending = $derived(
		input.arrives === "afterVideo" && !input.videoStopped && !videoOverdue
	);

	const gate = createTextGate({
		get moving() {
			return mapHeld || videoPending || input.moving;
		},
		get stageEl() {
			return input.stageEl;
		}
	});

	const releaseMap = () => {
		mapHeld = false;
		input.onMapReleased();
	};

	return {
		// Hidden for now, except a leading first block.
		get waiting(): boolean {
			return !gate.open;
		},
		get firstBlockLeads(): boolean {
			return firstBlockLeads;
		},
		// Some of the text shows as soon as the slide does.
		get showsAtOnce(): boolean {
			return firstBlockLeads || input.arrives === "atOnce";
		},
		// The map still shows the previous slide's scene.
		get mapHeld(): boolean {
			return mapHeld;
		},
		// Call on arriving at a slide.
		arrive() {
			clearTimeout(holdTimer);
			if (holdsMap) {
				mapHeld = true;
				holdTimer = setTimeout(releaseMap, FIRST_BLOCK_HOLD_MS);
			} else {
				releaseMap();
			}
			clearTimeout(videoTimer);
			videoOverdue = false;
			if (input.arrives === "afterVideo") {
				videoTimer = setTimeout(() => (videoOverdue = true), MAX_VIDEO_WAIT_MS);
			}
			if (input.arrives === "atOnce") gate.release();
			else gate.restart();
		}
	};
};
