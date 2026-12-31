import { describe, expect, it } from "vitest";
import {
	gainFor,
	isOffTarget,
	parseEbur128,
	PEAK_CEILING_DBTP,
	TARGET_LUFS
} from "./loudness.js";

const LOG = `
[Parsed_ebur128_0 @ 0x1] Summary:

  Integrated loudness:
    I:         -12.4 LUFS
    Threshold: -22.9 LUFS

  Loudness range:
    LRA:         3.1 LU

  True peak:
    Peak:       -0.3 dBFS
`;

describe("parseEbur128", () => {
	it("reads the integrated loudness and true peak", () => {
		expect(parseEbur128(LOG)).toEqual({ lufs: -12.4, truePeakDb: -0.3 });
	});

	it("fails on a log without them", () => {
		expect(() => parseEbur128("")).toThrow();
	});
});

describe("gainFor", () => {
	it("turns loud audio down to the target", () => {
		expect(gainFor({ lufs: -6.3, truePeakDb: 1 })).toEqual({
			gainDb: -13.7,
			capped: false
		});
	});

	it("stops turning quiet audio up at the peak ceiling", () => {
		expect(gainFor({ lufs: -30, truePeakDb: -6 })).toEqual({
			gainDb: PEAK_CEILING_DBTP + 6,
			capped: true
		});
	});
});

describe("isOffTarget", () => {
	it("flags audio more than 1 LU from the target", () => {
		expect(isOffTarget({ lufs: TARGET_LUFS + 0.9, truePeakDb: -5 })).toBe(
			false
		);
		expect(isOffTarget({ lufs: TARGET_LUFS + 1.1, truePeakDb: -5 })).toBe(true);
		expect(isOffTarget({ lufs: TARGET_LUFS - 1.1, truePeakDb: -5 })).toBe(true);
	});

	it("accepts quiet audio that has no headroom left", () => {
		expect(isOffTarget({ lufs: -25, truePeakDb: PEAK_CEILING_DBTP })).toBe(
			false
		);
	});
});
