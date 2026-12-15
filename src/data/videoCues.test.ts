import { describe, expect, it } from "vitest";
import {
	AXIS_EXAMPLE_SONG_KEYS,
	cueAt,
	videoCues,
	videoStaggers,
	videoSongKeys
} from "./videoCues.js";

const cues = [0, 10, 20, 30].map((startSeconds) => ({ startSeconds }));

describe("cueAt", () => {
	it("is -1 without cues", () => {
		expect(cueAt([], 5)).toBe(-1);
	});

	it("picks the last cue that has started", () => {
		expect(cueAt(cues, 0)).toBe(0);
		expect(cueAt(cues, 9.99)).toBe(0);
		expect(cueAt(cues, 10)).toBe(1);
		expect(cueAt(cues, 25)).toBe(2);
		expect(cueAt(cues, 30)).toBe(3);
		expect(cueAt(cues, 999)).toBe(3);
	});

	it("shows the first cue before it starts", () => {
		expect(cueAt([{ startSeconds: 2 }, { startSeconds: 4 }], 1)).toBe(0);
		expect(cueAt([{ startSeconds: 2 }], -1)).toBe(0);
	});

	it("handles a single cue", () => {
		expect(cueAt([{ startSeconds: 0 }], 50)).toBe(0);
	});
});

describe("videoCues", () => {
	it("cues the four songs the clip plays where their captions start", () => {
		expect(
			videoCues.examples.map(({ song, songKey, startSeconds }) => [
				song,
				songKey,
				startSeconds
			])
		).toEqual([
			["Don't Stop Believing", "journey__don-t-stop-believin", 0.298],
			["You're Beautiful", "james-blunt__you-re-beautiful", 8.529],
			["Forever Young", null, 16.675],
			["I'm Yours", "jason-mraz__i-m-yours", 24.513]
		]);
		expect(videoCues.examples[2].year).toBe(1984);
	});

	it("staggers in the rest of the medley's songs in our data after I'm Yours starts", () => {
		const stagger = videoStaggers.examples;
		expect(stagger.afterCue).toBe(2);
		expect(stagger.songKeys).toHaveLength(18);
		expect(stagger.songKeys).not.toContain("jason-mraz__i-m-yours");
		expect(
			new Set([...stagger.songKeys, ...videoSongKeys.examples.slice(0, 3)])
		).toEqual(new Set(AXIS_EXAMPLE_SONG_KEYS));
	});

	it("brings every staggered song in before the clip ends", () => {
		const { afterCue, delayMs, intervalMs, songKeys } = videoStaggers.examples;
		const startSeconds = videoCues.examples[afterCue].startSeconds;
		const lastSeconds =
			startSeconds + (delayMs + (songKeys.length - 1) * intervalMs) / 1000;
		expect(lastSeconds).toBeLessThan(33.218);
	});

	it("has no cues for dead-simple", () => {
		expect(videoCues["dead-simple"]).toBeUndefined();
	});
});

describe("videoSongKeys", () => {
	it("stands the examples video for all 21 of Axis of Awesome's examples in our data, its own first", () => {
		const keys = videoSongKeys.examples;
		expect(keys).toHaveLength(21);
		expect(AXIS_EXAMPLE_SONG_KEYS).toHaveLength(21);
		expect(new Set(keys)).toEqual(new Set(AXIS_EXAMPLE_SONG_KEYS));
		expect(keys.slice(0, 3)).toEqual([
			"journey__don-t-stop-believin",
			"james-blunt__you-re-beautiful",
			"jason-mraz__i-m-yours"
		]);
	});
});
