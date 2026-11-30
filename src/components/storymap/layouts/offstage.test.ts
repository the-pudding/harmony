import { describe, expect, it } from "vitest";
import { buildSongTable } from "../songTable.js";
import { fixtureSnapshot } from "../testSnapshot.js";
import { computeLayout } from "./cache.js";
import { offstageLayout } from "./offstage.js";
import { DEFAULT_UMAP_PARAMS } from "./umap.js";

const songs = buildSongTable(fixtureSnapshot());
const context = { songs, frame: { width: 1000, height: 700 } };
const offstage = offstageLayout.compute(context, DEFAULT_UMAP_PARAMS);

describe("offstageLayout", () => {
	it("draws dots across the whole plot", () => {
		expect(offstage.name).toBe("offstage");
		expect(offstage.framed).toBe(false);
		expect(offstage.aggregate).toBe("none");
	});

	it("places no song, so the transition sends them all off", () => {
		for (let index = 0; index < songs.count; index++) {
			expect(offstage.x[index]).toBeNaN();
			expect(offstage.y[index]).toBeNaN();
		}
	});

	it("is memoized by the layout cache", () => {
		expect(computeLayout("offstage", DEFAULT_UMAP_PARAMS, context)).toBe(
			computeLayout("offstage", { ...DEFAULT_UMAP_PARAMS }, context)
		);
	});
});
