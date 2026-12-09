import {
	isChorusSectionLabel,
	type GroupedSong
} from "../../../../data/songBrowser.js";
import type { CoreProgression } from "$data/core-progressions.js";
import { buildCoreLookupEntries } from "../../define-chord-progression/progression-matching-logic/progressionMatchAnalysis.js";
import type {
	ChordAnnotation,
	ProgressionWithMatchStats
} from "../../define-chord-progression/progression-matching-logic/progressionMatchAnalysis.js";
import {
	exactProgressionKey,
	scopedToScale
} from "../../define-chord-progression/progression-matching-logic/progressionMatchAnalysis.js";
import {
	colorForNonCoreProgression,
	highlightPaletteFromColor,
	UNGROUPED_PROGRESSION_PALETTE
} from "../../define-chord-progression/components/progressionColors.js";
import { colorForProgressionGroupName } from "$data/core-progressions.js";
import { progressionGroupNameFor } from "$data/core-progressions.util.js";
import type { MatchWeights } from "./weights.js";
import { DEFAULT_WEIGHTS } from "./weights.js";
import { tileSection, type TileSpan } from "./tileSection.js";
import { canonicalRomanString } from "./candidates.js";
import { spansFromOverride } from "./overrideSpans.js";
import { matchOverrideFor } from "../../../../data/songReviews.js";
import type { MatchLayout } from "../../../../data/songReview.js";
import type { ChordHighlightPalette } from "../../define-chord-progression/progression-matching-logic/progressionMatchAnalysis.js";
import type { ScaleName } from "../../../../chord-processing/scales.js";

export type UnifiedProgression = {
	harmonicKey: string;
	romanString: string;
	scale: ScaleName;
	coreName?: string;
	highlightPalette: ChordHighlightPalette;
	spans: TileSpan[];
};

export type SectionMatchResult = {
	sectionIndex: number;
	spans: TileSpan[];
	uncoveredPositions: number[];
};

export type MatchAlgoV2Result = {
	song: GroupedSong;
	weights: MatchWeights;
	sectionResults: SectionMatchResult[];
	unifiedProgressions: UnifiedProgression[];
	matches: ProgressionWithMatchStats[];
	explainedPercent: number;
	annotations: ChordAnnotation[];
};

const PERCENT_MULTIPLIER = 100;

const songChordCount = (song: GroupedSong): number =>
	song.sections.reduce(
		(sum, section) => sum + section.parsedProgression.length,
		0
	);

const claimedChordCount = (unified: UnifiedProgression): number =>
	unified.spans.reduce((sum, span) => sum + span.highlightPositions.length, 0);

const instanceCount = (unified: UnifiedProgression): number =>
	unified.spans.reduce((sum, span) => sum + span.tile.tile.repeatCount, 0);

const chorusInstanceCount = (
	unified: UnifiedProgression,
	song: GroupedSong
): number =>
	unified.spans.reduce((sum, span) => {
		const section = song.sections[span.sectionIndex];
		if (!section || !isChorusSectionLabel(section.label)) return sum;
		return sum + span.tile.tile.repeatCount;
	}, 0);

const toMatchStats = (
	unified: UnifiedProgression,
	song: GroupedSong,
	totalChords: number
): ProgressionWithMatchStats => ({
	name: unified.coreName ?? unified.romanString,
	chordProgression: unified.romanString,
	parsedProgression: unified.spans[0].tile.tile.unit,
	scale: unified.scale,
	description: "",
	matchCount: instanceCount(unified),
	chorusMatchCount: chorusInstanceCount(unified, song),
	coveragePercent:
		totalChords > 0
			? (claimedChordCount(unified) / totalChords) * PERCENT_MULTIPLIER
			: 0,
	isCoreProgression: unified.coreName !== undefined,
	highlightPalette: unified.highlightPalette
});

const buildHighlightPositionsBySection = (
	spans: TileSpan[],
	sectionCount: number
): number[][] =>
	Array.from({ length: sectionCount }, (_, sectionIndex) =>
		spans
			.filter((span) => span.sectionIndex === sectionIndex)
			.flatMap((span) => span.highlightPositions)
	);

const paletteForUnified = (
	unified: UnifiedProgression,
	gapFillIndex: number
): ChordHighlightPalette => {
	if (unified.coreName) {
		const groupName = progressionGroupNameFor("", unified.coreName);
		const color = colorForProgressionGroupName(groupName);
		return highlightPaletteFromColor(color);
	}
	return highlightPaletteFromColor(colorForNonCoreProgression(gapFillIndex));
};

// `override`: a reviewer-saved match layout to use in place of automatic
// tiling. Left out, the song's saved review layout is used when there is one
// that still fits its chords (src/data/reviews/); `null` forces the automatic
// result.
export const matchSongV2 = (
	song: GroupedSong,
	coreProgressions: CoreProgression[],
	weights: MatchWeights = DEFAULT_WEIGHTS,
	override?: MatchLayout | null
): MatchAlgoV2Result => {
	const coreEntries = buildCoreLookupEntries(coreProgressions);
	const layout = override === undefined ? matchOverrideFor(song) : override;

	// Tile each section independently
	const allSpans: TileSpan[] = layout
		? spansFromOverride(song.sections, layout, coreProgressions, coreEntries)
		: song.sections.flatMap((section, sectionIndex) =>
				tileSection(
					section,
					sectionIndex,
					coreProgressions,
					coreEntries,
					weights
				)
			);

	// Build per-section coverage info
	const sectionResults: SectionMatchResult[] = song.sections.map(
		(section, sectionIndex) => {
			const sectionSpans = allSpans.filter(
				(span) => span.sectionIndex === sectionIndex
			);
			const coveredSet = new Set(
				sectionSpans.flatMap((span) => span.highlightPositions)
			);
			const uncoveredPositions = Array.from(
				{ length: section.parsedProgression.length },
				(_, i) => i
			).filter((i) => !coveredSet.has(i));
			return { sectionIndex, spans: sectionSpans, uncoveredPositions };
		}
	);

	// Unify spans that share the same roman numerals (tonic-anchored key + scale)
	const byKey = new Map<string, TileSpan[]>();
	for (const span of allSpans) {
		const key = scopedToScale(
			exactProgressionKey(span.tile.tile.unit, span.tile.tile.unitTonicOffset),
			song.sections[span.sectionIndex].scale
		);
		const existing = byKey.get(key);
		byKey.set(key, existing ? [...existing, span] : [span]);
	}

	let gapFillColorIndex = 0;
	const unifiedProgressions: UnifiedProgression[] = [];

	for (const [harmonicKey, spans] of byKey) {
		const firstSpan = spans[0];
		const section = song.sections[firstSpan.sectionIndex];
		const unified: UnifiedProgression = {
			harmonicKey,
			// Unnamed back-and-forths get one name whichever chord they start
			// on, so the merge below unifies them (named ones list both
			// starting points as variants in core-progressions.ts).
			romanString: firstSpan.tile.tile.coreName
				? firstSpan.tile.tile.unitRomanString
				: canonicalRomanString(firstSpan.tile.tile.unitRomanString),
			scale: section.scale,
			coreName: firstSpan.tile.tile.coreName,
			highlightPalette: UNGROUPED_PROGRESSION_PALETTE, // placeholder
			spans
		};
		unified.highlightPalette = paletteForUnified(
			unified,
			unified.coreName ? 0 : gapFillColorIndex++
		);
		unifiedProgressions.push(unified);
	}

	const mergedUnifiedProgressions = unifiedProgressions.reduce<
		UnifiedProgression[]
	>((merged, unified) => {
		const displayKey = scopedToScale(unified.romanString, unified.scale);
		const existingIndex = merged.findIndex(
			(entry) => scopedToScale(entry.romanString, entry.scale) === displayKey
		);
		if (existingIndex === -1) return [...merged, unified];
		return merged.map((entry, index) =>
			index === existingIndex
				? { ...entry, spans: [...entry.spans, ...unified.spans] }
				: entry
		);
	}, []);

	const annotations: ChordAnnotation[] = mergedUnifiedProgressions.map(
		(unified) => ({
			parsedProgression: unified.spans[0].tile.tile.unit,
			palette: unified.highlightPalette,
			chordProgression: unified.romanString,
			name: unified.coreName ?? unified.romanString,
			highlightPositionsBySection: buildHighlightPositionsBySection(
				unified.spans,
				song.sections.length
			)
		})
	);

	// Compute explained percent
	const totalChords = songChordCount(song);
	const coveredChords = sectionResults.reduce((sum, result, sectionIndex) => {
		const sectionLength = song.sections[sectionIndex].parsedProgression.length;
		return sum + (sectionLength - result.uncoveredPositions.length);
	}, 0);
	const explainedPercent =
		totalChords > 0
			? Math.round((coveredChords / totalChords) * PERCENT_MULTIPLIER)
			: 0;

	return {
		song,
		weights,
		sectionResults,
		unifiedProgressions: mergedUnifiedProgressions,
		matches: mergedUnifiedProgressions.map((unified) =>
			toMatchStats(unified, song, totalChords)
		),
		explainedPercent,
		annotations
	};
};
