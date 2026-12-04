import { describe, expect, it } from "vitest";
import {
	FLASH_HOLD_MS,
	FLASH_IN_MS,
	FLASH_OUT_MS,
	GHOST_EXIT_MS,
	flashAlpha,
	ghostAlphas
} from "./labelFlashes.svelte.js";

const ghost = (current: boolean) => ({
	id: "a",
	title: "Forever Young",
	artist: "Alphaville",
	year: 1984,
	current
});

describe("flashAlpha", () => {
	it("fades in, holds, then fades out", () => {
		expect(flashAlpha(0)).toBe(0);
		expect(flashAlpha(FLASH_IN_MS / 2)).toBeCloseTo(0.5);
		expect(flashAlpha(FLASH_IN_MS + FLASH_HOLD_MS / 2)).toBe(1);
		expect(
			flashAlpha(FLASH_IN_MS + FLASH_HOLD_MS + FLASH_OUT_MS / 2)
		).toBeCloseTo(0.5);
		expect(flashAlpha(FLASH_IN_MS + FLASH_HOLD_MS + FLASH_OUT_MS)).toBe(0);
	});
});

describe("ghostAlphas", () => {
	it("keeps the playing ghost's label up", () => {
		const entry = {
			ghost: ghost(true),
			enteredMs: 0,
			currentEndedMs: null,
			removedMs: null
		};
		expect(ghostAlphas(entry, 10_000)).toEqual({ ringAlpha: 1, labelAlpha: 1 });
	});

	it("fades a ghost's label out once it stops playing, keeping its ring", () => {
		const entry = {
			ghost: ghost(false),
			enteredMs: 0,
			currentEndedMs: 5000,
			removedMs: null
		};
		expect(ghostAlphas(entry, 5000 + FLASH_OUT_MS / 2).labelAlpha).toBeCloseTo(
			0.5
		);
		expect(ghostAlphas(entry, 5000 + FLASH_OUT_MS)).toEqual({
			ringAlpha: 1,
			labelAlpha: 0
		});
	});

	it("fades a leaving ghost's ring and label out together", () => {
		const entry = {
			ghost: ghost(true),
			enteredMs: 0,
			currentEndedMs: null,
			removedMs: 5000
		};
		const halfway = ghostAlphas(entry, 5000 + GHOST_EXIT_MS / 2);
		expect(halfway.ringAlpha).toBeCloseTo(0.5);
		expect(halfway.labelAlpha).toBeCloseTo(0.5);
		expect(ghostAlphas(entry, 5000 + GHOST_EXIT_MS).ringAlpha).toBe(0);
	});
});
