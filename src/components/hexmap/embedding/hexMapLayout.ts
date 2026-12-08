// The layout HexMap shows: plain "umap" over progression vectors, with the
// settings HexMap has always used. tasks/build-hexmap.ts bakes it into
// static/data/hexmap.json; createEmbeddingState computes the same thing live
// for the demos (method "umap", these options, this minDist).
import type { SongCoverageEntry } from "../../../routes/demo/define-chord-progression/compute-coverage-of-all-songs/computeSongCoverage.js";
import {
	buildProgressionVocabulary,
	buildSongVectors,
	DEFAULT_SONG_VECTOR_OPTIONS,
	toMatrix,
	type SongVectorOptions
} from "./vectors/index.js";
// Not ./reducers/index.js: that pulls in the browser-only reduce worker.
import { runUmap, UMAP_COMPONENT_COUNT_2D } from "./reducers/umap.js";
import type { Coords } from "./reducers/types.js";

export const HEX_MAP_VECTOR_OPTIONS: SongVectorOptions = {
	...DEFAULT_SONG_VECTOR_OPTIONS,
	weighting: "chords",
	useTfIdf: false,
	l2Normalize: true,
	weightChorus: false
};

export const HEX_MAP_UMAP_MIN_DIST = 0.05;

// `pinned`: positions to keep, by song key (an earlier layout's, for songs
// whose data hasn't changed). Those songs stay put and the rest are placed
// around them; without it, UMAP lays everything out from a random start.
export const computeHexMapLayout = (
	coverages: readonly SongCoverageEntry[],
	pinned?: ReadonlyMap<string, Coords>
): Map<string, Coords> => {
	const vectorSet = buildSongVectors(
		coverages,
		buildProgressionVocabulary(coverages),
		HEX_MAP_VECTOR_OPTIONS
	);
	const reduction = runUmap(
		toMatrix(vectorSet.vectors),
		UMAP_COMPONENT_COUNT_2D,
		{
			minDist: HEX_MAP_UMAP_MIN_DIST,
			pinnedCoords: pinned
				? vectorSet.vectors.map((vector) => {
						const coords = pinned.get(vector.songKey);
						return coords ? [coords.x, coords.y] : null;
					})
				: undefined
		}
	);
	return new Map(
		vectorSet.vectors.map((vector, index) => [
			vector.songKey,
			reduction.coords[index] ?? { x: 0, y: 0 }
		])
	);
};
