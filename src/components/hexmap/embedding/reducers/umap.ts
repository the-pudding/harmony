import { UMAP } from "umap-js";
import { cosineSimilarity } from "../vectors/nearestNeighbors.js";
import { preReduce } from "./preReduce.js";
import {
	EMPTY_REDUCTION_RESULT,
	type ReductionResult,
	type UmapOptions
} from "./types.js";

export const UMAP_RANDOM_SEED = 42;
export const UMAP_NEIGHBOR_COUNT = 15;
export const UMAP_MIN_DISTANCE = 0.15;
export const UMAP_SPREAD = 1.2;
export const UMAP_COMPONENT_COUNT_2D = 2;
export const UMAP_COMPONENT_COUNT_3D = 3;

const MIN_ROWS_FOR_UMAP = 3;
const MIN_NEIGHBORS = 2;

// Deterministic PRNG so re-running the same corpus yields the same layout.
const seededRandom = (seed: number): (() => number) => {
	let state = seed >>> 0;
	return () => {
		state = (state + 0x6d2b79f5) >>> 0;
		const mixed = Math.imul(state ^ (state >>> 15), 1 | state);
		const scrambled =
			(mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
		return ((scrambled ^ (scrambled >>> 14)) >>> 0) / 4294967296;
	};
};

const cosineDistance = (first: number[], second: number[]): number =>
	1 - cosineSimilarity(first, second);

type UmapInternals = { knnIndices: number[][] };

// Puts pinned rows at their positions and free rows at the mean of their
// pinned neighbors, in place (UMAP's optimizer holds the same arrays).
// Returns a function that puts the pinned rows back, for after each epoch.
const pinRows = (
	umap: UMAP,
	pinnedCoords: ReadonlyArray<readonly number[] | null>
): (() => void) => {
	const embedding = umap.getEmbedding();
	const neighbors = (umap as unknown as UmapInternals).knnIndices;
	const place = (row: number[], starts: (readonly number[])[]) => {
		for (let d = 0; d < row.length; d++) {
			row[d] = starts.reduce((sum, s) => sum + (s[d] ?? 0), 0) / starts.length;
		}
	};
	embedding.forEach((row, index) => {
		if (pinnedCoords[index] !== null) return;
		const starts = neighbors[index].flatMap((neighbor) => {
			const pinned = pinnedCoords[neighbor];
			return pinned === null || neighbor === index ? [] : [pinned];
		});
		if (starts.length > 0) place(row, starts);
	});
	const repin = () =>
		embedding.forEach((row, index) => {
			const pinned = pinnedCoords[index];
			if (pinned !== null) place(row, [pinned]);
		});
	repin();
	return repin;
};

export const runUmap = (
	matrix: number[][],
	componentCount: number = UMAP_COMPONENT_COUNT_2D,
	options: UmapOptions = {}
): ReductionResult => {
	if (matrix.length < MIN_ROWS_FOR_UMAP || (matrix[0]?.length ?? 0) === 0) {
		return EMPTY_REDUCTION_RESULT;
	}

	const inputMatrix =
		options.preReduceComponents !== undefined
			? preReduce(matrix, options.preReduceComponents)
			: matrix;

	const nNeighbors = Math.max(
		MIN_NEIGHBORS,
		Math.min(options.nNeighbors ?? UMAP_NEIGHBOR_COUNT, inputMatrix.length - 1)
	);

	const umap = new UMAP({
		nComponents: componentCount,
		nNeighbors,
		minDist: options.minDist ?? UMAP_MIN_DISTANCE,
		spread: options.spread ?? UMAP_SPREAD,
		distanceFn: cosineDistance,
		random: seededRandom(UMAP_RANDOM_SEED)
	});

	if (
		options.supervisedLabels &&
		options.supervisedLabels.length === inputMatrix.length &&
		(options.supervisedWeight ?? 0) > 0
	) {
		umap.setSupervisedProjection(options.supervisedLabels, {
			targetWeight: options.supervisedWeight
		});
	}

	const epochCount = umap.initializeFit(inputMatrix);
	const repin =
		options.pinnedCoords?.length === inputMatrix.length
			? pinRows(umap, options.pinnedCoords)
			: null;
	for (let epoch = 0; epoch < epochCount; epoch++) {
		umap.step();
		repin?.();
	}

	return {
		coords: umap
			.getEmbedding()
			.map(([x, y, z]) =>
				componentCount >= UMAP_COMPONENT_COUNT_3D
					? { x, y: y ?? 0, z: z ?? 0 }
					: { x, y: y ?? 0 }
			),
		componentLoadings: null,
		explainedVariance: null
	};
};
