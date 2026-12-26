import {
	clusterEllipseBoundingRadius,
	fitClusterEllipse2D
} from "../../../embedding/clustering/clusterBounds.js";
import type { DensityCluster } from "../../../embedding/clustering/densityClusters.js";
import { clusterAnnotationAlpha } from "../../clusterAnnotationStyle.js";
import {
	CLUSTER_DASH_PATTERN,
	CLUSTER_DEEMPHASIZED_STROKE_ALPHA,
	CLUSTER_LABEL_COLOR,
	CLUSTER_LABEL_FONT,
	CLUSTER_LABEL_GAP,
	CLUSTER_NAME_COLOR,
	clusterNameFont,
	CLUSTER_RADIUS_PADDING,
	CLUSTER_STROKE_COLOR,
	CLUSTER_STROKE_WIDTH,
	CLUSTER_UNNAMED_STROKE_ALPHA,
	FAMILY_INVOLVEMENT_THRESHOLD,
	NOT_PLAYING_ALPHA
} from "../constants.js";
import { lerp, type Spotlight } from "../pointStyle.js";
import type { ClusterHit, Point2D } from "../types.js";
import { screenOfIndex, type Scene } from "./scene.js";

export type ClusterOutlineOptions = {
	clusters: readonly DensityCluster[];
	// Each cluster's songs by index, parallel to clusters.
	memberIndexes: readonly (readonly number[])[];
	names: ReadonlyMap<string, string>;
	emphasizedClusterHashes: Set<string> | null;
	// A cluster mostly outside this set draws faintly, unnamed.
	familyEmphasisSongKeys: Set<string> | null;
	showNames: boolean;
	// The cluster to show a song count under, if any.
	countClusterHash: string | null;
	// How much of each ellipse is drawn, 0 to 1, as it draws on.
	drawnFraction: number;
	// Fades clusters without the spotlit song along with their dots.
	spotlight: Spotlight;
	// Each cluster's annotation alpha, in place of the spotlight's alone
	// (e.g. also fading clusters other than a selected one).
	annotationAlpha?: ((cluster: DensityCluster) => number) | null;
	// Scales every outline (stroke and name) but activeClusterHashes' (1:
	// none), or each by its cluster's hash.
	restingOutlineAlpha?: number | ((clusterHash: string) => number);
	activeClusterHashes?: ReadonlySet<string> | null;
};

// How much a cluster's annotations fade while a song is spotlit, like its
// dots: not at all if the spotlit song is one of its own.
export const clusterSpotlightAlpha = (
	cluster: DensityCluster,
	spotlight: Spotlight
): number => {
	if (spotlight.fade === 0) return 1;
	let spotlitEmphasis = 0;
	for (const songKey of cluster.songKeys) {
		const emphasis = spotlight.emphasis.get(songKey) ?? 0;
		if (emphasis > spotlitEmphasis) spotlitEmphasis = emphasis;
	}
	return lerp(1, NOT_PLAYING_ALPHA, spotlight.fade * (1 - spotlitEmphasis));
};

// Each cluster's ellipse, fit to its shown songs' current screen
// positions, for hit-testing without drawing (see drawClusterOutlines).
export const clusterEllipseHits = (
	scene: Scene,
	clusters: readonly DensityCluster[],
	memberIndexes: readonly (readonly number[])[]
): ClusterHit[] =>
	clusters.flatMap((cluster, clusterIndex) => {
		const screenPositions: Point2D[] = [];
		for (const index of memberIndexes[clusterIndex]) {
			if (scene.alpha[index] > 0) {
				screenPositions.push(screenOfIndex(scene, index));
			}
		}
		if (screenPositions.length === 0) return [];
		const ellipse = fitClusterEllipse2D(
			screenPositions,
			CLUSTER_RADIUS_PADDING
		);
		return ellipse ? [{ cluster, geometry: ellipse }] : [];
	});

// Dashed ellipses around each cluster, fit to its songs' current screen
// positions so they animate along with their dots, with each name above.
// Returns each drawn cluster's ellipse for hit-testing.
export const drawClusterOutlines = (
	scene: Scene,
	{
		clusters,
		memberIndexes,
		names,
		emphasizedClusterHashes,
		familyEmphasisSongKeys,
		showNames,
		countClusterHash,
		drawnFraction,
		spotlight,
		annotationAlpha = null,
		restingOutlineAlpha = 1,
		activeClusterHashes = null
	}: ClusterOutlineOptions
): ClusterHit[] => {
	const { context } = scene;
	const hits: ClusterHit[] = [];
	for (let clusterIndex = 0; clusterIndex < clusters.length; clusterIndex++) {
		const cluster = clusters[clusterIndex];
		const screenPositions: Point2D[] = [];
		for (const index of memberIndexes[clusterIndex]) {
			if (scene.alpha[index] > 0) {
				screenPositions.push(screenOfIndex(scene, index));
			}
		}
		if (screenPositions.length === 0) continue;

		const ellipse = fitClusterEllipse2D(
			screenPositions,
			CLUSTER_RADIUS_PADDING
		);
		if (!ellipse) continue;
		const boundingRadius = clusterEllipseBoundingRadius(ellipse);
		hits.push({ cluster, geometry: ellipse });

		const heavilyInvolvesFamily =
			!familyEmphasisSongKeys ||
			cluster.songKeys.filter((songKey) => familyEmphasisSongKeys.has(songKey))
				.length /
				cluster.songKeys.length >=
				FAMILY_INVOLVEMENT_THRESHOLD;

		const name = heavilyInvolvesFamily ? names.get(cluster.hash) : undefined;
		const strokeAlpha =
			(!heavilyInvolvesFamily
				? CLUSTER_DEEMPHASIZED_STROKE_ALPHA
				: clusterAnnotationAlpha(
						emphasizedClusterHashes,
						cluster.hash,
						name !== undefined,
						CLUSTER_UNNAMED_STROKE_ALPHA
					)) *
			(annotationAlpha
				? annotationAlpha(cluster)
				: clusterSpotlightAlpha(cluster, spotlight));

		const restingAlpha = activeClusterHashes?.has(cluster.hash)
			? 1
			: typeof restingOutlineAlpha === "number"
				? restingOutlineAlpha
				: restingOutlineAlpha(cluster.hash);
		context.globalAlpha = strokeAlpha * restingAlpha;
		context.setLineDash(CLUSTER_DASH_PATTERN);
		context.strokeStyle = CLUSTER_STROKE_COLOR;
		context.lineWidth = CLUSTER_STROKE_WIDTH;
		context.beginPath();
		context.ellipse(
			ellipse.centroid.x,
			ellipse.centroid.y,
			ellipse.semiAxisX,
			ellipse.semiAxisY,
			ellipse.rotationRadians,
			0,
			Math.PI * 2 * drawnFraction
		);
		context.stroke();
		context.setLineDash([]);
		context.globalAlpha = 1;

		if (name && showNames) {
			context.globalAlpha = strokeAlpha * restingAlpha;
			context.fillStyle = CLUSTER_NAME_COLOR;
			context.font = clusterNameFont();
			context.textAlign = "center";
			context.textBaseline = "alphabetic";
			context.fillText(
				name,
				ellipse.centroid.x,
				ellipse.centroid.y - boundingRadius - CLUSTER_LABEL_GAP
			);
		}

		if (countClusterHash === cluster.hash) {
			context.globalAlpha = strokeAlpha;
			context.fillStyle = CLUSTER_LABEL_COLOR;
			context.font = CLUSTER_LABEL_FONT;
			context.textAlign = "center";
			context.textBaseline = "top";
			context.fillText(
				`${screenPositions.length}`,
				ellipse.centroid.x,
				ellipse.centroid.y + boundingRadius + CLUSTER_LABEL_GAP
			);
			context.textBaseline = "alphabetic";
		}
	}
	return hits;
};

type ScreenBox = { left: number; top: number; right: number; bottom: number };

// Room kept between the outlines and names pickUnoverlappedClusters keeps.
const UNOVERLAPPED_PADDING = 8;

// The screen boxes a drawn cluster takes: its outline's, and its name's
// above it (where drawClusterOutlines puts it), if it has one.
const clusterBoxes = (
	context: CanvasRenderingContext2D,
	{ geometry }: ClusterHit,
	name: string | undefined
): ScreenBox[] => {
	const { centroid, semiAxisX, semiAxisY, rotationRadians } = geometry;
	const cos = Math.cos(rotationRadians);
	const sin = Math.sin(rotationRadians);
	const halfWidth = Math.hypot(semiAxisX * cos, semiAxisY * sin);
	const halfHeight = Math.hypot(semiAxisX * sin, semiAxisY * cos);
	const boxes: ScreenBox[] = [
		{
			left: centroid.x - halfWidth,
			right: centroid.x + halfWidth,
			top: centroid.y - halfHeight,
			bottom: centroid.y + halfHeight
		}
	];
	if (name) {
		context.font = clusterNameFont();
		const metrics = context.measureText(name);
		const baseline =
			centroid.y - clusterEllipseBoundingRadius(geometry) - CLUSTER_LABEL_GAP;
		boxes.push({
			left: centroid.x - metrics.width / 2,
			right: centroid.x + metrics.width / 2,
			top: baseline - metrics.actualBoundingBoxAscent,
			bottom: baseline + metrics.actualBoundingBoxDescent
		});
	}
	return boxes;
};

const boxesOverlap = (a: ScreenBox, b: ScreenBox, padding: number): boolean =>
	a.left < b.right + padding &&
	b.left < a.right + padding &&
	a.top < b.bottom + padding &&
	b.top < a.bottom + padding;

// Of hits, in order of priority, the ones whose outline and name can all be
// drawn without touching each other (as they sit on screen now, so zooming
// changes which fit): each is kept unless it would overlap one kept before it.
// The kept clusters (hashes) go first, so ones already shown stay while they
// still fit instead of trading places with their neighbors as the view moves,
// and a new one needs twice the room, so one on the edge of fitting doesn't
// flicker in and out.
export const pickUnoverlappedClusters = (
	context: CanvasRenderingContext2D,
	hits: readonly ClusterHit[],
	names: ReadonlyMap<string, string>,
	kept: ReadonlySet<string> = new Set()
): Set<string> => {
	const taken: ScreenBox[] = [];
	const picked = new Set<string>();
	const ordered = [
		...hits.filter((hit) => kept.has(hit.cluster.hash)),
		...hits.filter((hit) => !kept.has(hit.cluster.hash))
	];
	for (const hit of ordered) {
		const boxes = clusterBoxes(context, hit, names.get(hit.cluster.hash));
		const padding = kept.has(hit.cluster.hash)
			? UNOVERLAPPED_PADDING
			: UNOVERLAPPED_PADDING * 2;
		if (
			boxes.some((box) =>
				taken.some((other) => boxesOverlap(box, other, padding))
			)
		)
			continue;
		taken.push(...boxes);
		picked.add(hit.cluster.hash);
	}
	return picked;
};
