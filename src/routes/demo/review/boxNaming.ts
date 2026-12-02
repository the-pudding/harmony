// A match box is named by the chords inside it: reviewers only place, size
// and shift boxes, and every change re-derives what the box is.
import coreProgressionsData from "$data/core-progressions.js";
import type { ScaleName } from "../../../chord-processing/scale-intervals.js";
import {
	romanTokenOffsetFromTonic,
	romanTokensToParsedProgression
} from "../../../chord-processing/romanNumerals.js";
import { buildCoreLookupEntries } from "../define-chord-progression/progression-matching-logic/progressionMatchAnalysis.js";
import { coreNameForUnit } from "../match-algo-v2/match-algo-v2-logic/overrideSpans.js";
import type { MatchSpan } from "../../../data/songReview.js";
import { collapseAdjacent, detectUnit } from "./reviewSong.js";

const coreEntries = buildCoreLookupEntries(coreProgressionsData);

const coreNameOf = (unit: string[], scale: ScaleName): string | undefined => {
	const parsed = romanTokensToParsedProgression(unit, scale);
	if (!parsed || parsed.length === 0) return undefined;
	return coreNameForUnit(
		{},
		parsed,
		romanTokenOffsetFromTonic(unit[0], scale),
		coreProgressionsData,
		coreEntries
	);
};

// Units longer than the longest core spelling can't be a core.
const MAX_CORE_UNIT = Math.max(
	...coreEntries.map((entry) => entry.parsed.length)
);

// What a box over `tokens` is: the shortest unit the chords repeat — unless
// a whole-number multiple of it is a core progression (I-V repeated is the
// core "I-V-I-V"), in which case the core wins. Repeated chords count once,
// as in the matcher.
export const nameBox = (
	tokens: string[],
	scale: ScaleName
): Pick<MatchSpan, "unit" | "repeatCount"> => {
	const collapsed = collapseAdjacent(tokens);
	const { unit: shortest } = detectUnit(tokens);
	if (shortest.length === 0) return { unit: [], repeatCount: 1 };
	for (
		let length = shortest.length;
		length <= Math.min(collapsed.length, MAX_CORE_UNIT);
		length += shortest.length
	) {
		const unit = collapsed.slice(0, length);
		if (coreNameOf(unit, scale))
			return {
				unit,
				repeatCount: Math.max(1, Math.floor(collapsed.length / length))
			};
	}
	return {
		unit: shortest,
		repeatCount: Math.max(1, Math.floor(collapsed.length / shortest.length))
	};
};

// A box at a new place or size, renamed from what's now inside it. Any name
// a reviewer or the matcher gave it before is dropped.
export const boxAt = (
	sectionTokens: string[],
	scale: ScaleName,
	start: number,
	length: number
): MatchSpan => ({
	start,
	length,
	...nameBox(sectionTokens.slice(start, start + length), scale)
});
