import { describe, expect, it } from "vitest";
import {
	allProgressionGroups,
	FOUR_CHORDS_FAMILY
} from "./core-progressions.js";

const chordsOf = (name: string) =>
	allProgressionGroups
		.flatMap(({ progressions }) => progressions)
		.find((progression) => progression.name === name)?.chordProgression;

describe("FOUR_CHORDS_FAMILY", () => {
	it("names core progressions that recombine I, V, vi and IV", () => {
		for (const name of FOUR_CHORDS_FAMILY) {
			const chords = chordsOf(name);
			expect(typeof chords, name).toBe("string");
			expect(String(chords).split("-").sort(), name).toEqual(
				["I", "IV", "V", "vi"].sort()
			);
		}
	});
});
