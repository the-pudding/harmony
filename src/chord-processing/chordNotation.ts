// Chords as readers see them. Roman numerals are the only form in the data,
// the copy, matching and lookups; the Nashville Number System's numbers are
// made here, at the moment of display (see runes/chordNotation.svelte.ts for
// the reader's setting), and read back only from the search box.

export type ChordNotation = "roman" | "nashville";

const NUMERALS = ["I", "II", "III", "IV", "V", "VI", "VII"];
const ACCIDENTAL = "[b#♭♯]?";
const NUMERAL = "VII|VI|V|IV|III|II|I|vii|vi|v|iv|iii|ii|i";
const QUALITY = "°|o|ø|\\+|dim(?!inished)|m(?!aj)";
const EXTENSION = "(?:maj|sus|add|[b#♭♯]?\\d+|\\((?:add|sus|no)\\d+\\))*";
const BASS = `(?:/${ACCIDENTAL}(?:${NUMERAL}))?`;

const CHORD = new RegExp(
	`^(${ACCIDENTAL})(${NUMERAL})(${QUALITY})?(${EXTENSION})(${BASS})$`
);

// Two or more chords in a row, inside other text: "jazz ii-V-I", "i VI vamp".
// One alone is left as it is, since "I" is also a word.
const CHORD_IN_TEXT = `${ACCIDENTAL}(?:${NUMERAL})(?:${QUALITY})?${EXTENSION}${BASS}`;
const CHORD_RUN = new RegExp(
	`(?<![\\p{L}\\p{N}#♭♯/])${CHORD_IN_TEXT}(?:(?: → |[ \\-–—])${CHORD_IN_TEXT})+(?![\\p{L}\\p{N}°ø+/])`,
	"gu"
);

const SUPERSCRIPTS = "⁰¹²³⁴⁵⁶⁷⁸⁹";
const ACCIDENTAL_SIGNS: Record<string, string> = { b: "♭", "#": "♯" };

const signOf = (accidental: string) =>
	ACCIDENTAL_SIGNS[accidental] ?? accidental;

// A chord ("vi", "bVII", "V7", "I/V") in the given notation: "6m", "♭7",
// "5⁷", "1/5". A 7th or other extension right after the number is raised, as
// Nashville charts write it, so V7 can't be read as 57. Anything that isn't a
// roman numeral comes back unchanged.
export const formatChord = (
	roman: string,
	notation: ChordNotation = "nashville"
): string => {
	if (notation === "roman") return roman;
	const bracketed = roman.match(/^\((.+)\)$/);
	const match = (bracketed?.[1] ?? roman).match(CHORD);
	if (!match) return roman;
	const [, accidental, numeral, mark, extension, bass] = match;
	const isMinor = numeral === numeral.toLowerCase();
	const quality =
		mark === "°" || mark === "o" || mark === "dim"
			? "°"
			: mark === "ø" || mark === "+"
				? mark
				: isMinor || mark === "m"
					? "m"
					: "";
	const degree = NUMERALS.indexOf(numeral.toUpperCase()) + 1;
	const written =
		quality === ""
			? extension.replace(/^\d+/, (digits) =>
					[...digits].map((digit) => SUPERSCRIPTS[Number(digit)]).join("")
				)
			: extension;
	const over = bass ? `/${formatChord(bass.slice(1), notation)}` : "";
	const number = `${signOf(accidental)}${degree}${quality}${written}${over}`;
	return bracketed ? `(${number})` : number;
};

// A progression's or cluster's name, or a sentence, with its runs of numerals
// in the given notation and the rest as it was: "jazz ii-V-I" → "jazz 2m-5-1".
export const formatChordRuns = (
	text: string,
	notation: ChordNotation = "nashville"
): string =>
	notation === "roman"
		? text
		: text.replace(CHORD_RUN, (run) =>
				run
					.split(/( → |[ \-–—])/)
					.map((part) => formatChord(part, notation))
					.join("")
			);

const NUMBER_CHORD =
	/^([b#♭♯]?)([1-7])(°|o|ø|\+|dim|m(?!aj))?((?:maj)?(?:13|11|9|7|6)?(?:(?:sus|add)\d)?)$/;

// A chord typed as a number ("6m", "b7", "5⁷"), as the roman numeral it
// stands for, or null.
export const romanFromNumber = (text: string): string | null => {
	// superscripts to plain digits
	const match = text.normalize("NFKC").match(NUMBER_CHORD);
	if (!match) return null;
	const [, accidental, degree, mark = "", extension] = match;
	const numeral = NUMERALS[Number(degree) - 1];
	const quality = mark === "dim" ? "°" : mark === "m" ? "" : mark;
	const isLower = mark !== "" && mark !== "+";
	return `${accidental}${isLower ? numeral.toLowerCase() : numeral}${quality}${extension}`;
};
