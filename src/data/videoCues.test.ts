import { describe, expect, it } from "vitest";
import {
	AXIS_EXAMPLE_SONG_KEYS,
	cueAt,
	videoCues,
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
	it("cues the examples video's four songs where their captions start", () => {
		expect(
			videoCues.examples.map(({ song, songKey, startSeconds }) => [
				song,
				songKey,
				startSeconds
			])
		).toEqual([
			["Don't Stop Believing", "journey__dont-stop-believin", 0.298],
			["You're Beautiful", "james-blunt__youre-beautiful", 8.529],
			["Forever Young", null, 16.675],
			["I'm Yours", "jason-mraz__im-yours", 24.513]
		]);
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
			"journey__dont-stop-believin",
			"james-blunt__youre-beautiful",
			"jason-mraz__im-yours"
		]);
	});
});
