import {
	formatChordName,
	hasDistinctBass,
	noteNameToPitchClass
} from "../chord-processing/index.js";
import { NOTE_NAMES } from "../chord-processing/chord-classifier/notes.js";
import {
	parseSongTitleAndSectionLabel,
	resolveSongKey
} from "../chord-processing/songIdentity.js";
import {
	SCALE_INTERVALS,
	type ScaleName
} from "../chord-processing/scale-intervals.js";
import type {
	ParsedProgressionChord,
	ProgressionChordInput,
	SongDataSource,
	SongInput
} from "../chord-processing/types.js";

export type SongSection = {
	label: string | null;
	chords: string[];
	romanTokens: string[];
	parsedProgression: ParsedProgressionChord[];
	keyLabel: string | null;
	scale: ScaleName;
};

export type GroupedSong = {
	songKey: string;
	title: string;
	artists: string[];
	year?: number;
	source?: SongDataSource;
	inTop10?: boolean;
	inTop20?: boolean;
	// Highest across the song's section rows (they normally all carry the
	// same value).
	popularityScore?: number;
	keyLabel: string | null;
	sections: SongSection[];
};

const MAJOR_TONIC_ROMAN = "I";
const MINOR_TONIC_ROMAN = "i";
const DEFAULT_SECTION_SCALE: ScaleName = "major";

export const humanizeScale = (scale: string): string =>
	scale.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();

const isValidScaleName = (scale: string): scale is ScaleName =>
	scale in SCALE_INTERVALS;

const inferScaleFromRomanTokens = (romanTokens: string[]): ScaleName => {
	for (const token of romanTokens) {
		if (token === MAJOR_TONIC_ROMAN) return "major";
		if (token === MINOR_TONIC_ROMAN) return "minor";
	}
	return DEFAULT_SECTION_SCALE;
};

export const resolveSectionScale = (
	scale: string | undefined,
	romanTokens: string[]
): ScaleName =>
	scale && isValidScaleName(scale)
		? scale
		: inferScaleFromRomanTokens(romanTokens);

export const sectionKeyLabel = (
	key: string | undefined,
	scale: string | undefined,
	romanTokens: string[],
	parsedProgression: ParsedProgressionChord[]
): string | null => {
	if (key && scale) return `${key} ${humanizeScale(scale)}`;
	return inferKeyLabel(romanTokens, parsedProgression);
};

export const inferKeyLabel = (
	romanTokens: string[],
	parsedProgression: ParsedProgressionChord[]
): string | null => {
	for (let index = 0; index < romanTokens.length; index++) {
		const token = romanTokens[index];
		const chord = parsedProgression[index];
		if (!chord) continue;
		if (token === MAJOR_TONIC_ROMAN) {
			return `${NOTE_NAMES[chord.rootPitchClass]} major`;
		}
		if (token === MINOR_TONIC_ROMAN) {
			return `${NOTE_NAMES[chord.rootPitchClass]} minor`;
		}
	}
	return null;
};

const parseChord = (chord: ProgressionChordInput): ParsedProgressionChord => {
	const rootPitchClass = noteNameToPitchClass(chord.noteName);
	const bassPitchClass = chord.bassNoteName
		? noteNameToPitchClass(chord.bassNoteName)
		: undefined;
	const structured = hasDistinctBass({ rootPitchClass, bassPitchClass })
		? { rootPitchClass, suffix: chord.suffix, bassPitchClass }
		: { rootPitchClass, suffix: chord.suffix };
	return { ...structured, display: formatChordName(structured) };
};

const SECTION_RANK_PATTERNS: Array<(label: string) => boolean> = [
	(s) => s.startsWith("intro"),
	(s) => s.startsWith("verse"),
	(s) => s.startsWith("pre-chorus"),
	(s) => s.startsWith("chorus"),
	(s) => s.startsWith("bridge"),
	(s) => s.startsWith("solo"),
	(s) => s.startsWith("instrumental"),
	(s) => s.startsWith("pre-outro"),
	(s) => s.startsWith("outro")
];

const sectionRank = (label: string | null): number => {
	if (!label) return SECTION_RANK_PATTERNS.length;
	const lower = label.toLowerCase();
	const idx = SECTION_RANK_PATTERNS.findIndex((fn) => fn(lower));
	return idx === -1 ? SECTION_RANK_PATTERNS.length : idx;
};

// "pre-chorus" is deliberately excluded — only sections labeled as the chorus
// itself should count as the chorus for weighting purposes.
export const isChorusSectionLabel = (label: string | null): boolean =>
	label !== null && label.toLowerCase().startsWith("chorus");

// A section's place in its song: set explicitly on corrected rows, else read
// from an Ultimate Guitar id, which ends with it ("…__ug-chorus-2",
// "…__ug-verse-2-3"). Hooktheory ids are bare numbers that say nothing
// about order, so those sections have none.
const UG_SECTION_POSITION = /__ug-.*-(\d+)$/;

export const sectionPositionOf = (song: SongInput): number | null => {
	if (song.sectionPosition !== undefined) return song.sectionPosition;
	const match = song.id?.match(UG_SECTION_POSITION);
	return match ? Number(match[1]) : null;
};

// Song order when every section knows its position; otherwise (Hooktheory
// songs, which list each kind of section once) by section type.
const orderSections = (
	sections: SongSection[],
	positions: (number | null)[]
): SongSection[] => {
	const indexes = sections.map((_, index) => index);
	const allPositioned = positions.every((position) => position !== null);
	indexes.sort((a, b) =>
		allPositioned
			? positions[a]! - positions[b]!
			: sectionRank(sections[a].label) - sectionRank(sections[b].label)
	);
	return indexes.map((index) => sections[index]);
};

export const groupSongs = (songs: SongInput[]): GroupedSong[] => {
	const map = new Map<string, GroupedSong>();
	const positionsBySong = new Map<string, (number | null)[]>();
	for (const song of songs) {
		const key = resolveSongKey(song);
		const { baseTitle, sectionLabel } = parseSongTitleAndSectionLabel(
			song.title
		);
		if (!map.has(key)) {
			map.set(key, {
				songKey: key,
				title: baseTitle,
				artists: song.artists,
				year: song.year,
				source: song.source,
				inTop10: song.inTop10,
				inTop20: song.inTop20,
				popularityScore: song.popularityScore,
				keyLabel: null,
				sections: []
			});
		}
		const grouped = map.get(key)!;
		if (
			song.popularityScore !== undefined &&
			(grouped.popularityScore === undefined ||
				song.popularityScore > grouped.popularityScore)
		) {
			grouped.popularityScore = song.popularityScore;
		}
		const parsedProgression = song.progression.map(parseChord);
		const romanTokens = song.romanTokens ?? [];
		const scale = resolveSectionScale(song.scale, romanTokens);
		const positions = positionsBySong.get(key) ?? [];
		positions.push(sectionPositionOf(song));
		positionsBySong.set(key, positions);
		map.get(key)!.sections.push({
			label: sectionLabel,
			chords: parsedProgression.map((c) => c.display),
			romanTokens,
			parsedProgression,
			keyLabel: sectionKeyLabel(
				song.key,
				song.scale,
				romanTokens,
				parsedProgression
			),
			scale
		});
	}
	return [...map.values()].map((song) => {
		const sections = orderSections(
			song.sections,
			positionsBySong.get(song.songKey) ?? []
		);
		const distinctKeyLabels = [
			...new Set(
				sections
					.map((section) => section.keyLabel)
					.filter((label): label is string => label !== null)
			)
		];
		const keyLabel =
			distinctKeyLabels.length === 0
				? null
				: distinctKeyLabels.length === 1
					? distinctKeyLabels[0]
					: `[${distinctKeyLabels.join(", ")}]`;
		return { ...song, sections, keyLabel };
	});
};
