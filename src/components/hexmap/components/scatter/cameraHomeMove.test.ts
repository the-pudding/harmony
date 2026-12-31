import { describe, expect, it } from "vitest";
import { homeMoveMs } from "./camera.svelte.js";
import {
	HEX_FOCUS_SCALE,
	HOME_REFIT_TRANSITION_MS,
	ZOOM_OUT_TRANSITION_MS
} from "./constants.js";

describe("homeMoveMs", () => {
	it("zooms out slowly from a cluster", () => {
		expect(homeMoveMs(HEX_FOCUS_SCALE)).toBe(ZOOM_OUT_TRANSITION_MS);
	});

	it("refits quickly from one zoomed-out view to another", () => {
		expect(homeMoveMs(0.6)).toBe(HOME_REFIT_TRANSITION_MS);
		// e.g. a phone's "edge" view, over twice as big as its "whole" one
		expect(homeMoveMs(2)).toBe(HOME_REFIT_TRANSITION_MS);
	});
});
