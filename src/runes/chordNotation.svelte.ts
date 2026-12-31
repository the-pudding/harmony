// The reader's choice of how chords are written: roman numerals, or the
// Nashville Number System's numbers. Kept in the URL as ?notation=nashville
// (nothing for the default), so a link opens the way it was shared.
import { replaceState } from "$app/navigation";
import {
	formatChord,
	formatChordRuns,
	type ChordNotation
} from "../chord-processing/chordNotation.js";

const KEY = "notation";
const NASHVILLE: ChordNotation = "nashville";

// Read as the module loads, before anything is drawn, so no numeral shows
// first. The prerendered page is always in roman numerals; it has none in it.
const readParam = (): ChordNotation =>
	typeof window !== "undefined" &&
	new URL(window.location.href).searchParams.get(KEY) === NASHVILLE
		? NASHVILLE
		: "roman";

let current = $state<ChordNotation>(readParam());

export const chordNotation = {
	get current() {
		return current;
	},
	get nashville() {
		return current === NASHVILLE;
	},
	set nashville(on: boolean) {
		current = on ? NASHVILLE : "roman";
		const url = new URL(window.location.href);
		if (on) url.searchParams.set(KEY, NASHVILLE);
		else url.searchParams.delete(KEY);
		replaceState(url, {});
	}
};

// A chord, and a progression's or cluster's name, as the reader chose to see
// them. For display only: lookups and matching take the roman form.
export const shownChord = (roman: string): string =>
	formatChord(roman, current);
export const shownName = (name: string): string =>
	formatChordRuns(name, current);
