// Loads every src/data/reviews/<songKey>.json at module load (Vite glob, so
// it works in vite dev, the static build, vitest and the vite-node tasks)
// and exposes what the rest of the data pipeline needs from them:
// - reviewChordCorrections(): edited chords, applied by
//   applyHandReviewedCorrections like hand-corrected-songs.ts entries.
// - matchOverrideFor(): a saved match layout, used by matchSongV2 in place of
//   automatic tiling — unless the song's chords changed since it was saved.
import type { HandCorrectedSong } from "./hand-corrected-songs.js";
import type { GroupedSong } from "./songBrowser.js";
import {
	fnv1aHex,
	songChordsFingerprint,
	type MatchLayout,
	type SongReview
} from "./songReview.js";

const reviewModules = import.meta.glob<SongReview>("./reviews/*.json", {
	eager: true,
	import: "default"
});

export const songReviewsByKey: ReadonlyMap<string, SongReview> = new Map(
	Object.values(reviewModules).map((review) => [review.songKey, review])
);

export const reviewChordCorrections = (
	reviews: Iterable<SongReview> = songReviewsByKey.values()
): HandCorrectedSong[] =>
	[...reviews].flatMap((review) =>
		review.chords.after
			? [{ id: review.songKey, correctedSongContents: review.chords.after }]
			: []
	);

// The saved layout if it still fits the song's current chords, else null.
export const usableMatchLayout = (
	review: SongReview | undefined,
	song: GroupedSong
): MatchLayout | null => {
	const layout = review?.matching.after;
	if (!layout) return null;
	if (layout.sections.length !== song.sections.length) return null;
	if (review.matching.chordsFingerprint !== songChordsFingerprint(song))
		return null;
	return layout;
};

export const matchOverrideFor = (song: GroupedSong): MatchLayout | null =>
	usableMatchLayout(songReviewsByKey.get(song.songKey), song);

// Changes whenever any saved match layout changes; part of the hexmap inputs
// hash and the browser coverage cache key. Empty when there are none, so
// adding this didn't change hashes computed before reviews existed.
export const matchOverridesFingerprint = (): string => {
	const layouts = [...songReviewsByKey.values()]
		.filter((review) => review.matching.after)
		.sort((a, b) => a.songKey.localeCompare(b.songKey))
		.map((review) => [
			review.songKey,
			review.matching.chordsFingerprint,
			review.matching.after
		]);
	return layouts.length === 0 ? "" : fnv1aHex(JSON.stringify(layouts));
};
