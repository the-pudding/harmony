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
			{ popularityScore: meta.popularityScore, inTop10: meta.inTop10 }
		);
		return groupSongs(inputs)[0] ?? null;
	} catch {
		return null;
	}
};

export const collapseAdjacent = (tokens: string[]): string[] =>
	tokens.filter((token, index) => index === 0 || token !== tokens[index - 1]);

// The shortest unit the chords repeat (repeated chords merged first, as the
// matcher does), and how many whole times it repeats.
export const detectUnit = (
	tokens: string[]
): { unit: string[]; repeatCount: number } => {
	const collapsed = collapseAdjacent(tokens);
	if (collapsed.length === 0) return { unit: [], repeatCount: 0 };
	for (let period = 1; period <= collapsed.length; period++) {
		const repeats = collapsed.every(
			(token, index) => token === collapsed[index % period]
		);
		if (repeats)
			return {
				unit: collapsed.slice(0, period),
				repeatCount: Math.max(1, Math.floor(collapsed.length / period))
			};
	}
	return { unit: collapsed, repeatCount: 1 };
};

export const repeatCountFor = (tokens: string[], unit: string[]): number =>
	unit.length === 0
		? 1
		: Math.max(1, Math.floor(collapseAdjacent(tokens).length / unit.length));

const bareNumeral = (token: string): string => {
	const parsed = parseRomanToken(token);
	if (!parsed) return token;
	return `${parsed.flat ? "b" : parsed.sharp ? "#" : ""}${parsed.degree}${parsed.quality}`;
};

// Whether the chords under a box are its unit repeated (a trailing partial
// repeat is fine). Extensions are ignored: a "V7" fits a unit's "V".
export const unitFits = (tokens: string[], unit: string[]): boolean => {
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
