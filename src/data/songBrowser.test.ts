import { describe, expect, it } from "vitest";
import { groupSongs, sectionPositionOf } from "./songBrowser.js";
import type { SongInput } from "../chord-processing/types.js";

const row = (
	id: string,
	label: string,
	extra: Partial<SongInput> = {}
): SongInput => ({
	id,
	songKey: "artist__song",
	title: `Song (${label})`,
	artists: ["Artist"],
	progression: [{ noteName: "C", suffix: "major" }],
	romanTokens: ["I"],
	key: "C",
	scale: "major",
	...extra
});

const labels = (rows: SongInput[]) =>
	groupSongs(rows)[0].sections.map((section) => section.label);

describe("sectionPositionOf", () => {
	it("reads the position from an Ultimate Guitar id", () => {
		expect(sectionPositionOf(row("artist__song__ug-chorus-2", "Chorus"))).toBe(
			2
		);
		expect(
			sectionPositionOf(row("artist__song__ug-verse-2-3", "Verse 2"))
		).toBe(3);
	});

	it("has none for Hooktheory ids", () => {
		expect(
			sectionPositionOf(row("artist__song__1152177", "Bridge"))
		).toBeNull();
	});

	it("prefers an explicit position", () => {
		expect(
			sectionPositionOf(
				row("artist__song__chorus", "Chorus", { sectionPosition: 4 })
			)
		).toBe(4);
	});
});

describe("groupSongs section order", () => {
	it("keeps song order when every section has a position", () => {
		// songs.json lists rows alphabetically by id
		expect(
			labels([
				row("artist__song__ug-bridge-5", "Bridge"),
				row("artist__song__ug-chorus-2", "Chorus"),
				row("artist__song__ug-chorus-4", "Chorus"),
				row("artist__song__ug-intro-0", "Intro"),
				row("artist__song__ug-verse-1-1", "Verse 1"),
				row("artist__song__ug-verse-2-3", "Verse 2")
			])
		).toEqual(["Intro", "Verse 1", "Chorus", "Verse 2", "Chorus", "Bridge"]);
	});

	it("sorts by section type when positions are missing", () => {
		expect(
			labels([
				row("artist__song__1152177", "Bridge"),
				row("artist__song__1152180", "Chorus"),
				row("artist__song__1152179", "Verse")
			])
		).toEqual(["Verse", "Chorus", "Bridge"]);
	});
});
