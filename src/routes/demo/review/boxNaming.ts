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
import { detectUnit } from "./reviewSong.js";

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

// What a box over `tokens` is: its chords exactly (see detectUnit) — except
// that when a longer whole-pass unit is a core progression, the core name
// wins (I-V ×4 is the core "I-V-I-V" ×2). Both describe exactly the chords.
export const nameBox = (
	tokens: string[],
	scale: ScaleName
): Pick<MatchSpan, "unit" | "repeatCount"> => {
	const { unit: shortest, repeatCount } = detectUnit(tokens);
	if (shortest.length === 0) return { unit: [], repeatCount: 1 };
	for (
		let length = shortest.length;
		length <= Math.min(tokens.length, MAX_CORE_UNIT);
		length += shortest.length
	) {
		if (tokens.length % length !== 0) continue;
		const unit = tokens.slice(0, length);
		if (coreNameOf(unit, scale))
			return { unit, repeatCount: tokens.length / length };
	}
	return { unit: shortest, repeatCount };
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
