// "Musician's Eye": hand labels of how a musician would box a song's chords
// into progressions, used to validate the matcher (matchSongV2). One label
// per song, stored as src/data/musicians-eye/<songKey>.json and written by
// the /demo/musicians-eye tool.
//
// Unlike src/data/reviews/, these never feed the map or the charts: they are
// what the automatic matcher is measured against (tasks/musicians-eye-eval.ts).
//
// A label says where the boxes go. Boxes are named from the chords inside
// them, so two layouts are compared by their boxes' ranges alone.
import {
	fnv1aHex,
	type MatchLayout,
	type MatchSpan,
	type Reviewer
} from "./songReview.js";

// correct: the matcher's layout is what a musician would do.
// corrected: it isn't; `expected` is.
// skip: can't be judged, and is left out of the validation set.
export type EyeVerdict = "correct" | "corrected" | "skip";

export type EyeSkipReason = "bad-chords" | "ambiguous" | "see-note";

// The reviewer's read on one correction (optional):
// - generalizable: suggests a fix the matcher could learn.
// - needs-playing: hard to know without playing through the song.
// - understandable: what the matcher did makes sense, but isn't quite right.
// - chords: the issue is really with the chords themselves, not the matcher.
export type EyeCorrectionKind =
	| "generalizable"
	| "needs-playing"
	| "understandable"
	| "chords";

export const EYE_CORRECTION_KINDS: {
	value: EyeCorrectionKind;
	label: string;
}[] = [
	{ value: "generalizable", label: "Suggests generalizable fix" },
	{
		value: "needs-playing",
		label: "Hard to know without playing through the song"
	},
	{ value: "understandable", label: "Understandable, but not quite right" },
	{ value: "chords", label: "The issue is really with the chords themselves" }
];

export const correctionKindLabel = (kind: EyeCorrectionKind): string =>
	EYE_CORRECTION_KINDS.find((option) => option.value === kind)?.label ?? kind;

// What the reviewer went by when boxing a stretch (any number). Each is
// something the matcher could look for too.
export type EyeCue =
	| "repeats"
	| "same-start"
	| "tonic-start"
	| "cadence"
	| "bass-line";

export const EYE_CUES: { value: EyeCue; label: string }[] = [
	{ value: "repeats", label: "Repeats, here or elsewhere in the song" },
	{ value: "same-start", label: "Boxes start on the same chord" },
	{ value: "tonic-start", label: "Starts on the tonic" },
	{ value: "cadence", label: "Ends on a cadence (ii-V-I, ends on V)" },
	{ value: "bass-line", label: "Bass line or slash chords" }
];

// Why the musician left a chord outside every box.
// shared-chord: it belongs to two progressions but is written once, so one
// of them goes unboxed.
export type EyeUnboxedReason =
	| "passing"
	| "pickup"
	| "turnaround"
	| "shared-chord";

export const EYE_UNBOXED_REASONS: {
	value: EyeUnboxedReason;
	label: string;
}[] = [
	{ value: "passing", label: "Passing chord" },
	{ value: "pickup", label: "Pickup into the progression" },
	{ value: "turnaround", label: "Turnaround into the next section" },
	{ value: "shared-chord", label: "Shared chord, written once" }
];

// What the matcher's version gets wrong for the piece.
// name: it credits the song with a progression it doesn't have.
// edges: the progressions are right, only where they start or end is off.
export type EyeEffect = "name" | "edges";

export const EYE_EFFECTS: { value: EyeEffect; label: string }[] = [
	{ value: "name", label: "Wrong progression (changes its name)" },
	{ value: "edges", label: "Right progression, wrong edges" }
];

// What is wrong with the chords, when they are the problem.
// missing-repeat: a chord that belongs to two progressions, or is played
// twice, shows once. Whether the transcriber wrote it once or we dropped
// the repeat can't be told from the page, so it's one option.
export type EyeChordIssue = "missing-repeat" | "giant-section" | "wrong";

export const EYE_CHORD_ISSUES: { value: EyeChordIssue; label: string }[] = [
	{ value: "missing-repeat", label: "A repeated chord is missing" },
	{ value: "giant-section", label: "One giant section" },
	{ value: "wrong", label: "Plain wrong chords" }
];

const labelIn = <T extends string>(
	options: readonly { value: T; label: string }[],
	value: T
): string => options.find((option) => option.value === value)?.label ?? value;

// The reviewer's read on a correction or a section, all optional:
// - autoAcceptable: the matcher's version would also do; the musician's is
//   a preference, not a fix.
// - listeningChanged: the boxes come from hearing the song; from the chords
//   alone the reviewer would have boxed it differently.
// - variationOf: the progression this box is a variation of ("I-ii-IV-V"
//   for a box of I-ii-IV-I-V).
export type EyeDetails = {
	kind?: EyeCorrectionKind;
	autoAcceptable?: boolean;
	listeningChanged?: boolean;
	cues?: EyeCue[];
	unboxed?: EyeUnboxedReason;
	variationOf?: string;
	effect?: EyeEffect;
	chordIssue?: EyeChordIssue;
};

// Only the details that say something, in a fixed order.
export const detailsForSaving = (details: EyeDetails): EyeDetails => {
	const cues = EYE_CUES.map((cue) => cue.value).filter((cue) =>
		details.cues?.includes(cue)
	);
	const variationOf = details.variationOf?.trim();
	return {
		...(details.kind ? { kind: details.kind } : {}),
		...(details.autoAcceptable ? { autoAcceptable: true } : {}),
		...(details.listeningChanged ? { listeningChanged: true } : {}),
		...(cues.length ? { cues } : {}),
		...(details.unboxed ? { unboxed: details.unboxed } : {}),
		...(variationOf ? { variationOf } : {}),
		...(details.effect ? { effect: details.effect } : {}),
		...(details.chordIssue ? { chordIssue: details.chordIssue } : {})
	};
};

export const hasDetails = (details: EyeDetails): boolean =>
	Object.keys(detailsForSaving(details)).length > 0;

// One line per detail, as the report lists them.
export const describeDetails = (details: EyeDetails): string[] => {
	const d = detailsForSaving(details);
	return [
		...(d.kind ? [`Kind: ${correctionKindLabel(d.kind)}`] : []),
		...(d.autoAcceptable ? ["The matcher's version is also acceptable"] : []),
		...(d.listeningChanged ? ["Listening changed the boxing"] : []),
		...(d.cues
			? [`Cues: ${d.cues.map((cue) => labelIn(EYE_CUES, cue)).join("; ")}`]
			: []),
		...(d.unboxed
			? [`Left unboxed: ${labelIn(EYE_UNBOXED_REASONS, d.unboxed)}`]
			: []),
		...(d.variationOf ? [`Variation of: ${d.variationOf}`] : []),
		...(d.effect ? [`Effect: ${labelIn(EYE_EFFECTS, d.effect)}`] : []),
		...(d.chordIssue
			? [`Chord issue: ${labelIn(EYE_CHORD_ISSUES, d.chordIssue)}`]
			: [])
	];
};

// Which queue the song came from. Only "random" songs give an unbiased
// estimate of how often the matcher is right. "flagged": songs noted as
// tricky before this tool existed (trickySongsToMatchCorrectly).
export type EyeSource =
	| "random"
	| "popular"
	| "problematic"
	| "flagged"
	| "picked";

// What the reviewer said about one adjustment: the stretch of a section's
// chords (indices as in MatchSpan) where their boxes differ from the
// matcher's. A comment, details, or both.
export type EyeComment = {
	section: number;
	start: number;
	length: number;
	text: string;
} & EyeDetails;

// What the reviewer said about a whole section, whether or not they changed
// its boxes. A note, details, or both.
export type EyeSectionNote = {
	section: number;
	text: string;
} & EyeDetails;

export type EyeLabel = {
	songKey: string;
	verdict: EyeVerdict;
	skipReason?: EyeSkipReason;
	// What is wrong with the song's chords as a whole, if anything.
	chordIssue?: EyeChordIssue;
	// The chords the label was made against (songChordsFingerprint). When
	// they change, the label no longer lines up and is left out.
	chordsFingerprint: string;
	// The matcher's layout when the song was labelled.
	auto: MatchLayout;
	// The musician's layout. Same as `auto` unless corrected.
	expected: MatchLayout;
	note: string;
	comments: EyeComment[];
	// Missing in labels saved before section notes existed.
	sectionNotes?: EyeSectionNote[];
	// The key the reviewer hears the song in (e.g. "E major"), when it
	// differs from the charted key. Left out when unchanged.
	key?: string;
	source: EyeSource;
	by: Reviewer;
	at: string;
};

// One place where two layouts differ: the boxes each has over a stretch of
// a section, none of which the other has.
export type EyeAdjustment = {
	section: number;
	start: number;
	length: number;
	was: MatchSpan[];
	now: MatchSpan[];
};

const rangeKey = (span: MatchSpan): string => `${span.start}:${span.length}`;

const spansOf = (layout: MatchLayout, section: number): MatchSpan[] =>
	layout.sections[section]?.spans ?? [];

const sectionCount = (a: MatchLayout, b: MatchLayout): number =>
	Math.max(a.sections.length, b.sections.length);

// Where `now` differs from `was`, section by section. Boxes that differ and
// overlap are one adjustment (a boundary moved between two boxes is one
// change, not four).
export const layoutAdjustments = (
	was: MatchLayout,
	now: MatchLayout
): EyeAdjustment[] => {
	const adjustments: EyeAdjustment[] = [];
	for (let section = 0; section < sectionCount(was, now); section++) {
		const wasSpans = spansOf(was, section);
		const nowSpans = spansOf(now, section);
		const wasKeys = new Set(wasSpans.map(rangeKey));
		const nowKeys = new Set(nowSpans.map(rangeKey));
		const differing = [
			...wasSpans
				.filter((span) => !nowKeys.has(rangeKey(span)))
				.map((span) => ({ span, side: "was" as const })),
			...nowSpans
				.filter((span) => !wasKeys.has(rangeKey(span)))
				.map((span) => ({ span, side: "now" as const }))
		].sort((a, b) => a.span.start - b.span.start);

		let current: EyeAdjustment | null = null;
		for (const { span, side } of differing) {
			if (!current || span.start >= current.start + current.length) {
				current = {
					section,
					start: span.start,
					length: span.length,
					was: [],
					now: []
				};
				adjustments.push(current);
			}
			const end = Math.max(
				current.start + current.length,
				span.start + span.length
			);
			current.length = end - current.start;
			current[side].push(span);
		}
	}
	return adjustments;
};

export const layoutsMatch = (a: MatchLayout, b: MatchLayout): boolean =>
	layoutAdjustments(a, b).length === 0;

// Each repetition of a repeated progression is its own box, the way a
// musician clusters chords: "I-V ×2" over four chords becomes two "I-V"
// boxes. Applied to every layout the labels read or write, so a box the
// matcher draws as one run and one a musician draws as two compare equal
// once both are split. A span that doesn't divide evenly is left alone.
export const splitRepeatedSpans = (layout: MatchLayout): MatchLayout => ({
	sections: layout.sections.map((section) => ({
		spans: section.spans.flatMap((span): MatchSpan[] => {
			if (span.repeatCount <= 1 || span.length % span.repeatCount !== 0)
				return [span];
			const length = span.length / span.repeatCount;
			return Array.from({ length: span.repeatCount }, (_, i) => ({
				start: span.start + i * length,
				length,
				unit: span.unit,
				repeatCount: 1,
				...(span.coreName ? { coreName: span.coreName } : {})
			}));
		})
	}))
});

const overlaps = (
	a: { section: number; start: number; length: number },
	b: { section: number; start: number; length: number }
): boolean =>
	a.section === b.section &&
	a.start < b.start + b.length &&
	b.start < a.start + a.length;

// The comment on an adjustment: the one whose stretch of chords overlaps it.
export const commentOn = (
	comments: readonly EyeComment[],
	adjustment: EyeAdjustment
): EyeComment | undefined => comments.find((c) => overlaps(c, adjustment));

// A detail set to undefined (or false, or left empty) is cleared.
export const withComment = (
	comments: readonly EyeComment[],
	adjustment: EyeAdjustment,
	change: { text: string } | EyeDetails
): EyeComment[] => {
	const { section, start, length, text, ...details } = {
		text: "",
		...commentOn(comments, adjustment),
		...change,
		section: adjustment.section,
		start: adjustment.start,
		length: adjustment.length
	};
	return [
		...comments.filter((c) => !overlaps(c, adjustment)),
		{ section, start, length, text, ...detailsForSaving(details) }
	];
};

// Whether the musician's boxes leave any chord of the adjustment unboxed.
export const leavesChordsUnboxed = (adjustment: EyeAdjustment): boolean =>
	adjustment.now.reduce((n, span) => n + span.length, 0) < adjustment.length;

// What gets saved: one comment per adjustment that has a comment or
// details, anchored to it. Comments on adjustments since undone are dropped.
export const commentsForSaving = (
	comments: readonly EyeComment[],
	adjustments: readonly EyeAdjustment[]
): EyeComment[] =>
	adjustments.flatMap((adjustment) => {
		const comment = commentOn(comments, adjustment);
		const text = comment?.text.trim() ?? "";
		const details = detailsForSaving(comment ?? {});
		return text || hasDetails(details)
			? [
					{
						section: adjustment.section,
						start: adjustment.start,
						length: adjustment.length,
						text,
						...details
					}
				]
			: [];
	});

// A detail set to undefined (or false, or left empty) is cleared.
export const withSectionNote = (
	notes: readonly EyeSectionNote[],
	section: number,
	change: { text: string } | EyeDetails
): EyeSectionNote[] => {
	const {
		text,
		section: _section,
		...details
	} = {
		text: "",
		...notes.find((n) => n.section === section),
		...change
	};
	return [
		...notes.filter((n) => n.section !== section),
		{ section, text, ...detailsForSaving(details) }
	];
};

// What gets saved: the notes with a note or details, in section order.
export const sectionNotesForSaving = (
	notes: readonly EyeSectionNote[]
): EyeSectionNote[] =>
	notes
		.map(({ section, text, ...details }) => ({
			section,
			text: text.trim(),
			...detailsForSaving(details)
		}))
		.filter(
			({ section: _section, text, ...details }) => text || hasDetails(details)
		)
		.sort((a, b) => a.section - b.section);

// "I-V-vi-IV ×2 (chords 1–8)"
export const describeSpan = (span: MatchSpan): string =>
	`${span.coreName ?? span.unit.join("-")}${span.repeatCount > 1 ? ` ×${span.repeatCount}` : ""} (chords ${span.start + 1}–${span.start + span.length})`;

export const describeSpans = (spans: readonly MatchSpan[]): string =>
	spans.length === 0 ? "no box" : spans.map(describeSpan).join(" + ");

// A quarter of the labels are held out: reported as numbers only, never
// shown in detail, so matcher changes tuned on the rest can be checked
// against songs nobody looked at while tuning.
export type EyeSplit = "dev" | "holdout";

export const eyeSplit = (songKey: string): EyeSplit =>
	parseInt(fnv1aHex(`eye-split:${songKey}`).slice(0, 2), 16) < 64
		? "holdout"
		: "dev";

// A fixed shuffle of the corpus, so "next random" walks the same unbiased
// sample on every machine.
export const eyeSampleRank = (songKey: string): string =>
	fnv1aHex(`eye-sample:${songKey}`);

const sortKeys = (value: unknown): unknown => {
	if (Array.isArray(value)) return value.map(sortKeys);
	if (typeof value !== "object" || value === null) return value;
	return Object.fromEntries(
		Object.entries(value)
			.sort(([a], [b]) => a.localeCompare(b))
			.map(([key, child]) => [key, sortKeys(child)])
	);
};

export const serializeEyeLabel = (label: EyeLabel): string =>
	JSON.stringify(sortKeys(label), null, "\t") + "\n";

const isLayout = (value: unknown): value is MatchLayout =>
	typeof value === "object" &&
	value !== null &&
	Array.isArray((value as MatchLayout).sections) &&
	(value as MatchLayout).sections.every(
		(section) =>
			Array.isArray(section?.spans) &&
			section.spans.every(
				(span) =>
					Number.isInteger(span?.start) &&
					Number.isInteger(span?.length) &&
					Array.isArray(span?.unit)
			)
	);

// Why `value` can't be saved as a label, or "" when it can.
export const eyeLabelError = (value: unknown): string => {
	const label = value as Partial<EyeLabel> | null;
	if (typeof label !== "object" || label === null) return "Not a label";
	if (typeof label.songKey !== "string") return "Missing songKey";
	if (!["correct", "corrected", "skip"].includes(label.verdict ?? ""))
		return "Bad verdict";
	if (typeof label.chordsFingerprint !== "string")
		return "Missing chordsFingerprint";
	if (!isLayout(label.auto) || !isLayout(label.expected)) return "Bad layout";
	if (typeof label.note !== "string" || !Array.isArray(label.comments))
		return "Bad note or comments";
	if (label.sectionNotes !== undefined && !Array.isArray(label.sectionNotes))
		return "Bad section notes";
	if (label.key !== undefined && typeof label.key !== "string")
		return "Bad key";
	if (typeof label.by !== "string" || typeof label.source !== "string")
		return "Missing reviewer or source";
	return "";
};
