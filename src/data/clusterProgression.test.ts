import { describe, expect, it } from "vitest";
import { progressionFor } from "./clusterProgression.js";

describe("progressionFor", () => {
	it("gives a cluster label its chords (labelChords)", () => {
		expect(progressionFor("axis of awesome")?.chordProgression).toBe(
			"I-V-vi-IV"
		);
	});
});
