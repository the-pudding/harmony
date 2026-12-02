import { describe, expect, it } from "vitest";
import {
	applyReviewAction,
	reviewActionError,
	serializeSongReview
} from "./reviewActions.js";
import type { MatchLayout, SongReview } from "../../../data/songReview.js";
import type { CorrectedSongContents } from "../../../data/hand-corrected-songs.js";

const before: CorrectedSongContents = {
	sections: [
		{
			name: "Chorus",
			key: "G",
			scale: "major",
			romanTokens: ["I", "V", "IV", "V"]
		}
	]
};
const edited: CorrectedSongContents = {
	sections: [
		{ name: "Chorus", key: "G", scale: "major", romanTokens: ["IV", "vi", "V"] }
	]
};
const autoLayout: MatchLayout = { sections: [{ spans: [] }] };
const layout: MatchLayout = {
	sections: [
		{
			spans: [{ start: 0, length: 3, unit: ["IV", "vi", "V"], repeatCount: 1 }]
		}
	]
};
const base = { songKey: "a__b", by: "Michelle" as const, chordsBefore: before };
const at = "2026-12-02T00:00:00.000Z";

const run = (
	review: SongReview | null,
	...actions: Parameters<typeof applyReviewAction>[1][]
) =>
	actions.reduce<SongReview | null>(
		(r, action) => applyReviewAction(r, action, at),
		review
	)!;

describe("applyReviewAction", () => {
	it("records before and after on the first chord edit", () => {
		const review = run(null, {
			...base,
			action: "saveChords",
			after: edited,
			chordsFingerprint: "f2"
		});
		expect(review.chords.before).toEqual(before);
		expect(review.chords.after).toEqual(edited);
		expect(review.history.map((h) => h.action)).toEqual(["chords edited"]);
	});

	it("drops `after` when chords are set back to the original", () => {
		const review = run(
			null,
			{ ...base, action: "saveChords", after: edited, chordsFingerprint: "f2" },
			{ ...base, action: "saveChords", after: before, chordsFingerprint: "f1" }
		);
		expect(review.chords.after).toBeUndefined();
	});

	it("approving matching pins the layout and freezes the automatic one as before", () => {
		const review = run(null, {
			...base,
			action: "approve",
			target: "matching",
			layout,
			autoLayout,
			chordsFingerprint: "f1"
		});
		expect(review.matching).toMatchObject({
			approved: { by: "Michelle", at },
			after: layout,
			before: autoLayout,
			chordsFingerprint: "f1"
		});
	});

	it("clears both approvals when the chords change", () => {
		const review = run(
			null,
			{ ...base, action: "approve", target: "chords" },
			{
				...base,
				action: "approve",
				target: "matching",
				layout,
				autoLayout,
				chordsFingerprint: "f1"
			},
			{ ...base, action: "saveChords", after: edited, chordsFingerprint: "f2" }
		);
		expect(review.chords.approved).toBeUndefined();
		expect(review.matching.approved).toBeUndefined();
		expect(review.history.map((h) => h.action)).toContain(
			"matching approval cleared: chords changed"
		);
	});

	it("re-freezes the matching before when the layout is re-saved on new chords", () => {
		const newAuto: MatchLayout = {
			sections: [
				{
					spans: [
						{ start: 0, length: 3, unit: ["IV", "vi", "V"], repeatCount: 1 }
					]
				}
			]
		};
		const review = run(
			null,
			{
				...base,
				action: "saveMatching",
				layout,
				autoLayout,
				chordsFingerprint: "f1"
			},
			{
				...base,
				action: "saveMatching",
				layout,
				autoLayout: newAuto,
				chordsFingerprint: "f2"
			}
		);
		expect(review.matching.before).toEqual(newAuto);
	});

	it("clears a matching approval when the matching is edited", () => {
		const review = run(
			null,
			{
				...base,
				action: "approve",
				target: "matching",
				layout: autoLayout,
				autoLayout,
				chordsFingerprint: "f1"
			},
			{
				...base,
				action: "saveMatching",
				layout,
				autoLayout,
				chordsFingerprint: "f1"
			}
		);
		expect(review.matching.approved).toBeUndefined();
		expect(review.matching.after).toEqual(layout);
	});

	it("returns the same record when nothing changed", () => {
		const review = run(null, { ...base, action: "saveNotes", notes: "hi" });
		expect(
			applyReviewAction(
				review,
				{ ...base, action: "saveNotes", notes: "hi" },
				at
			)
		).toBe(review);
	});
});

describe("reviewActionError", () => {
	it("rejects unknown reviewers and bad shapes", () => {
		expect(
			reviewActionError({
				...base,
				by: "Mallory",
				action: "saveNotes",
				notes: ""
			})
		).toBe("Unknown reviewer");
		expect(
			reviewActionError({
				...base,
				action: "saveMatching",
				layout: { sections: [{}] }
			})
		).toBe("Bad matching layout");
		expect(
			reviewActionError({ ...base, action: "saveNotes", notes: "ok" })
		).toBeNull();
	});
});

describe("serializeSongReview", () => {
	it("writes sorted keys and leaves out undefined fields", () => {
		const review = run(null, { ...base, action: "saveNotes", notes: "x" });
		const text = serializeSongReview(review);
		expect(text.endsWith("\n")).toBe(true);
		const keys = Object.keys(JSON.parse(text));
		expect(keys).toEqual([...keys].sort());
		expect(text).not.toContain("approved");
	});
});

describe("flagRescrape", () => {
	it("records who flagged it, independent of approval, and can be cleared", () => {
		const flagged = run(null, { ...base, action: "flagRescrape", on: true });
		expect(flagged.chords.needsRescrape).toEqual({ by: "Michelle", at });
		expect(flagged.chords.approved).toBeUndefined();
		const cleared = run(flagged, {
			...base,
			action: "flagRescrape",
			on: false
		});
		expect(cleared.chords.needsRescrape).toBeUndefined();
		expect(cleared.history.map((h) => h.action)).toEqual([
			"flagged for rescrape",
			"rescrape flag removed"
		]);
	});
});
