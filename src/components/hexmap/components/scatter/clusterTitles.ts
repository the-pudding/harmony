// Where each cluster's title (name over chords) goes at dot zoom: centered
// under its outline, biggest clusters first, skipping any that would run
// into one already placed. One cluster (the one the user picked) can be
// "merged": its full-size player stands in for its title, so its spot is
// returned separately and its bigger box is kept clear.
import {
	CLUSTER_LABEL_GAP,
	SMALL_TITLE_ZOOM,
	clusterLabelPx
} from "./constants.js";
import { boxesOverlap } from "./labelPlacement.js";
import { normalizeName } from "./clusterNames.js";
import type { Box, ClusterHit } from "./types.js";

export type ClusterTitleSpot = {
	hash: string;
	name: string;
	// Top center of the title, in the scatter's pixels.
	x: number;
	y: number;
	songCount: number;
	// The name's size (px on screen), like the cluster's hex label.
	px: number;
	// Faded with the cluster's outline while another cluster's song plays.
	opacity: number;
};

// Small titles' names are this many times their px tall (ClusterTitle
// sets it), so a name's middle is half that below its title's top.
export const TITLE_NAME_LINE_HEIGHT = 1.2;
export const titleNameCenterY = (spot: ClusterTitleSpot): number =>
	spot.y + (spot.px * TITLE_NAME_LINE_HEIGHT) / 2;

// Rough title sizes, since titles are placed before they're rendered:
// small ones are ClusterTitle at SMALL_TITLE_ZOOM (their names at their
// px), the merged one full size with arrows. Overestimates a little so
// neighbors don't touch.
const FULL_CHAR_WIDTH = 16;
const FULL_ARROWS_WIDTH = 120;
const FULL_MIN_WIDTH = 280;
const FULL_HEIGHT = 130;
// A character's width per px of name.
const SMALL_CHAR_WIDTH_PER_PX = 0.6;
const SMALL_MIN_WIDTH = 120;
// The chords under a small title's name, with the gap above them.
const SMALL_CHORDS_HEIGHT = (16 + 56) * SMALL_TITLE_ZOOM;
const TITLE_PADDING = 8;

// Each named cluster's title spot, just under the lowest point of its
// (possibly rotated) outline.
export const clusterTitleSpots = (
	hits: readonly ClusterHit[],
	names: ReadonlyMap<string, string>,
	opacityFor: (hit: ClusterHit) => number = () => 1,
	// The biggest cluster's song count, for sizing names.
	mostSongs = 1
): ClusterTitleSpot[] =>
	hits.flatMap((hit) => {
		const { cluster, geometry } = hit;
		const name = names.get(cluster.hash);
		if (!name) return [];
		const { centroid, semiAxisX, semiAxisY, rotationRadians } = geometry;
		const halfHeight = Math.hypot(
			semiAxisX * Math.sin(rotationRadians),
			semiAxisY * Math.cos(rotationRadians)
		);
		return [
			{
				hash: cluster.hash,
				name,
				x: centroid.x,
				y: centroid.y + halfHeight + CLUSTER_LABEL_GAP,
				songCount: cluster.songKeys.length,
				px: clusterLabelPx(cluster.songKeys.length, mostSongs),
				opacity: opacityFor(hit)
			}
		];
	});

const boxFor = (spot: ClusterTitleSpot, full: boolean): Box => {
	const width = full
		? Math.max(
				spot.name.length * FULL_CHAR_WIDTH + FULL_ARROWS_WIDTH,
				FULL_MIN_WIDTH
			)
		: Math.max(
				spot.name.length * spot.px * SMALL_CHAR_WIDTH_PER_PX,
				SMALL_MIN_WIDTH
			);
	return {
		left: spot.x - width / 2 - TITLE_PADDING,
		right: spot.x + width / 2 + TITLE_PADDING,
		top: spot.y - TITLE_PADDING,
		bottom:
			spot.y +
			(full
				? FULL_HEIGHT
				: spot.px * TITLE_NAME_LINE_HEIGHT + SMALL_CHORDS_HEIGHT) +
			TITLE_PADDING
	};
};

export const placeClusterTitles = (
	spots: readonly ClusterTitleSpot[],
	{
		width,
		height,
		mergedName = null,
		bottom = height
	}: {
		width: number;
		height: number;
		mergedName?: string | null;
		// Small titles must end above this, e.g. where a panel covers the map.
		bottom?: number;
	}
): { titles: ClusterTitleSpot[]; merged: ClusterTitleSpot | null } => {
	const inView = (spot: ClusterTitleSpot) =>
		spot.x >= 0 && spot.x <= width && spot.y >= 0 && spot.y <= height;
	const bySize = [...spots].sort((a, b) => b.songCount - a.songCount);
	const mergedKey = mergedName === null ? null : normalizeName(mergedName);
	const isMerged = (spot: ClusterTitleSpot) =>
		mergedKey !== null && normalizeName(spot.name) === mergedKey;

	// Clusters can repeat a name; the biggest is the one picked.
	const mergedSpot = bySize.find(isMerged) ?? null;
	const merged = mergedSpot && inView(mergedSpot) ? mergedSpot : null;
	const placedBoxes: Box[] = merged ? [boxFor(merged, true)] : [];

	const titles: ClusterTitleSpot[] = [];
	for (const spot of bySize) {
		if (isMerged(spot) || !inView(spot)) continue;
		const box = boxFor(spot, false);
		if (box.bottom > bottom) continue;
		if (placedBoxes.some((placed) => boxesOverlap(placed, box))) continue;
		placedBoxes.push(box);
		titles.push(spot);
	}
	return { titles, merged };
};
