import { describe, expect, it } from "vitest";
import { constellationEdges } from "./constellation.js";

describe("constellationEdges", () => {
	it("joins every point with one line fewer than there are points", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 10, y: 0 },
			{ x: 100, y: 0 },
			{ x: 0, y: 12 }
		];
		const edges = constellationEdges(points);
		expect(edges).toHaveLength(3);
		const reached = new Set([0]);
		for (let pass = 0; pass < edges.length; pass++) {
			for (const [a, b] of edges) {
				if (reached.has(a) || reached.has(b)) {
					reached.add(a);
					reached.add(b);
				}
			}
		}
		expect(reached.size).toBe(4);
	});

	it("links each point to a near neighbor, not across the map", () => {
		const points = [
			{ x: 0, y: 0 },
			{ x: 10, y: 0 },
			{ x: 100, y: 0 }
		];
		const edges = constellationEdges(points).map(([a, b]) =>
			[a, b].sort().join("-")
		);
		expect(edges.sort()).toEqual(["0-1", "1-2"]);
	});

	it("draws nothing for fewer than two points", () => {
		expect(constellationEdges([{ x: 0, y: 0 }])).toEqual([]);
	});
});
