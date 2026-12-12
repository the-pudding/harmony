import { describe, expect, it } from "vitest";
import {
	boxesOverlap,
	placeCenteredLabels,
	placeNearestBlocks,
	placeStackedBlocks
} from "./labelPlacement.js";

const options = {
	measure: (text: string) => text.length * 8,
	width: 400,
	height: 300,
	paddingX: 4,
	paddingY: 10,
	repeatDistance: 0
};
// Two labels on the same spot, and one off the canvas's right edge.
const requests = [
	{ item: 1, text: "whatcha say", x: 200, y: 150 },
	{ item: 2, text: "doo wop", x: 205, y: 152 },
	{ item: 3, text: "viva la vida", x: 398, y: 40 }
];

describe("placeCenteredLabels", () => {
	it("drops labels that collide or fall off the canvas", () => {
		expect(
			placeCenteredLabels(requests, options).map(({ item }) => item)
		).toEqual([1]);
	});

	it("with keepAll, places every label, clear of the others and on the canvas", () => {
		const placed = placeCenteredLabels(requests, {
			...options,
			keepAll: true,
			extraBottom: 30
		});
		expect(placed.map(({ item }) => item)).toEqual([1, 2, 3]);
		for (const [i, a] of placed.entries()) {
			expect(a.box.left).toBeGreaterThanOrEqual(0);
			expect(a.box.right).toBeLessThanOrEqual(options.width);
			for (const b of placed.slice(i + 1))
				expect(boxesOverlap(a.box, b.box)).toBe(false);
		}
	});

	it("reserves extraBottom under each label", () => {
		const [placed] = placeCenteredLabels(requests.slice(0, 1), {
			...options,
			keepAll: true,
			extraBottom: 30
		});
		expect(placed.box.bottom - placed.y).toBe(options.paddingY + 30);
	});
});

describe("placeNearestBlocks", () => {
	const blocks = [
		{ item: 1, x: 200, y: 150, width: 160, height: 40 },
		{ item: 2, x: 205, y: 152, width: 160, height: 40 },
		{ item: 3, x: 390, y: 10, width: 120, height: 40 }
	];
	const placed = placeNearestBlocks(blocks, {
		width: 400,
		height: 300,
		gap: 6
	});

	it("keeps a free block at its spot", () => {
		expect([placed[0].x, placed[0].y]).toEqual([200, 150]);
	});

	it("moves a colliding block only as far as it must", () => {
		expect(boxesOverlap(placed[0].box, placed[1].box)).toBe(false);
		// Just under or over the first (40 tall + 6 gap), not off to a side.
		expect(Math.abs(placed[1].y - 150)).toBeLessThanOrEqual(46 + 4);
	});

	it("pulls blocks onto the canvas", () => {
		expect(placed[2].box.right).toBeLessThanOrEqual(400);
		expect(placed[2].box.top).toBeGreaterThanOrEqual(0);
	});
});

describe("placeNearestBlocks around its cluster's hexes", () => {
	const hex = (x: number, y: number) => ({
		left: x - 9,
		right: x + 9,
		top: y - 10,
		bottom: y + 10
	});
	// A 3x3 patch of hexes around (200, 150), bottom edge at 170.
	const own = [140, 150, 160].flatMap((y) =>
		[182, 200, 218].map((x) => hex(x, y))
	);
	const block = { x: 200, y: 150, width: 60, height: 20, own, reach: 12 };
	// The block itself, without the gap kept between blocks.
	const bare = ({ x, y }: { x: number; y: number }, reach = 0) => ({
		left: x - 30,
		right: x + 30,
		top: y - 10 - reach,
		bottom: y + 10
	});

	it("sits just beneath the cluster when it fits", () => {
		const [placed] = placeNearestBlocks([{ item: 1, ...block }], {
			width: 400,
			height: 300,
			gap: 6
		});
		expect(placed.x).toBe(200);
		// Clear of the hexes (with room for its name), but snug against them.
		expect(bare(placed, 12).top).toBeGreaterThanOrEqual(170);
		expect(bare(placed, 12).top).toBeLessThanOrEqual(173);
		for (const h of own) expect(boxesOverlap(bare(placed, 12), h)).toBe(false);
	});

	it("with no name room, sits right against the cluster", () => {
		const [placed] = placeNearestBlocks([{ item: 1, ...block, reach: 0 }], {
			width: 400,
			height: 300,
			gap: 6
		});
		expect(bare(placed).top).toBeGreaterThanOrEqual(170);
		expect(bare(placed).top).toBeLessThanOrEqual(173);
	});

	it("goes beside the cluster when there's no room beneath", () => {
		const [placed] = placeNearestBlocks([{ item: 1, ...block }], {
			width: 400,
			height: 185,
			gap: 6
		});
		expect(Math.abs(placed.x - 200)).toBeGreaterThan(30 + 27);
		for (const h of own) expect(boxesOverlap(bare(placed, 12), h)).toBe(false);
	});
});

describe("placeStackedBlocks", () => {
	const hex = (x: number, y: number) => ({
		left: x - 9,
		right: x + 9,
		top: y - 10,
		bottom: y + 10
	});
	// Three small clusters near each other, given out of vertical order.
	const placed = placeStackedBlocks(
		[
			{
				item: "low",
				x: 300,
				y: 220,
				width: 80,
				height: 20,
				own: [hex(300, 220)]
			},
			{
				item: "high",
				x: 320,
				y: 160,
				width: 60,
				height: 20,
				own: [hex(320, 160)]
			},
			{
				item: "mid",
				x: 290,
				y: 190,
				width: 80,
				height: 20,
				own: [hex(290, 190)]
			}
		],
		{ width: 600, height: 400, gap: 6, sideGap: 30 }
	);

	it("stacks them top to bottom in their clusters' order, left-aligned", () => {
		expect(placed.map(({ item }) => item)).toEqual(["high", "mid", "low"]);
		const lefts = placed.map(({ x, width }) => x - width / 2);
		expect(new Set(lefts).size).toBe(1);
		for (const [i, a] of placed.entries())
			for (const b of placed.slice(i + 1))
				expect(boxesOverlap(a.box, b.box)).toBe(false);
	});

	it("goes left of the clusters, leaders running to each one's hex", () => {
		for (const { box, leader, own } of placed) {
			expect(box.right).toBeLessThanOrEqual(281 - 30 + 3);
			expect(leader.from.x).toBe(box.right - 3);
			expect(leader.to.x).toBe(own![0].left);
		}
	});
});
