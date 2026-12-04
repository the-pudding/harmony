import { untrack } from "svelte";
import type { GhostSong } from "./paint/ghostSongs.js";

// How a song's label comes and goes as a video brings it in: it fades in,
// holds a moment, then fades out (a flash), unless it's the song playing,
// whose label holds until it stops.
export const FLASH_IN_MS = 150;
export const FLASH_HOLD_MS = 900;
export const FLASH_OUT_MS = 700;
// A dotted ring (and its label) leaving the map.
export const GHOST_EXIT_MS = 600;

type GhostEntry = {
	ghost: GhostSong;
	enteredMs: number;
	// When it stopped being the song playing, if it was.
	currentEndedMs: number | null;
	// When it left the map, if it has.
	removedMs: number | null;
};

export type GhostFrame = {
	ghost: GhostSong;
	ringAlpha: number;
	labelAlpha: number;
};

export type SongFlashFrame = { songKey: string; alpha: number };

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

const rise = (elapsedMs: number, durationMs: number) =>
	durationMs <= 0 ? 1 : clamp01(elapsedMs / durationMs);

const fall = (elapsedMs: number, durationMs: number) =>
	durationMs <= 0 ? 0 : clamp01(1 - elapsedMs / durationMs);

// In, hold, out, from when it entered.
export const flashAlpha = (elapsedMs: number): number =>
	elapsedMs < FLASH_IN_MS
		? rise(elapsedMs, FLASH_IN_MS)
		: fall(elapsedMs - FLASH_IN_MS - FLASH_HOLD_MS, FLASH_OUT_MS);

export const ghostAlphas = (
	{ ghost, enteredMs, currentEndedMs, removedMs }: GhostEntry,
	nowMs: number
): { ringAlpha: number; labelAlpha: number } => {
	const ringAlpha =
		rise(nowMs - enteredMs, FLASH_IN_MS) *
		(removedMs === null ? 1 : fall(nowMs - removedMs, GHOST_EXIT_MS));
	const label = ghost.current
		? rise(nowMs - enteredMs, FLASH_IN_MS)
		: currentEndedMs !== null
			? fall(nowMs - currentEndedMs, FLASH_OUT_MS)
			: flashAlpha(nowMs - enteredMs);
	return { ringAlpha, labelAlpha: label * ringAlpha };
};

// Keeps when each ghost and flashed song came in (and each ghost stopped
// playing, or left), and runs frames (calling onFrame) while any of them
// is still fading.
export const createLabelFlashes = (input: {
	readonly ghosts: readonly GhostSong[];
	// Songs in our data whose labels flash as they come in.
	readonly flashSongKeys: readonly string[];
	onFrame: () => void;
}) => {
	const ghosts = new Map<string, GhostEntry>();
	const flashes = new Map<string, number>();
	let frame = 0;

	// Fades of opacity alone, so they run with reduced motion too.
	const now = () => performance.now();

	const fading = (nowMs: number) =>
		[...ghosts.values()].some((entry) => {
			const { ringAlpha, labelAlpha } = ghostAlphas(entry, nowMs);
			const settledLabel = entry.ghost.current ? 1 : 0;
			return (
				(ringAlpha > 0 && ringAlpha < 1) ||
				(entry.removedMs === null && labelAlpha !== settledLabel)
			);
		}) ||
		[...flashes.values()].some(
			(enteredMs) => flashAlpha(nowMs - enteredMs) > 0
		);

	const run = () => {
		cancelAnimationFrame(frame);
		const step = () => {
			const nowMs = performance.now();
			for (const [id, entry] of ghosts) {
				if (
					entry.removedMs !== null &&
					nowMs - entry.removedMs >= GHOST_EXIT_MS
				)
					ghosts.delete(id);
			}
			input.onFrame();
			if (fading(nowMs)) frame = requestAnimationFrame(step);
		};
		frame = requestAnimationFrame(step);
	};

	$effect(() => {
		const nextGhosts = input.ghosts;
		const nextFlashKeys = input.flashSongKeys;
		untrack(() => {
			const nowMs = performance.now();
			const ids = new Set(nextGhosts.map((ghost) => ghost.id));
			for (const ghost of nextGhosts) {
				const entry = ghosts.get(ghost.id);
				if (!entry || entry.removedMs !== null) {
					ghosts.set(ghost.id, {
						ghost,
						enteredMs: nowMs,
						currentEndedMs: null,
						removedMs: null
					});
				} else {
					if (entry.ghost.current && !ghost.current)
						entry.currentEndedMs = nowMs;
					if (ghost.current) entry.currentEndedMs = null;
					entry.ghost = ghost;
				}
			}
			for (const [id, entry] of ghosts) {
				if (!ids.has(id) && entry.removedMs === null) entry.removedMs = nowMs;
			}
			const keys = new Set(nextFlashKeys);
			for (const songKey of nextFlashKeys) {
				if (!flashes.has(songKey)) flashes.set(songKey, nowMs);
			}
			for (const songKey of flashes.keys()) {
				if (!keys.has(songKey)) flashes.delete(songKey);
			}
			run();
		});
	});
	$effect(() => () => cancelAnimationFrame(frame));

	return {
		// What to draw now: played ghosts under the one playing.
		ghostFrames(): GhostFrame[] {
			const nowMs = now();
			return [...ghosts.values()]
				.map((entry) => ({ ghost: entry.ghost, ...ghostAlphas(entry, nowMs) }))
				.filter(({ ringAlpha }) => ringAlpha > 0)
				.sort((a, b) => +a.ghost.current - +b.ghost.current);
		},
		songFlashFrames(): SongFlashFrame[] {
			const nowMs = now();
			return [...flashes]
				.map(([songKey, enteredMs]) => ({
					songKey,
					alpha: flashAlpha(nowMs - enteredMs)
				}))
				.filter(({ alpha }) => alpha > 0);
		}
	};
};
