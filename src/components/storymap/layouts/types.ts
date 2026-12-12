import type { SongTable } from "../songTable.js";

// CSS px of the rect a framed layout fills (see frameRect in viewport.ts).
export type LayoutFrame = { width: number; height: number };

export type LayoutContext = { songs: SongTable; frame: LayoutFrame };

// Under the songs (the default), or over their dots but still under song
// marks and labels; text over the dots is haloed so it reads against them. Guides are painted, so they never catch the
// pointer.
export type GuideLayer = "under" | "over";

// Appearing (not moving from the last layout's guide with its id), a guide
// with an enter step waits until the songs settle, then fades in after the
// lower steps; one without fades in as the songs arrive.
export type GuideEnter = number;

export type GuideLabelSize =
	| "regular"
	| "medium"
	| "semilarge"
	| "large"
	| "xlarge"
	| "xxlarge";

// Axis labels, ticks, labels and boxes drawn with a layout. Positions are
// 0–1 across the frame, y up.
export type Guide =
	| {
			kind: "axisLabel";
			text: string;
			at: "bottom-right" | "bottom-left" | "left-top";
	  }
	| { kind: "tick"; text: string; x: number }
	// Centered vertically on y; muted gray unless given a color. Going to
	// another layout, a label moves to the one there with the same id
	// instead of fading out while it fades in.
	| {
			kind: "label";
			id?: string;
			text: string;
			x: number;
			y: number;
			align: "left" | "center" | "right";
			color?: string;
			weight?: "regular" | "bold";
			size?: GuideLabelSize;
			// More text after it on its baseline (in its color and weight
			// unless given); the two align together.
			suffix?: {
				text: string;
				size: GuideLabelSize;
				color?: string;
				weight?: "regular" | "bold";
			};
			layer?: GuideLayer;
			enter?: GuideEnter;
	  }
	// An outline (the default) or a faint shade; (x, y) is its bottom-left
	// corner. Like a label, it moves to the next layout's box with its id.
	| {
			kind: "box";
			id?: string;
			style?: "outline" | "shade";
			x: number;
			y: number;
			width: number;
			height: number;
			layer?: GuideLayer;
	  }
	// A smooth line through points (y up), over the songs unless layered
	// under. It morphs into the next layout's line with its id when both
	// have as many points.
	| {
			kind: "line";
			id?: string;
			points: readonly { x: number; y: number }[];
			color: string;
			layer?: GuideLayer;
			enter?: GuideEnter;
			dashed?: boolean;
			// Fading from its top down to faint at its bottom, without a halo.
			fadeDown?: boolean;
			// Thick over these frame xs (0–1), thin elsewhere.
			emphasis?: { start: number; end: number };
	  };

export type LayoutResult = {
	name: string;
	// 0–1 within the frame (framed) or the whole plot, by song index. NaN =
	// not placed.
	x: Float32Array;
	y: Float32Array;
	// Placed inside the map's frame rather than across the whole plot.
	framed: boolean;
	// Placed inside the map box (see mapBox in viewport.ts), which caps the
	// map's width and ratio, rather than across the whole plot.
	boxed?: boolean;
	// "hex" bins into hexes when zoomed out; "none" draws dots.
	aggregate: "hex" | "none";
	color: "star" | "region";
	// Per song, a color drawn instead of star white (null keeps it white).
	fill?: readonly (string | null)[];
	// Dot radius at 1×, in screen px.
	pointRadius: number;
	// Per song, a radius at 1× drawn instead of pointRadius (e.g. a chart
	// sizing each bar's dots to fill it).
	radius?: Float32Array;
	guides: readonly Guide[];
	// Per-song transition stagger (0–1), and how much of the move each
	// song's own takes (0–1; by default, from its start to the end).
	stagger?: Float32Array;
	staggerWindow?: number;
	// Going to this layout from itself with another key (e.g. the sky
	// gathering songs, or letting them go), the move takes durationMs,
	// staggered.
	tween?: { key: string; durationMs: number };
};

export type Layout<Params> = {
	name: string;
	// Depends on the frame's size.
	framed: boolean;
	compute: (context: LayoutContext, params: Params) => LayoutResult;
};
