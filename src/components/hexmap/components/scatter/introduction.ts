// The schedule for introducing anchored songs on the map before they leave
// it (see introduceAnchoredSongs): hexes fade to dots while the songs' marks
// grow and get their labels, the dots hold, then everyone else fades. Times
// are performance.now's.
import {
	INTRODUCE_DOTS_HOLD_MS,
	INTRODUCE_FADE_MS,
	INTRODUCE_HEX_FADE_MS,
	INTRODUCE_LABEL_HOLD_MS
} from "./constants.js";
import type { TransitionTiming } from "./transition.svelte.js";

// What songs were placed for.
type Placement = { layoutName: string; width: number; height: number };

// When everyone else starts fading, or null when nothing is introduced: only
// going offstage from the zoomed-out hex map. A change that arrives mid-way
// keeps the running schedule, unless the canvas was resized.
export const othersFadeStart = ({
	from,
	to,
	atHexZoom,
	hexOpacity,
	runningStartMs,
	nowMs
}: {
	from: Placement | null;
	to: Placement;
	atHexZoom: boolean;
	hexOpacity: number;
	runningStartMs: number | null;
	nowMs: number;
}): number | null => {
	if (from === null || to.layoutName !== "offstage") return null;
	if (from.width !== to.width || from.height !== to.height) return null;
	if (from.layoutName === "offstage") return runningStartMs;
	return from.layoutName === "umap" && atHexZoom
		? nowMs + hexOpacity * INTRODUCE_HEX_FADE_MS + INTRODUCE_DOTS_HOLD_MS
		: null;
};

// What's left of everyone else's fade.
export const othersFadeTiming = (
	startMs: number,
	nowMs: number
): TransitionTiming => ({
	delayMs: Math.max(0, startMs - nowMs),
	durationMs: Math.max(
		0,
		Math.min(INTRODUCE_FADE_MS, startMs + INTRODUCE_FADE_MS - nowMs)
	),
	staggered: false
});

// When the introduced songs' marks start to grow: as the hexes start fading
// (already past, when there were no hexes to fade).
export const introductionStart = (othersFadeAtMs: number): number =>
	othersFadeAtMs - INTRODUCE_DOTS_HOLD_MS - INTRODUCE_HEX_FADE_MS;

// When the introduced songs leave for their anchors.
export const introductionEnd = (startMs: number): number =>
	startMs + INTRODUCE_FADE_MS + INTRODUCE_LABEL_HOLD_MS;
