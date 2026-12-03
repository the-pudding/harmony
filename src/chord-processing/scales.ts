import {
	NOTES_PER_OCTAVE,
	NOTE_NAMES,
	noteNameToPitchClass
} from "./chord-classifier/notes.js";
import { parseRomanToken } from "./romanNumerals.js";
import type { ProgressionChordInput } from "./types.js";
import { SCALE_INTERVALS, type ScaleName } from "./scale-intervals.js";

export { SCALE_INTERVALS, type ScaleName };

// `withBass`: also give slash chords their bass note ("ii7/bVI" in G →
// Am7 over Eb). Off by default, which drops it, as callers always have.
export const romanTokensToProgressionInKey = (
	tokens: string[],
	key: string,
	scale: string,
	{ withBass = false }: { withBass?: boolean } = {}
): ProgressionChordInput[] => {
	const intervals = SCALE_INTERVALS[scale];
	if (!intervals) throw new Error(`Unknown scale "${scale}"`);

	const tonic = noteNameToPitchClass(key);

	return tokens.map((token) => {
		const parsed = parseRomanToken(token);
		if (!parsed) throw new Error(`Cannot parse roman token: "${token}"`);

		const { degree, flat, sharp, suffix } = parsed;
		const interval = intervals[degree - 1];
		if (interval === undefined)
			throw new Error(`Degree ${degree} out of range for scale "${scale}"`);

		const pitchClassOf = (
			scaleDegree: number,
			isFlat: boolean,
			isSharp: boolean
		): number =>
			(tonic +
				intervals[scaleDegree - 1] +
				(isSharp ? 1 : 0) -
				(isFlat ? 1 : 0) +
				NOTES_PER_OCTAVE * 2) %
			NOTES_PER_OCTAVE;

		const rootPitchClass = pitchClassOf(degree, flat, sharp);
		const chord = { noteName: NOTE_NAMES[rootPitchClass], suffix };
		if (!withBass || parsed.bassDegree === undefined) return chord;
		const bassPitchClass = pitchClassOf(
			parsed.bassDegree,
			parsed.bassFlat ?? false,
			parsed.bassSharp ?? false
		);
		return bassPitchClass === rootPitchClass
			? chord
			: { ...chord, bassNoteName: NOTE_NAMES[bassPitchClass] };
	});
};
