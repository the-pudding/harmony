// What to call and how to color each box of a match layout, as the matcher
// sees it — shared by the match editor and the song sheet.
import coreProgressionsData, {
	colorForProgressionGroupName,
	type CoreProgression
} from "$data/core-progressions.js";
import { progressionGroupNameFor } from "$data/core-progressions.util.js";
import type { GroupedSong } from "../../../data/songBrowser.js";
import type { MatchLayout, MatchSpan } from "../../../data/songReview.js";
import { matchSongV2 } from "../match-algo-v2/match-algo-v2-logic/matchSongV2.js";
import { DEFAULT_WEIGHTS } from "../match-algo-v2/match-algo-v2-logic/weights.js";
import { colorForNonCoreProgression } from "../define-chord-progression/components/progressionColors.js";

export type MatchLabels = {
	coreNameOf: (sectionIndex: number, span: MatchSpan) => string | undefined;
	labelOf: (sectionIndex: number, span: MatchSpan) => string;
	colorOf: (sectionIndex: number, span: MatchSpan) => string;
};

export const matchLabels = (
	song: GroupedSong,
	layout: MatchLayout,
	coreProgressions: CoreProgression[] = coreProgressionsData
): MatchLabels => {
	const preview = matchSongV2(song, coreProgressions, DEFAULT_WEIGHTS, layout);

	// The core name the matcher gives a box, if its unit is (or was set to)
	// a core progression.
	const coreNameOf = (sectionIndex: number, span: MatchSpan) =>
		preview.sectionResults[sectionIndex]?.spans.find(
			(s) => s.highlightPositions[0] === span.start
		)?.tile.tile.coreName;

	const nonCoreUnits = [
		...new Set(
			layout.sections.flatMap((section, si) =>
				section.spans
					.filter((span) => !coreNameOf(si, span))
					.map((span) => span.unit.join("-"))
			)
		)
	];

	return {
		coreNameOf,
		labelOf: (sectionIndex, span) =>
			coreNameOf(sectionIndex, span) ?? span.unit.join("-"),
		colorOf: (sectionIndex, span) => {
			const coreName = coreNameOf(sectionIndex, span);
			return coreName
				? colorForProgressionGroupName(progressionGroupNameFor("", coreName))
				: colorForNonCoreProgression(nonCoreUnits.indexOf(span.unit.join("-")));
		}
	};
};
