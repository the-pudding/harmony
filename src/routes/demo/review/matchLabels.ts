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
import { computeSongHomogeneity } from "../shared/progressionHomogeneity.js";
import type { ProgressionShareSegment } from "$components/hexmap/components/ProgressionShareBar.svelte";

export type MatchLabels = {
	coreNameOf: (sectionIndex: number, span: MatchSpan) => string | undefined;
	labelOf: (sectionIndex: number, span: MatchSpan) => string;
	colorOf: (sectionIndex: number, span: MatchSpan) => string;
	// The song split by progression, colored as the boxes are, for
	// ProgressionShareBar.
	shareSegments: ProgressionShareSegment[];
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

	const colorOfProgression = (
		coreName: string | undefined,
		unitKey: string
	): string =>
		coreName
			? colorForProgressionGroupName(progressionGroupNameFor("", coreName))
			: colorForNonCoreProgression(nonCoreUnits.indexOf(unitKey));

	// Each progression's slice of the whole song: its share of the matched
	// chords, scaled by how much of the song matched at all.
	const matchByName = new Map(preview.matches.map((m) => [m.name, m]));
	const shareSegments = (
		computeSongHomogeneity(preview.matches)?.progressionShares ?? []
	).map(({ name, share }) => {
		const match = matchByName.get(name);
		return {
			name,
			percent: share * preview.explainedPercent,
			color: match?.isCoreProgression
				? colorOfProgression(name, "")
				: colorOfProgression(undefined, match?.chordProgression ?? name)
		};
	});

	return {
		coreNameOf,
		shareSegments,
		labelOf: (sectionIndex, span) =>
			coreNameOf(sectionIndex, span) ?? span.unit.join("-"),
		colorOf: (sectionIndex, span) =>
			colorOfProgression(coreNameOf(sectionIndex, span), span.unit.join("-"))
	};
};
