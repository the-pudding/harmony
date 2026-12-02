// Turns a reviewer-saved MatchLayout (src/data/reviews/*.json) into the
// TileSpans the automatic tiler would have produced, so everything after
// tiling in matchSongV2 — unifying, stats, annotations, coverage — treats a
// human-approved layout exactly like a computed one.
import type { SongSection } from "../../../../data/songBrowser.js";
import type { CoreProgression } from "$data/core-progressions.js";
import type { MatchLayout, MatchSpan } from "../../../../data/songReview.js";
import {
	romanTokenOffsetFromTonic,
	romanTokensToParsedProgression
} from "../../../../chord-processing/romanNumerals.js";
import {
	unitMatchesCore,
	type CoreLookupEntry
} from "../../define-chord-progression/progression-matching-logic/progressionMatchAnalysis.js";
import type { ParsedProgressionChord } from "../../../../chord-processing/types.js";
import type { CandidateTile } from "./candidates.js";
import type { ScoredTile } from "./score.js";
import type { TileSpan } from "./tileSection.js";

const ZERO_CONTRIBUTIONS = {
	core: 0,
	length: 0,
	sectionStart: 0,
	sectionEnd: 0,
	contiguousRepeat: 0
};

// The core progression a unit is, if any: the reviewer's explicit choice
// when it names a real core, else the same lookup the automatic matcher does
// (same chords, starting on the core's expected scale degree).
export const coreNameForUnit = (
	span: Pick<MatchSpan, "coreName">,
	unit: ParsedProgressionChord[],
	unitTonicOffset: number | null,
	coreProgressions: CoreProgression[],
	coreEntries: CoreLookupEntry[]
): string | undefined => {
	if (span.coreName && coreProgressions.some((c) => c.name === span.coreName))
		return span.coreName;
	const eligible = coreEntries.filter(
		(entry) =>
			entry.parsed.length === unit.length &&
			unitMatchesCore(unit, entry.parsed) &&
			(entry.expectedTonicOffset === null ||
				unitTonicOffset === null ||
				entry.expectedTonicOffset === unitTonicOffset)
	);
	return eligible[eligible.length - 1]?.name;
};

const spanToTile = (
	span: MatchSpan,
	section: SongSection,
	sectionIndex: number,
	coreProgressions: CoreProgression[],
	coreEntries: CoreLookupEntry[]
): TileSpan | null => {
	const sectionLength = section.parsedProgression.length;
	const start = Math.max(0, Math.min(span.start, sectionLength));
	const end = Math.min(sectionLength, span.start + span.length);
	if (end <= start || span.unit.length === 0) return null;

	const unit = romanTokensToParsedProgression(span.unit, section.scale);
	if (!unit) return null;
	const unitTonicOffset = romanTokenOffsetFromTonic(
		span.unit[0],
		section.scale
	);
	const coreName = coreNameForUnit(
		span,
		unit,
		unitTonicOffset,
		coreProgressions,
		coreEntries
	);

	const candidate: CandidateTile = {
		unit,
		unitRomanString: span.unit.join("-"),
		unitTonicOffset,
		startIndex: start,
		repeatCount: Math.max(1, span.repeatCount),
		coveredLength: end - start,
		prefixLeftoverLength: 0,
		isCore: coreName !== undefined,
		coreName
	};
	const tile: ScoredTile = {
		tile: candidate,
		totalScore: 0,
		featureValues: {
			core: 0,
			length: 0,
			sectionStart: 0,
			sectionEnd: 0,
			contiguousRepeat: 0
		},
		weightedContributions: ZERO_CONTRIBUTIONS
	};
	return {
		sectionIndex,
		tile,
		highlightPositions: Array.from(
			{ length: end - start },
			(_, i) => start + i
		),
		rejectedAtSameStart: []
	};
};

export const spansFromOverride = (
	sections: SongSection[],
	layout: MatchLayout,
	coreProgressions: CoreProgression[],
	coreEntries: CoreLookupEntry[]
): TileSpan[] =>
	sections.flatMap((section, sectionIndex) =>
		[...(layout.sections[sectionIndex]?.spans ?? [])]
			.sort((a, b) => a.start - b.start)
			.flatMap((span) => {
				const tile = spanToTile(
					span,
					section,
					sectionIndex,
					coreProgressions,
					coreEntries
				);
				return tile ? [tile] : [];
			})
	);

// The inverse: a computed match result's spans as a MatchLayout, used to
// freeze the automatic result as a review's "before" and to seed the editor.
export const layoutFromSpans = (
	spans: TileSpan[],
	sections: SongSection[]
): MatchLayout => ({
	sections: sections.map((section, sectionIndex) => ({
		spans: spans
			.filter((span) => span.sectionIndex === sectionIndex)
			.filter((span) => span.highlightPositions.length > 0)
			.map((span) => {
				const positions = span.highlightPositions;
				const start = Math.min(...positions);
				const tile = span.tile.tile;
				return {
					start,
					length: Math.max(...positions) - start + 1,
					unit: tile.unitRomanString.split("-"),
					repeatCount: tile.repeatCount,
					...(tile.coreName ? { coreName: tile.coreName } : {})
				};
			})
	}))
});
