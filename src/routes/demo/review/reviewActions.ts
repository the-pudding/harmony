// Every change the review tool makes to a song's review record, as pure
// functions (the API route reads the file, applies one, writes it back).
import type { CorrectedSongContents } from "../../../data/hand-corrected-songs.js";
import {
	chordContentsEqual,
	emptySongReview,
	matchLayoutsEqual,
	REVIEWERS,
	type MatchLayout,
	type Reviewer,
	type SongReview
} from "../../../data/songReview.js";

export type ReviewTarget = "chords" | "matching";

// Sent with every action so a song's first action can create its record
// with the right "before".
type ActionBase = {
	songKey: string;
	by: Reviewer;
	chordsBefore: CorrectedSongContents;
};

// What the matching was made against: the song's current chords'
// fingerprint, and the automatic layout for them (frozen as "before" on the
// first matching save).
type MatchingContext = {
	layout: MatchLayout;
	autoLayout: MatchLayout;
	chordsFingerprint: string;
};

export type ReviewAction = ActionBase &
	(
		| {
				action: "saveChords";
				after: CorrectedSongContents;
				chordsFingerprint: string;
		  }
		| ({ action: "saveMatching" } & MatchingContext)
		| { action: "approve"; target: "chords" }
		| ({ action: "approve"; target: "matching" } & MatchingContext)
		| { action: "unapprove"; target: ReviewTarget }
		| { action: "saveNotes"; notes: string }
		| { action: "flagRescrape"; on: boolean }
	);

const log = (
	review: SongReview,
	by: string,
	at: string,
	action: string
): SongReview => ({
	...review,
	history: [...review.history, { at, by, action }]
});

const currentChords = (review: SongReview): CorrectedSongContents =>
	review.chords.after ?? review.chords.before;

// "before" is the automatic layout for the chords the saved layout was made
// against: kept while those chords stay the same, re-frozen when they change.
const withPinnedLayout = (
	review: SongReview,
	{ layout, autoLayout, chordsFingerprint }: MatchingContext
): SongReview => ({
	...review,
	matching: {
		...review.matching,
		before:
			review.matching.before &&
			review.matching.chordsFingerprint === chordsFingerprint
				? review.matching.before
				: autoLayout,
		after: layout,
		chordsFingerprint
	}
});

export const applyReviewAction = (
	existing: SongReview | null,
	request: ReviewAction,
	at: string
): SongReview => {
	const review =
		existing ?? emptySongReview(request.songKey, request.chordsBefore);
	const { by } = request;

	switch (request.action) {
		case "saveChords": {
			if (chordContentsEqual(request.after, currentChords(review)))
				return review;
			const after = chordContentsEqual(request.after, review.chords.before)
				? undefined
				: request.after;
			let next: SongReview = log(
				{ ...review, chords: { ...review.chords, after } },
				by,
				at,
				after ? "chords edited" : "chords reset to original"
			);
			if (next.chords.approved) {
				next = log(
					{ ...next, chords: { ...next.chords, approved: undefined } },
					by,
					at,
					"chords approval cleared: chords changed"
				);
			}
			if (
				next.matching.after &&
				next.matching.chordsFingerprint !== request.chordsFingerprint
			) {
				next = log(
					{ ...next, matching: { ...next.matching, approved: undefined } },
					by,
					at,
					next.matching.approved
						? "matching approval cleared: chords changed"
						: "saved matching no longer fits the chords"
				);
			}
			return next;
		}
		case "saveMatching": {
			const changed =
				!matchLayoutsEqual(request.layout, review.matching.after) ||
				review.matching.chordsFingerprint !== request.chordsFingerprint;
			if (!changed) return review;
			let next = log(
				withPinnedLayout(review, request),
				by,
				at,
				"matching edited"
			);
			if (next.matching.approved) {
				next = log(
					{ ...next, matching: { ...next.matching, approved: undefined } },
					by,
					at,
					"matching approval cleared: matching changed"
				);
			}
			return next;
		}
		case "approve": {
			const stamp = { by, at };
			if (request.target === "chords")
				return log(
					{ ...review, chords: { ...review.chords, approved: stamp } },
					by,
					at,
					"chords approved"
				);
			const pinned = withPinnedLayout(review, request);
			return log(
				{ ...pinned, matching: { ...pinned.matching, approved: stamp } },
				by,
				at,
				"matching approved"
			);
		}
		case "unapprove": {
			const target = request.target;
			return log(
				{ ...review, [target]: { ...review[target], approved: undefined } },
				by,
				at,
				`${target} approval removed`
			);
		}
		case "flagRescrape": {
			if (Boolean(review.chords.needsRescrape) === request.on) return review;
			return log(
				{
					...review,
					chords: {
						...review.chords,
						needsRescrape: request.on ? { by, at } : undefined
					}
				},
				by,
				at,
				request.on ? "flagged for rescrape" : "rescrape flag removed"
			);
		}
		case "saveNotes": {
			if (request.notes === review.notes) return review;
			return log({ ...review, notes: request.notes }, by, at, "notes edited");
		}
	}
};

// Deep-sorted keys, so files diff cleanly whatever order fields were set in.
const sortKeys = (value: unknown): unknown => {
	if (Array.isArray(value)) return value.map(sortKeys);
	if (value && typeof value === "object")
		return Object.fromEntries(
			Object.entries(value as Record<string, unknown>)
				.filter(([, v]) => v !== undefined)
				.sort(([a], [b]) => a.localeCompare(b))
				.map(([k, v]) => [k, sortKeys(v)])
		);
	return value;
};

export const serializeSongReview = (review: SongReview): string =>
	JSON.stringify(sortKeys(review), null, "\t") + "\n";

const isObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const isStringArray = (value: unknown): value is string[] =>
	Array.isArray(value) && value.every((v) => typeof v === "string");

const isChordContents = (value: unknown): value is CorrectedSongContents =>
	isObject(value) &&
	Array.isArray(value.sections) &&
	value.sections.every(
		(section) =>
			isObject(section) &&
			typeof section.name === "string" &&
			typeof section.key === "string" &&
			typeof section.scale === "string" &&
			isStringArray(section.romanTokens)
	);

const isLayout = (value: unknown): value is MatchLayout =>
	isObject(value) &&
	Array.isArray(value.sections) &&
	value.sections.every(
		(section) =>
			isObject(section) &&
			Array.isArray(section.spans) &&
			section.spans.every(
				(span) =>
					isObject(span) &&
					Number.isInteger(span.start) &&
					Number.isInteger(span.length) &&
					Number.isInteger(span.repeatCount) &&
					isStringArray(span.unit) &&
					(span.coreName === undefined || typeof span.coreName === "string")
			)
	);

// Shape check for a request body; returns an error message or null.
export const reviewActionError = (body: unknown): string | null => {
	if (!isObject(body)) return "Body must be an object";
	if (typeof body.songKey !== "string") return "Missing songKey";
	if (!REVIEWERS.includes(body.by as Reviewer)) return "Unknown reviewer";
	if (!isChordContents(body.chordsBefore)) return "Bad chordsBefore";
	const needsMatching =
		body.action === "saveMatching" ||
		(body.action === "approve" && body.target === "matching");
	if (
		needsMatching &&
		!(
			isLayout(body.layout) &&
			isLayout(body.autoLayout) &&
			typeof body.chordsFingerprint === "string"
		)
	)
		return "Bad matching layout";
	switch (body.action) {
		case "saveChords":
			return isChordContents(body.after) &&
				typeof body.chordsFingerprint === "string"
				? null
				: "Bad chords";
		case "saveMatching":
			return null;
		case "approve":
		case "unapprove":
			return body.target === "chords" || body.target === "matching"
				? null
				: "Bad target";
		case "flagRescrape":
			return typeof body.on === "boolean" ? null : "Bad rescrape flag";
		case "saveNotes":
			return typeof body.notes === "string" ? null : "Bad notes";
		default:
			return "Unknown action";
	}
};
