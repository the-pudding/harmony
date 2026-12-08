// Song-shape conversions and match-box helpers for the review page.
import {
	correctedSongContentsToSongInputs,
	applyHandCorrectionsOnly
} from "../../../data/applyHandReviewedCorrections.js";
import type { CorrectedSongContents } from "../../../data/hand-corrected-songs.js";
import { groupSongs, type GroupedSong } from "../../../data/songBrowser.js";
import type { SongInput } from "../../../chord-processing/types.js";
import { parseRomanToken } from "../../../chord-processing/romanNumerals.js";
import {
	parseSongTitleAndSectionLabel,
	resolveSongKey
} from "../../../chord-processing/songIdentity.js";
import type { MatchSpan } from "../../../data/songReview.js";

export type SongMeta = {
	songKey: string;
	baseTitle: string;
	artists: string[];
	year?: number;
	popularityScore?: number;
	inTop10?: boolean;
};

// Index songs.json rows by song, once.
export const indexInputsBySong = (
	inputs: readonly SongInput[]
): Map<string, SongInput[]> => {
	const bySong = new Map<string, SongInput[]>();
	for (const input of inputs) {
		const key = resolveSongKey(input);
		const rows = bySong.get(key);
		if (rows) rows.push(input);
		else bySong.set(key, [input]);
	}
	return bySong;
};

// A song as the data has it before any review edit: songs.json plus the
// hand-written corrections.
export const baselineSong = (
	rawRows: SongInput[]
): { song: GroupedSong; meta: SongMeta } | null => {
	const [song] = groupSongs(applyHandCorrectionsOnly(rawRows));
	if (!song) return null;
	const first = rawRows[0];
	return {
		song,
		meta: {
			songKey: song.songKey,
			baseTitle: parseSongTitleAndSectionLabel(first.title).baseTitle,
			artists: first.artists,
			year: first.year,
			popularityScore: song.popularityScore,
			inTop10: song.inTop10
		}
	};
};

const tonicFromKeyLabel = (keyLabel: string | null): string =>
	keyLabel?.split(" ")[0] ?? "C";

// Editable chord contents for a song, sections in the song's own order.
export const contentsFromSong = (song: GroupedSong): CorrectedSongContents => ({
	sections: song.sections.map((section, index) => ({
		name: section.label ?? `Section ${index + 1}`,
		key: tonicFromKeyLabel(section.keyLabel),
		scale: section.scale,
		romanTokens: [...section.romanTokens]
	}))
});

// The song a set of chord contents makes, built exactly as the data
// pipeline builds a corrected song (so fingerprints and section order match).
export const songFromContents = (
	meta: SongMeta,
	contents: CorrectedSongContents
): GroupedSong | null => {
	try {
		const inputs = correctedSongContentsToSongInputs(
			meta.songKey,
			meta.baseTitle,
			meta.artists,
			meta.year,
			contents,
			{ popularityScore: meta.popularityScore, inTop10: meta.inTop10 },
			{ withBass: true }
		);
		return groupSongs(inputs)[0] ?? null;
	} catch {
		return null;
	}
};

export const collapseAdjacent = (tokens: string[]): string[] =>
	tokens.filter((token, index) => index === 0 || token !== tokens[index - 1]);

// Exactly what's in a box: the shortest run of chords that, played through
// a whole number of times (at least twice), is every chord in it — taken
// literally, with no merging of repeated chords and no partial passes. The
// whole run, once, when there isn't one. "i v iv i i v iv i" is i-v-iv-i ×2.
export const detectUnit = (
	tokens: string[]
): { unit: string[]; repeatCount: number } => {
	if (tokens.length === 0) return { unit: [], repeatCount: 0 };
	for (let period = 1; period * 2 <= tokens.length; period++) {
		if (tokens.length % period !== 0) continue;
		if (tokens.every((token, index) => token === tokens[index % period]))
			return {
				unit: tokens.slice(0, period),
				repeatCount: tokens.length / period
			};
	}
	return { unit: [...tokens], repeatCount: 1 };
};

const bareNumeral = (token: string): string => {
	const parsed = parseRomanToken(token);
	if (!parsed) return token;
	return `${parsed.flat ? "b" : parsed.sharp ? "#" : ""}${parsed.degree}${parsed.quality}`;
};

// Whether the chords under a box are its unit repeated (a trailing partial
// repeat is fine). Extensions are ignored: a "V7" fits a unit's "V".
export const unitFits = (tokens: string[], unit: string[]): boolean => {
	if (
		unit.length > 0 &&
		tokens.length % unit.length === 0 &&
		tokens.every((token, i) => token === unit[i % unit.length])
	)
		return true;
	const collapsed = collapseAdjacent(tokens).map(bareNumeral);
	const unitBare = unit.map(bareNumeral);
	if (unitBare.length === 0 || collapsed.length === 0) return false;
	return collapsed.every(
		(token, index) => token === unitBare[index % unitBare.length]
	);
};

export const tokensUnderSpan = (
	romanTokens: string[],
	span: Pick<MatchSpan, "start" | "length">
): string[] => romanTokens.slice(span.start, span.start + span.length);
