// A section's numerals leave out each chord's extension and bass note, so
// two different chords in a row can read as the same numeral twice ("I I"
// for C then C/B, or for E then E7). These spell out what differs.
//
// Two identical chords in a row never reach us: the Ultimate Guitar scrape
// drops the repeat. So a doubled numeral always means the transcriber wrote
// two different chords there.
import {
	formatRomanTokenFromParsed,
	romanTokenOffsetFromTonic
} from "../chord-processing/romanNumerals.js";
import type { SongSection } from "./songBrowser.js";

const SEMITONES = 12;

// Scale degrees by semitones above the tonic, named the way the section's
// numerals are: in minor, the natural minor's own 3rd, 6th and 7th are
// plain.
const DEGREES = {
	major: ["1", "b2", "2", "b3", "3", "4", "b5", "5", "b6", "6", "b7", "7"],
	minor: ["1", "b2", "2", "3", "#3", "4", "b5", "5", "6", "#6", "7", "#7"]
} as const;

// Whether the chord at `index` reads as the same numeral as a neighbour.
export const isDoubledChord = (section: SongSection, index: number): boolean =>
	section.romanTokens[index] === section.romanTokens[index - 1] ||
	section.romanTokens[index] === section.romanTokens[index + 1];

// The numeral with its extension and bass degree: "I7", "I/7" (C/B in C),
// "vi/5" (Bm/A in D). The plain numeral when the chord has neither.
export const detailedRomanToken = (
	section: SongSection,
	index: number
): string => {
	const token = section.romanTokens[index];
	const chord = section.parsedProgression[index];
	if (!token || !chord) return token ?? "";
	const withExtension = formatRomanTokenFromParsed(token, chord);
	const offset = romanTokenOffsetFromTonic(token, section.scale);
	if (chord.bassPitchClass === undefined || offset === null)
		return withExtension;
	const fromTonic =
		(((chord.bassPitchClass - chord.rootPitchClass + offset) % SEMITONES) +
			SEMITONES) %
		SEMITONES;
	const degrees = section.scale === "minor" ? DEGREES.minor : DEGREES.major;
	return `${withExtension}/${degrees[fromTonic]}`;
};

// What to show for the chord at `index`: the detailed numeral where it would
// otherwise read the same as a neighbour, else the plain one.
export const displayRomanToken = (
	section: SongSection,
	index: number
): string =>
	isDoubledChord(section, index)
		? detailedRomanToken(section, index)
		: (section.romanTokens[index] ?? "");
