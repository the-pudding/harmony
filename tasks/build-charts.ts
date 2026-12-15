// Bakes the data behind the story's charts from static/data/songs.json into
// src/data/charts/*.csv (import them via $data/charts/...). Coverage is
// computed once and shared by every chart; add a new chart by adding an entry
// to `charts` below.
// Run with `npm run charts` after songs.json, the progressions or the
// matching algorithm change.
import fs from "fs";
import path from "path";
import { csvFormat } from "d3";
import type { SongInput } from "../src/chord-processing/types.js";
import { applyHandReviewedCorrections } from "../src/data/applyHandReviewedCorrections.js";
import { progressionGroupNameByProgressionName } from "../src/data/core-progressions.util.js";
import { FOUR_CHORDS_FAMILY } from "../src/data/core-progressions.js";
import { groupSongs } from "../src/data/songBrowser.js";
import { sortAllSongs } from "../src/data/songBrowserData.js";
import { toCalendarYear } from "../src/data/songYear.js";
import {
	byYearFile,
	isDecadeByYearFile
} from "../src/utils/clusterChartFile.js";
import { computeSongCoverage } from "../src/routes/demo/define-chord-progression/compute-coverage-of-all-songs/computeSongCoverage.js";
import { computeDecadeHistory } from "../src/routes/demo/history/decadeSignatures.js";
import {
	buildSongHomogeneityRows,
	computeHomogeneityHistory
} from "../src/routes/demo/homogeneity/homogeneityAnalysis.js";
import { AXIS_EXAMPLE_SONG_KEYS } from "../src/data/videoCues.js";
import { computeTopProgressions } from "../src/routes/demo/history/topProgressions.js";

const ROOT = process.cwd();
const SONGS_PATH = path.join(ROOT, "static/data/songs.json");
// The map, built by npm run hexmap just before this (see npm run songs).
const HEX_MAP_PATH = path.join(ROOT, "static/data/hexmap.json");
const OUTPUT_DIR = path.join(ROOT, "src/data/charts");
const PERCENT_DECIMALS = 3;
// 1950s and 1960s are charted as the pooled "1950s-60s" entry instead (the
// corpus only starts in 1958), so they're skipped on their own.
const POOLED_EARLY_DECADES = [1950, 1960];
// Editorial picks that replace the computed top signature for a decade.
const SIGNATURE_OVERRIDES: Record<string, string> = {
	"1950s-60s": "doo wop",
	"2000s": "axis of awesome"
};

const round = (value: number): number =>
	Number(value.toFixed(PERCENT_DECIMALS));

const inputs: SongInput[] = applyHandReviewedCorrections(
	JSON.parse(fs.readFileSync(SONGS_PATH, "utf8"))
);
// Same pipeline as the history page (createAllSongsCoverageState).
const songs = sortAllSongs(groupSongs(inputs));
const coverages = songs.map(computeSongCoverage);
const songByKey = new Map(songs.map((song) => [song.songKey, song]));
const hexMap: {
	songKeys: string[];
	clusters: { name: string; songIndexes: number[] }[];
} = JSON.parse(fs.readFileSync(HEX_MAP_PATH, "utf8"));

// The share of the map's songs in its biggest cluster with this name: the
// dots shown when the story focuses it.
const clusterSharePercent = (name: string) =>
	round(
		(Math.max(
			0,
			...hexMap.clusters
				.filter((cluster) => cluster.name === name)
				.map((cluster) => cluster.songIndexes.length)
		) /
			hexMap.songKeys.length) *
			100
	);

const buildTopProgressions = () =>
	// Unlimited, like the history page.
	computeTopProgressions(coverages, Number.POSITIVE_INFINITY).map((row, i) => ({
		rank: i + 1,
		name: row.name,
		chordProgression: row.chordProgression,
		scale: row.scale,
		group: progressionGroupNameByProgressionName.get(row.name) ?? "",
		avgCoveragePercent: round(row.avgCoveragePercent),
		songCount: row.songCount,
		songSharePercent: round(row.songSharePercent)
	}));

// One row per calendar year: the share of that year's songs containing the
// named core progression at least once. Songs without a year are left out.
const buildProgressionShareByYear = (progressionName: string) => () => {
	const songsByYear = Map.groupBy(
		songs.flatMap((song, i) =>
			song.year === undefined
				? []
				: [{ year: song.year, coverage: coverages[i] }]
		),
		(song) => toCalendarYear(song.year)
	);
	return [...songsByYear]
		.sort(([a], [b]) => a - b)
		.map(([year, yearSongs]) => {
			const matchingCount = yearSongs.filter(({ coverage }) =>
				coverage.progressionCounts.some(
					(p) => p.isCore && p.name === progressionName
				)
			).length;
			return { year, percent: round((matchingCount / yearSongs.length) * 100) };
		});
};

// A roman numeral's root, dropping extensions and inversions
// (e.g. "V7/3" → "V", "bVIImaj7" → "bVII").
const ROMAN_ROOT = /^[b#]?(?:VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)/;

// One row per chord root: its share of every chord in every song section,
// most common first. Counts chord changes, not time held.
const buildChordShares = () => {
	const counts = new Map<string, number>();
	for (const song of songs) {
		for (const section of song.sections) {
			for (const token of section.romanTokens) {
				const chord = token.match(ROMAN_ROOT)?.[0] ?? token;
				counts.set(chord, (counts.get(chord) ?? 0) + 1);
			}
		}
	}
	const total = [...counts.values()].reduce((sum, count) => sum + count, 0);
	return [...counts]
		.sort(([, a], [, b]) => b - a)
		.map(([chord, count]) => ({
			chord,
			count,
			percent: round((count / total) * 100)
		}));
};

// Whether a song contains any of these core progressions at least once.
const hasAnyProgression = (
	coverage: (typeof coverages)[number],
	names: readonly string[]
) => coverage.progressionCounts.some((p) => p.isCore && names.includes(p.name));

const songSharePercent = (names: readonly string[]) =>
	round(
		(coverages.filter((coverage) => hasAnyProgression(coverage, names)).length /
			songs.length) *
			100
	);

// A progression in one decade's songs vs. every other decade's: its share
// of the decade's songs, and how many times its share elsewhere that is.
const decadeShare = (name: string, decadeStart: number) => {
	const inDecade = { songs: 0, matching: 0 };
	const elsewhere = { songs: 0, matching: 0 };
	songs.forEach((song, i) => {
		if (song.year === undefined) return;
		const year = toCalendarYear(song.year);
		const bucket =
			year >= decadeStart && year < decadeStart + 10 ? inDecade : elsewhere;
		bucket.songs++;
		if (hasAnyProgression(coverages[i], [name])) bucket.matching++;
	});
	const sharePercent = (inDecade.matching / inDecade.songs) * 100;
	const elsewherePercent = (elsewhere.matching / elsewhere.songs) * 100;
	// The decade's year with the highest share (as its by-year chart draws it).
	const peak = buildProgressionShareByYear(name)()
		.filter(({ year }) => year >= decadeStart && year < decadeStart + 10)
		.reduce((best, row) => (row.percent > best.percent ? row : best));
	return {
		sharePercent: round(sharePercent),
		timesOtherDecades: round(sharePercent / elsewherePercent),
		peakYear: peak.year,
		peakYearSharePercent: peak.percent
	};
};

// A progression in the songs from before endYear vs. the whole dataset.
const shareBefore = (name: string, endYear: number) => {
	const early = songs.flatMap((song, i) =>
		song.year !== undefined && toCalendarYear(song.year) < endYear
			? [coverages[i]]
			: []
	);
	const matching = early.filter((coverage) =>
		hasAnyProgression(coverage, [name])
	).length;
	const sharePercent = (matching / early.length) * 100;
	return {
		sharePercent: round(sharePercent),
		timesOverall: round(sharePercent / songSharePercent([name]))
	};
};

// Each decade's share of songs that are effectively one progression (the
// "≈1" band of the story's by-decade chart).
const oneProgressionSharesByDecade = () =>
	Object.fromEntries(
		computeHomogeneityHistory(
			buildSongHomogeneityRows(coverages, songByKey)
		).map(({ decade, bandSharePercents }) => [
			`${decade}s`,
			round(bandSharePercents.single)
		])
	);

// The numbers quoted in the story's text (see copy.ts), in one object.
const buildStoryStats = () => {
	const chordShares = buildChordShares();
	const chordPercent = (chord: string) =>
		chordShares.find((row) => row.chord === chord)?.percent ?? 0;
	const years = songs.flatMap(({ year }) =>
		year === undefined ? [] : [toCalendarYear(year)]
	);
	return {
		songCount: songs.length,
		firstYear: Math.min(...years),
		lastYear: Math.max(...years),
		axisExampleCount: AXIS_EXAMPLE_SONG_KEYS.filter((songKey) =>
			songByKey.has(songKey)
		).length,
		axisOfAwesomeSongSharePercent: songSharePercent(["axis of awesome"]),
		axisOfAwesomeClusterSharePercent: clusterSharePercent("axis of awesome"),
		fourChordsFamilySongSharePercent: songSharePercent(FOUR_CHORDS_FAMILY),
		primaryChordsSharePercent: round(
			chordPercent("I") + chordPercent("IV") + chordPercent("V")
		),
		axisOfAwesomeIn2000s: decadeShare("axis of awesome", 2000),
		dooWopIn50sAnd60s: shareBefore("doo wop", 1970),
		oneProgressionSharePercentByDecade: oneProgressionSharesByDecade()
	};
};

// Each decade's top signature progression (most over-represented vs. the whole
// corpus), as ranked on the history page.
const decadeHistory = computeDecadeHistory(coverages, songByKey);
const signatureCharts = decadeHistory
	.filter(({ decade }) => !POOLED_EARLY_DECADES.includes(decade))
	.flatMap(({ decadeLabel, signatures }) => {
		const name = SIGNATURE_OVERRIDES[decadeLabel] ?? signatures[0]?.name;
		if (!name) return [];
		console.log(
			`${decadeLabel} signature: ${name}${SIGNATURE_OVERRIDES[decadeLabel] ? " (override)" : ""}`
		);
		return [
			{
				file: byYearFile(name, decadeLabel),
				build: buildProgressionShareByYear(name)
			}
		];
	});

const charts: { file: string; build: () => object[] }[] = [
	{ file: "top-progressions.csv", build: buildTopProgressions },
	{ file: "chord-shares.csv", build: buildChordShares },
	{
		file: byYearFile("axis of awesome"),
		build: buildProgressionShareByYear("axis of awesome")
	},
	{
		file: byYearFile("doo wop"),
		build: buildProgressionShareByYear("doo wop")
	},
	...signatureCharts
];

// Everything is computed before any file is touched, so a failed run leaves
// the old ones in place.
const builtCharts = charts.map(({ file, build }) => ({ file, rows: build() }));
const stats = buildStoryStats();

fs.mkdirSync(OUTPUT_DIR, { recursive: true });
// A decade's signature can change between runs, so clear the old decade files
// rather than leaving a stale one for the chart to pick up.
for (const file of fs.readdirSync(OUTPUT_DIR)) {
	if (isDecadeByYearFile(file)) fs.rmSync(path.join(OUTPUT_DIR, file));
}
console.log(`${songs.length} songs`);
builtCharts.forEach(({ file, rows }) => {
	const outputPath = path.join(OUTPUT_DIR, file);
	fs.writeFileSync(outputPath, csvFormat(rows) + "\n");
	console.log(`${rows.length} rows → ${path.relative(ROOT, outputPath)}`);
});

const statsPath = path.join(OUTPUT_DIR, "story-stats.json");
fs.writeFileSync(statsPath, JSON.stringify(stats, null, "\t") + "\n");
console.log(stats, `→ ${path.relative(ROOT, statsPath)}`);
