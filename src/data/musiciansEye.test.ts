import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
	commentOn,
	commentsForSaving,
	layoutAdjustments,
	layoutsMatch,
	leavesChordsUnboxed,
	splitRepeatedSpans,
	withComment
} from "./musiciansEye.js";
import { eyeLabels } from "./musiciansEyeLabels.js";
import {
	evaluateEyeLabels,
	eyeReportMarkdown,
	labelledSongs
} from "./musiciansEyeEval.js";
import type { EyeLabel } from "./musiciansEye.js";
import type { GroupedSong } from "./songBrowser.js";
import {
	songChordsFingerprint,
	type MatchLayout,
	type MatchSpan
} from "./songReview.js";

const span = (start: number, length: number): MatchSpan => ({
	start,
	length,
	unit: [],
	repeatCount: 1
});
const layout = (...sections: MatchSpan[][]): MatchLayout => ({
	sections: sections.map((spans) => ({ spans }))
});

describe("layoutAdjustments", () => {
	it("finds none between layouts with the same boxes", () => {
		const a = layout([span(0, 4), span(4, 4)], []);
		const b = layout([span(4, 4), span(0, 4)], []);
		expect(layoutAdjustments(a, b)).toEqual([]);
		expect(layoutsMatch(a, b)).toBe(true);
	});

	it("treats a moved boundary as one adjustment", () => {
		const was = layout([span(0, 4), span(4, 4), span(8, 4)]);
		const now = layout([span(0, 3), span(3, 5), span(8, 4)]);
		expect(layoutAdjustments(was, now)).toEqual([
			{
				section: 0,
				start: 0,
				length: 8,
				was: [span(0, 4), span(4, 4)],
				now: [span(0, 3), span(3, 5)]
			}
		]);
	});

	it("keeps separate changes apart, and reports added and removed boxes", () => {
		const was = layout([span(0, 4), span(10, 2)], []);
		const now = layout([span(0, 4)], [span(1, 3)]);
		expect(layoutAdjustments(was, now)).toEqual([
			{ section: 0, start: 10, length: 2, was: [span(10, 2)], now: [] },
			{ section: 1, start: 1, length: 3, was: [], now: [span(1, 3)] }
		]);
	});
});

describe("comments", () => {
	const was = layout([span(0, 4), span(4, 4)]);
	const [adjustment] = layoutAdjustments(was, layout([span(0, 8)]));

	it("follow the adjustment they overlap", () => {
		const comments = withComment([], adjustment, { text: "one long loop" });
		const [narrower] = layoutAdjustments(was, layout([span(0, 6)]));
		expect(commentOn(comments, narrower)?.text).toBe("one long loop");
		expect(commentsForSaving(comments, [narrower])).toEqual([
			{ section: 0, start: 0, length: 8, text: "one long loop" }
		]);
	});

	it("are dropped when their adjustment is undone or they're blank", () => {
		expect(
			commentsForSaving(withComment([], adjustment, { text: "gone" }), [])
		).toEqual([]);
		expect(
			commentsForSaving(withComment([], adjustment, { text: "  " }), [
				adjustment
			])
		).toEqual([]);
	});
});

describe("correction kinds", () => {
	const was = layout([span(0, 4), span(4, 4)]);
	const [adjustment] = layoutAdjustments(was, layout([span(0, 8)]));

	it("are saved with or without a comment, and can be cleared", () => {
		const kind = withComment([], adjustment, { kind: "needs-playing" });
		expect(commentsForSaving(kind, [adjustment])).toEqual([
			{ section: 0, start: 0, length: 8, text: "", kind: "needs-playing" }
		]);
		const both = withComment(kind, adjustment, { text: "pickup bar" });
		expect(commentOn(both, adjustment)).toMatchObject({
			text: "pickup bar",
			kind: "needs-playing"
		});
		const cleared = withComment(kind, adjustment, { kind: undefined });
		expect(commentsForSaving(cleared, [adjustment])).toEqual([]);
	});
});

describe("correction details", () => {
	const was = layout([span(0, 4), span(4, 4)]);
	const [adjustment] = layoutAdjustments(was, layout([span(0, 8)]));

	it("are saved alongside the kind, and cleared one at a time", () => {
		const ticked = withComment(
			withComment([], adjustment, { cues: ["cadence", "repeats"] }),
			adjustment,
			{ autoAcceptable: true, variationOf: " I-V-vi-IV " }
		);
		expect(commentsForSaving(ticked, [adjustment])).toEqual([
			{
				section: 0,
				start: 0,
				length: 8,
				text: "",
				autoAcceptable: true,
				cues: ["repeats", "cadence"],
				variationOf: "I-V-vi-IV"
			}
		]);
		const cleared = withComment(
			withComment(ticked, adjustment, { cues: [], variationOf: "" }),
			adjustment,
			{ autoAcceptable: false }
		);
		expect(commentsForSaving(cleared, [adjustment])).toEqual([]);
	});

	it("know when the musician left a chord unboxed", () => {
		const [gap] = layoutAdjustments(was, layout([span(0, 4), span(5, 3)]));
		expect(leavesChordsUnboxed(gap)).toBe(true);
		expect(leavesChordsUnboxed(adjustment)).toBe(false);
	});
});

describe("evaluateEyeLabels", () => {
	const song = {
		songKey: "a__b",
		title: "B",
		artists: ["A"],
		sections: [
			{
				label: "Verse",
				scale: "major",
				romanTokens: ["I", "V", "vi", "IV", "I", "V", "vi", "IV"]
			}
		]
	} as unknown as GroupedSong;
	const songs = new Map([[song.songKey, song]]);
	const matcher = layout([span(0, 4), span(4, 4)]);
	const label = (changes: Partial<EyeLabel>): EyeLabel => ({
		songKey: song.songKey,
		verdict: "corrected",
		chordsFingerprint: songChordsFingerprint(song),
		auto: matcher,
		expected: layout([span(0, 8)]),
		note: "one eight-chord loop",
		comments: [
			{
				section: 0,
				start: 0,
				length: 8,
				text: "hear it as one",
				kind: "generalizable"
			}
		],
		source: "random",
		by: "David",
		at: "2026-12-13T00:00:00Z",
		...changes
	});

	it("passes when the matcher boxes the song as labelled", () => {
		const [result] = evaluateEyeLabels(
			[label({})],
			songs,
			() => label({}).expected
		);
		expect(result.status).toBe("pass");
	});

	it("fails, with what still differs, when it doesn't", () => {
		const results = evaluateEyeLabels([label({})], songs, () => matcher);
		expect(results[0].status).toBe("fail");
		expect(results[0].sharedBoxes).toBe(0);
		expect(results[0].remaining).toHaveLength(1);
		const report = eyeReportMarkdown(results, [song.songKey]);
		expect(report).toContain("## Regressions (1)");
		expect(report).toContain("Comment: hear it as one");
		expect(report).toContain("Kind: Suggests generalizable fix");
	});

	it("counts a failure as acceptable when the reviewer said so", () => {
		const acceptable = label({
			comments: [
				{ section: 0, start: 0, length: 8, text: "", autoAcceptable: true }
			]
		});
		const [stillSame] = evaluateEyeLabels([acceptable], songs, () => matcher);
		expect(stillSame).toMatchObject({ status: "fail", acceptable: true });
		// boxed some other way since: no longer what the reviewer accepted
		const [moved] = evaluateEyeLabels([acceptable], songs, () =>
			layout([span(0, 3), span(3, 5)])
		);
		expect(moved.acceptable).toBe(false);
		expect(
			evaluateEyeLabels([label({})], songs, () => matcher)[0].acceptable
		).toBe(false);
	});

	it("sets aside labels whose chords changed, and skips", () => {
		const results = evaluateEyeLabels(
			[label({ chordsFingerprint: "old" }), label({ verdict: "skip" })],
			songs,
			() => matcher
		);
		expect(results.map((result) => result.status)).toEqual(["stale"]);
	});
});

// The ratchet: every song on the passing list (rewritten by `npm run
// eye:ratchet`) must still be boxed the way its label says.
describe("matcher vs Musician's Eye labels", () => {
	it("still gets right every song on the passing list", () => {
		const root = process.cwd();
		const passing: string[] = JSON.parse(
			fs.readFileSync(
				path.join(root, "src/data/musicians-eye-passing.json"),
				"utf8"
			)
		);
		const labels = eyeLabels.filter((label) => passing.includes(label.songKey));
		if (labels.length === 0) return;
		const songs = labelledSongs(
			JSON.parse(
				fs.readFileSync(path.join(root, "static/data/songs.json"), "utf8")
			),
			labels
		);
		const regressed = evaluateEyeLabels(labels, songs)
			.filter((result) => result.status === "fail")
			.map((result) => result.label.songKey);
		expect(regressed).toEqual([]);
	});
});

describe("splitRepeatedSpans", () => {
	it("boxes each repetition on its own", () => {
		const repeated: MatchSpan = {
			start: 2,
			length: 4,
			unit: ["I", "V"],
			repeatCount: 2,
			coreName: "I-V"
		};
		expect(splitRepeatedSpans(layout([repeated]))).toEqual(
			layout([
				{
					start: 2,
					length: 2,
					unit: ["I", "V"],
					repeatCount: 1,
					coreName: "I-V"
				},
				{
					start: 4,
					length: 2,
					unit: ["I", "V"],
					repeatCount: 1,
					coreName: "I-V"
				}
			])
		);
	});

	it("leaves single boxes and uneven spans alone", () => {
		const single = span(0, 4);
		const uneven: MatchSpan = {
			start: 0,
			length: 5,
			unit: ["I"],
			repeatCount: 2
		};
		expect(splitRepeatedSpans(layout([single, uneven]))).toEqual(
			layout([single, uneven])
		);
	});
});
