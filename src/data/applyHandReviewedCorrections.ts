import {
	parseSongTitleAndSectionLabel,
	resolveSongKey
} from "../chord-processing/songIdentity.js";
import type { SongInput } from "../chord-processing/types.js";
import { romanTokensToProgressionInKey } from "../chord-processing/scales.js";
import type {
	CorrectedSongContents,
	SongKeyAdjustment
} from "./hand-corrected-songs.js";
import { applySongKeyAdjustment } from "./applySongKeyAdjustment.js";
import { reviewChordCorrections } from "./songReviews.js";
import type { HandCorrectedSong } from "./hand-corrected-songs.js";

// Chord edits made in the /demo/review tool (src/data/reviews/*.json), which
// apply only while APPLY_SONG_REVIEWS (songReviews.ts) is on. The songs in
// hand-corrected-songs.ts are deliberately NOT applied: the dataset uses
// Ultimate Guitar's chords as scraped, and that list is kept only as notes
// shown when inspecting a song.
export const applyHandReviewedCorrections = (songs: SongInput[]): SongInput[] =>
	applyCorrections(songs, reviewChordCorrections());

// The baseline the review tool shows as a song's "before": songs.json as
// scraped (hand corrections aren't applied; see above).
export const applyHandCorrectionsOnly = (songs: SongInput[]): SongInput[] =>
	songs;

// Song-level fields a corrected song keeps from its original rows, so a
// correction doesn't drop its popularity or chart flags.
type SongMetadataCarriedOver = Pick<
	SongInput,
	"source" | "popularityScore" | "inTop10" | "inTop20" | "inTop40" | "inTop100"
>;

const CARRIED_FIELDS = [
	"source",
	"popularityScore",
	"inTop10",
	"inTop20",
	"inTop40",
	"inTop100"
] as const;

const carriedMetadata = (song: SongInput): SongMetadataCarriedOver =>
	Object.fromEntries(
		CARRIED_FIELDS.flatMap((field) =>
			song[field] === undefined ? [] : [[field, song[field]]]
		)
	) as SongMetadataCarriedOver;

export const applyCorrections = (
	songs: SongInput[],
	allCorrections: HandCorrectedSong[]
): SongInput[] => {
	const fullCorrections = new Map(
		allCorrections.flatMap((song) =>
			song.correctedSongContents
				? [[song.id, song.correctedSongContents] as const]
				: []
		)
	);
	const keyAdjustments = new Map(
		allCorrections.flatMap((song) =>
			song.keyAdjustment ? [[song.id, song.keyAdjustment] as const] : []
		)
	);

	if (fullCorrections.size === 0 && keyAdjustments.size === 0) return songs;

	const metadataByKey = new Map<
		string,
		{
			baseTitle: string;
			artists: string[];
			year?: number;
			carried: SongMetadataCarriedOver;
		}
	>();
	for (const song of songs) {
		const key = resolveSongKey(song);
		if (!metadataByKey.has(key)) {
			const { baseTitle } = parseSongTitleAndSectionLabel(song.title);
			metadataByKey.set(key, {
				baseTitle,
				artists: song.artists,
				year: song.year,
				carried: carriedMetadata(song)
			});
		}
	}

	const fullCorrectionKeys = new Set(fullCorrections.keys());
	const withoutFullCorrections = songs.filter(
		(s) => !fullCorrectionKeys.has(resolveSongKey(s))
	);

	const withKeyAdjustments = withoutFullCorrections.map((song) => {
		const adjustment = keyAdjustments.get(resolveSongKey(song));
		return adjustment ? applySongKeyAdjustment(song, adjustment) : song;
	});

	const replacements = [...fullCorrections.entries()].flatMap(
		([id, contents]) => {
			const meta = metadataByKey.get(id);
			if (!meta) return [];
			return correctedSongContentsToSongInputs(
				id,
				meta.baseTitle,
				meta.artists,
				meta.year,
				contents,
				meta.carried
			);
		}
	);

	return [...withKeyAdjustments, ...replacements];
};

export const correctedSongContentsToSongInputs = (
	songId: string,
	baseTitle: string,
	artists: string[],
	year: number | undefined,
	contents: CorrectedSongContents,
	carried: SongMetadataCarriedOver = {},
	// Give slash chords their bass note. The review tool shows them; the
	// data pipeline leaves them off, as the published map was built.
	{ withBass = false }: { withBass?: boolean } = {}
): SongInput[] =>
	contents.sections.map((section, index) => ({
		...carried,
		id: sectionInputId(songId, contents, index),
		sectionPosition: index,
		songKey: songId,
		title: `${baseTitle} (${section.name})`,
		artists,
		year,
		key: section.key,
		scale: section.scale,
		progression: romanTokensToProgressionInKey(
			section.romanTokens,
			section.key,
			section.scale,
			{ withBass }
		),
		romanTokens: section.romanTokens
	}));

const sectionSlug = (name: string): string =>
	name.toLowerCase().replace(/\s+/g, "-");

// `<songId>__<section-name>`, with `-2`, `-3`… on repeated names so every
// section row keeps a unique id.
const sectionInputId = (
	songId: string,
	contents: CorrectedSongContents,
	index: number
): string => {
	const slug = sectionSlug(contents.sections[index].name);
	const earlier = contents.sections
		.slice(0, index)
		.filter((section) => sectionSlug(section.name) === slug).length;
	return earlier === 0
		? `${songId}__${slug}`
		: `${songId}__${slug}-${earlier + 1}`;
};

export type { SongKeyAdjustment };
