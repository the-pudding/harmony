import type { EmbeddingMethod } from "../../embedding/reducers/types.js";
import { UMAP_DRIVEN_METHODS } from "../../embedding/reducers/types.js";
import { SONG_LABEL_LINE_HEIGHT_PX } from "../songLabelText.js";

// ── Layout & zoom ─────────────────────────────────────────────────────
// Space between the canvas edge and the plotted area, in pixels.
export const PLOT_MARGIN = 32;
export const MIN_ZOOM = 1;
// The zoomed-out story map (the UMAP) sits in a box of its own, centered on
// the canvas inside MAP_BOX_MARGIN (see mapBox in viewport.ts): never wider
// than MAP_MAX_WIDTH, however big the screen, with its width/height ratio
// kept within MAP_ASPECT, so it's never squeezed tall on a phone or
// stretched thin on a wide screen. At rest it's either:
// - "whole": all of it in view below the text, MAP_WHOLE_TEXT_GAP under the
//   text and MAP_WHOLE_MARGIN from the other edges (zooming out if needed);
// - "edge": out to MAP_EDGE_MARGIN from the edges, and never narrower than
//   MAP_EDGE_MIN_WIDTH, even if a phone then crops its sides. Text may
//   cover its top, but on taller screens (past MAP_EDGE_TOP.fromHeight,
//   wider than MAP_EDGE_TOP.minWidth) it starts lower: fraction of the
//   height past that, up to max px, so phones keep the full height.
export const MAP_MAX_WIDTH = 1200;
export const MAP_ASPECT = { min: 1, max: 1.8 } as const;
export const MAP_BOX_MARGIN = 32;
// The larger of min and this fraction of the canvas width, in pixels.
export const MAP_WHOLE_MARGIN = { min: 24, fraction: 0.07 } as const;
export const MAP_WHOLE_TEXT_GAP = 24;
export const MAP_EDGE_MARGIN = 12;
export const MAP_EDGE_MIN_WIDTH = 640;
export const MAP_EDGE_TOP = {
	fromHeight: 650,
	fraction: 0.7,
	max: 400,
	minWidth: 600
} as const;
// The "low" fit: the "edge" view, zoomed to zoom times that, its top this far
// down the canvas (fraction of height); zoomed out further where its bottom
// would pass the canvas's by more than overflow of the height (short screens).
export const MAP_LOW = { zoom: 0.85, top: 0.32, overflow: 0.05 } as const;
export const MAX_ZOOM = 40;
// How far past the plot's edges the view can pan, in screen pixels.
export const PAN_EDGE_PADDING = 200;
// Tiny per-song offset (in normalized units) so stacked songs separate.
export const JITTER_AMPLITUDE = 0.004;
// Hex mode: hex radius on screen at zoom 1, the zoom where hexes give way
// to dots, and how gently hexes shrink on screen as you zoom in (they go
// from 7px at 1× to about 5px just before dots take over).
export const HEX_ZOOM = {
	baseScreenRadius: 7,
	dotsAtZoom: 4,
	shrinkExponent: 0.25
} as const;

// ── Focus & camera moves ──────────────────────────────────────────────
// Zoom used when focusing a single song.
export const DEFAULT_FOCUS_SCALE = 8;
// Zoom for a scripted focus on one song.
export const SONG_FOCUS_SCALE = 10;
export const FOCUS_TRANSITION_MS = 900;
// Scripted focus changes (focusClusterName / focusSongKey) move slower,
// since they happen without the user asking to move the map.
export const SCRIPTED_FOCUS_TRANSITION_MS = 3000;
// Scripted zoom out to the full map: slow enough to read as dots, then hexes.
export const ZOOM_OUT_TRANSITION_MS = 3200;
// Going from one zoomed-out view to another (e.g. a slide's "edge" fit to
// the next one's "whole"): a refit, not a zoom out, so quick.
export const HOME_REFIT_TRANSITION_MS = 900;
// A scripted move to the full map counts as a zoom out (not a refit) when
// the view is zoomed in at least this many times as far as it.
export const ZOOM_OUT_MIN_SCALE_RATIO = 1.5;
// How much of the screen a focused cluster fills. Its bounding box is
// scaled to fit within this fraction of both the viewport's width and
// height, leaving breathing room around the edge.
export const CLUSTER_FOCUS_PADDING = 0.65;
// A fit group (e.g. an artist's songs) fitted in focusFrame fills it but for
// these margins (px) around its songs: room for the outlines round them and
// the cluster names over them.
export const GROUP_FIT_MARGIN = { top: 44, bottom: 20, side: 72 } as const;
export const MAX_CLUSTER_FOCUS_SCALE = 24;
// Same idea, for hex mode with a focusFrame: the cluster fits within this
// fraction of the frame's height (and the viewport's width), but zooms at
// least to HEX_FOCUS_SCALE so its songs show as dots.
export const FRAME_FOCUS_FILL = 0.85;
// Hex mode without a focusFrame ignores fit and zooms just past the zoom
// where hexes turn into dots, so the cluster's songs show as dots.
export const HEX_FOCUS_SCALE = HEX_ZOOM.dotsAtZoom * 1.01;
// Flying to an off-screen song zooms out a bit on the way there.
// Zooming to zoomSongKey goes this far past HEX_FOCUS_SCALE in hex mode.
export const ZOOM_SONG_HEX_FACTOR = 2;
export const FLY_TO_ZOOM_OUT_FACTOR = 0.75;
export const FLY_TO_TRANSITION_MS = 1300;
// Clicking a hex zooms in, around the click, to HEX_FOCUS_SCALE.
export const HEX_CLICK_ZOOM_MS = 450;
// Fraction of a reveal transition each song takes to fade, from its stagger.
export const REVEAL_STAGGER_WINDOW = 0.35;
// Points animating between layouts.
export const TWEEN_DURATION_MS = 700;
export const LAYOUT_CHANGE_TWEEN_MS = 1600;
// A staged arrival at a layout (see revealStages). Songs waiting for a later
// stage first dim; each listed cluster's songs then take their color in
// place and fly to it; a pause separates stages; everyone else then colors
// as it flies.
export const STAGED_REVEAL_WAITING_ALPHA = 0.3;
export const STAGED_REVEAL_DIM_MS = 300;
export const STAGED_REVEAL_CLUSTER_TINT_MS = 400;
export const STAGED_REVEAL_CLUSTER_MOVE_MS = 1000;
export const STAGED_REVEAL_PAUSE_MS = 250;
export const STAGED_REVEAL_LAST_MOVE_MS = LAYOUT_CHANGE_TWEEN_MS;
// Crossfade used instead of motion under prefers-reduced-motion.
export const REDUCED_MOTION_FADE_MS = 200;
// Points moving because the map frame changed within one layout.
export const FRAME_RESIZE_TWEEN_MS = 400;
// Songs not marked on a dimmed slide are drawn at this alpha.
export const DIMMED_SONG_ALPHA = 0.35;
// Songs left out of an emphasized set (see MapScene songs.emphasized) are
// drawn at this alpha, in gray: faint, so the set stands out across the
// whole map.
export const EMPHASIS_DIMMED_SONG_ALPHA = 0.08;
// Hexes fade in after songs settle and the camera stops, and out before
// songs move away. Hex labels fade in once the hexes are in.
export const HEX_FADE_IN_MS = 500;
export const HEX_FADE_OUT_MS = 200;
export const HEX_LABEL_FADE_IN_MS = 400;
// A cluster's dashed outline draws on once its songs have settled.
export const CLUSTER_OUTLINE_DRAW_MS = 600;
// Pixel ratio cap: no visible gain beyond 2x on 3px dots.
export const MAX_PIXEL_RATIO = 2;

// ── Points ────────────────────────────────────────────────────────────
export const POINT_RADIUS = 3;
export const SELECTED_POINT_RADIUS = 6;
export const HOVER_PICK_RADIUS = 12;
export const RING_WIDTH = 1.5;
export const STAR_FILL_COLOR = "#e4e4e7";
export const STAR_FILL_RGB = [228, 228, 231] as const;
export const STAR_ALPHA = 0.85;
// Quantization of the star-to-region fill mix, to keep dots in few batches.
export const COLOR_MIX_STEPS = 24;

// ── Outlined (called-out) songs & their labels ────────────────────────
export const OUTLINE_COLOR = "#ffffff";
export const OUTLINED_POINT_RADIUS = 10;
export const SMALL_OUTLINED_POINT_RADIUS = 5;
export const OUTLINE_WIDTH = 3;
export const OUTLINE_GLOW_BLUR = 10;
// The spotlit song (playingSongKey, else zoomSongKey) gets a bigger
// marker with a wider glow, and every other song (and outlined songs'
// labels) fades back to this alpha.
export const PLAYING_POINT_RADIUS = 14;
export const PLAYING_GLOW_BLUR = 28;
export const NOT_PLAYING_ALPHA = 0.3;

// A picked artist's clusters that fit on screen without overlapping (most
// prominent first), outlined and named this faintly until one is hovered; the
// rest show only while hovered.
export const HOVER_OUTLINE_RESTING_ALPHA = 0.45;
// How long one of those takes to fade in or out as zooming makes room or
// crowds it out.
export const HOVER_OUTLINE_FADE_MS = 250;
// A picked artist's playable songs are plain dots in the view fitting all
// their songs, growing into play markers as it zooms in from the first to the
// second of these times that.
export const ARTIST_MARKERS_FROM_ZOOM = 1.1;
export const ARTIST_MARKERS_AT_ZOOM = 1.4;
// A picked artist's playable songs, this faint until hovered or playing.
export const ARTIST_MARKER_RESTING_ALPHA = 0.6;
// A picked artist's dots are lightened this far toward white (in HCL
// lightness, keeping hue), so the darkest lift the most.
export const ARTIST_DOT_LIGHTEN = 0.6;
// How long the playing marker takes to grow (and the last one to shrink).
export const PLAYING_TWEEN_MS = 400;
// A song that stops being outlined shrinks back to a plain dot, its label
// fading, over this long (see outlineFade.svelte.ts).
export const OUTLINE_FADE_OUT_MS = 400;
// How long a pinned song's mark takes to travel to its anchor, or back.
export const PIN_TRAVEL_MS = 900;
// Introducing anchored songs on the hex map before they leave it (see
// introduction.ts). First the hexes give way to dots,
export const INTRODUCE_HEX_FADE_MS = 500;
// while the anchored songs' marks grow and get their labels.
export const INTRODUCE_LABEL_MS = 500;
// The dots hold a moment;
export const INTRODUCE_DOTS_HOLD_MS = 500;
// then everyone else fades.
export const INTRODUCE_FADE_MS = 1000;
// Those set off for their anchors this long after the fade.
export const INTRODUCE_LABEL_HOLD_MS = 300;
// A pinned mark's dot radius at each size of anchor (see SongAnchor).
export const SONG_ANCHOR_RADIUS = { tag: 7, title: 12, play: 26 } as const;
// Space between a marker's edge and its label.
export const OUTLINED_LABEL_GAP = 6;
export const OUTLINED_LABEL_LINE_HEIGHT = SONG_LABEL_LINE_HEIGHT_PX;
// Empty space kept around each label so it doesn't touch its neighbors.
export const OUTLINED_LABEL_PADDING = 3;

// ── Axes ──────────────────────────────────────────────────────────────
export const AXIS_LABEL_COLOR = "#7a7a81";
export const AXIS_LABEL_FONT = '10px "JetBrains Mono", ui-monospace, monospace';
// Fraction of a layout transition over which guides fade out, then in.
export const GUIDE_FADE_FRACTION = 0.3;
export const GUIDE_LABEL_GAP = 24;
// Keeps a bottom-right guide label clear of the fixed audio button.
export const GUIDE_BOTTOM_RIGHT_CLEARANCE = 56;
// Chart labels, in the story's sans.
export const CHART_LABEL_COLOR = "#a9a9ad";
// A dashed chart line's dash and gap, in px.
export const CHART_LINE_DASH = [5, 4];
export const CHART_LABEL_SIZE_PX = {
	regular: 12,
	medium: 14,
	semilarge: 16,
	large: 18,
	xlarge: 24,
	xxlarge: 32
};
export const CHART_LABEL_HALO = "rgba(9, 9, 11, 0.9)";
export const CHART_LABEL_HALO_WIDTH = 4;
export const CHART_BOX_COLOR = "#f4f4f5";
export const CHART_BOX_WIDTH = 3;
export const CHART_BOX_FILL = "rgba(255, 255, 255, 0.1)";
// A "shade" box: a faint band behind the songs, with no outline.
export const CHART_SHADE_FILL = "rgba(255, 255, 255, 0.07)";
// A line guide, over a dark halo so it reads against the songs.
export const CHART_LINE_WIDTH = 2;
export const CHART_LINE_HALO_WIDTH = 6;
// A line with an emphasized span: thin outside it, thick over it.
export const CHART_LINE_THIN_WIDTH = 1.25;
export const CHART_LINE_THIN_HALO_WIDTH = 4;
export const CHART_LINE_THICK_WIDTH = 3.5;
export const CHART_LINE_THICK_HALO_WIDTH = 8;

// ── Cluster outlines (dot mode) ───────────────────────────────────────
// Density clustering is only meaningful over layouts UMAP actually produced
// (see UMAP_DRIVEN_METHODS) — PCA/feature-axis positions are linear
// projections or hand-designed axes where geometric proximity doesn't mean
// "similar songs", so DBSCAN circles there would be visually plausible but
// semantically noise.
export const CLUSTERABLE_METHODS = new Set<EmbeddingMethod>(
	UMAP_DRIVEN_METHODS
);
export const CLUSTER_RADIUS_PADDING = 8;
export const CLUSTER_STROKE_COLOR = "#e4e4e7";
export const CLUSTER_STROKE_WIDTH = 2;
export const CLUSTER_UNNAMED_STROKE_ALPHA = 0.72;
export const CLUSTER_DASH_PATTERN = [7, 5];
// A cluster "heavily involves" a highlighted family when at least this
// fraction of its songs are in familyEmphasisSongKeys; below that its
// outline fades to CLUSTER_DEEMPHASIZED_STROKE_ALPHA and its name hides.
export const FAMILY_INVOLVEMENT_THRESHOLD = 0.5;
export const CLUSTER_DEEMPHASIZED_STROKE_ALPHA = 0.15;
export const CLUSTER_LABEL_COLOR = "#dcdcde";
export const CLUSTER_LABEL_FONT =
	'10px "JetBrains Mono", ui-monospace, monospace';
// Cluster names, on canvas, in the page's --font-cluster (see app.css),
// read when drawn so the canvas always matches the rest of the page.
const FALLBACK_CLUSTER_FONT_FAMILY =
	'"Atlas Grotesk", -apple-system, Helvetica, Arial, sans-serif';
export const clusterFontFamily = (): string =>
	(typeof document === "undefined"
		? ""
		: getComputedStyle(document.documentElement)
				.getPropertyValue("--font-cluster")
				.trim()) || FALLBACK_CLUSTER_FONT_FAMILY;
export const clusterNameFont = (): string => `700 14px ${clusterFontFamily()}`;
export const CLUSTER_NAME_COLOR = "#f4f4f5";
// At dot zoom, each cluster's title is the player's title (ClusterTitle)
// scaled down by this much.
export const SMALL_TITLE_ZOOM = 0.45;
// Space between a cluster's outline and its label.
export const CLUSTER_LABEL_GAP = 6;

// ── Hex mode: colors ──────────────────────────────────────────────────
// Dark-surface categorical steps (dataviz reference palette). Color only
// keeps neighboring regions apart; labels and tooltips name them.
export const REGION_PALETTE = [
	"#3987e5",
	"#d95926",
	"#199e70",
	"#c98500",
	"#d55181",
	"#008300",
	"#9085e9",
	"#e66767"
] as const;
// Clusters whose color is fixed rather than auto-assigned, by name.
export const PINNED_REGION_COLORS = new Map([["axis of awesome", "#9085e9"]]);
// Pairs that failed or warned the palette validator (colorblind or
// normal-vision separation) on this page's #09090b surface. Neighboring
// regions never get one of these pairs.
export const CONFUSABLE_REGION_PAIRS = new Set(
	[
		["#3987e5", "#9085e9"],
		["#d95926", "#c98500"],
		["#d95926", "#d55181"],
		["#d95926", "#008300"],
		["#d95926", "#e66767"],
		["#199e70", "#d55181"],
		["#199e70", "#008300"],
		["#199e70", "#e66767"],
		["#c98500", "#008300"],
		["#c98500", "#e66767"],
		["#d55181", "#e66767"]
	].map(([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`))
);
// Per theme: what a hex fades toward when it's only partly its main
// progression (faded), the fill for songs or hexes with no matched
// progression (unmatched), hexes and songs outside a clearly defined
// cluster (ambiguous), region label text with its halo, and the one flat,
// subtle gray for everything a slide isn't highlighting (muted): the
// uncolored clusters under coloredClusterNames, and a hex density's 0%.
export const HEX_THEME_COLORS = {
	dark: {
		faded: "#2a2a2e",
		unmatched: "#27272a",
		ambiguous: "#3f3f46",
		labelText: "#f4f4f5",
		labelHalo: "#09090b",
		muted: "#202024"
	},
	light: {
		faded: "#ececee",
		unmatched: "#f4f4f5",
		ambiguous: "#e4e4e7",
		labelText: "#18181b",
		labelHalo: "#ffffff",
		muted: "#ededef"
	}
} as const;
// The hex density's crossfade from the cluster colors (see hexDensity).
export const HEX_DENSITY_FADE_MS = 900;
// Lifts low densities so a hex with a few of the songs still shows them.
export const HEX_DENSITY_GAMMA = 1;
// How many songs' worth a hex's density leans toward the map-wide share,
// so hexes of one or two songs don't light up fully (see binDensity).
export const HEX_DENSITY_PRIOR_WEIGHT = 2;
// Faintest a hex can get, so even a mixed hex keeps a hint of its hue.
export const MIN_REGION_TINT = 0.2;
// How much hexes fade by progression share when fully zoomed out (0 = solid
// cluster color, 1 = full fade); it grows to 1 by HEX_ZOOM.dotsAtZoom.
export const HEX_MIN_SHARE_FADE = 0.3;
// A hex takes a cluster's color only when that cluster holds at least
// this share of its songs; otherwise it's unclustered or split, and gray.
export const MIN_CLUSTER_SHARE_OF_HEX = 0.5;
// Hexes are drawn slightly oversized so neighbors overlap and touch with
// no seams or gaps between them.
export const HEX_OVERLAP_PX = 0.5;
// Border drawn around the hovered hex region.
export const HOVERED_CLUSTER_STROKE_COLOR = "#ffffff";
export const HOVERED_CLUSTER_STROKE_WIDTH = 2;

// ── Hex mode: region labels ───────────────────────────────────────────
// Each cluster's name (its hex label, and its title at dot zoom) is sized
// by its song count, from HEX_LABEL_MIN_PX for the smallest to
// HEX_LABEL_MAX_PX for the biggest, along that count's share of the
// biggest's raised to HEX_LABEL_SIZE_POWER; names under
// HEX_LABEL_BOLD_FROM_PX are regular weight, the rest bold.
export const HEX_LABEL_MIN_PX = 12;
export const HEX_LABEL_MAX_PX = 28;
export const HEX_LABEL_SIZE_POWER = 0.75;
export const HEX_LABEL_BOLD_FROM_PX = 12;
export const clusterLabelPx = (songCount: number, mostSongs: number): number =>
	HEX_LABEL_MIN_PX +
	(HEX_LABEL_MAX_PX - HEX_LABEL_MIN_PX) *
		(Math.min(songCount, mostSongs) / Math.max(1, mostSongs)) **
			HEX_LABEL_SIZE_POWER;
export const clusterLabelWeight = (px: number): number =>
	px < HEX_LABEL_BOLD_FROM_PX ? 400 : 700;
// Crossing into or out of dot zoom, each cluster's name glides between its
// hex label and its title over this long; the names left behind take over
// over the last LABEL_MORPH_HANDOFF of it.
export const LABEL_MORPH_MS = 450;
export const LABEL_MORPH_HANDOFF = 0.3;
export const hexLabelFont = (
	px: number,
	family: string = clusterFontFamily()
): string => `${clusterLabelWeight(px)} ${px.toFixed(1)}px ${family}`;
// A region label's chords (labelChords): the player's watercolor chords,
// scaled down like the cluster titles, each block centered as near its
// region's middle as it fits, at least this far (px) from the others, with
// the name (on hover) this far above the block's top edge to its middle.
export const HEX_LABEL_CHORDS_GAP_PX = 6;
export const HEX_LABEL_NAME_ABOVE_CHORDS_PX = 9;
// Stacked chord labels (stackLabels): the column keeps this far (px) from
// the clusters, with a dashed leader from each block to its cluster.
export const HEX_LABEL_STACK_SIDE_GAP_PX = 36;
// Space between the stack's labels, and how far below its clusters'
// middle the stack is centered.
export const HEX_LABEL_STACK_ENTRY_GAP_PX = 20;
export const HEX_LABEL_STACK_SHIFT_DOWN_PX = 40;
export const HEX_LABEL_LEADER_DASH = [3, 3];
export const HEX_LABEL_LEADER_WIDTH = 0.9;
export const HEX_LABEL_LEADER_ALPHA = 0.7;
// labelNamesOnHover: how long a hovered cluster's name takes to fade in/out.
export const HOVER_LABEL_FADE_MS = 200;
// Any colored region this many hexes or larger can be labeled.
export const HEX_LABEL_MIN_HEXES = 1;
// Empty space kept around each label so neighboring labels don't touch
// (vertically, beyond its own half height).
export const HEX_LABEL_PADDING_X = 6;
export const HEX_LABEL_PADDING_Y = 1;
// Extra space around labels when fully zoomed out, where they'd otherwise
// crowd; it eases away by HEX_LABEL_EXTRA_PADDING_UNTIL_ZOOM.
export const HEX_LABEL_EXTRA_PADDING_ZOOMED_OUT = 4;
export const HEX_LABEL_EXTRA_PADDING_UNTIL_ZOOM = 2;
// Nearby clusters often share a progression; skip a label when the same
// name is already shown within this distance.
export const HEX_LABEL_REPEAT_DISTANCE_PX = 150;
// Rotating labels: ROTATING_LABEL_COUNT slots, each showing a label for
// about ROTATING_LABEL_HOLD_MS (± jitter), fading it out and, after a
// short gap, fading in a different one. Slots start together but swap at
// staggered times, so 4–5 labels are always up and they change one by one.
export const ROTATING_LABEL_COUNT = 5;
export const ROTATING_LABEL_HOLD_MS = 6000;
export const ROTATING_LABEL_HOLD_JITTER_MS = 1500;
export const ROTATING_LABEL_GAP_MS = 400;
export const ROTATING_LABEL_START_STAGGER_MS = 250;
export const ROTATING_LABEL_FADE_MS = 800;
