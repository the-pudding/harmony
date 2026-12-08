// Bakes HexMap's data (see src/data/hexMapSnapshot.ts) from static/data/songs.json:
// writes static/data/hexmap.json and static/data/song-shards/*.json.
// Run with `npm run hexmap` after songs.json, the progressions or the
// matching algorithm change.
//
// Songs whose coverage is unchanged keep their position from the current
// hexmap.json; only changed and new songs are laid out (around them), so a
// rebuild doesn't reshuffle the map. `npm run hexmap -- --fresh` lays out
// every song from scratch instead.
import fs from "fs";
import path from "path";
import type { SongInput } from "../src/chord-processing/types.js";
import { resolveSongKey } from "../src/chord-processing/songIdentity.js";
import { applyHandReviewedCorrections } from "../src/data/applyHandReviewedCorrections.js";
import { groupSongs } from "../src/data/songBrowser.js";
import { toCalendarYear } from "../src/data/songYear.js";
import { sortAllSongs } from "../src/data/songBrowserData.js";
import {
	SONG_SHARD_COUNT,
	songShardFor,
	type HexMapSnapshot
} from "../src/data/hexMapSnapshot.js";
import {
	computeHexMapClusters,
	decodeSnapshotCoverage
} from "../src/data/hexMapClusters.js";
import { hexMapInputsHash } from "../src/data/hexMapInputsHash.js";
import { computeSongCoverage } from "../src/routes/demo/define-chord-progression/compute-coverage-of-all-songs/computeSongCoverage.js";
import { computeHexMapLayout } from "../src/components/hexmap/embedding/hexMapLayout.js";

const ROOT = process.cwd();

// UMAP's floating-point results differ across Node major versions (same code
// and songs.json gave 76 clusters on Node 20, 79 on 22, 80 on 26), so
// everyone must build the committed map on the version in .node-version.
const pinnedNode = fs
	.readFileSync(path.join(ROOT, ".node-version"), "utf8")
	.trim()
	.replace(/^v/, "");
const major = (version: string) => version.replace(/^v/, "").split(".")[0];
if (major(process.version) !== major(pinnedNode)) {
	console.error(
		`build-hexmap: running Node ${process.version}, but .node-version pins v${pinnedNode}. ` +
			"The map layout depends on the Node version, so this build wouldn't match " +
			"anyone else's. Run `nvm use` (or your version manager's equivalent) first."
	);
	process.exit(1);
}
if (process.version.replace(/^v/, "") !== pinnedNode) {
	console.warn(
		`build-hexmap: Node ${process.version} differs from pinned v${pinnedNode} (same major, so it should match).`
	);
}
const SONGS_PATH = path.join(ROOT, "static/data/songs.json");
const SNAPSHOT_PATH = path.join(ROOT, "static/data/hexmap.json");
const SHARD_DIR = path.join(ROOT, "static/data/song-shards");
// Enough to keep positions well under a pixel apart at max zoom.
const COORD_DECIMALS = 5;
const COVERAGE_DECIMALS = 2;

const round = (value: number, decimals: number): number =>
	Number(value.toFixed(decimals));

const time = <T>(label: string, run: () => T): T => {
	const startedAt = performance.now();
	const result = run();
	console.log(`${label}: ${Math.round(performance.now() - startedAt)} ms`);
	return result;
};

const inputs: SongInput[] = applyHandReviewedCorrections(
	JSON.parse(fs.readFileSync(SONGS_PATH, "utf8"))
);
// Same order as the live pipeline (createAllSongsCoverageState's baseList),
// since UMAP's output depends on row order.
const songs = time("group", () => sortAllSongs(groupSongs(inputs)));
const coverages = time("coverage", () => songs.map(computeSongCoverage));
// The current map's positions for songs whose coverage hasn't changed.
const coverageSignature = (
	counts: readonly { name: string; coveragePercent: number }[]
): string =>
	JSON.stringify(
		counts.map(({ name, coveragePercent }) => [
			name,
			round(coveragePercent, COVERAGE_DECIMALS)
		])
	);
const pinnedPositions = ():
	| Map<string, { x: number; y: number }>
	| undefined => {
	if (process.argv.includes("--fresh") || !fs.existsSync(SNAPSHOT_PATH)) {
		return undefined;
	}
	const previous: HexMapSnapshot = JSON.parse(
		fs.readFileSync(SNAPSHOT_PATH, "utf8")
	);
	const previousSignature = new Map(
		previous.songKeys.map((songKey, index) => [
			songKey,
			coverageSignature(decodeSnapshotCoverage(previous, index))
		])
	);
	const indexBySongKey = new Map(
		previous.songKeys.map((songKey, index) => [songKey, index])
	);
	const pinned = new Map<string, { x: number; y: number }>();
	for (const entry of coverages) {
		const index = indexBySongKey.get(entry.songKey);
		if (
			index !== undefined &&
			previousSignature.get(entry.songKey) ===
				coverageSignature(entry.progressionCounts)
		) {
			pinned.set(entry.songKey, { x: previous.x[index], y: previous.y[index] });
		}
	}
	return pinned;
};
const pinned = pinnedPositions();
console.log(
	pinned
		? `kept ${pinned.size} of ${coverages.length} songs in place; laying out ${coverages.length - pinned.size}`
		: "laying out every song from scratch"
);
const coordsByKey = time("umap", () => computeHexMapLayout(coverages, pinned));

const progressionNames: string[] = [];
const progressionIndex = new Map<string, number>();
const indexFor = (name: string): number => {
	let index = progressionIndex.get(name);
	if (index === undefined) {
		index = progressionNames.length;
		progressionNames.push(name);
		progressionIndex.set(name, index);
	}
	return index;
};

const popularityBySongKey = new Map<string, number>();
for (const input of inputs) {
	const songKey = resolveSongKey(input);
	popularityBySongKey.set(
		songKey,
		Math.max(popularityBySongKey.get(songKey) ?? 0, input.popularityScore ?? 0)
	);
}

const yearBySongKey = new Map<string, number>();
for (const input of inputs) {
	const songKey = resolveSongKey(input);
	if (input.year !== undefined && !yearBySongKey.has(songKey)) {
		yearBySongKey.set(songKey, toCalendarYear(input.year));
	}
}

const placed = coverages.filter((entry) => coordsByKey.has(entry.songKey));
const columns = {
	songKeys: placed.map((entry) => entry.songKey),
	titles: placed.map((entry) => entry.title),
	artists: placed.map((entry) => entry.artists),
	x: placed.map((entry) =>
		round(coordsByKey.get(entry.songKey)!.x, COORD_DECIMALS)
	),
	y: placed.map((entry) =>
		round(coordsByKey.get(entry.songKey)!.y, COORD_DECIMALS)
	),
	progressionNames,
	progressions: placed.map((entry) =>
		entry.progressionCounts.flatMap((count) => [
			indexFor(count.name),
			round(count.coveragePercent, COVERAGE_DECIMALS)
		])
	),
	popularity: placed.map(
		(entry) => popularityBySongKey.get(entry.songKey) ?? 0
	),
	years: placed.map((entry) => yearBySongKey.get(entry.songKey) ?? 0)
};
// From the rounded columns, so these are exactly the clusters HexMap would
// compute from the file.
const snapshot: HexMapSnapshot = {
	...columns,
	clusters: time("clusters", () => computeHexMapClusters(columns)),
	inputsHash: hexMapInputsHash(inputs),
	nodeVersion: process.version
};
fs.writeFileSync(SNAPSHOT_PATH, JSON.stringify(snapshot));

const shards: SongInput[][] = Array.from(
	{ length: SONG_SHARD_COUNT },
	() => []
);
for (const input of inputs)
	shards[songShardFor(resolveSongKey(input))].push(input);
fs.rmSync(SHARD_DIR, { recursive: true, force: true });
fs.mkdirSync(SHARD_DIR, { recursive: true });
shards.forEach((shard, index) =>
	fs.writeFileSync(path.join(SHARD_DIR, `${index}.json`), JSON.stringify(shard))
);

const megabytes = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;
console.log(
	`${placed.length} songs, ${progressionNames.length} progressions → ${path.relative(ROOT, SNAPSHOT_PATH)} (${megabytes(fs.statSync(SNAPSHOT_PATH).size)})`
);
console.log(`${snapshot.clusters.length} clusters`);
console.log(`${SONG_SHARD_COUNT} shards → ${path.relative(ROOT, SHARD_DIR)}/`);
