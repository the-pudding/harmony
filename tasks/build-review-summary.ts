// Writes src/data/review-summary.csv: one row per song in the corpus,
// reviewed or not, with where its chords and matching stand. The per-song
// files in src/data/reviews/ are the source of truth; this is the one file
// to open (or sort and filter) to see all songs at once.
// Run with `npm run reviews:summary` (part of `npm run rebuild`).
import fs from "fs";
import path from "path";
import { csvFormat } from "d3";
import type { SongInput } from "../src/chord-processing/types.js";
import { applyHandReviewedCorrections } from "../src/data/applyHandReviewedCorrections.js";
import { groupSongs } from "../src/data/songBrowser.js";
import { songReviewsByKey } from "../src/data/songReviews.js";
import { chordsEdited, matchingEdited } from "../src/data/songReview.js";
import { problematicSongs } from "../src/data/hand-reviewed-songs.js";

const ROOT = process.cwd();
const SONGS_PATH = path.join(ROOT, "static/data/songs.json");
const OUTPUT_PATH = path.join(ROOT, "src/data/review-summary.csv");

const inputs: SongInput[] = applyHandReviewedCorrections(
	JSON.parse(fs.readFileSync(SONGS_PATH, "utf8"))
);
const songs = groupSongs(inputs).sort(
	(a, b) =>
		(b.popularityScore ?? 0) - (a.popularityScore ?? 0) ||
		a.songKey.localeCompare(b.songKey)
);
const knownIssues = new Set(problematicSongs.map((song) => song.id));

const rows = songs.map((song) => {
	const review = songReviewsByKey.get(song.songKey);
	return {
		songKey: song.songKey,
		title: song.title,
		artists: song.artists.join("; "),
		popularityScore: song.popularityScore ?? "",
		knownIssue: knownIssues.has(song.songKey),
		approved: Boolean(review?.chords.approved && review?.matching.approved),
		needsRescrape: Boolean(review?.chords.needsRescrape),
		chordsApproved: Boolean(review?.chords.approved),
		chordsEdited: review ? chordsEdited(review) : false,
		chordsBy: review?.chords.approved?.by ?? "",
		chordsAt: review?.chords.approved?.at ?? "",
		matchingApproved: Boolean(review?.matching.approved),
		matchingEdited: review ? matchingEdited(review) : false,
		matchingBy: review?.matching.approved?.by ?? "",
		matchingAt: review?.matching.approved?.at ?? "",
		notes: review?.notes ?? ""
	};
});

const missing = [...songReviewsByKey.keys()].filter(
	(key) => !songs.some((song) => song.songKey === key)
);
if (missing.length > 0)
	console.warn(`Reviews for songs not in songs.json: ${missing.join(", ")}`);

fs.writeFileSync(OUTPUT_PATH, csvFormat(rows) + "\n");
const count = (pick: (row: (typeof rows)[number]) => boolean) =>
	rows.filter(pick).length;
console.log(
	`Wrote ${path.relative(ROOT, OUTPUT_PATH)}: ${rows.length} songs, ` +
		`${count((r) => r.chordsApproved)} chords approved, ` +
		`${count((r) => r.matchingApproved)} matching approved, ` +
		`${count((r) => r.approved)} approved on both, ` +
		`${count((r) => r.needsRescrape)} need a rescrape`
);
