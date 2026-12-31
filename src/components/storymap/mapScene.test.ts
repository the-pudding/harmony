import { afterEach, describe, expect, it, vi } from "vitest";
import copy from "$data/copy";
import type { CopyMap } from "$data/copy";
import {
	DEFAULT_MAP_SCENE,
	parseMapScene,
	STAGE_SCENE,
	withoutStaging,
	withStageMap,
	type MapScene
} from "./mapScene.js";

// Index's old mapPropsFromCopy.
const parseBoolean = (value: unknown) =>
	value === undefined ? undefined : String(value).trim() === "true";

const legacyMapProps = (map: Record<string, any>) => {
	const props = {
		focusCluster: map.focusCluster?.trim() || undefined,
		showLabels: map.showLabels
			? String(map.showLabels)
					.split(",")
					.map((name) => name.trim())
					.filter(Boolean)
			: undefined,
		movable: parseBoolean(map.movable),
		hoverable: parseBoolean(map.hoverable),
		hideLabels: parseBoolean(map.hideLabels),
		rotateLabels: parseBoolean(map.rotateLabels),
		fit: map.fit?.trim() || undefined,
		hidePlayer: parseBoolean(map.hidePlayer),
		highlightSongs: map.highlightSongs
			? [map.highlightSongs]
					.flat()
					.flatMap((value: unknown) => String(value).split(","))
					.map((songKey: string) => songKey.trim())
					.filter(Boolean)
			: undefined
	};
	return Object.fromEntries(
		Object.entries(props).filter(([, value]) => value !== undefined)
	);
};

const HEXMAP_DEFAULTS = {
	focusCluster: undefined,
	showLabels: undefined,
	movable: true,
	hoverable: true,
	hideLabels: false,
	rotateLabels: false,
	fit: "edge",
	hidePlayer: false,
	highlightSongs: []
};

const propsFromScene = (scene: MapScene) => ({
	focusCluster: scene.camera.kind === "cluster" ? scene.camera.name : undefined,
	showLabels: scene.labels.only ?? undefined,
	movable: scene.interaction.movable,
	hoverable: scene.interaction.hoverable,
	hideLabels: scene.labels.hidden,
	rotateLabels: scene.labels.rotate,
	fit: scene.camera.kind === "home" ? scene.camera.fit : "edge",
	hidePlayer: scene.player.hidden,
	highlightSongs: [...scene.songs.highlighted]
});

const slides = copy.sections.flatMap((section) => section.slides);
const mapBlocks = slides.flatMap((slide) => (slide.map ? [slide.map] : []));

// Blocks using none of these keys must parse as the old props did.
const NEW_KEYS = [
	"layout",
	"frame",
	"focusSong",
	"onlySongs",
	"playableSongs",
	"dimmed",
	"followVideo",
	"litVideoSongs",
	"gatherVideoSongs",
	"revealClusters",
	"revealSongs",
	"hexDensityProgressions"
];
const usesNewKeys = (map: Record<string, unknown>) =>
	NEW_KEYS.some((key) => key in map);
const legacyBlocks = mapBlocks.filter((map) => !usesNewKeys(map));
const sceneBlocks = mapBlocks.filter(usesNewKeys);

describe("parseMapScene on the real copy", () => {
	it("finds the map blocks", () => {
		expect(mapBlocks.length).toBeGreaterThan(10);
	});

	it.each(legacyBlocks.map((map, index) => [index, map] as const))(
		"block %i parses to what mapPropsFromCopy gave HexMap",
		(_, map) => {
			const scene = parseMapScene(map);
			expect(scene).not.toBeNull();
			expect(propsFromScene(scene!)).toEqual({
				...HEXMAP_DEFAULTS,
				...legacyMapProps(map)
			});
			expect(scene!.layout).toEqual({ name: "umap" });
			expect(scene!.songs).toMatchObject({
				only: null,
				playable: [],
				dimmed: false
			});
			expect(scene!.media).toEqual({
				followVideo: null,
				litVideoSongs: null,
				gatherVideoSongs: null
			});
		}
	);

	it("parses a spot check of today's copy", () => {
		const landing = slides.find(
			(slide) => slide.stage?.component === "Landing"
		);
		expect(parseMapScene(landing!.map)).toEqual({
			...DEFAULT_MAP_SCENE,
			layout: { name: "sky" },
			frame: "full",
			songs: { ...DEFAULT_MAP_SCENE.songs, cycle: true },
			interaction: {
				movable: false,
				hoverable: false,
				pickClusters: false,
				tooltip: "label"
			}
		});
		const focused = mapBlocks.find((map) => map.focusCluster);
		expect(parseMapScene(focused)!.camera).toEqual({
			kind: "cluster",
			name: focused!.focusCluster!.trim()
		});
	});

	it("parses the intro's story-map blocks", () => {
		expect(sceneBlocks.length).toBeGreaterThanOrEqual(6);
		// The landing slide opens the story (spot-checked above).
		const [landing, dot, sky, dimmed, follow, lit] = sceneBlocks.map(
			(map) => parseMapScene(map)!
		);
		expect(landing.songs.cycle).toBe(true);
		expect(dot).toMatchObject({
			layout: { name: "sky" },
			frame: "full",
			camera: { kind: "song", songKey: "journey__don-t-stop-believin" },
			songs: {
				only: ["journey__don-t-stop-believin"],
				playable: ["journey__don-t-stop-believin"]
			},
			interaction: { movable: false, hoverable: false }
		});
		expect(sky).toMatchObject({
			layout: { name: "sky" },
			frame: "full",
			songs: {
				only: null,
				playable: ["journey__don-t-stop-believin"],
				dimmed: false
			}
		});
		for (const scene of [dot, sky, dimmed, follow, lit]) {
			expect(scene.frame).toBe("full");
			expect(scene.interaction.tooltip).toBe("label");
		}
		expect(dimmed.songs.dimmed).toBe(true);
		expect(follow.media).toEqual({
			followVideo: "examples",
			litVideoSongs: null,
			gatherVideoSongs: null
		});
		expect(lit.media).toEqual({
			followVideo: null,
			litVideoSongs: "examples",
			gatherVideoSongs: "examples"
		});
	});

	it("shows no map for slides without a visible block", () => {
		for (const slide of slides) {
			const parsed = parseMapScene(slide.map);
			expect(parsed === null).toBe(
				!slide.map || String(slide.map.visible).trim() !== "true"
			);
		}
	});
});

describe("parseMapScene", () => {
	const parse = (map: Partial<CopyMap>) =>
		parseMapScene({ visible: "true", ...map })!;

	it("is null without a block or without visible: true", () => {
		expect(parseMapScene(undefined)).toBeNull();
		expect(parseMapScene(null)).toBeNull();
		expect(parseMapScene({})).toBeNull();
		expect(parseMapScene({ visible: "false" })).toBeNull();
		expect(parseMapScene({ visible: " true " })).not.toBeNull();
	});

	it("is the default scene when only visible is set", () => {
		expect(parse({})).toEqual(DEFAULT_MAP_SCENE);
	});

	it("reads layout", () => {
		expect(parse({ layout: "timeline" }).layout).toEqual({ name: "timeline" });
		expect(parse({ layout: "umap" }).layout).toEqual({ name: "umap" });
		expect(parse({ layout: "effectiveProgressions" }).layout).toEqual({
			name: "effectiveProgressions"
		});
		expect(parse({ layout: "effectiveProgressionsByDecade" }).layout).toEqual({
			name: "effectiveProgressionsByDecade"
		});
	});

	it("reads frame: text by default, full on request", () => {
		expect(parse({}).frame).toBe("text");
		expect(parse({ frame: "text" }).frame).toBe("text");
		expect(parse({ frame: " full " }).frame).toBe("full");
	});

	it("falls back to the text frame, with a warning, for an unknown frame", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		expect(parse({ frame: "huge" }).frame).toBe("text");
		expect(warn).toHaveBeenCalledWith(expect.stringContaining("frame"));
		warn.mockRestore();
	});

	it("no longer knows axisLabel (an unknown key is a dev warning)", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		parseMapScene({ visible: "true", axisLabel: "time →" } as CopyMap);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining("axisLabel"));
		warn.mockRestore();
	});

	it("reads focusSong, and lets focusCluster win", () => {
		expect(
			parse({ focusSong: " journey__don-t-stop-believin " }).camera
		).toEqual({ kind: "song", songKey: "journey__don-t-stop-believin" });
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		expect(parse({ focusSong: "a", focusCluster: "doo wop" }).camera).toEqual({
			kind: "cluster",
			name: "doo wop"
		});
		expect(warn).toHaveBeenCalled();
	});

	it("reads song lists as lists or comma strings", () => {
		expect(parse({ onlySongs: "a, b ,,c" }).songs.only).toEqual([
			"a",
			"b",
			"c"
		]);
		expect(parse({ onlySongs: ["a", "b"] }).songs.only).toEqual(["a", "b"]);
		expect(parse({ onlySongs: "" }).songs.only).toBeNull();
		expect(parse({ playableSongs: ["a", "b, c"] }).songs.playable).toEqual([
			"a",
			"b",
			"c"
		]);
		expect(parse({ highlightSongs: "x,y" }).songs.highlighted).toEqual([
			"x",
			"y"
		]);
	});

	it("reads dimmed, and the media keys", () => {
		expect(parse({ dimmed: "true" }).songs.dimmed).toBe(true);
		expect(parse({ dimmed: "false" }).songs.dimmed).toBe(false);
		expect(
			parse({ followVideo: " examples ", litVideoSongs: "examples" }).media
		).toEqual({
			followVideo: "examples",
			litVideoSongs: "examples",
			gatherVideoSongs: null
		});
	});

	it("reads hexDensity, null by default", () => {
		expect(parse({}).hexDensity).toBeNull();
		expect(DEFAULT_MAP_SCENE.hexDensity).toBeNull();
		expect(STAGE_SCENE.hexDensity).toBeNull();
		expect(
			parse({ hexDensityProgressions: ["shivers", " doo wop "] }).hexDensity
		).toEqual({ progressions: ["shivers", "doo wop"], color: null });
		expect(
			parse({
				hexDensityProgressions: "shivers, doo wop",
				hexDensityColor: " #c07050 "
			}).hexDensity
		).toEqual({ progressions: ["shivers", "doo wop"], color: "#c07050" });
		expect(parse({ hexDensityColor: "#fff" }).hexDensity).toBeNull();
	});

	it("reads the tooltip, defaulting to full", () => {
		expect(parse({}).interaction.tooltip).toBe("full");
		expect(parse({ tooltip: " basic " }).interaction.tooltip).toBe("basic");
		expect(parse({ tooltip: "full" }).interaction.tooltip).toBe("full");
	});

	it("reads revealClusters as a list, empty by default", () => {
		expect(parse({}).reveal).toEqual({ songs: [], clusters: [] });
		expect(
			parse({ revealClusters: ["doo wop", " axis of awesome "] }).reveal
		).toEqual({ songs: [], clusters: ["doo wop", "axis of awesome"] });
		expect(parse({ revealClusters: "doo wop" }).reveal.clusters).toEqual([
			"doo wop"
		]);
	});

	it("reads revealSongs as a list, parsed like revealClusters", () => {
		expect(parse({ revealSongs: ["a", " b "] }).reveal.songs).toEqual([
			"a",
			"b"
		]);
		expect(parse({ revealSongs: "a, b" }).reveal.songs).toEqual(["a", "b"]);
		expect(parse({ revealSongs: "a", revealClusters: "x" }).reveal).toEqual({
			songs: ["a"],
			clusters: ["x"]
		});
	});

	it("reads afterMove as a list, nothing waiting by default", () => {
		const nothing = { colors: false, labels: false };
		expect(parse({}).afterMove).toEqual(nothing);
		expect(STAGE_SCENE.afterMove).toEqual(nothing);
		expect(parse({ afterMove: "labels" }).afterMove).toEqual({
			colors: false,
			labels: true
		});
		const both = { colors: true, labels: true };
		expect(parse({ afterMove: "colors, labels" }).afterMove).toEqual(both);
		expect(parse({ afterMove: ["colors", " labels "] }).afterMove).toEqual(
			both
		);
	});

	it("reads labels, interaction, fit and the player", () => {
		const scene = parse({
			hideLabels: "true",
			showLabels: "a, b",
			rotateLabels: "true",
			labelChords: "true",
			stackLabels: "c, d",
			movable: "false",
			hoverable: "false",
			pickClusters: "true",
			fit: "whole",
			hidePlayer: "true"
		});
		expect(scene.labels).toEqual({
			hidden: true,
			only: ["a", "b"],
			rotate: true,
			chords: true,
			stack: ["c", "d"],
			chordNames: false
		});
		expect(scene.interaction).toEqual({
			movable: false,
			hoverable: false,
			pickClusters: true,
			tooltip: "full"
		});
		expect(scene.camera).toEqual({ kind: "home", fit: "whole", hold: false });
		expect(scene.player).toEqual({ hidden: true });
	});

	it("reads the low fit", () => {
		expect(parse({ fit: " low " }).camera).toEqual({
			kind: "home",
			fit: "low",
			hold: false
		});
	});
});

describe("parseMapScene warnings", () => {
	afterEach(() => vi.restoreAllMocks());

	it("warns about unknown keys and layouts in dev, and still parses", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const scene = parseMapScene({
			visible: "true",
			focusClustr: "doo wop",
			layout: "sphere"
		} as CopyMap);
		expect(scene).toEqual(DEFAULT_MAP_SCENE);
		expect(warn).toHaveBeenCalledTimes(2);
		expect(warn.mock.calls[0][0]).toContain("focusClustr");
		expect(warn.mock.calls[1][0]).toContain("sphere");
	});

	it("warns about an unknown tooltip and uses full", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const scene = parseMapScene({ visible: "true", tooltip: "fancy" });
		expect(scene?.interaction.tooltip).toBe("full");
		expect(warn).toHaveBeenCalledTimes(1);
	});

	it("warns about an unknown afterMove name and ignores it", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		const scene = parseMapScene({
			visible: "true",
			afterMove: "color, labels"
		});
		expect(scene?.afterMove).toEqual({ colors: false, labels: true });
		expect(warn).toHaveBeenCalledTimes(1);
		expect(warn.mock.calls[0][0]).toContain('"color"');
	});

	it("stays quiet for known keys", () => {
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		parseMapScene({ visible: "true", movable: "false", dimmed: "true" });
		expect(warn).not.toHaveBeenCalled();
	});
});

describe("STAGE_SCENE", () => {
	it("empties the map and leaves the view alone", () => {
		expect(STAGE_SCENE.layout).toEqual({ name: "offstage" });
		expect(STAGE_SCENE.camera).toEqual({ kind: "stay" });
		expect(STAGE_SCENE.interaction.movable).toBe(false);
		expect(STAGE_SCENE.interaction.hoverable).toBe(false);
	});

	it("is not what a block with no layout key parses to", () => {
		expect(
			parseMapScene({ visible: "true", layout: "offstage" })!.layout
		).toEqual({ name: "umap" });
	});
});

describe("withoutStaging", () => {
	it("drops the reveal and what waits for the move, and nothing else", () => {
		const block: CopyMap = { visible: "true", colorClusters: "doo wop" };
		const staged = parseMapScene({
			...block,
			revealSongs: "a",
			revealClusters: "doo wop",
			afterMove: "colors, labels"
		})!;
		expect(withoutStaging(staged)).toEqual(parseMapScene(block));
	});
});

describe("withStageMap", () => {
	const scene: MapScene = {
		...DEFAULT_MAP_SCENE,
		songs: { ...DEFAULT_MAP_SCENE.songs, playable: ["a", "b"] }
	};
	const chart = {
		progression: "I V vi IV",
		highlight: { start: 1980, end: 1990 }
	};

	it("returns the same scene when there is nothing to add", () => {
		expect(withStageMap(scene, { chart: null, songKeys: [] })).toBe(scene);
	});

	it("sets the chart", () => {
		const result = withStageMap(scene, { chart, songKeys: [] });
		expect(result.chart).toEqual(chart);
		expect(result.songs.playable).toEqual(["a", "b"]);
		expect(scene.chart).toEqual(DEFAULT_MAP_SCENE.chart);
	});

	it("appends song keys to playable without duplicates", () => {
		const result = withStageMap(scene, {
			chart: null,
			songKeys: ["b", "c", "c", "d"]
		});
		expect(result.songs.playable).toEqual(["a", "b", "c", "d"]);
		expect(scene.songs.playable).toEqual(["a", "b"]);
	});

	it("keeps the scene's chart when chart is null", () => {
		const withChart: MapScene = { ...scene, chart };
		const result = withStageMap(withChart, { chart: null, songKeys: ["c"] });
		expect(result.chart).toBe(chart);
		expect(result.songs.playable).toEqual(["a", "b", "c"]);
	});
});
