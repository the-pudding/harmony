import { describe, expect, it } from "vitest";
import coreProgressions from "$data/core-progressions.js";
import { matchSongV2 } from "./matchSongV2.js";
import { DEFAULT_WEIGHTS } from "./weights.js";
import { layoutFromSpans } from "./overrideSpans.js";
import { songFromContents } from "../../review/reviewSong.js";
import { usableMatchLayout } from "../../../../data/songReviews.js";
import {
	songChordsFingerprint,
	type MatchLayout,
	type SongReview
} from "../../../../data/songReview.js";

const song = songFromContents(
	{
		songKey: "test-artist__test-song",
		baseTitle: "Test Song",
		artists: ["Test Artist"]
	},
	{
		sections: [
			{
				name: "Verse 1",
				key: "C",
				scale: "major",
				romanTokens: ["I", "vi", "IV", "V", "I", "vi", "IV", "V"]
			},
			{
				name: "Chorus",
				key: "C",
				scale: "major",
				romanTokens: ["IV", "V", "iii", "vi", "ii", "V"]
			}
		]
	}
)!;

const auto = () => matchSongV2(song, coreProgressions, DEFAULT_WEIGHTS, null);

describe("matchSongV2 with a saved layout", () => {
	it("uses the layout's boxes instead of automatic tiling", () => {
		const layout: MatchLayout = {
			sections: [
				{
					spans: [
						{
							start: 0,
							length: 4,
							unit: ["I", "vi", "IV", "V"],
							repeatCount: 1
						}
					]
				},
				{ spans: [] }
			]
		};
		const result = matchSongV2(song, coreProgressions, DEFAULT_WEIGHTS, layout);
		expect(result.explainedPercent).toBe(29); // 4 of 14 chords
		expect(result.matches).toHaveLength(1);
		expect(result.matches[0]).toMatchObject({
			name: "doo wop",
			isCoreProgression: true,
			matchCount: 1
		});
		expect(result.sectionResults[0].uncoveredPositions).toEqual([4, 5, 6, 7]);
	});

	it("respects a reviewer-chosen core name over the unit lookup", () => {
		const layout: MatchLayout = {
			sections: [
				{ spans: [] },
				{
					spans: [
						{
							start: 0,
							length: 6,
							unit: ["IV", "V", "iii", "vi", "ii", "V"],
							repeatCount: 1,
							coreName: "doo wop"
						}
					]
				}
			]
		};
		const result = matchSongV2(song, coreProgressions, DEFAULT_WEIGHTS, layout);
		expect(result.matches.map((m) => m.name)).toEqual(["doo wop"]);
	});

	it("keeps a non-core unit as a non-core match", () => {
		const layout: MatchLayout = {
			sections: [
				{ spans: [] },
				{
					spans: [
						{
							start: 0,
							length: 6,
							unit: ["IV", "V", "iii", "vi", "ii", "V"],
							repeatCount: 1
						}
					]
				}
			]
		};
		const [match] = matchSongV2(
			song,
			coreProgressions,
			DEFAULT_WEIGHTS,
			layout
		).matches;
		expect(match.isCoreProgression).toBe(false);
		expect(match.name).toBe("IV-V-iii-vi-ii-V");
	});

	it("round-trips the automatic result through a layout unchanged", () => {
		const automatic = auto();
		const layout = layoutFromSpans(
			automatic.sectionResults.flatMap((r) => r.spans),
			song.sections
		);
		const replayed = matchSongV2(
			song,
			coreProgressions,
			DEFAULT_WEIGHTS,
			layout
		);
		expect(replayed.explainedPercent).toBe(automatic.explainedPercent);
		expect(
			replayed.matches.map((m) => [m.name, m.matchCount, m.coveragePercent])
		).toEqual(
			automatic.matches.map((m) => [m.name, m.matchCount, m.coveragePercent])
		);
	});
});

describe("usableMatchLayout", () => {
	const layout: MatchLayout = { sections: [{ spans: [] }, { spans: [] }] };
	const review = (chordsFingerprint: string): SongReview => ({
		songKey: song.songKey,
		chords: { before: { sections: [] } },
		matching: { after: layout, chordsFingerprint },
		notes: "",
		history: []
	});

	it("returns the layout when it was made against the current chords", () => {
		expect(usableMatchLayout(review(songChordsFingerprint(song)), song)).toBe(
			layout
		);
	});

	it("ignores a layout made against different chords", () => {
		expect(usableMatchLayout(review("stale"), song)).toBeNull();
	});
});
