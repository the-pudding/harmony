import { describe, expect, it } from "vitest";
import { homeMoveMs } from "./camera.svelte.js";
import {
	HOME_REFIT_TRANSITION_MS,
	ZOOM_OUT_TRANSITION_MS
} from "./constants.js";

describe("homeMoveMs", () => {
	it("zooms out slowly from a cluster", () => {
		expect(homeMoveMs(4, 1)).toBe(ZOOM_OUT_TRANSITION_MS);
	});

	it("refits quickly from one zoomed-out view to another", () => {
		expect(homeMoveMs(1, 0.8)).toBe(HOME_REFIT_TRANSITION_MS);
		expect(homeMoveMs(0.8, 1)).toBe(HOME_REFIT_TRANSITION_MS);
	});
});
