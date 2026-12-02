import { describe, expect, it } from "vitest";
import {
	INTRODUCE_DOTS_HOLD_MS,
	INTRODUCE_FADE_MS,
	INTRODUCE_HEX_FADE_MS
} from "./constants.js";
import { othersFadeStart, othersFadeTiming } from "./introduction.js";

const placed = (layoutName: string, width = 1000) => ({
	layoutName,
	width,
	height: 800
});

const leavingHexes = {
	from: placed("umap"),
	to: placed("offstage"),
	atHexZoom: true,
	hexOpacity: 1,
	runningStartMs: null,
	nowMs: 5000
};

describe("othersFadeStart", () => {
	it("waits for the hexes to fade and the dots to hold", () => {
		expect(othersFadeStart(leavingHexes)).toBe(
			5000 + INTRODUCE_HEX_FADE_MS + INTRODUCE_DOTS_HOLD_MS
		);
	});

	it("only holds the dots when there are no hexes to fade", () => {
		expect(othersFadeStart({ ...leavingHexes, hexOpacity: 0 })).toBe(
			5000 + INTRODUCE_DOTS_HOLD_MS
		);
	});

	it("introduces nothing from another layout, zoomed in, or staying on the map", () => {
		for (const change of [
			{ from: null },
			{ from: placed("sky") },
			{ atHexZoom: false },
			{ to: placed("timeline") }
		]) {
			expect(othersFadeStart({ ...leavingHexes, ...change })).toBeNull();
		}
	});

	it("keeps a running schedule, but not through a resize", () => {
		const midway = {
			...leavingHexes,
			from: placed("offstage"),
			runningStartMs: 4800
		};
		expect(othersFadeStart(midway)).toBe(4800);
		expect(
			othersFadeStart({ ...midway, to: placed("offstage", 900) })
		).toBeNull();
	});
});

describe("othersFadeTiming", () => {
	it("waits for the start, then fades in full", () => {
		expect(othersFadeTiming(5300, 5000)).toMatchObject({
			delayMs: 300,
			durationMs: INTRODUCE_FADE_MS
		});
	});

	it("fades for what's left when already under way or over", () => {
		expect(othersFadeTiming(4600, 5000)).toMatchObject({
			delayMs: 0,
			durationMs: INTRODUCE_FADE_MS - 400
		});
		expect(othersFadeTiming(0, 5000).durationMs).toBe(0);
	});
});
