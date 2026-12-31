import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import type { SongInput } from "./types.js";
import { applyHandReviewedCorrections } from "../data/applyHandReviewedCorrections.js";
import { allProgressionGroups } from "../data/core-progressions.js";
import {
	formatChord,
	formatChordRuns,
	romanFromNumber
} from "./chordNotation.js";

const ANY_NUMERAL = /[iv]/i;

describe("formatChord", () => {
	it.each([
		["I", "1"],
		["IV", "4"],
		["vi", "6m"],
		["ii", "2m"],
		["vii°", "7°"],
		["bVII", "♭7"],
		["bii", "♭2m"],
		["#iv", "♯4m"],
		["III+", "3+"],
		["ii7", "2m7"],
		["V7", "5⁷"],
		["Imaj7", "1maj7"],
		["V7sus4", "5⁷sus4"],
		["Vsus4", "5sus4"],
		["iiø7", "2ø7"],
		["IV(add9)", "4(add9)"],
		["(IV)", "(4)"],
		["I/V", "1/5"],
		["IV/bVII", "4/♭7"]
	])("writes %s as %s", (roman, number) => {
		expect(formatChord(roman, "nashville")).toBe(number);
		expect(formatChord(roman, "roman")).toBe(roman);
	});

	it.each(["", "Am", "C", "6m", "other", "V/3", "IIII", "Ivy"])(
		"leaves %j, which it can't read, as it is",
		(text) => {
			expect(formatChord(text, "nashville")).toBe(text);
		}
	);

	it("leaves no numeral in any core progression's chords", () => {
		const chords = allProgressionGroups
			.flatMap(({ progressions }) => progressions)
			.flatMap(({ chordProgression }) => [chordProgression].flat())
			.flatMap((spelling) => spelling.split("-"));
		for (const chord of new Set(chords)) {
			expect(formatChord(chord, "nashville")).not.toMatch(ANY_NUMERAL);
		}
	});
});

// songs.json isn't in git, so this only runs locally.
const SONGS_PATH = path.join(process.cwd(), "static/data/songs.json");

describe.skipIf(!fs.existsSync(SONGS_PATH))("every chord in songs.json", () => {
	it("has a number, a different one for each chord, that reads back", () => {
		const raw: SongInput[] = JSON.parse(fs.readFileSync(SONGS_PATH, "utf8"));
		const chords = new Set(
			[...raw, ...applyHandReviewedCorrections(raw)].flatMap(
				({ romanTokens }) => romanTokens ?? []
			)
		);
		expect(chords.size).toBeGreaterThan(0);
		const numbers = [...chords].map((chord) => formatChord(chord, "nashville"));
		expect(numbers.filter((number) => ANY_NUMERAL.test(number))).toEqual([]);
		expect(new Set(numbers).size).toBe(chords.size);
		expect(
			numbers.map((number) =>
				romanFromNumber(number)?.replace("♭", "b").replace("♯", "#")
			)
		).toEqual([...chords]);
	}, 30_000);
});

describe("formatChordRuns", () => {
	it.each([
		["I-V-vi-IV", "1-5-6m-4"],
		["I–V–vi–IV", "1–5–6m–4"],
		["bVII-I-bVII-I", "♭7-1-♭7-1"],
		["i VI VII", "1m 6 7"],
		["i iv vamp", "1m 4m vamp"],
		["jazz ii-V-I", "jazz 2m-5-1"],
		["gangnam verse i-iv-v", "gangnam verse 1m-4m-5m"],
		["IV-iv-I turnaround", "4-4m-1 turnaround"],
		["I-V · doo wop", "1-5 · doo wop"]
	])("writes %s as %s", (name, shown) => {
		expect(formatChordRuns(name, "nashville")).toBe(shown);
		expect(formatChordRuns(name, "roman")).toBe(name);
	});

	it.each(["if i aint got you", "viva la vida", "mr. brightside", "mmmbop"])(
		"leaves the nickname %s alone",
		(name) => expect(formatChordRuns(name, "nashville")).toBe(name)
	);
});

describe("romanFromNumber", () => {
	it.each([
		["1", "I"],
		["6m", "vi"],
		["b7", "bVII"],
		["♭7", "♭VII"],
		["7°", "vii°"],
		["7dim", "vii°"],
		["5⁷", "V7"],
		["57", "V7"],
		["2m7", "ii7"],
		["4maj7", "IVmaj7"]
	])("reads %s as %s", (number, roman) => {
		expect(romanFromNumber(number)).toBe(roman);
	});

	it.each(["8", "0", "am", "I", "1985", "6month", ""])(
		"doesn't read %j",
		(text) => expect(romanFromNumber(text)).toBeNull()
	);
});
