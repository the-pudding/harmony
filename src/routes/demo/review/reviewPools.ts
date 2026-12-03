// Where "next song" comes from. Two pools, and the reviewer picks which to
// draw from each time:
// - popular: most popular first (popularityScore rewards both a high chart
//   peak and a long chart run).
// - problematic: songs with known issues (hand-reviewed-songs.ts) first, then
//   songs whose automatic matching looks most likely to be wrong.
// Songs approved on both counts drop out of both pools. Each pool is split
// between the reviewers by a fixed hash, so two people working on their own
// machines don't land on the same song.
import type { GroupedSong } from "../../../data/songBrowser.js";
import type { SongCoverageEntry } from "../define-chord-progression/compute-coverage-of-all-songs/index.js";
import { REVIEWERS, type Reviewer } from "../../../data/songReview.js";

export type ReviewPool = "popular" | "problematic";

export type ReviewPoolSong = { songKey: string; reason: string };

// No signal proves a song's matching is safe to skip: even 100% coverage can
// come entirely from non-core "gap fill" slices, or from a mis-assigned core.
// These tiers only order the problematic pool, front-loading songs most
// likely to be silently wrong rather than visibly incomplete.
const HIGH_COVERAGE_THRESHOLD_PERCENT = 50;

const coverageByCoreness = (
	entry: SongCoverageEntry
): { core: number; nonCore: number } => {
	let core = 0;
	let nonCore = 0;
	for (const p of entry.progressionCounts) {
		if (p.isCore) core += p.coveragePercent;
		else nonCore += p.coveragePercent;
	}
	return { core, nonCore };
};

export const riskOf = (
	entry: SongCoverageEntry
): { tier: 1 | 2 | 3; sortKey: number; reason: string } => {
	const { core, nonCore } = coverageByCoreness(entry);
	const total = core + nonCore;
	if (core === 0 && total >= HIGH_COVERAGE_THRESHOLD_PERCENT)
		return {
			tier: 1,
			sortKey: -total,
			reason: `${Math.round(total)}% matched, none of it a core progression`
		};
	if (core > 0 && nonCore > core)
		return {
			tier: 2,
			sortKey: -nonCore,
			reason: `More non-core (${Math.round(nonCore)}%) than core (${Math.round(core)}%) matching`
		};
	return {
		tier: 3,
		sortKey: total,
		reason: `Only ${Math.round(total)}% of chords matched`
	};
};

export const popularPool = (songs: readonly GroupedSong[]): ReviewPoolSong[] =>
	[...songs]
		.sort(
			(a, b) =>
				(b.popularityScore ?? 0) - (a.popularityScore ?? 0) ||
				a.songKey.localeCompare(b.songKey)
		)
		.map((song) => ({
			songKey: song.songKey,
			reason:
				song.popularityScore !== undefined
					? `Popularity ${Math.round(song.popularityScore).toLocaleString()}${song.inTop10 ? " · Top 10" : ""}`
					: "No chart data"
		}));

export const problematicPool = (
	knownIssues: readonly { id: string; chordProgressionIssues: string }[],
	songCoverages: readonly SongCoverageEntry[] | null
): ReviewPoolSong[] => {
	const known = knownIssues.map((issue) => ({
		songKey: issue.id,
		reason: `Known issue: ${issue.chordProgressionIssues}`
	}));
	const knownKeys = new Set(known.map((song) => song.songKey));
	const risky = (songCoverages ?? [])
		.filter((entry) => !knownKeys.has(entry.songKey))
		.map((entry) => ({ songKey: entry.songKey, ...riskOf(entry) }))
		.sort(
			(a, b) =>
				a.tier - b.tier ||
				a.sortKey - b.sortKey ||
				a.songKey.localeCompare(b.songKey)
		)
		.map(({ songKey, reason }) => ({ songKey, reason }));
	return [...known, ...risky];
};

// FNV-1a with a murmur-style finalizer, so the low bit (what `% 2` reads)
// depends on every input bit.
const hashSongKey = (songKey: string): number => {
	let h = 0x811c9dc5;
	for (let i = 0; i < songKey.length; i++) {
		h ^= songKey.charCodeAt(i);
		h = Math.imul(h, 0x01000193) >>> 0;
	}
	h ^= h >>> 16;
	h = Math.imul(h, 0x85ebca6b) >>> 0;
	h ^= h >>> 13;
	h = Math.imul(h, 0xc2b2ae35) >>> 0;
	h ^= h >>> 16;
	return h >>> 0;
};

export const assignedReviewer = (songKey: string): Reviewer =>
	REVIEWERS[hashSongKey(songKey) % REVIEWERS.length];

// The song after `after` in `pool` (from the top when `after` isn't in it)
// that's this reviewer's, not finished, and in the corpus — wrapping around
// at the end. Clicking "next" repeatedly walks down the list.
export const nextFromPool = (
	pool: readonly ReviewPoolSong[],
	{
		reviewer,
		fullyApproved,
		known,
		after
	}: {
		reviewer: Reviewer;
		fullyApproved: ReadonlySet<string>;
		known: ReadonlySet<string>;
		after?: string | null;
	}
): ReviewPoolSong | null => {
	const startAt = after
		? pool.findIndex((song) => song.songKey === after) + 1
		: 0;
	for (let offset = 0; offset < pool.length; offset++) {
		const song = pool[(startAt + offset) % pool.length];
		if (
			song.songKey !== after &&
			known.has(song.songKey) &&
			!fullyApproved.has(song.songKey) &&
			assignedReviewer(song.songKey) === reviewer
		)
			return song;
	}
	return null;
};

export const remainingInPool = (
	pool: readonly ReviewPoolSong[],
	reviewer: Reviewer,
	fullyApproved: ReadonlySet<string>,
	known: ReadonlySet<string>
): number =>
	pool.filter(
		(song) =>
			known.has(song.songKey) &&
			!fullyApproved.has(song.songKey) &&
			assignedReviewer(song.songKey) === reviewer
	).length;
