import { describe, expect, it } from "vitest";
import {
	boxesOverlap,
	placeCenteredLabels,
	placeNearestBlocks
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
