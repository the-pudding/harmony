import type { Box, Point2D } from "./types.js";

export const boxesOverlap = (a: Box, b: Box): boolean =>
	a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

export const boxFitsWithin = (box: Box, width: number, height: number) =>
	box.left >= 0 && box.top >= 0 && box.right <= width && box.bottom <= height;

export const boxAround = (center: Point2D, radius: number): Box => ({
	left: center.x - radius,
	right: center.x + radius,
	top: center.y - radius,
	bottom: center.y + radius
});

export type MarkerLabelRequest<T> = {
	item: T;
	screen: Point2D;
	// The marker's radius; the label sits gap pixels past its edge.
	radius: number;
	textWidth: number;
	textHeight: number;
};

// Puts each label beside its marker: to the right if that's free, else
// left, above, or below. A spot is free when it covers no earlier label and
// no obstacle (the markers). One fully on the canvas is preferred, but one
// hanging off an edge still counts; a label with no free spot is dropped.
// Boxes include padding on every side.
export const placeMarkerLabels = <T>(
	requests: readonly MarkerLabelRequest<T>[],
	{
		obstacles,
		width,
		height,
		gap,
		padding
	}: {
		obstacles: readonly Box[];
		width: number;
		height: number;
		gap: number;
		padding: number;
	}
): { item: T; box: Box }[] => {
	const placed: { item: T; box: Box }[] = [];
	for (const { item, screen, radius, textWidth, textHeight } of requests) {
		const reach = radius + gap;
		const candidates: [number, number][] = [
			[screen.x + reach, screen.y - textHeight / 2],
			[screen.x - reach - textWidth, screen.y - textHeight / 2],
			[screen.x - textWidth / 2, screen.y - reach - textHeight],
			[screen.x - textWidth / 2, screen.y + reach]
		];
		const free = candidates
			.map(
				([left, top]): Box => ({
					left: left - padding,
					right: left + textWidth + padding,
					top: top - padding,
					bottom: top + textHeight + padding
				})
			)
			.filter(
				(box) =>
					!placed.some((other) => boxesOverlap(box, other.box)) &&
					!obstacles.some((other) => boxesOverlap(box, other))
			);
		const box =
			free.find((box) => boxFitsWithin(box, width, height)) ?? free[0];
		if (box) placed.push({ item, box });
	}
	return placed;
};

export type CenteredLabelRequest<T> = {
	item: T;
	text: string;
	// The label's center, in screen pixels.
	x: number;
	y: number;
};

// Places centered labels in order, skipping any that would fall off the
// canvas, overlap a label already placed, or repeat the text of a placed
// label within repeatDistance pixels. With keepAll, none is skipped: one
// that overlaps is nudged down or up until it's clear (or as clear as a few
// tries get it), and one off the canvas is pulled onto it. extraBottom
// reserves room under each label (e.g. for its chords).
export const placeCenteredLabels = <T>(
	requests: readonly CenteredLabelRequest<T>[],
	{
		measure,
		width,
		height,
		paddingX,
		paddingY,
		repeatDistance,
		keepAll = false,
		extraBottom = 0,
		halfHeightOf = () => 0
	}: {
		measure: (text: string) => number;
		width: number;
		height: number;
		paddingX: number;
		paddingY: number;
		repeatDistance: number;
		keepAll?: boolean;
		extraBottom?: number;
		// Each label's half height, added to paddingY above and below it.
		halfHeightOf?: (text: string) => number;
	}
): (CenteredLabelRequest<T> & { box: Box })[] => {
	const placed: (CenteredLabelRequest<T> & { box: Box })[] = [];
	for (const request of requests) {
		const { text, x, y } = request;
		if (
			placed.some(
				(other) =>
					other.text === text &&
					Math.hypot(other.x - x, other.y - y) < repeatDistance
			)
		) {
			continue;
		}
		const textWidth = measure(text);
		const padY = paddingY + halfHeightOf(text);
		const boxAt = (cx: number, cy: number): Box => ({
			left: cx - textWidth / 2 - paddingX,
			right: cx + textWidth / 2 + paddingX,
			top: cy - padY,
			bottom: cy + padY + extraBottom
		});
		const overlaps = (box: Box) =>
			placed.some((other) => boxesOverlap(box, other.box));
		const box = boxAt(x, y);
		if (!keepAll) {
			if (!boxFitsWithin(box, width, height)) continue;
			if (overlaps(box)) continue;
			placed.push({ ...request, box });
			continue;
		}
		// Onto the canvas, then clear of the others.
		const halfWidth = textWidth / 2 + paddingX;
		const cx = Math.min(
			Math.max(x, halfWidth),
			Math.max(halfWidth, width - halfWidth)
		);
		const clampY = (cy: number) =>
			Math.min(Math.max(cy, padY), Math.max(padY, height - padY - extraBottom));
		const step = box.bottom - box.top;
		const tries = [0, 1, -1, 2, -2, 3, -3].map((n) => clampY(y + n * step));
		const cy = tries.find((ty) => !overlaps(boxAt(cx, ty))) ?? tries[0];
		placed.push({ ...request, x: cx, y: cy, box: boxAt(cx, cy) });
	}
	return placed;
};

export type BlockRequest<T> = {
	item: T;
	// Where the block would ideally be centered, in screen pixels.
	x: number;
	y: number;
	width: number;
	height: number;
	// The hexes of the cluster it labels (screen boxes), which the block,
	// and the reach px above it (for its name), must never cover.
	own?: readonly Box[];
	reach?: number;
};

// Offsets (px) out to NEAREST_REACH, nearest first, NEAREST_STEP apart.
const NEAREST_STEP = 4;
const NEAREST_REACH = 240;
const nearestOffsets: [number, number][] = (() => {
	const steps = Math.floor(NEAREST_REACH / NEAREST_STEP);
	const offsets: [number, number][] = [];
	for (let i = -steps; i <= steps; i++) {
		for (let j = -steps; j <= steps; j++) {
			const dx = i * NEAREST_STEP;
			const dy = j * NEAREST_STEP;
			if (Math.hypot(dx, dy) <= NEAREST_REACH) offsets.push([dx, dy]);
		}
	}
	return offsets.sort(
		(a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])
	);
})();
// How far (px) a block keeps from its cluster's hexes.
const HEX_GAP = 2;
// Slides along one axis, nearest first: 0, +s, -s, +2s, ...
const slideOffsets: number[] = (() => {
	const offsets = [0];
	for (let d = NEAREST_STEP; d <= NEAREST_REACH; d += NEAREST_STEP)
		offsets.push(d, -d);
	return offsets;
})();

// Places every block (none is dropped), clear of the blocks placed before
// it (gap px apart) and of its own cluster's hexes: just beneath the
// cluster if it fits there, else beside it (whichever side is nearer),
// else at the nearest free spot. Each spot is first tried clear of every
// obstacle (the other labeled clusters' hexes) too. With no hexes given,
// a block goes at the nearest free spot within NEAREST_REACH, else its own.
export const placeNearestBlocks = <T>(
	requests: readonly BlockRequest<T>[],
	{
		width,
		height,
		gap,
		obstacles = [],
		taken = []
	}: {
		width: number;
		height: number;
		gap: number;
		obstacles?: readonly Box[];
		// Boxes already claimed (e.g. a stack's), kept clear like placed ones.
		taken?: readonly Box[];
	}
): (BlockRequest<T> & { box: Box })[] => {
	const placed: { box: Box }[] = taken.map((box) => ({ box }));
	const result: (BlockRequest<T> & { box: Box })[] = [];
	for (const request of requests) {
		const own = request.own ?? [];
		const reach = request.reach ?? 0;
		const halfWidth = request.width / 2 + gap / 2;
		const halfHeight = request.height / 2 + gap / 2;
		const clamp = (value: number, half: number, size: number) =>
			Math.min(Math.max(value, half), Math.max(half, size - half));
		const boxAt = (cx: number, cy: number): Box => ({
			left: cx - halfWidth,
			right: cx + halfWidth,
			top: cy - halfHeight,
			bottom: cy + halfHeight
		});
		// The block (HEX_GAP px around it) plus its name above, which hexes
		// must not touch.
		const hexHalfWidth = request.width / 2 + HEX_GAP;
		const hexHalfHeight = request.height / 2 + HEX_GAP;
		const hexBoxAt = (cx: number, cy: number): Box => ({
			left: cx - hexHalfWidth,
			right: cx + hexHalfWidth,
			top: cy - hexHalfHeight - reach,
			bottom: cy + hexHalfHeight
		});
		const clearOfBlocks = (cx: number, cy: number) => {
			const box = boxAt(cx, cy);
			return !placed.some((other) => boxesOverlap(box, other.box));
		};
		const clearOf = (cx: number, cy: number, hexes: readonly Box[]) => {
			const box = hexBoxAt(cx, cy);
			return !hexes.some((hex) => boxesOverlap(box, hex));
		};
		const onCanvas = (cx: number, cy: number) =>
			boxFitsWithin(hexBoxAt(cx, cy), width, height);

		// Directly beneath (or beside) the cluster, sliding along it from
		// its middle: the spot just past its farthest hex in that lane.
		const below = (dx: number): [number, number] | null => {
			const cx = request.x + dx;
			let edge = -Infinity;
			for (const hex of own)
				if (hex.left < cx + hexHalfWidth && hex.right > cx - hexHalfWidth)
					edge = Math.max(edge, hex.bottom);
			return edge === -Infinity
				? null
				: [cx, edge + reach + hexHalfHeight + 0.5];
		};
		const beside =
			(side: 1 | -1) =>
			(dy: number): [number, number] | null => {
				const cy = request.y + dy;
				const top = cy - hexHalfHeight - reach;
				const bottom = cy + hexHalfHeight;
				const row = own.filter((hex) => hex.top < bottom && hex.bottom > top);
				if (row.length === 0) return null;
				return side > 0
					? [Math.max(...row.map((hex) => hex.right)) + hexHalfWidth + 0.5, cy]
					: [Math.min(...row.map((hex) => hex.left)) - hexHalfWidth - 0.5, cy];
			};
		const rightGap = Math.max(...own.map((hex) => hex.right)) - request.x;
		const leftGap = request.x - Math.min(...own.map((hex) => hex.left));
		const sides =
			rightGap <= leftGap ? [beside(1), beside(-1)] : [beside(-1), beside(1)];

		const find = (
			lane: (offset: number) => [number, number] | null,
			hexes: readonly Box[]
		): [number, number] | null => {
			for (const offset of slideOffsets) {
				const spot = lane(offset);
				if (
					spot &&
					onCanvas(...spot) &&
					clearOfBlocks(...spot) &&
					clearOf(...spot, hexes)
				)
					return spot;
			}
			return null;
		};
		const nearest = (hexes: readonly Box[], strict: boolean) => {
			for (const [dx, dy] of nearestOffsets) {
				const cx = clamp(request.x + dx, halfWidth, width);
				const cy = clamp(request.y + dy, halfHeight + reach, height);
				if (clearOfBlocks(cx, cy) && (!strict || clearOf(cx, cy, hexes)))
					return [cx, cy] as [number, number];
			}
			return null;
		};

		let spot: [number, number] | null = null;
		if (own.length > 0) {
			const avoidAll = [...own, ...obstacles];
			for (const hexes of [avoidAll, own]) {
				spot =
					find(below, hexes) ?? find(sides[0], hexes) ?? find(sides[1], hexes);
				if (spot) break;
			}
			spot ??= nearest(own, true);
		}
		spot ??= nearest([], false) ?? [
			clamp(request.x, halfWidth, width),
			clamp(request.y, halfHeight, height)
		];
		const done = {
			...request,
			x: spot[0],
			y: spot[1],
			box: boxAt(spot[0], spot[1])
		};
		placed.push(done);
		result.push(done);
	}
	return result;
};

// The point of a box nearest p.
const nearestOnBox = (box: Box, p: Point2D): Point2D => ({
	x: Math.min(Math.max(p.x, box.left), box.right),
	y: Math.min(Math.max(p.y, box.top), box.bottom)
});

// Blocks whose clusters sit too close together to label one by one: a
// left-aligned column beside the clusters (left of them if it fits, else
// right), in the clusters' top-to-bottom order, each with a leader from its
// block's inner edge to its own cluster's nearest hex. The column keeps
// sideGap px from the clusters (room for the leaders) and is slid up or
// down, then outward, until it's on the canvas and clear of the taken
// boxes and obstacles.
export const placeStackedBlocks = <T>(
	requests: readonly (BlockRequest<T> & { own: readonly Box[] })[],
	{
		width,
		height,
		gap,
		sideGap,
		entryGap = gap,
		shiftY = 0,
		obstacles = [],
		taken = []
	}: {
		width: number;
		height: number;
		gap: number;
		sideGap: number;
		// Space between the column's blocks, and how far below the clusters'
		// middle the column is centered (before sliding to fit).
		entryGap?: number;
		shiftY?: number;
		obstacles?: readonly Box[];
		taken?: readonly Box[];
	}
): (BlockRequest<T> & {
	box: Box;
	leader: { from: Point2D; to: Point2D };
})[] => {
	const withHexes = requests.filter((request) => request.own.length > 0);
	if (withHexes.length === 0) return [];
	const middleY = (request: BlockRequest<T> & { own: readonly Box[] }) =>
		request.own.reduce((sum, hex) => sum + (hex.top + hex.bottom) / 2, 0) /
		request.own.length;
	const sorted = [...withHexes].sort((a, b) => middleY(a) - middleY(b));
	const hexes = sorted.flatMap((request) => request.own);
	const clusterLeft = Math.min(...hexes.map((hex) => hex.left));
	const clusterRight = Math.max(...hexes.map((hex) => hex.right));
	const clusterMiddle =
		sorted.reduce((sum, request) => sum + middleY(request), 0) / sorted.length +
		shiftY;
	const columnWidth = Math.max(...sorted.map((request) => request.width));
	const columnHeight =
		sorted.reduce((sum, request) => sum + request.height, 0) +
		entryGap * (sorted.length - 1);

	const columnAt = (left: number, top: number): Box => ({
		left: left - gap / 2,
		right: left + columnWidth + gap / 2,
		top: top - gap / 2,
		bottom: top + columnHeight + gap / 2
	});
	const fits = (box: Box) =>
		boxFitsWithin(box, width, height) &&
		!taken.some((other) => boxesOverlap(box, other)) &&
		!obstacles.some((other) => boxesOverlap(box, other)) &&
		!hexes.some((other) => boxesOverlap(box, other));

	const sides = [
		(out: number) => clusterLeft - sideGap - columnWidth - out,
		(out: number) => clusterRight + sideGap + out
	];
	let spot: { left: number; top: number; side: number } | null = null;
	search: for (const [side, leftAt] of sides.entries()) {
		for (let out = 0; out <= NEAREST_REACH; out += NEAREST_STEP * 4) {
			for (const dy of slideOffsets) {
				const left = leftAt(out);
				const top = clusterMiddle - columnHeight / 2 + dy;
				if (fits(columnAt(left, top))) {
					spot = { left, top, side };
					break search;
				}
			}
		}
	}
	spot ??= {
		left: Math.max(gap / 2, sides[0](0)),
		top: Math.min(
			Math.max(gap / 2, clusterMiddle - columnHeight / 2),
			Math.max(gap / 2, height - columnHeight - gap / 2)
		),
		side: 0
	};

	let top = spot.top;
	return sorted.map((request) => {
		const x = spot.left + request.width / 2;
		const y = top + request.height / 2;
		top += request.height + entryGap;
		const from = {
			x: spot.side === 0 ? spot.left + request.width : spot.left,
			y
		};
		const to = request.own
			.map((hex) => nearestOnBox(hex, from))
			.reduce((best, p) =>
				Math.hypot(p.x - from.x, p.y - from.y) <
				Math.hypot(best.x - from.x, best.y - from.y)
					? p
					: best
			);
		return {
			...request,
			x,
			y,
			box: {
				left: x - request.width / 2 - gap / 2,
				right: x + request.width / 2 + gap / 2,
				top: y - request.height / 2 - gap / 2,
				bottom: y + request.height / 2 + gap / 2
			},
			leader: { from, to }
		};
	});
};
