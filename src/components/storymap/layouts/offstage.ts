// No song placed, so the map can empty itself behind a slide that shows no
// map. The transition sends every shown song straight up off the top, keeping
// its x, and the next map slide drops them back down into place.
import { umapLayout, type UmapParams } from "./umap.js";
import type { Layout } from "./types.js";

export type OffstageParams = UmapParams;

export const offstageLayout: Layout<OffstageParams> = {
	name: "offstage",
	framed: false,
	compute: (context, params) => {
		const onPlot = umapLayout.compute(context, params);
		const count = context.songs.count;
		return {
			...onPlot,
			name: "offstage",
			x: new Float32Array(count).fill(NaN),
			y: new Float32Array(count).fill(NaN),
			aggregate: "none"
		};
	}
};
