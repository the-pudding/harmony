// Parsing what a reviewer types into the chord editor. Tokens are separated
// by spaces, commas or dashes/arrows, and each is either a roman numeral
// ("vi", "bVII", "V7/V"… anything parseRomanToken accepts) or a chord name
// ("Am", "F#m7", "C/E", "Bbmaj7"), which is converted to a roman numeral
// relative to the section's key. Songs are stored as roman tokens.
import {
	parseRomanToken,
	romanTokensToParsedProgression
} from "../../../chord-processing/romanNumerals.js";
import { romanTokenForChord } from "../../../chord-processing/chordInKey.js";
import { formatChordName } from "../../../chord-processing/formatChordDisplay.js";
import {
	NOTE_NAMES,
	NOTES_PER_OCTAVE,
	noteNameToPitchClass
} from "../../../chord-processing/chord-classifier/notes.js";
import type { ScaleName } from "../../../chord-processing/scale-intervals.js";
import type { StructuredChord } from "../../../chord-processing/types.js";

export type ParsedChordToken =
	| {
			ok: true;
			input: string;
			roman: string;
			chordName: string;
			// Set when the input was a roman numeral the data pipeline can't
			// read (e.g. "V7(b9)", "V11"), and `roman` is the nearest one it can.
			simplifiedFrom?: string;
	  }
	| { ok: false; input: string; error: string };

// The nearest readable roman numeral to one parseRomanToken rejects: drop
// bracketed alterations ("V7(b9)" → "V7", "i(no3)" → "i"), spell half-
// diminished the way the parser does ("iiø7" → "iim7b5"), then trim the
// extension one character at a time ("V11" → "V", "Imaj7sus2" → "Imaj7"),
// keeping any readable slash bass. Null if nothing readable is left.
export const simplifyRomanToken = (token: string): string | null => {
	const unbracketed = token.replace(/\([^)]*\)/g, "").replace(/ø7?/g, "m7b5");
	if (parseRomanToken(unbracketed)) return unbracketed;
	const [head, bass] = unbracketed.split("/");
	const withBass = (base: string) =>
		bass !== undefined && parseRomanToken(`${base}/${bass}`)
			? `${base}/${bass}`
			: base;
	for (let end = head.length - 1; end > 0; end--) {
		const base = head.slice(0, end);
		if (parseRomanToken(base)) return withBass(base);
	}
	return null;
};

// Typed chord-name tails → the suffixes chords are stored with. Longest
// first, so "maj7" wins over "7" and "m7b5" over "m7".
const TYPED_SUFFIXES: [string, string][] = [
	["maj7", "maj7"],
	["maj9", "maj9"],
	["M7", "maj7"],
	["Δ7", "maj7"],
	["Δ", "maj7"],
	["m7b5", "m7b5"],
	["ø7", "m7b5"],
	["ø", "m7b5"],
	["min7", "minor7"],
	["min9", "minor9"],
	["min", "minor"],
	["dim7", "dim7"],
	["°7", "dim7"],
	["7sus4", "7sus4"],
	["sus4", "sus4"],
	["sus2", "sus2"],
	["sus", "sus4"],
	["add9", "add9"],
	["add2", "add9"],
	["aug", "augmented"],
	["dim", "diminished"],
	["m7", "minor7"],
	["m9", "minor9"],
	["m", "minor"],
	["°", "diminished"],
	["+", "augmented"],
	["7", "7"],
	["9", "9"],
	["6", "6"],
	["5", "major"],
	["", "major"]
];

const CHORD_NAME_PATTERN = /^([A-G][b#♭♯]?)([^/]*)(?:\/([A-G][b#♭♯]?))?$/;

const normalizeAccidentals = (note: string): string =>
	note.replace("♭", "b").replace("♯", "#");

export const parseTypedChordName = (input: string): StructuredChord | null => {
	const match = input.match(CHORD_NAME_PATTERN);
	if (!match) return null;
	const [, root, tail, bass] = match;
	const entry = TYPED_SUFFIXES.find(([typed]) => typed === tail);
	if (!entry) return null;
	try {
		const rootPitchClass = noteNameToPitchClass(normalizeAccidentals(root));
		const chord: StructuredChord = { rootPitchClass, suffix: entry[1] };
		if (!bass) return chord;
		const bassPitchClass = noteNameToPitchClass(normalizeAccidentals(bass));
		return bassPitchClass === rootPitchClass
			? chord
			: { ...chord, bassPitchClass };
	} catch {
		return null;
	}
};

const looksLikeChordName = (token: string): boolean => /^[A-G]/.test(token);

// The chord a roman numeral is in a key, e.g. "vi" in C major → "Am".
export const chordNameForRoman = (
	roman: string,
	key: string,
	scale: string
): string | null => {
	try {
		const [relative] =
			romanTokensToParsedProgression([roman], scale as ScaleName) ?? [];
		if (!relative) return null;
		const tonic = noteNameToPitchClass(key);
		const shift = (pitchClass: number) =>
			(pitchClass + tonic) % NOTES_PER_OCTAVE;
		const chord: StructuredChord =
			relative.bassPitchClass === undefined
				? {
						rootPitchClass: shift(relative.rootPitchClass),
						suffix: relative.suffix
					}
				: {
						rootPitchClass: shift(relative.rootPitchClass),
						suffix: relative.suffix,
						bassPitchClass: shift(relative.bassPitchClass)
					};
		return formatChordName(chord).replace(" / ", "/").replace(/ (\S)/, "$1");
	} catch {
		return null;
	}
};

export const parseChordToken = (
	input: string,
	key: string,
	scale: ScaleName
): ParsedChordToken => {
	const token = input.trim();
	if (looksLikeChordName(token)) {
		const chord = parseTypedChordName(token);
		if (!chord)
			return { ok: false, input, error: `Can't read chord "${token}"` };
		const roman = romanTokenForChord(chord, { tonic: key, scale });
		if (!parseRomanToken(roman))
			return {
				ok: false,
				input,
				error: `"${token}" has no roman numeral spelling`
			};
		return {
			ok: true,
			input,
			roman,
			chordName: chordNameForRoman(roman, key, scale) ?? token
		};
	}
	if (!parseRomanToken(token)) {
		const simplified = simplifyRomanToken(token);
		const simplifiedName =
			simplified && chordNameForRoman(simplified, key, scale);
		if (!simplified || !simplifiedName)
			return { ok: false, input, error: `Can't read roman numeral "${token}"` };
		return {
			ok: true,
			input,
			roman: simplified,
			chordName: simplifiedName,
			simplifiedFrom: token
		};
	}
	const chordName = chordNameForRoman(token, key, scale);
	if (!chordName)
		return {
			ok: false,
			input,
			error: `"${token}" doesn't fit ${key} ${scale}`
		};
	return { ok: true, input, roman: token, chordName };
};

// Splits on whitespace, "|", arrows, and commas and dashes between chords —
// but not inside brackets, so "ii7/V(b13,b9)" stays one token.
export const splitChordText = (text: string): string[] =>
	text
		.split(/[\s|]+|→|->|–|—/)
		.flatMap((piece) =>
			piece.includes("(") ? [piece] : piece.split(/,|(?<=\S)-(?=\S)/)
		)
		.map((token) => token.trim())
		.filter((token) => token.length > 0);

export const parseChordText = (
	text: string,
	key: string,
	scale: ScaleName
): ParsedChordToken[] =>
	splitChordText(text).map((token) => parseChordToken(token, key, scale));

export const KEY_NAMES: string[] = NOTE_NAMES;
