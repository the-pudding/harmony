import { describe, expect, it } from "vitest";
import { detectUnit, unitFits } from "./reviewSong.js";
import { diffSections, diffTokens } from "./chordDiff.js";
import {
	assignedReviewer,
	nextFromPool,
	popularPool,
	problematicPool
} from "./reviewPools.js";
import type { GroupedSong } from "../../../data/songBrowser.js";
import type { SongCoverageEntry } from "../define-chord-progression/compute-coverage-of-all-songs/index.js";

describe("detectUnit", () => {
	it("names a box by exactly the chords in it, repeated", () => {
		expect(detectUnit(["I", "V", "vi", "IV", "I", "V", "vi", "IV"])).toEqual({
			unit: ["I", "V", "vi", "IV"],
			repeatCount: 2
		});
		// the "i i" where the passes meet is not merged
		expect(detectUnit(["i", "v", "iv", "i", "i", "v", "iv", "i"])).toEqual({
			unit: ["i", "v", "iv", "i"],
			repeatCount: 2
		});
	});

	it("is the whole run, once, for a single pass", () => {
		expect(detectUnit(["i", "v", "iv", "i"])).toEqual({
			unit: ["i", "v", "iv", "i"],
			repeatCount: 1
		});
	});

	it("doesn't count partial passes or merge repeated chords", () => {
		expect(
			detectUnit(["I", "V", "vi", "IV", "I", "V", "vi", "IV", "I"]).repeatCount
		).toBe(1);
		expect(detectUnit(["I", "I", "V", "V", "I", "V"])).toEqual({
			unit: ["I", "I", "V", "V", "I", "V"],
			repeatCount: 1
		});
	});
});

describe("unitFits", () => {
	it("accepts the unit repeated, with a partial last repeat and extensions", () => {
		expect(
			unitFits(["I", "vi", "IV", "V7", "I", "vi"], ["I", "vi", "IV", "V"])
		).toBe(true);
	});

	it("rejects chords that aren't the unit", () => {
		expect(unitFits(["I", "V", "IV", "V"], ["I", "vi", "IV", "V"])).toBe(false);
	});
});

describe("chord diff", () => {
	it("marks removed and added tokens", () => {
		expect(
			diffTokens(["I", "V", "IV", "V"], ["IV", "vi", "V"]).map(
				(t) => `${t.kind[0]}${t.token}`
			)
		).toEqual(["rI", "rV", "sIV", "avi", "sV"]);
	});

	it("pairs sections by name and reports added, removed and key changes", () => {
		const s = (name: string, key: string, romanTokens: string[]) => ({
			name,
			key,
			scale: "major",
			romanTokens
		});
		const result = diffSections(
			[s("Verse", "C", ["I"]), s("Chorus", "C", ["IV"])],
			[s("Chorus", "D", ["IV"]), s("Bridge", "C", ["vi"])]
		);
		expect(result.map((r) => [r.name, r.status])).toEqual([
			["Chorus", "changed"],
			["Bridge", "added"],
			["Verse", "removed"]
		]);
		expect(result[0].keyChange).toEqual({
			before: "C major",
			after: "D major"
		});
	});
});

describe("review pools", () => {
	const song = (songKey: string, popularityScore?: number) =>
		({ songKey, popularityScore, sections: [] }) as unknown as GroupedSong;
	const coverage = (songKey: string, core: number, nonCore: number) =>
		({
			songKey,
			progressionCounts: [
				{ isCore: true, coveragePercent: core },
				{ isCore: false, coveragePercent: nonCore }
			]
		}) as unknown as SongCoverageEntry;

	it("orders popular songs by popularity", () => {
		expect(
			popularPool([song("a__x", 5), song("b__x", 50), song("c__x")]).map(
				(s) => s.songKey
			)
		).toEqual(["b__x", "a__x", "c__x"]);
	});

	it("puts known issues first, then the riskiest matching", () => {
		const pool = problematicPool(
			[{ id: "known__x", chordProgressionIssues: "wrong" }],
			[
				coverage("low__x", 10, 0),
				coverage("noncore__x", 0, 80),
				coverage("mixed__x", 20, 60)
			]
		);
		expect(pool.map((s) => s.songKey)).toEqual([
			"known__x",
			"noncore__x",
			"mixed__x",
			"low__x"
		]);
	});

	it("walks down the list from the current song, skipping finished songs and the other half", () => {
		const keys = Array.from({ length: 40 }, (_, i) => `artist__song-${i}`);
		const pool = keys.map((songKey) => ({ songKey, reason: "" }));
		const known = new Set(keys);
		const mine = keys.filter((k) => assignedReviewer(k) === "Michelle");
		expect(mine.length).toBeGreaterThan(3);
		expect(mine.length).toBeLessThan(keys.length);
		const next = (after: string | null, done: string[] = []) =>
			nextFromPool(pool, {
				reviewer: "Michelle",
				fullyApproved: new Set(done),
				known,
				after
			})?.songKey;
		expect(next(null)).toBe(mine[0]);
		expect(next(mine[0])).toBe(mine[1]);
		expect(next(mine[1])).toBe(mine[2]);
		expect(next(mine[1], [mine[2]])).toBe(mine[3]);
		// wraps around at the end
		expect(next(mine[mine.length - 1])).toBe(mine[0]);
	});
});
