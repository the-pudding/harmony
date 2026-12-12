import { describe, expect, it } from "vitest";
import { binDensity, createDensityFill } from "./densityFill.js";

describe("binDensity", () => {
	it("is the share of the hex's songs in the set", () => {
		expect(binDensity(["a", "b", "c", "d"], new Set(["a", "c", "z"]))).toBe(
			0.5
		);
		expect(binDensity(["a", "b"], new Set(["a", "b"]))).toBe(1);
		expect(binDensity(["a", "b"], new Set())).toBe(0);
	});

	it("is 0 for an empty hex", () => {
		expect(binDensity([], new Set(["a"]))).toBe(0);
	});

	it("leans small hexes toward the prior's share", () => {
		const prior = { share: 0.1, weight: 2 };
		// (1 + 2 * 0.1) / (1 + 2)
		expect(binDensity(["a"], new Set(["a"]), prior)).toBeCloseTo(0.4);
		// a big hex barely moves
		const big = Array.from({ length: 98 }, (_, i) => String(i));
		expect(binDensity(big, new Set(big), prior)).toBeCloseTo(0.982);
	});
});

describe("createDensityFill", () => {
	const base = "#c4c4c8";
	const color = "#c07050";

	it("returns exactly base at 0 and color at 1", () => {
		const fill = createDensityFill({ base, color });
		expect(fill(0)).toBe(base);
		expect(fill(1)).toBe(color);
	});

	it("clamps out-of-range densities", () => {
		const fill = createDensityFill({ base, color });
		expect(fill(-0.5)).toBe(base);
		expect(fill(7)).toBe(color);
		expect(fill(NaN)).toBe(base);
	});

	it("blends in between", () => {
		const fill = createDensityFill({ base, color });
		const mid = fill(0.5);
		expect(mid).not.toBe(base);
		expect(mid).not.toBe(color);
	});

	it("gamma below 1 lifts the midpoint toward color", () => {
		const linear = createDensityFill({ base, color });
		const lifted = createDensityFill({ base, color, gamma: 0.5 });
		expect(lifted(0.25)).toBe(linear(0.5));
		expect(lifted(0.25)).not.toBe(linear(0.25));
	});
});
