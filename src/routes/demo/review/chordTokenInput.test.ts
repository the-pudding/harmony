import { describe, expect, it } from "vitest";
import {
	chordNameForRoman,
	parseChordText,
	splitChordText
} from "./chordTokenInput.js";

const romans = (text: string, key: string, scale: "major" | "minor") =>
	parseChordText(text, key, scale).map((t) => (t.ok ? t.roman : `!${t.input}`));

describe("splitChordText", () => {
	it("splits on spaces, commas, arrows and dashes", () => {
		expect(splitChordText("I-V-vi-IV")).toEqual(["I", "V", "vi", "IV"]);
		expect(splitChordText("Am, F → C  G")).toEqual(["Am", "F", "C", "G"]);
	});
});

describe("parseChordText", () => {
	it("converts chord names to romans in a major key", () => {
		expect(romans("C G Am F", "C", "major")).toEqual(["I", "V", "vi", "IV"]);
		expect(romans("G7 Cmaj7 Dm7 Bb", "C", "major")).toEqual([
			"V7",
			"Imaj7",
			"ii7",
			"bVII"
		]);
	});

	it("converts chord names to romans in a minor key", () => {
		expect(romans("Am F C G Dm", "A", "minor")).toEqual([
			"i",
			"VI",
			"III",
			"VII",
			"iv"
		]);
	});

	it("keeps slash basses", () => {
		const [token] = parseChordText("C/E", "C", "major");
		expect(token.ok && token.roman).toBe("I/III");
	});

	it("accepts roman numerals as typed", () => {
		expect(romans("vi IV I V bVII", "G", "major")).toEqual([
			"vi",
			"IV",
			"I",
			"V",
			"bVII"
		]);
	});

	it("reports tokens it can't read", () => {
		const [bad] = parseChordText("Hm", "C", "major");
		expect(bad.ok).toBe(false);
		const [bad2] = parseChordText("xyz", "C", "major");
		expect(bad2.ok).toBe(false);
	});

	it("round-trips chord name → roman → chord name", () => {
		for (const name of [
			"Am",
			"F",
			"G7",
			"Cmaj7",
			"Dm7",
			"Bb",
			"Bdim",
			"E7sus4"
		]) {
			const [token] = parseChordText(name, "C", "major");
			expect(token.ok, name).toBe(true);
			if (token.ok)
				expect(chordNameForRoman(token.roman, "C", "major")).toBe(
					token.chordName
				);
		}
	});
});

describe("chordNameForRoman", () => {
	it("names romans in the section's key", () => {
		expect(chordNameForRoman("vi", "C", "major")).toBe("Am");
		expect(chordNameForRoman("V", "A", "minor")).toBe("E");
		expect(chordNameForRoman("bVII", "D", "major")).toBe("C");
	});
});
