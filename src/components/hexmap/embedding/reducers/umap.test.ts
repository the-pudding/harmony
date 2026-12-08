import { describe, expect, it } from "vitest";
import { runUmap } from "./umap.js";

// Three tight groups of 10 rows each, along different axes.
const matrix = Array.from({ length: 30 }, (_, row) => {
	const group = Math.floor(row / 10);
	return [0, 1, 2].map((axis) => (axis === group ? 1 : 0.02 * (row % 10)));
});

describe("runUmap with pinned rows", () => {
	it("is the same as before when nothing is pinned", () => {
		expect(runUmap(matrix).coords).toEqual(runUmap(matrix).coords);
	});

	it("keeps pinned rows exactly in place and places free rows near their neighbors", () => {
		const fresh = runUmap(matrix).coords;
		// Pin everything except row 5 (group 0).
		const pinnedCoords = fresh.map((coords, row) =>
			row === 5 ? null : [coords.x, coords.y]
		);
		const pinned = runUmap(matrix, 2, { pinnedCoords }).coords;

		pinned.forEach((coords, row) => {
			if (row !== 5) expect(coords).toEqual(fresh[row]);
		});
		const distance = (
			a: { x: number; y: number },
			b: { x: number; y: number }
		) => Math.hypot(a.x - b.x, a.y - b.y);
		const toOwnGroup = Math.min(
			...[0, 1, 2, 3, 4, 6].map((row) => distance(pinned[5], fresh[row]))
		);
		const toOtherGroups = Math.min(
			...[10, 15, 20, 25].map((row) => distance(pinned[5], fresh[row]))
		);
		expect(toOwnGroup).toBeLessThan(toOtherGroups);
	});
});
