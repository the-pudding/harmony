import { describe, expect, it } from "vitest";
import {
	detailedRomanToken,
	displayRomanToken,
	isDoubledChord
} from "./doubledChords.js";
import type { SongSection } from "./songBrowser.js";

const section = (
	scale: "major" | "minor",
	romanTokens: string[],
	chords: [root: number, suffix: string, bass?: number][]
): SongSection =>
	({
		scale,
		romanTokens,
		parsedProgression: chords.map(([rootPitchClass, suffix, bass]) => ({
			rootPitchClass,
			suffix,
			...(bass === undefined ? {} : { bassPitchClass: bass }),
			display: ""
		}))
	}) as unknown as SongSection;

describe("doubled chords", () => {
	// C, C/B, Am, F in C major
	const verse = section(
		"major",
		["I", "I", "vi", "IV"],
		[
			[0, "major"],
			[0, "major", 11],
			[9, "minor"],
			[5, "major"]
		]
	);

	it("are the ones that read the same as a neighbour", () => {
		expect([0, 1, 2, 3].map((i) => isDoubledChord(verse, i))).toEqual([
			true,
			true,
			false,
			false
		]);
	});

	it("show their bass note as a scale degree", () => {
		expect([0, 1, 2, 3].map((i) => displayRomanToken(verse, i))).toEqual([
			"I",
			"I/7",
			"vi",
			"IV"
		]);
	});

	it("name the bass the way a minor key's numerals are named", () => {
		// Am, Am/G, then E, E/G# in A minor
		const minor = section(
			"minor",
			["i", "i", "V", "V"],
			[
				[9, "minor"],
				[9, "minor", 7],
				[4, "major"],
				[4, "major", 8]
			]
		);
		expect(detailedRomanToken(minor, 1)).toBe("i/7");
		expect(detailedRomanToken(minor, 3)).toBe("V/#7");
	});
});
