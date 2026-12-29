// Measures the matcher against the Musician's Eye labels: for each labelled
// song, does matchSongV2 box its chords the way the musician did?
import coreProgressionsData from "./core-progressions.js";
import type { SongInput } from "../chord-processing/types.js";
import { resolveSongKey } from "../chord-processing/songIdentity.js";
import { applyHandReviewedCorrections } from "./applyHandReviewedCorrections.js";
import { groupSongs, type GroupedSong } from "./songBrowser.js";
import { songChordsFingerprint, type MatchLayout } from "./songReview.js";
import {
	describeDetails,
	describeSpans,
	EYE_CHORD_ISSUES,
	EYE_CUES,
	EYE_UNBOXED_REASONS,
	eyeSplit,
	layoutAdjustments,
	splitRepeatedSpans,
	type EyeAdjustment,
	type EyeDetails,
	type EyeLabel,
	type EyeSplit
} from "./musiciansEye.js";
import { matchSongV2 } from "../routes/demo/match-algo-v2/match-algo-v2-logic/matchSongV2.js";
import { DEFAULT_WEIGHTS } from "../routes/demo/match-algo-v2/match-algo-v2-logic/weights.js";
import { layoutFromSpans } from "../routes/demo/match-algo-v2/match-algo-v2-logic/overrideSpans.js";

// The matcher's own layout for a song, ignoring any saved review layout.
export const autoLayoutOf = (song: GroupedSong): MatchLayout =>
	layoutFromSpans(
		matchSongV2(
			song,
			coreProgressionsData,
			DEFAULT_WEIGHTS,
			null
		).sectionResults.flatMap((result) => result.spans),
		song.sections
	);

// Just the labelled songs, as the piece has them.
export const labelledSongs = (
	inputs: SongInput[],
	labels: readonly EyeLabel[]
): Map<string, GroupedSong> => {
	const wanted = new Set(labels.map((label) => label.songKey));
	const songs = groupSongs(
		applyHandReviewedCorrections(inputs).filter((row) =>
			wanted.has(resolveSongKey(row))
		)
	);
	return new Map(songs.map((song) => [song.songKey, song]));
};

// pass/fail: the matcher does or doesn't box the song as labelled.
// stale: the song's chords changed since it was labelled (or it's gone).
export type EyeStatus = "pass" | "fail" | "stale";

export type EyeResult = {
	label: EyeLabel;
	song: GroupedSong | null;
	split: EyeSplit;
	status: EyeStatus;
	// Where the matcher's layout still differs from the label's.
	remaining: EyeAdjustment[];
	// Failing, but every difference is one the reviewer marked "the matcher's
	// version is also acceptable", and the matcher still boxes it that way.
	acceptable: boolean;
	expectedBoxes: number;
	matcherBoxes: number;
	sharedBoxes: number;
};

const boxCount = (layout: MatchLayout): number =>
	layout.sections.reduce((n, section) => n + section.spans.length, 0);

const commentsOn = (label: EyeLabel, adjustment: EyeAdjustment) =>
	label.comments.filter(
		(c) =>
			c.section === adjustment.section &&
			c.start < adjustment.start + adjustment.length &&
			adjustment.start < c.start + c.length
	);

export const evaluateEyeLabels = (
	labels: readonly EyeLabel[],
	songs: ReadonlyMap<string, GroupedSong>,
	layoutOf: (song: GroupedSong) => MatchLayout = autoLayoutOf
): EyeResult[] =>
	labels
		.filter((label) => label.verdict !== "skip")
		.map((label) => {
			const song = songs.get(label.songKey) ?? null;
			const split = eyeSplit(label.songKey);
			if (!song || songChordsFingerprint(song) !== label.chordsFingerprint)
				return {
					label,
					song,
					split,
					status: "stale" as const,
					remaining: [],
					acceptable: false,
					expectedBoxes: 0,
					matcherBoxes: 0,
					sharedBoxes: 0
				};
			// Both sides as boxes per repetition, so old merged labels still count.
			const actual = splitRepeatedSpans(layoutOf(song));
			const expected = splitRepeatedSpans(label.expected);
			const remaining = layoutAdjustments(actual, expected);
			const matcherBoxes = boxCount(actual);
			const unshared = remaining.reduce((n, a) => n + a.was.length, 0);
			const labelled = splitRepeatedSpans(label.auto);
			const stillAsLabelled = (adjustment: EyeAdjustment): boolean =>
				adjustment.was.every((span) =>
					(labelled.sections[adjustment.section]?.spans ?? []).some(
						(s) => s.start === span.start && s.length === span.length
					)
				);
			const acceptable =
				remaining.length > 0 &&
				remaining.every(
					(adjustment) =>
						stillAsLabelled(adjustment) &&
						commentsOn(label, adjustment).some((c) => c.autoAcceptable)
				);
			return {
				label,
				song,
				split,
				status: remaining.length === 0 ? ("pass" as const) : ("fail" as const),
				remaining,
				acceptable,
				expectedBoxes: boxCount(expected),
				matcherBoxes,
				sharedBoxes: matcherBoxes - unshared
			};
		});

export const passingSongKeys = (results: readonly EyeResult[]): string[] =>
	results
		.filter((result) => result.status === "pass")
		.map((result) => result.label.songKey)
		.sort();

const percent = (part: number, whole: number): string =>
	whole === 0 ? "n/a" : `${Math.round((part / whole) * 100)}%`;

const summaryRow = (name: string, results: readonly EyeResult[]): string => {
	const judged = results.filter((r) => r.status !== "stale");
	const passed = judged.filter((r) => r.status === "pass");
	const sum = (pick: (r: EyeResult) => number) =>
		judged.reduce((n, r) => n + pick(r), 0);
	const shared = sum((r) => r.sharedBoxes);
	const precision = shared / (sum((r) => r.matcherBoxes) || 1);
	const recall = shared / (sum((r) => r.expectedBoxes) || 1);
	const f1 =
		precision + recall === 0
			? 0
			: (2 * precision * recall) / (precision + recall);
	const lenient = passed.length + judged.filter((r) => r.acceptable).length;
	return `| ${name} | ${judged.length} | ${passed.length} | ${percent(passed.length, judged.length)} | ${percent(lenient, judged.length)} | ${judged.length ? f1.toFixed(2) : "n/a"} |`;
};

const songDetail = (result: EyeResult): string => {
	const { label, song, remaining } = result;
	const lines = [
		`### ${song?.title ?? label.songKey} (${song?.artists.join(", ") ?? "?"})`,
		"",
		`\`${label.songKey}\` · labelled "${label.verdict}" by ${label.by} · from the ${label.source} queue`
	];
	if (label.note.trim()) lines.push("", `Note: ${label.note.trim()}`);
	const songDetails = describeDetails({
		chordIssue: label.chordIssue,
		lyricsWouldHelp: label.lyricsWouldHelp
	});
	if (songDetails.length) lines.push("", ...songDetails);
	const sectionNotes = label.sectionNotes ?? [];
	const sections = [
		...new Set([
			...remaining.map((a) => a.section),
			...sectionNotes.map((n) => n.section)
		])
	].sort((a, b) => a - b);
	for (const sectionIndex of sections) {
		const section = song?.sections[sectionIndex];
		lines.push(
			"",
			`**${section?.label ?? `Section ${sectionIndex + 1}`}** (${section?.scale ?? "?"}): \`${section?.romanTokens.join(" ") ?? ""}\``
		);
		for (const note of sectionNotes.filter((n) => n.section === sectionIndex)) {
			for (const line of describeDetails(note))
				lines.push(`- Section: ${line}`);
			if (note.text) lines.push(`- Section note: ${note.text}`);
		}
		for (const adjustment of remaining.filter(
			(a) => a.section === sectionIndex
		)) {
			lines.push(
				`- chords ${adjustment.start + 1}–${adjustment.start + adjustment.length}: matcher ${describeSpans(adjustment.was)} → musician ${describeSpans(adjustment.now)}`
			);
			for (const comment of commentsOn(label, adjustment)) {
				for (const line of describeDetails(comment)) lines.push(`  - ${line}`);
				if (comment.text) lines.push(`  - Comment: ${comment.text}`);
			}
		}
	}
	return lines.join("\n");
};

// How often each detail was ticked across the labels' corrections and
// section notes: what to build first, and how much is out of reach.
const detailTally = (labels: readonly EyeLabel[]): string[] => {
	const all: EyeDetails[] = labels.flatMap((label) => [
		...label.comments,
		...(label.sectionNotes ?? []),
		...(label.chordIssue ? [{ chordIssue: label.chordIssue }] : []),
		...(label.lyricsWouldHelp ? [{ lyricsWouldHelp: true }] : [])
	]);
	const corrections = labels.reduce((n, l) => n + l.comments.length, 0);
	const count = (test: (d: EyeDetails) => boolean | undefined): number =>
		all.filter(test).length;
	const group = <T extends string>(
		title: string,
		options: readonly { value: T; label: string }[],
		has: (d: EyeDetails, value: T) => boolean | undefined
	): string[] =>
		options.flatMap(({ value, label }) => {
			const n = count((d) => has(d, value));
			return n ? [`| ${title} | ${label} | ${n} |`] : [];
		});
	const rows = [
		...group("Cue", EYE_CUES, (d, v) => d.cues?.includes(v)),
		...group("Left unboxed", EYE_UNBOXED_REASONS, (d, v) => d.unboxed === v),
		...group("Chord issue", EYE_CHORD_ISSUES, (d, v) => d.chordIssue === v),
		...[
			["Had to hear the song to box this", count((d) => d.listeningChanged)],
			["Seeing lyrics would have helped", count((d) => d.lyricsWouldHelp)],
			["Matcher's version also acceptable", count((d) => d.autoAcceptable)]
		].flatMap(([label, n]) => (n ? [`| Other | ${label} | ${n} |`] : []))
	];
	return rows.length
		? [
				`Across ${corrections} commented corrections in ${labels.length} dev labels (stale and skipped ones included).`,
				"",
				"| | Detail | Count |",
				"| --- | --- | --- |",
				...rows
			]
		: ["None recorded yet."];
};

const songLine = (result: EyeResult): string =>
	`- \`${result.label.songKey}\`${result.label.note.trim() ? `: ${result.label.note.trim()}` : ""}`;

// The report an agent (or a person) reads to decide what to change in the
// matcher. Held-out songs appear as numbers only.
export const eyeReportMarkdown = (
	results: readonly EyeResult[],
	previouslyPassing: readonly string[],
	// Every label, skips included, for the tally of details. Defaults to the
	// results' own.
	allLabels: readonly EyeLabel[] = results.map((r) => r.label)
): string => {
	const dev = results.filter((r) => r.split === "dev");
	const holdout = results.filter((r) => r.split === "holdout");
	const was = new Set(previouslyPassing);
	const regressions = results.filter(
		(r) => r.status === "fail" && was.has(r.label.songKey)
	);
	const fixed = results.filter(
		(r) =>
			r.status === "pass" &&
			r.label.verdict === "corrected" &&
			!was.has(r.label.songKey)
	);
	const failingDev = dev.filter((r) => r.status === "fail");
	const stale = results.filter((r) => r.status === "stale");
	const random = results.filter((r) => r.label.source === "random");

	return [
		"# Musician's Eye: matcher vs hand labels",
		"",
		'Generated by `npm run eye:eval`. A song passes when the matcher boxes every section exactly as the musician did. "Pass or acceptable" also counts songs whose only differences the reviewer marked as acceptable. Box F1 counts matching boxes across songs.',
		"",
		"| Set | Songs | Pass | Pass rate | Pass or acceptable | Box F1 |",
		"| --- | --- | --- | --- | --- | --- |",
		summaryRow("All", results),
		summaryRow("Dev", dev),
		summaryRow("Holdout (numbers only)", holdout),
		summaryRow("Random sample (unbiased)", random),
		summaryRow(
			"Labelled correct",
			results.filter((r) => r.label.verdict === "correct")
		),
		summaryRow(
			"Labelled corrected",
			results.filter((r) => r.label.verdict === "corrected")
		),
		"",
		"## What the corrections say",
		"",
		...detailTally(allLabels.filter((l) => eyeSplit(l.songKey) === "dev")),
		"",
		`## Regressions (${regressions.length})`,
		"",
		"Songs on the passing list that the matcher no longer gets right. Holdout songs are named but not detailed.",
		"",
		...(regressions.length
			? regressions.map((r) =>
					r.split === "dev"
						? songDetail(r)
						: `- \`${r.label.songKey}\` (holdout)`
				)
			: ["None."]),
		"",
		`## Newly fixed (${fixed.length})`,
		"",
		...(fixed.length ? fixed.map(songLine) : ["None."]),
		"",
		`## Still wrong, dev set (${failingDev.length})`,
		"",
		...(failingDev.length
			? failingDev.flatMap((r) => [songDetail(r), ""])
			: ["None."]),
		`## Stale labels (${stale.length})`,
		"",
		"The chords changed since these were labelled; open them in /demo/musicians-eye to relabel.",
		"",
		...(stale.length ? stale.map(songLine) : ["None."]),
		""
	].join("\n");
};
