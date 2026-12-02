// One review record per song, stored as src/data/reviews/<songKey>.json and
// written by the /demo/review tool. The per-song files are the source of
// truth for review state; review-summary.csv is generated from them.
//
// Positions in a MatchSpan are chord indices in a GroupedSong section
// (sections in groupSongs order, repeated chords NOT collapsed) — the same
// space as TileSpan.highlightPositions.
import type { CorrectedSongContents } from "./hand-corrected-songs.js";
import type { GroupedSong } from "./songBrowser.js";

export const REVIEWERS = ["Michelle", "David"] as const;
export type Reviewer = (typeof REVIEWERS)[number];

export type MatchSpan = {
	start: number;
	length: number;
	unit: string[];
	repeatCount: number;
	coreName?: string;
};

export type MatchLayout = { sections: { spans: MatchSpan[] }[] };

export type ReviewStamp = { by: Reviewer; at: string };

export type ReviewHistoryEntry = { at: string; by: string; action: string };

export type SongReview = {
	songKey: string;
	chords: {
		approved?: ReviewStamp;
		// Set when the chords are too missing or wrong to fix by hand and the
		// song needs scraping again. Independent of approval.
		needsRescrape?: ReviewStamp;
		before: CorrectedSongContents;
		after?: CorrectedSongContents;
	};
	matching: {
		approved?: ReviewStamp;
		chordsFingerprint?: string;
		before?: MatchLayout;
		after?: MatchLayout;
	};
	notes: string;
	history: ReviewHistoryEntry[];
};

export const REVIEW_SONG_KEY_PATTERN = /^[a-z0-9-]+(__[a-z0-9-]+)+$/;

// FNV-1a, hex. Synchronous so it can run in the matcher on every song.
export const fnv1aHex = (input: string): string => {
	let hash = 0x811c9dc5;
	for (let i = 0; i < input.length; i++) {
		hash ^= input.charCodeAt(i);
		hash = Math.imul(hash, 0x01000193) >>> 0;
	}
	return hash.toString(16).padStart(8, "0");
};

// What a match layout was made against: each section's label, scale and
// chords, in grouped order. When this changes, a saved layout no longer
// lines up with the chords and is ignored.
export const songChordsFingerprint = (song: GroupedSong): string =>
	fnv1aHex(
		song.sections
			.map(
				(section) =>
					`${section.label ?? ""}|${section.scale}|${section.romanTokens.join(" ")}`
			)
			.join("\n")
	);

const spanKey = (span: MatchSpan): string =>
	`${span.start}:${span.length}:${span.unit.join("-")}:${span.repeatCount}:${span.coreName ?? ""}`;

export const matchLayoutsEqual = (
	a: MatchLayout | undefined,
	b: MatchLayout | undefined
): boolean => {
	if (!a || !b) return a === b;
	if (a.sections.length !== b.sections.length) return false;
	return a.sections.every((section, index) => {
		const other = b.sections[index];
		const left = [...section.spans].map(spanKey).sort();
		const right = [...other.spans].map(spanKey).sort();
		return left.length === right.length && left.every((k, i) => k === right[i]);
	});
};

// Field by field, not by JSON: review files are written with sorted keys,
// so the same contents can come back in a different key order.
const contentsKey = (contents: CorrectedSongContents | undefined): string =>
	contents
		? JSON.stringify(
				contents.sections.map((s) => [s.name, s.key, s.scale, s.romanTokens])
			)
		: "null";

export const chordContentsEqual = (
	a: CorrectedSongContents | undefined,
	b: CorrectedSongContents | undefined
): boolean => contentsKey(a) === contentsKey(b);

export const chordsEdited = (review: SongReview): boolean =>
	review.chords.after !== undefined &&
	!chordContentsEqual(review.chords.before, review.chords.after);

export const matchingEdited = (review: SongReview): boolean =>
	review.matching.after !== undefined &&
	!matchLayoutsEqual(review.matching.before, review.matching.after);

export const emptySongReview = (
	songKey: string,
	chordsBefore: CorrectedSongContents
): SongReview => ({
	songKey,
	chords: { before: chordsBefore },
	matching: {},
	notes: "",
	history: []
});
