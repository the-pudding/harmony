import fs from "fs";
import path from "path";
import { error, json } from "@sveltejs/kit";
import type { RequestHandler } from "./$types.js";
import {
	chordsEdited,
	matchingEdited,
	REVIEW_SONG_KEY_PATTERN,
	type SongReview
} from "../../../../data/songReview.js";
import {
	applyReviewAction,
	reviewActionError,
	serializeSongReview,
	type ReviewAction
} from "../reviewActions.js";

// Dev only: reads and writes src/data/reviews/<songKey>.json with node:fs,
// which needs the Node process behind `npm run dev`. See ../+page.ts.
// Files are read fresh on every request (not through the Vite glob in
// songReviews.ts), so the tool always sees what's on disk.
export const prerender = false;

const REVIEWS_DIR = path.join(process.cwd(), "src/data/reviews");

export type ReviewSummaryEntry = {
	songKey: string;
	chordsApproved?: SongReview["chords"]["approved"];
	matchingApproved?: SongReview["matching"]["approved"];
	chordsEdited: boolean;
	matchingEdited: boolean;
	hasNotes: boolean;
	needsRescrape: boolean;
};

const reviewPath = (songKey: string): string => {
	if (!REVIEW_SONG_KEY_PATTERN.test(songKey)) error(400, "Bad song key");
	return path.join(REVIEWS_DIR, `${songKey}.json`);
};

const readReview = (songKey: string): SongReview | null => {
	const filePath = reviewPath(songKey);
	return fs.existsSync(filePath)
		? JSON.parse(fs.readFileSync(filePath, "utf-8"))
		: null;
};

const readAllReviews = (): SongReview[] =>
	fs.existsSync(REVIEWS_DIR)
		? fs
				.readdirSync(REVIEWS_DIR)
				.filter((name) => name.endsWith(".json"))
				.map((name) =>
					JSON.parse(fs.readFileSync(path.join(REVIEWS_DIR, name), "utf-8"))
				)
		: [];

const summarize = (review: SongReview): ReviewSummaryEntry => ({
	songKey: review.songKey,
	chordsApproved: review.chords.approved,
	matchingApproved: review.matching.approved,
	chordsEdited: chordsEdited(review),
	matchingEdited: matchingEdited(review),
	hasNotes: review.notes.trim().length > 0,
	needsRescrape: Boolean(review.chords.needsRescrape)
});

// ?song=<key> → that song's review (or null); ?all → every review in full;
// otherwise → a summary of every review.
export const GET: RequestHandler = async ({ url }) => {
	const songKey = url.searchParams.get("song");
	if (songKey !== null) return json(readReview(songKey));
	const reviews = readAllReviews();
	if (url.searchParams.has("all")) return json(reviews);
	return json(reviews.map(summarize));
};

export const POST: RequestHandler = async ({ request }) => {
	const body: unknown = await request.json();
	const problem = reviewActionError(body);
	if (problem) error(400, problem);
	const action = body as ReviewAction;
	const filePath = reviewPath(action.songKey);
	const existing = readReview(action.songKey);
	const next = applyReviewAction(existing, action, new Date().toISOString());
	if (next !== existing) {
		fs.mkdirSync(REVIEWS_DIR, { recursive: true });
		fs.writeFileSync(filePath, serializeSongReview(next));
	}
	return json({ review: next, summary: summarize(next) });
};
