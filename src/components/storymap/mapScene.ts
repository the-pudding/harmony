// A slide's map, typed. parseMapScene turns the flat `{.map}` keys from the
// copy (all strings) into a MapScene.
import type { CopyMap } from "$data/copy";
import type {
	ChartAnnotation,
	YearSpan
} from "./layouts/progressionOverTime.js";
import type { MapFit } from "$components/hexmap/components/scatter/viewport.js";

export type MapScene = {
	// offstage is only for STAGE_SCENE; no `{.map}` block can ask for it.
	layout: {
		name:
			| "umap"
			| "timeline"
			| "sky"
			| "offstage"
			| "effectiveProgressions"
			| "effectiveProgressionsByDecade"
			| "progressionOverTime";
	};
	// What a chart layout features: its progression's songs, and the years
	// it highlights. Set by the slide's stage (see withStageMap).
	chart: { progression: string | null; highlight: YearSpan | null };
	// Years a chart layout marks with a note, once it has settled.
	annotations: readonly ChartAnnotation[];
	// Where framed layouts sit: below the story text, or the whole screen.
	frame: "text" | "full";
	// False keeps a hex layout (UMAP) as dots, even zoomed out.
	hexes: boolean;
	// True: zooming out to hexes, they fade in during the zoom (once it
	// reaches hex range) instead of after it.
	hexesDuringZoom: boolean;
	// Only these clusters (by name) keep their color; the rest go gray.
	// Null colors every cluster.
	colorClusters: readonly string[] | null;
	// Color every hex by the share of its songs using any of these
	// progressions: gray at 0, `color` at 1 (null: the progressions' own
	// cluster color). Nothing is dimmed. Null: no density coloring.
	hexDensity: { progressions: string[]; color: string | null } | null;
	camera: // Zoomed out, resting as fit says (see mapFitTransform).
		// hold keeps the previous slide's resting view exactly.
		| { kind: "home"; fit: MapFit; hold: boolean }
		// Unscripted: the view stays wherever it is.
		| { kind: "stay" }
		| { kind: "cluster"; name: string }
		| { kind: "song"; songKey: string };
	songs: {
		// null = every song; else everyone else fades out.
		only: readonly string[] | null;
		// Enlarged, labeled and inert.
		highlighted: readonly string[];
		// Enlarged, labeled, with a play icon, clickable to play.
		playable: readonly string[];
		// Everything not highlighted is drawn faint.
		dimmed: boolean;
		// Emphasized: these songs, plus every song with any of these
		// progressions (by name), stay bright and hoverable; the rest drop
		// to a faint alpha and ignore the pointer, and the map shows dots.
		// Null when the slide emphasizes nothing.
		emphasized: {
			songKeys: readonly string[];
			progressions: readonly string[];
			// Their dots' fill; null keeps their own colors.
			color: string | null;
		} | null;
		// Spotlights the sky's named songs in turn (SKY_CYCLE_SONGS).
		cycle: boolean;
		// A song pulsing until it's played.
		beckon: { songKey: string } | null;
	};
	// Video ids.
	media: {
		followVideo: string | null;
		litVideoSongs: string | null;
		// A video's songs, gathered in a clump on the sky (see sky.ts).
		gatherVideoSongs: string | null;
	};
	labels: {
		hidden: boolean;
		// Only label these clusters, by name; null = any, as space allows.
		only: readonly string[] | null;
		rotate: boolean;
		// Each cluster's label shows its progression's chords underneath.
		chords: boolean;
		// These clusters' chords go in one column, with leaders (stackLabels).
		stack: readonly string[];
		// Names always show above the chords, even when picking clusters.
		chordNames: boolean;
	};
	interaction: {
		movable: boolean;
		hoverable: boolean;
		// Clicking a cluster focuses it; anything else lets go (pickClusters).
		pickClusters: boolean;
		// "basic" is title, year, artist and the bar of progressions;
		// "label" just the title, year and artist.
		tooltip: "full" | "basic" | "label";
	};
	player: { hidden: boolean };
	// What waits for the map to come to rest before it changes: which
	// clusters are colored (they crossfade then), and the labels.
	afterMove: { colors: boolean; labels: boolean };
	// Arriving from another layout, these songs move first (together), then
	// these clusters' songs, one cluster at a time in order, then everyone
	// else.
	reveal: { songs: readonly string[]; clusters: readonly string[] };
};

// A scene arrived at in one go, e.g. going back.
const NO_REVEAL: MapScene["reveal"] = { songs: [], clusters: [] };
const NOTHING_AFTER_MOVE: MapScene["afterMove"] = {
	colors: false,
	labels: false
};

// What a block with no keys but `visible` parses to.
const NO_CHART: MapScene["chart"] = { progression: null, highlight: null };

export const DEFAULT_MAP_SCENE: MapScene = {
	layout: { name: "umap" },
	chart: NO_CHART,
	annotations: [],
	frame: "text",
	hexes: true,
	hexesDuringZoom: false,
	colorClusters: null,
	hexDensity: null,
	camera: { kind: "home", fit: "edge", hold: false },
	songs: {
		only: null,
		highlighted: [],
		playable: [],
		dimmed: false,
		emphasized: null,
		cycle: false,
		beckon: null
	},
	media: { followVideo: null, litVideoSongs: null, gatherVideoSongs: null },
	labels: {
		hidden: false,
		only: null,
		rotate: false,
		chords: false,
		stack: [],
		chordNames: false
	},
	interaction: {
		movable: true,
		hoverable: true,
		pickClusters: false,
		tooltip: "full"
	},
	player: { hidden: false },
	afterMove: NOTHING_AFTER_MOVE,
	reveal: NO_REVEAL
};

// Behind a slide with no `{.map}` block: the map is hidden, and every song
// waits off stage until a slide that shows the map brings it back.
export const STAGE_SCENE: MapScene = {
	layout: { name: "offstage" },
	chart: NO_CHART,
	annotations: [],
	frame: "text",
	hexes: true,
	hexesDuringZoom: false,
	colorClusters: null,
	hexDensity: null,
	camera: { kind: "stay" },
	songs: {
		only: null,
		highlighted: [],
		playable: [],
		dimmed: false,
		emphasized: null,
		cycle: false,
		beckon: null
	},
	media: { followVideo: null, litVideoSongs: null, gatherVideoSongs: null },
	labels: {
		hidden: true,
		only: null,
		rotate: false,
		chords: false,
		stack: [],
		chordNames: false
	},
	interaction: {
		movable: false,
		hoverable: false,
		pickClusters: false,
		tooltip: "full"
	},
	player: { hidden: true },
	afterMove: NOTHING_AFTER_MOVE,
	reveal: NO_REVEAL
};

const KNOWN_KEYS = new Set<string>([
	"visible",
	"layout",
	"chartAnnotations",
	"frame",
	"dots",
	"hexesDuringZoom",
	"colorClusters",
	"focusCluster",
	"focusSong",
	"fit",
	"holdView",
	"backdrop",
	"onlySongs",
	"highlightSongs",
	"playableSongs",
	"dimmed",
	"emphasizeSongs",
	"emphasizeProgressions",
	"emphasizeColor",
	"hexDensityProgressions",
	"hexDensityColor",
	"cycleSongs",
	"beckonSong",
	"followVideo",
	"litVideoSongs",
	"gatherVideoSongs",
	"hideLabels",
	"showLabels",
	"rotateLabels",
	"labelChords",
	"stackLabels",
	"labelChordNames",
	"movable",
	"hoverable",
	"pickClusters",
	"tooltip",
	"hidePlayer",
	"revealSongs",
	"revealClusters",
	"afterMove",
	"zoomAfterMove"
] satisfies (keyof CopyMap)[]);

const LAYOUT_NAMES = [
	"umap",
	"timeline",
	"sky",
	"effectiveProgressions",
	"effectiveProgressionsByDecade",
	"progressionOverTime"
] as const;
const FRAME_NAMES = ["text", "full"] as const;
const FIT_NAMES = ["edge", "whole", "low"] as const;
const AFTER_MOVE_NAMES = ["colors", "labels"] as const;
const TOOLTIP_NAMES = ["full", "basic", "label"] as const;

const parseBoolean = (value: unknown): boolean | undefined =>
	value === undefined ? undefined : String(value).trim() === "true";

const parseText = (value: unknown): string | undefined => {
	if (value === undefined || value === null) return undefined;
	return String(value).trim() || undefined;
};

// A list in the copy, or one comma-separated string. Absent or empty: null.
const parseList = (value: unknown): string[] | null => {
	if (!value) return null;
	const items = [value as string | string[]]
		.flat()
		.flatMap((item) => String(item).split(","))
		.map((item) => item.trim())
		.filter(Boolean);
	return items.length > 0 ? items : null;
};

export const warn = (message: string) => {
	if (import.meta.env.DEV) console.warn(`[map] ${message}`);
};

// "2009: Axis of Awesome video released": a year, then its note (shown
// as written).
const parseAnnotations = (value: unknown): ChartAnnotation[] =>
	[value ?? []].flat().flatMap((item) => {
		const match = String(item).match(/^\s*(\d{4})\s*:\s*(.+?)\s*$/);
		if (!match) {
			warn(`chartAnnotations: "${item}" isn't "YYYY: note"`);
			return [];
		}
		return [{ year: +match[1], text: match[2] }];
	});

// What waits for the map to rest, by name.
const parseAfterMove = (value: unknown): MapScene["afterMove"] => {
	const names = parseList(value) ?? [];
	for (const name of names) {
		if (!AFTER_MOVE_NAMES.some((known) => known === name)) {
			warn(`unknown afterMove "${name}" (ignored)`);
		}
	}
	return { colors: names.includes("colors"), labels: names.includes("labels") };
};

// Null when the slide shows no map. Unknown keys and values warn in dev.
export const parseMapScene = (
	copyMap: CopyMap | null | undefined
): MapScene | null => {
	if (!copyMap || parseBoolean(copyMap.visible) !== true) return null;
	for (const key of Object.keys(copyMap)) {
		if (!KNOWN_KEYS.has(key)) warn(`unknown key "${key}" (ignored)`);
	}

	const layoutName = parseText(copyMap.layout) ?? "umap";
	const knownLayout = LAYOUT_NAMES.find((name) => name === layoutName);
	if (!knownLayout) warn(`unknown layout "${layoutName}" (using umap)`);
	const layout: MapScene["layout"] = { name: knownLayout ?? "umap" };

	// The sky fills the screen unless told otherwise.
	const frameName =
		parseText(copyMap.frame) ?? (layout.name === "sky" ? "full" : "text");
	const frame = FRAME_NAMES.find((name) => name === frameName) ?? "text";
	if (frame !== frameName) warn(`unknown frame "${frameName}" (using text)`);

	const tooltipName = parseText(copyMap.tooltip) ?? "full";
	const tooltip = TOOLTIP_NAMES.find((name) => name === tooltipName) ?? "full";
	if (tooltip !== tooltipName) {
		warn(`unknown tooltip "${tooltipName}" (using full)`);
	}

	const fitName = parseText(copyMap.fit) ?? "edge";
	const fit = FIT_NAMES.find((name) => name === fitName) ?? "edge";
	if (fit !== fitName) warn(`unknown fit "${fitName}" (using edge)`);

	const focusCluster = parseText(copyMap.focusCluster);
	const focusSong = parseText(copyMap.focusSong);
	if (focusCluster !== undefined && focusSong !== undefined) {
		warn("focusCluster and focusSong are both set (using focusCluster)");
	}
	const camera: MapScene["camera"] =
		focusCluster !== undefined
			? { kind: "cluster", name: focusCluster }
			: focusSong !== undefined
				? { kind: "song", songKey: focusSong }
				: {
						kind: "home",
						fit,
						hold: parseBoolean(copyMap.holdView) ?? false
					};

	const beckonSongKey = parseText(copyMap.beckonSong);
	const emphasizedSongKeys = parseList(copyMap.emphasizeSongs);
	const emphasizedProgressions = parseList(copyMap.emphasizeProgressions);
	const hexDensityProgressions = parseList(copyMap.hexDensityProgressions);

	return {
		layout,
		chart: NO_CHART,
		annotations: parseAnnotations(copyMap.chartAnnotations),
		frame,
		hexes: parseBoolean(copyMap.dots) !== true,
		hexesDuringZoom: parseBoolean(copyMap.hexesDuringZoom) ?? false,
		colorClusters: parseList(copyMap.colorClusters),
		hexDensity:
			hexDensityProgressions === null
				? null
				: {
						progressions: hexDensityProgressions,
						color: parseText(copyMap.hexDensityColor) ?? null
					},
		camera,
		songs: {
			only: parseList(copyMap.onlySongs),
			highlighted: parseList(copyMap.highlightSongs) ?? [],
			playable: parseList(copyMap.playableSongs) ?? [],
			dimmed: parseBoolean(copyMap.dimmed) ?? false,
			emphasized:
				emphasizedSongKeys === null && emphasizedProgressions === null
					? null
					: {
							songKeys: emphasizedSongKeys ?? [],
							progressions: emphasizedProgressions ?? [],
							color: parseText(copyMap.emphasizeColor) ?? null
						},
			cycle: parseBoolean(copyMap.cycleSongs) ?? false,
			beckon: beckonSongKey ? { songKey: beckonSongKey } : null
		},
		media: {
			followVideo: parseText(copyMap.followVideo) ?? null,
			litVideoSongs: parseText(copyMap.litVideoSongs) ?? null,
			gatherVideoSongs: parseText(copyMap.gatherVideoSongs) ?? null
		},
		labels: {
			hidden: parseBoolean(copyMap.hideLabels) ?? false,
			only: parseList(copyMap.showLabels),
			rotate: parseBoolean(copyMap.rotateLabels) ?? false,
			chords: parseBoolean(copyMap.labelChords) ?? false,
			stack: parseList(copyMap.stackLabels) ?? [],
			chordNames: parseBoolean(copyMap.labelChordNames) ?? false
		},
		interaction: {
			movable: parseBoolean(copyMap.movable) ?? true,
			hoverable: parseBoolean(copyMap.hoverable) ?? true,
			pickClusters: parseBoolean(copyMap.pickClusters) ?? false,
			tooltip
		},
		player: { hidden: parseBoolean(copyMap.hidePlayer) ?? false },
		afterMove: parseAfterMove(copyMap.afterMove),
		reveal: {
			songs: parseList(copyMap.revealSongs) ?? [],
			clusters: parseList(copyMap.revealClusters) ?? []
		}
	};
};

// The scene without its staging, for arriving at it in one go.
export const withoutStaging = (scene: MapScene): MapScene => ({
	...scene,
	reveal: NO_REVEAL,
	afterMove: NOTHING_AFTER_MOVE
});

// What the slide's stage component asks of the map (see stageMap.svelte.ts):
// the chart it features, and its own songs, playable on the map.
export type StageMapRequest = {
	chart: MapScene["chart"] | null;
	songKeys: readonly string[];
};

export const withStageMap = (
	scene: MapScene,
	{ chart, songKeys }: StageMapRequest
): MapScene => {
	if (chart === null && songKeys.length === 0) return scene;
	return {
		...scene,
		chart: chart ?? scene.chart,
		songs: {
			...scene.songs,
			playable: [...new Set([...scene.songs.playable, ...songKeys])]
		}
	};
};
