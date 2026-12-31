<script lang="ts">
	// The story's hex map: no settings bar, legend or
	// inspector. Draws the prebuilt snapshot from `npm run hexmap` (positions
	// progression coverage and clusters) and fills its parent; layout runs
	// here, since it depends on the props below.
	import {
		loadHexMapSnapshot,
		loadShardedSong,
		type HexMapSnapshot
	} from "$data/hexMapSnapshot.js";
	import { namedClustersFromSnapshot } from "$data/hexMapClusters.js";
	import { videoSongKeys } from "$data/videoCues.js";
	import type { GhostSong } from "$components/hexmap/components/scatter/paint/ghostSongs.js";
	import type { ClusterRegion } from "$components/hexmap/embedding/layout/hexBins.js";
	import type { ProgressionCoverage } from "$routes/demo/shared/progressionHomogeneity.js";
	import {
		featuredSongKeys,
		featuredSongsOf,
		hasFeaturedSongs
	} from "$data/featuredClusters.js";
	import { sameClusterName } from "$data/clusterName.js";
	import { mapColors } from "$runes/mapColors.svelte.js";
	import { onMount, untrack } from "svelte";
	import { prefersReducedMotion } from "svelte/motion";
	import { fade } from "svelte/transition";
	import type { MapFit } from "$components/hexmap/components/scatter/viewport.js";
	import { zoomIdentity, type ZoomTransform } from "d3";
	import EmbeddingScatter from "$components/hexmap/components/EmbeddingScatter.svelte";
	import HexDensityLegend from "$components/hexmap/components/HexDensityLegend.svelte";
	import { hexDensityBase } from "$components/hexmap/components/scatter/paint/densityFill.js";
	import { buildSongTable } from "$components/storymap/songTable.js";
	import { computeLayout } from "$components/storymap/layouts/cache.js";
	import { revealStagger as rippleFrom } from "$components/storymap/revealStagger.js";
	import { revealStages } from "$components/storymap/revealStages.js";
	import {
		DEFAULT_FOCUS_SCALE,
		MAP_BOX_MARGIN,
		SONG_FOCUS_SCALE,
		EMPHASIS_DIMMED_SONG_ALPHA,
		HEX_DENSITY_GAMMA,
		HEX_THEME_COLORS,
		ZOOM_OUT_TRANSITION_MS
	} from "$components/hexmap/components/scatter/constants.js";
	import {
		frameRect,
		mapBox,
		mapFitTransform,
		NO_MAP_FRAME
	} from "$components/hexmap/components/scatter/viewport.js";
	import type { MapFrame } from "$components/hexmap/components/scatter/types.js";
	import { DEFAULT_PROGRESSION_OVER_TIME_PARAMS } from "$components/storymap/layouts/progressionOverTime.js";
	import { signatureProgressionNames } from "$data/signatureProgressions.js";
	import {
		DEFAULT_MAP_SCENE,
		type MapScene
	} from "$components/storymap/mapScene.js";
	// DEV-ONLY-REMOVE-BEFORE-PUBLISH (dev layout): see src/utils/perfParam.js.
	import { readLayoutParam } from "$utils/perfParam";
	import { SKY_CYCLE_SONGS } from "$data/skySongs.js";

	type Props = {
		// Media settings are converted to spotlitSongKey and litSongKeys by Index.
		scene?: MapScene;
		// Skip animating camera moves.
		instantCamera?: boolean;
		// Skip animating changes to layout and shown songs.
		instantLayout?: boolean;
		// The part of the map, in pixels from its top, that a focused cluster
		// is zoomed to almost fill the height of and centered in.
		focusFrame?: { top: number; height: number } | null;
		// Insets in pixels for rect-framed layouts; UMAP isn't framed.
		mapFrame?: MapFrame;
		// "dark" draws on a near-black background; "light" has no background
		// of its own and uses lighter grays between colored hexes.
		theme?: "dark" | "light";
		// Called when a sample's dot is clicked (to play it), or with null
		// when a click should stop what's playing.
		onSampleClick?: (songKey: string | null) => void;
		// The sample playing, drawn bigger with the others faded.
		playingSongKey?: string | null;
		// How far through the playing song's clip it is, 0 to 1; draws a
		// progress ring and pause icon on its dot.
		playingClipProgressFraction?: number;
		// Colors the progress ring in stretches, e.g. by chord.

		// The rest only apply while the map is explorable (movable, with no
		// focusCluster).
		// The cluster the user picked, by name: the view fits it (in
		// focusFrame) without locking it, and at dot zoom its title is left
		// to its player (see onExploredTitleAnchor).
		exploredClusterName?: string | null;
		// While exploredClusterName is set, the other clusters' outlines and
		// titles fade as they do while a song plays.
		fadeOtherClusters?: boolean;
		// A song picked in search: spotlit, and when it isn't in the explored
		// cluster (or none is explored), the view zooms in on it instead.
		searchedSongKey?: string | null;
		// Called when the user picks a cluster: its hex, its title, or a dot
		// in it (with that song), or null for a stray click.
		onClusterPick?: (
			clusterName: string | null,
			songKey: string | null
		) => void;
		// Called whenever the user pans or zooms.
		onUserMove?: () => void;
		// On a scene that picks clusters (pickClusters): called with a
		// clicked cluster (one of colorClusters, when set), or null for any
		// other click.
		onClusterFocus?: (clusterName: string | null) => void;
		// Called with a plain song's key when it's clicked at dot zoom, to
		// open or close its full chords.
		onSongChordsToggle?: (songKey: string) => void;
		// The song whose chords are open, which gets the selected look.
		chordsSongKey?: string | null;
		// A song hovered outside the map (e.g. in a beeswarm), shown as if
		// hovered here.
		linkedSongKey?: string | null;
		// Called with the song the pointer hovers on the map, or null.
		onSongHover?: (songKey: string | null) => void;
		// Songs the user picked as a group (e.g. an artist's in search):
		// emphasized like the scene's (see MapScene songs.emphasized), and
		// while exploring, the view fits them.
		emphasizedSongKeys?: readonly string[] | null;
		// Enlarged and labeled without fading the rest; wins over searchedSongKey.
		spotlitSongKey?: string | null;
		// Songs a video plays that aren't in our data: dotted rings in the sky.
		ghostSongs?: readonly GhostSong[];
		// Songs whose labels flash briefly as they come in.
		flashSongKeys?: readonly string[];
		// Small inert markers with no labels, kept bright on a dimmed scene.
		litSongKeys?: readonly string[];
		// Called with true while the scene's staged reveal (revealSongs,
		// revealClusters)
		// plays, and false once its hexes are in.
		onStagedRevealChange?: (running: boolean) => void;
		// Called with true while the songs, hexes, labels or view are on
		// their way to what the scene asks for.
		onMovingChange?: (moving: boolean) => void;
		// Keeps the map on dots, hexes faded out (see EmbeddingScatter).
		holdHexes?: boolean;
		// Called with where the explored cluster's title goes at dot zoom
		// (its top center, in viewport pixels), or null when it isn't titled
		// on screen.
		onExploredTitleAnchor?: (anchor: { x: number; y: number } | null) => void;
		// Where marks of songs anchored by a slide are drawn (see songDots).
		pinCanvas?: HTMLCanvasElement | null;
		// Show those songs on the map before they leave it (see the scatter's).
		introduceAnchoredSongs?: boolean;
		// (UMAP's minDist and
		// the cluster settings are baked into the snapshot; see
		// HEX_MAP_UMAP_MIN_DIST and hexMapClusters.ts.)
		purityLayout?: boolean;
		pureThreshold?: number;
	};

	const {
		scene = DEFAULT_MAP_SCENE,
		instantCamera = false,
		instantLayout = false,
		focusFrame = null,
		mapFrame = NO_MAP_FRAME,
		theme = "dark",
		onSampleClick = undefined,
		playingSongKey = null,
		playingClipProgressFraction = 0,
		exploredClusterName = null,
		fadeOtherClusters = false,
		searchedSongKey = null,
		onClusterPick = undefined,
		onClusterFocus = undefined,
		onUserMove = undefined,
		onSongChordsToggle = undefined,
		chordsSongKey = null,
		linkedSongKey = null,
		onSongHover = undefined,
		emphasizedSongKeys = null,
		spotlitSongKey = null,
		ghostSongs = [],
		flashSongKeys = [],
		litSongKeys = [],
		onStagedRevealChange = undefined,
		onMovingChange = undefined,
		holdHexes = false,
		onExploredTitleAnchor = undefined,
		pinCanvas = null,
		introduceAnchoredSongs = false,
		purityLayout = true,
		pureThreshold = 0.9
	}: Props = $props();

	const focusCluster = $derived(
		scene.camera.kind === "cluster" ? scene.camera.name : undefined
	);
	// How the zoomed-out map rests, and the bottom of the text it rests
	// under ("whole" fits below it). A slide that isn't zoomed out, or holds
	// the view, leaves both as they were: zooming out of a cluster on the
	// explore slide (or after a focused slide) rests the same way, and a
	// held slide's own text doesn't move the map.
	let lastMapFit: MapFit = "edge";
	let lastTextBottom = 0;
	const settingRest = $derived(
		scene.camera.kind === "home" && !scene.camera.hold
	);
	const mapFit = $derived.by(() => {
		if (scene.camera.kind === "home" && settingRest) {
			lastMapFit = scene.camera.fit;
		}
		return lastMapFit;
	});
	const restingTextBottom = $derived.by(() => {
		if (settingRest) {
			lastTextBottom = focusFrame && focusFrame.height > 0 ? focusFrame.top : 0;
		}
		return lastTextBottom;
	});
	const movable = $derived(scene.interaction.movable);
	// Stays clickable without hovering, or its songs couldn't be played.
	const hoverable = $derived(
		scene.interaction.hoverable || scene.songs.playable.length > 0
	);
	const hideLabels = $derived(scene.labels.hidden);
	const showLabels = $derived(scene.labels.only ?? undefined);
	const rotateLabels = $derived(scene.labels.rotate);
	const hidePlayer = $derived(scene.player.hidden);
	const highlightSongs = $derived(scene.songs.highlighted);

	const focusSongKey = $derived(
		scene.camera.kind === "song" ? scene.camera.songKey : undefined
	);

	// After a first focus the home camera zooms out (null) instead of undefined;
	// undefined while on a song, which the scatter would rank second to the cluster.
	let hasEverFocused = false;
	const focusClusterName = $derived.by(() => {
		if (focusCluster !== undefined || focusSongKey !== undefined) {
			hasEverFocused = true;
		}
		if (focusSongKey !== undefined || scene.camera.kind === "stay") {
			return undefined;
		}
		return focusCluster ?? (hasEverFocused ? null : undefined);
	});

	// A scene that picks clusters, when the user hasn't focused one.
	const pickingClusters = $derived(
		scene.interaction.pickClusters && focusCluster === undefined
	);

	// pickClusters: only the colored clusters (all, if none are singled out).
	const isPickableCluster = (name: string) =>
		scene.colorClusters === null ||
		scene.colorClusters.some((colored) => sameClusterName(colored, name));

	// A focused cluster locks the view. Derived rather than a prop default,
	// since defaults are only evaluated once and focusCluster changes over
	// the life of the map.
	const explorable = $derived(movable && focusCluster === undefined);
	// While exploring, cluster outlines rest a little faded; the hovered
	// title's, the explored cluster's and the playing song's draw full.
	const EXPLORE_RESTING_OUTLINE_ALPHA = 0.7;

	// A focused cluster drawn without its player: no featured songs, no clicks.
	const playerHidden = $derived(hidePlayer && focusCluster !== undefined);

	// Focused cluster's featured songs, else the scene's own, else (UMAP only)
	// every featured song; ~50 large markers would cover other layouts.
	// hidePlayer drops the featured songs, leaving them plain dots; songs the
	// scene (or its stage) makes playable stay.
	const playableSongKeys = $derived.by(() => {
		if (focusCluster !== undefined) {
			return playerHidden
				? new Set<string>()
				: new Set(featuredSongsOf(focusCluster).map(({ songKey }) => songKey));
		}
		if (scene.songs.playable.length > 0) return new Set(scene.songs.playable);
		if (hidePlayer) return new Set<string>();
		return layoutName === "umap" ? featuredSongKeys : new Set<string>();
	});

	const litSongKeySet = $derived(new Set(litSongKeys));

	const highlightedSongKeys = $derived(
		new Set([...highlightSongs, ...litSongKeys])
	);

	// highlightSongs are drawn the same, but aren't playable unless featured.
	// Under an emphasis, only its songs are marked.
	const outlinedSongKeys = $derived.by(() => {
		const marked = [...playableSongKeys, ...highlightedSongKeys].filter(
			(songKey) => emphasis?.has(songKey) ?? true
		);
		return marked.length === 0 ? null : new Set(marked);
	});
	const inertOutlinedSongKeys = $derived(
		new Set(
			[...highlightedSongKeys].filter(
				(songKey) => !playableSongKeys.has(songKey)
			)
		)
	);

	const visibleSongKeys = $derived(
		scene.songs.only === null ? null : new Set(scene.songs.only)
	);

	// scene.songs.beckon: pulses until it's first played
	// on this slide.
	const beckon = $derived(scene.songs.beckon);
	let beckonPlayed = $state(false);
	$effect(() => {
		void beckon;
		beckonPlayed = false;
	});
	$effect(() => {
		if (beckon && playingSongKey === beckon.songKey) beckonPlayed = true;
	});

	// scene.songs.cycle: the sky's named songs, spotlit one after another.
	const CYCLE_START_MS = 1500;
	const CYCLE_BEAT_MS = 3000;
	// Each one fades out over a couple of beats, so two or three overlap.
	const CYCLE_FADE_IN_MS = 1000;
	const CYCLE_FADE_OUT_MS = 6500;
	let cycleIndex = 0;
	let cycleSongKey = $state<string | null>(null);
	// The main map, to see where a song's dot is.
	let mainScatter = $state<ReturnType<typeof EmbeddingScatter>>();
	// How far a cycled song's dot keeps from the page's [data-sky-clear]
	// elements (e.g. the title), so its label isn't under them either.
	const CYCLE_CLEARANCE_PX = 24;
	const behindSkyClear = (songKey: string): boolean => {
		const point = mainScatter?.songViewportPoint(songKey);
		if (!point) return false;
		return [...document.querySelectorAll("[data-sky-clear]")].some((el) => {
			const box = el.getBoundingClientRect();
			return (
				point.x > box.left - CYCLE_CLEARANCE_PX &&
				point.x < box.right + CYCLE_CLEARANCE_PX &&
				point.y > box.top - CYCLE_CLEARANCE_PX &&
				point.y < box.bottom + CYCLE_CLEARANCE_PX
			);
		});
	};
	const cycling = $derived(scene.songs.cycle);
	$effect(() => {
		if (!cycling || !songs) {
			cycleSongKey = null;
			return;
		}
		const table = songs;
		const cycleSongs = SKY_CYCLE_SONGS.filter((songKey) =>
			table.indexOf.has(songKey)
		);
		if (cycleSongs.length === 0) return;
		// The next song in turn whose dot isn't behind text, if any is clear.
		const next = () => {
			for (let tries = 0; tries < cycleSongs.length; tries++) {
				const songKey = cycleSongs[cycleIndex++ % cycleSongs.length];
				if (!behindSkyClear(songKey)) {
					cycleSongKey = songKey;
					return;
				}
			}
		};
		let interval = 0;
		const start = setTimeout(() => {
			next();
			interval = window.setInterval(next, CYCLE_BEAT_MS);
		}, CYCLE_START_MS);
		return () => {
			clearTimeout(start);
			clearInterval(interval);
			cycleSongKey = null;
		};
	});

	const loneSongKey = $derived(
		scene.songs.only?.length === 1 ? scene.songs.only[0] : null
	);

	// An emphasis dims everything outside it.
	const dimExceptSongKeys = $derived.by(() => {
		if (emphasis !== null) return emphasis;
		if (!scene.songs.dimmed) return null;
		return new Set([
			...(outlinedSongKeys ?? []),
			...(spotlitSongKey === null ? [] : [spotlitSongKey])
		]);
	});

	// A focused cluster isn't labeled.
	// Nor under an emphasis, which turns the hexes (and their labels) off: the
	// labels would flash up as the scene changes, before the emphasis lands.
	const labelsVisible = $derived.by(
		() =>
			!hideLabels &&
			focusCluster === undefined &&
			scene.songs.emphasized === null &&
			emphasis === null
	);

	// Songs using any of the progressions at least once.
	const songKeysWithAnyProgression = (
		coverageBySongKey: ReadonlyMap<string, readonly ProgressionCoverage[]>,
		names: readonly string[]
	): Set<string> => {
		const songKeys = new Set<string>();
		if (names.length === 0) return songKeys;
		const wanted = new Set(names.map((name) => name.toLowerCase()));
		for (const [songKey, coverage] of coverageBySongKey) {
			if (
				coverage.some(
					({ name, coveragePercent }) =>
						coveragePercent > 0 && wanted.has(name.toLowerCase())
				)
			) {
				songKeys.add(songKey);
			}
		}
		return songKeys;
	};

	const progressionColor = (
		colors: ReadonlyMap<string, string>,
		name: string | undefined
	): string | undefined => {
		if (name === undefined) return undefined;
		const own = colors.get(name);
		if (own !== undefined) return own;
		for (const [other, color] of colors) {
			if (other.toLowerCase() === name.toLowerCase()) return color;
		}
		return undefined;
	};

	// What the labels show. Under a hex density they keep the last scene's,
	// since EmbeddingScatter fades those out before the density comes in
	// (and only brings labels back once it has faded out).
	const sceneLabelProps = $derived({
		showLabels: labelsVisible && !rotateLabels,
		showRotatingLabels: labelsVisible && rotateLabels,
		labelNames: showLabels ?? null,
		labelChords: scene.labels.chords,
		stackedLabelNames: scene.labels.stack,
		labelChordNames: scene.labels.chordNames,
		// Not hidden by an explore emphasis (e.g. an artist's songs): there the
		// hexes are off, so names only show on a hovered cluster's outline.
		showClusterNames:
			!hideLabels &&
			focusCluster === undefined &&
			scene.songs.emphasized === null
	});
	// The clusters colored under the density: the last scene's, so it
	// crossfades from that scene's colors (e.g. only the four chords').
	let colorClustersBeforeDensity: MapScene["colorClusters"] = null;
	const hexColorClusters = $derived.by(() => {
		if (scene.hexDensity === null) {
			colorClustersBeforeDensity = scene.colorClusters;
			return scene.colorClusters;
		}
		return colorClustersBeforeDensity;
	});
	let labelPropsBeforeDensity: typeof sceneLabelProps | null = null;
	const labelProps = $derived.by(() => {
		if (scene.hexDensity === null) {
			labelPropsBeforeDensity = sceneLabelProps;
			return sceneLabelProps;
		}
		return (
			labelPropsBeforeDensity ?? {
				...sceneLabelProps,
				showLabels: false,
				showRotatingLabels: false,
				showClusterNames: false
			}
		);
	});

	const NO_SONG_KEYS = new Set<string>();
	const NO_SONGS = new Map();

	let snapshot = $state.raw<HexMapSnapshot | null>(null);

	// The inset is a second, unzoomed copy of the map drawn at full size and
	// scaled down, so its hexes look like the zoomed-out map and its pixels
	// line up with the main map's unzoomed (base) coordinates.
	// On a phone it's smaller, and cropped to the map box: the rest of a tall
	// screen is blank above and below it.
	const INSET_WIDTH = 120;
	const PHONE_INSET_WIDTH = 64;
	const PHONE_MAX_WIDTH = 600;
	// The inset fades in once the view is zoomed in at least this far.
	const INSET_MIN_ZOOM = 1.5;

	let width = $state(0);
	let height = $state(0);
	let viewTransform = $state.raw<ZoomTransform>(zoomIdentity);

	const onPhone = $derived(width <= PHONE_MAX_WIDTH);
	const insetScale = $derived(
		width > 0 ? (onPhone ? PHONE_INSET_WIDTH : INSET_WIDTH) / width : 0
	);
	// The part of the canvas's height the inset shows, in base pixels.
	const insetCrop = $derived.by(() => {
		if (!onPhone) return { top: 0, height };
		const box = mapBox({ width, height });
		const top = Math.max(0, box.y - MAP_BOX_MARGIN);
		return { top, height: height - top * 2 };
	});

	// How the inset's own map rests (EmbeddingScatter's default fit), which
	// can be zoomed out a little from base coordinates.
	const insetTransform = $derived(mapFitTransform({ width, height }, "whole"));

	// The main view's corners where the inset draws them, scaled into the inset and
	// clamped to it so the outline stays visible when panned past the edge.
	const viewRect = $derived.by(() => {
		const [left, top] = insetTransform.apply(viewTransform.invert([0, 0]));
		const [right, bottom] = insetTransform.apply(
			viewTransform.invert([width, height])
		);
		const clampX = (x: number) => Math.min(Math.max(x, 0), width);
		const clampY = (y: number) =>
			Math.min(Math.max(y - insetCrop.top, 0), insetCrop.height);
		return {
			x: clampX(left) * insetScale,
			y: clampY(top) * insetScale,
			width: (clampX(right) - clampX(left)) * insetScale,
			height: (clampY(bottom) - clampY(top)) * insetScale
		};
	});

	onMount(() => {
		let active = true;
		void loadHexMapSnapshot().then((loaded) => {
			if (active) snapshot = loaded;
		});
		return () => {
			active = false;
		};
	});

	const songs = $derived(snapshot ? buildSongTable(snapshot) : null);

	// Each song's progression coverage, decoded from the snapshot's columns.
	const coverageBySongKey = $derived(
		songs?.coverageBySongKey ?? new Map<string, ProgressionCoverage[]>()
	);

	// A scene's emphasis arrives in stages: when the camera was on a cluster
	// or song, the view zooms out first, and only then does the rest fade.
	let shownSceneEmphasis = $state.raw<MapScene["songs"]["emphasized"]>(null);
	let previousCameraKind: MapScene["camera"]["kind"] | null = null;
	// True while the scene's emphasis waits for the zoom out.
	let emphasisPending = $state(false);
	let scatterMoving = $state(false);
	$effect(() => onMovingChange?.(scatterMoving || emphasisPending));
	// What the scene last asked for, so a re-derived scene asking the same
	// doesn't restart (or skip) the wait.
	let requestedEmphasisKey: string | null = null;
	let emphasisTimer: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const next = scene.songs.emphasized;
		const cameraWasFocused =
			previousCameraKind === "cluster" || previousCameraKind === "song";
		previousCameraKind = scene.camera.kind;
		const key = next === null ? null : JSON.stringify(next);
		if (key === requestedEmphasisKey) return;
		requestedEmphasisKey = key;
		clearTimeout(emphasisTimer);
		emphasisPending = false;
		if (next === null || !cameraWasFocused || untrack(() => instantCamera)) {
			shownSceneEmphasis = next;
			return;
		}
		shownSceneEmphasis = null;
		emphasisPending = true;
		emphasisTimer = setTimeout(() => {
			shownSceneEmphasis = next;
			emphasisPending = false;
		}, ZOOM_OUT_TRANSITION_MS);
	});
	$effect(() => () => clearTimeout(emphasisTimer));

	// The scene's emphasized songs (its own, and every song with any of its
	// progressions) and the user's, together; null when neither emphasizes.
	const emphasis = $derived.by(() => {
		const sceneEmphasis = shownSceneEmphasis;
		if (sceneEmphasis === null && emphasizedSongKeys === null) return null;
		const songKeys = new Set([
			...(sceneEmphasis?.songKeys ?? []),
			...(emphasizedSongKeys ?? [])
		]);
		for (const songKey of songKeysWithAnyProgression(
			coverageBySongKey,
			sceneEmphasis?.progressions ?? []
		)) {
			songKeys.add(songKey);
		}
		return songKeys;
	});

	// The scene's hex density: each hex colored by its share of songs with
	// any of the progressions. EmbeddingScatter stages it (labels fade out,
	// then the colors crossfade) and fades it back out before labels return.
	const hexDensity = $derived.by(() => {
		const density = scene.hexDensity;
		if (density === null) return null;
		const color =
			density.color ??
			progressionColor(mapColors.byProgression, density.progressions[0]);
		if (color === undefined) return null;
		return {
			songKeys: songKeysWithAnyProgression(
				coverageBySongKey,
				density.progressions
			),
			color
		};
	});
	let hexDensityFade = $state(0);
	// The legend's colors, kept while the density fades out.
	let legendColor = $state<string | null>(null);
	$effect(() => {
		if (hexDensity !== null) legendColor = hexDensity.color;
	});
	// The legend sits in the map box's bottom-left corner; on a phone the box
	// is too small, so it sits in the screen's, below the map.
	const legendBox = $derived(
		onPhone ? { x: 0, y: 0, width, height } : mapBox({ width, height })
	);

	// A song needs at least this much of the explored cluster's progression
	// to be lit up when it sits outside the cluster's outline.
	const OUTSIDE_HUB_MIN_COVERAGE_PERCENT = 40;

	// The explored cluster's songs that the outline misses: ones with a lot
	// of its progression that sit elsewhere on the map (e.g. a loose patch
	// next to the hub), lit in the cluster's color so "where does this
	// progression live?" isn't only answered by the outline.
	const outsideHub = $derived.by(() => {
		if (!explorable || exploredClusterName === null) return null;
		const explored = clusters.filter(({ name }) =>
			sameClusterName(name, exploredClusterName)
		);
		if (explored.length === 0) return null;
		const progressionNames = new Set(
			explored[0].progressionNames.map((name) => name.toLowerCase())
		);
		const members = new Set(
			explored.flatMap(({ cluster }) => cluster.songKeys)
		);
		const songKeys = new Set<string>();
		for (const [songKey, coverage] of coverageBySongKey) {
			if (members.has(songKey)) continue;
			const percent = coverage
				.filter(({ name }) => progressionNames.has(name.toLowerCase()))
				.reduce((sum, { coveragePercent }) => sum + coveragePercent, 0);
			if (percent >= OUTSIDE_HUB_MIN_COVERAGE_PERCENT) songKeys.add(songKey);
		}
		if (songKeys.size === 0) return null;
		return {
			songKeys,
			color:
				mapColors.byProgression.get(explored[0].progressionNames[0]) ??
				"#ffffff"
		};
	});

	const songSummaryByKey = $derived(songs?.songSummaryByKey ?? new Map());

	const homogeneityBySongKey = $derived(
		songs?.homogeneityBySongKey ?? new Map()
	);

	// Clusters named by progression, precomputed by `npm run hexmap` (see
	// hexMapClusters.ts).
	const clusters = $derived(
		snapshot ? namedClustersFromSnapshot(snapshot) : []
	);

	const densityClusters = $derived(clusters.map(({ cluster }) => cluster));

	// While a cluster is focused, only its songs (in every cluster by that
	// name) can be hovered; under an emphasis, only its songs.
	const hoverableSongKeys = $derived.by(() => {
		// Picking clusters, only the colored clusters' songs.
		if (pickingClusters && scene.colorClusters !== null) {
			const colored = scene.colorClusters;
			return new Set(
				clusters
					.filter(({ name }) =>
						colored.some((pick) => sameClusterName(pick, name))
					)
					.flatMap(({ cluster }) => cluster.songKeys)
			);
		}
		if (focusCluster === undefined) return emphasis;
		const members = clusters
			.filter(({ name }) => sameClusterName(name, focusCluster))
			.flatMap(({ cluster }) => cluster.songKeys);
		return new Set(
			emphasis === null
				? members
				: members.filter((songKey) => emphasis.has(songKey))
		);
	});

	// The user's group of songs, fit to the view while exploring, with lines
	// joining them like a
	// constellation, and each of their clusters outlined and named only
	// while hovered.
	const zoomSongKeys = $derived(
		explorable && emphasizedSongKeys !== null && emphasizedSongKeys.length > 0
			? new Set(emphasizedSongKeys)
			: null
	);

	const clusterNames = $derived(
		new Map(clusters.map(({ cluster, name }) => [cluster.hash, name]))
	);

	const clusterRegionBySongKey = $derived.by(() => {
		const regions = new Map<string, ClusterRegion>();
		for (const { cluster, name, progressionNames, showLabel } of clusters) {
			const region = { id: cluster.hash, name, progressionNames, showLabel };
			for (const songKey of cluster.songKeys) regions.set(songKey, region);
		}
		return regions;
	});

	// The view frames the explored cluster when the searched song is in it;
	// otherwise (it's in no cluster, or featured under a name the map no
	// longer has) it zooms to the song itself.
	const searchZoomSongKey = $derived(
		searchedSongKey !== null &&
			!sameClusterName(
				exploredClusterName,
				clusterRegionBySongKey.get(searchedSongKey)?.name
			)
			? searchedSongKey
			: null
	);

	const progressionSharesBySongKey = $derived(
		new Map(
			[...homogeneityBySongKey].map(([songKey, homogeneity]) => [
				songKey,
				homogeneity?.progressionShares ?? []
			])
		)
	);

	// Only framed layouts recompute when this changes (see layouts/cache.ts).
	const layoutFrame = $derived.by(() => {
		const rect = frameRect({ width, height }, mapFrame);
		return { width: rect.width, height: rect.height };
	});

	// Where the story text ends (focusFrame's top), px down from the layout
	// frame's top, so the sky's clump of gathered songs stays out from under
	// it; rounded, as it keys the layout cache.
	const skyTextBottom = $derived(
		focusFrame
			? Math.round(focusFrame.top - frameRect({ width, height }, mapFrame).y)
			: undefined
	);

	// DEV-ONLY-REMOVE-BEFORE-PUBLISH (dev layout)
	const devLayout = readLayoutParam();
	const layoutName = $derived(
		devLayout === "umap" || devLayout === "timeline"
			? devLayout
			: scene.layout.name
	);
	// Not on other layouts (e.g. slide 1's lone star) or on an immovable map.
	const insetShown = $derived(
		viewTransform.k >= INSET_MIN_ZOOM && layoutName === "umap" && movable
	);

	// The scene's chart, with its progression in its map color (white until
	// the map has colors, or when no cluster is built on it).
	const chartParams = $derived({
		progression: scene.chart.progression,
		color:
			(scene.chart.progression &&
				mapColors.byProgression.get(scene.chart.progression)) ||
			DEFAULT_PROGRESSION_OVER_TIME_PARAMS.color,
		highlight: scene.chart.highlight,
		axisProgressions: signatureProgressionNames,
		featured: scene.songs.playable,
		annotations: scene.annotations
	});

	// UMAP and offstage (which leaves from UMAP) take the purity settings,
	// the progression chart its chart; the other framed layouts take none.
	const mainResult = $derived.by(() => {
		if (!songs) return null;
		const context = { songs, frame: layoutFrame };
		if (layoutName === "umap" || layoutName === "offstage") {
			return computeLayout(
				layoutName,
				{ purityLayout, pureThreshold },
				context
			);
		}
		if (layoutName === "progressionOverTime") {
			return computeLayout(layoutName, chartParams, context);
		}
		if (layoutName === "sky") {
			const gatherVideo = scene.media.gatherVideoSongs;
			return computeLayout(
				layoutName,
				gatherVideo
					? {
							gather: [...(videoSongKeys[gatherVideo] ?? [])],
							textBottom: skyTextBottom
						}
					: {},
				context
			);
		}
		return computeLayout(layoutName, {}, context);
	});

	// Ripple for songs.only going from one song to every song (reversed on the
	// way back); computed once per scene, null for any other change.
	let previousOnly: readonly string[] | null | undefined = undefined;
	const reveal = $derived.by(() => {
		const only = scene.songs.only;
		const before = previousOnly;
		previousOnly = only;
		if (!songs || before === undefined) return null;
		const lone = (list: readonly string[] | null) =>
			list !== null && list.length === 1 ? list[0] : null;
		const origin = lone(before) ?? lone(only);
		if (origin === null || lone(before) === lone(only)) return null;
		const originIndex = songs.indexOf.get(origin);
		const layout = untrack(() => mainResult);
		if (originIndex === undefined || !layout) return null;
		return {
			stagger: rippleFrom(songs, layout, originIndex, {
				frame: untrack(() => layoutFrame),
				order: lone(before) === origin ? "closestFirst" : "farthestFirst"
			}),
			originSongKey: origin
		};
	});

	const sceneRevealStages = $derived(
		songs ? revealStages(songs, scene.reveal) : null
	);

	const umapResult = $derived(
		songs
			? computeLayout(
					"umap",
					{ purityLayout, pureThreshold },
					{ songs, frame: layoutFrame }
				)
			: null
	);
</script>

<div
	class="hex-map"
	class:dark={theme === "dark"}
	bind:clientWidth={width}
	bind:clientHeight={height}
>
	{#if songs && umapResult && mainResult && songs.count > 0}
		<div class="fade-wrap" in:fade={{ duration: 500 }}>
			<EmbeddingScatter
				bind:this={mainScatter}
				{songs}
				layout={mainResult}
				colorLayout={umapResult}
				songByKey={NO_SONGS}
				{songSummaryByKey}
				loadSong={loadShardedSong}
				selectedSongKey={null}
				coClusterSongKeys={NO_SONG_KEYS}
				method="umap"
				clusters={densityClusters}
				emphasizedClusterHashes={null}
				{progressionSharesBySongKey}
				{clusterRegionBySongKey}
				{clusterNames}
				{outlinedSongKeys}
				{inertOutlinedSongKeys}
				smallOutlinedSongKeys={litSongKeySet}
				{hoverableSongKeys}
				hoverableClusterNames={pickingClusters ? scene.colorClusters : null}
				labelNamesOnHover={pickingClusters}
				{playingSongKey}
				{playingClipProgressFraction}
				movable={explorable}
				{hoverable}
				songTooltips={scene.interaction.hoverable}
				clickable={!playerHidden}
				showLabels={labelProps.showLabels}
				showRotatingLabels={labelProps.showRotatingLabels}
				labelNames={labelProps.labelNames}
				labelChords={labelProps.labelChords}
				stackedLabelNames={labelProps.stackedLabelNames}
				labelChordNames={labelProps.labelChordNames}
				showClusterNames={labelProps.showClusterNames}
				{focusClusterName}
				{focusSongKey}
				focusScale={focusSongKey === undefined
					? DEFAULT_FOCUS_SCALE
					: SONG_FOCUS_SCALE}
				{instantCamera}
				{instantLayout}
				{visibleSongKeys}
				{dimExceptSongKeys}
				dimmedAlpha={emphasis === null ? undefined : EMPHASIS_DIMMED_SONG_ALPHA}
				dimToGray={emphasis !== null}
				coloredClusterNames={hexColorClusters}
				colorsAfterMove={scene.afterMove.colors &&
					!prefersReducedMotion.current}
				labelsAfterMove={scene.afterMove.labels}
				filledSongKeys={shownSceneEmphasis?.color ? emphasis : null}
				emphasisFillColor={shownSceneEmphasis?.color ?? null}
				{hexDensity}
				onHexDensityFade={(fade) => (hexDensityFade = fade)}
				hexes={scene.hexes && emphasis === null}
				hexesDuringZoom={scene.hexesDuringZoom}
				{holdHexes}
				revealStagger={reveal?.stagger ?? null}
				revealOriginSongKey={reveal?.originSongKey ?? null}
				revealStages={sceneRevealStages}
				onStagedRevealChange={onStagedRevealChange ?? null}
				onMovingChange={(moving) => (scatterMoving = moving)}
				selectedClusterName={explorable ? exploredClusterName : null}
				fadeOtherClusters={explorable && fadeOtherClusters}
				zoomSongKey={explorable ? searchZoomSongKey : null}
				{zoomSongKeys}
				constellationSongKeys={zoomSongKeys}
				hoverOutlineSongKeys={zoomSongKeys}
				{ghostSongs}
				{flashSongKeys}
				spotlitSongKey={spotlitSongKey ??
					loneSongKey ??
					cycleSongKey ??
					(explorable ? searchedSongKey : null)}
				spotlightFadesOthers={spotlitSongKey === null &&
					loneSongKey === null &&
					cycleSongKey === null}
				spotlightFadeInMs={cycling ? CYCLE_FADE_IN_MS : undefined}
				spotlightFadeOutMs={cycling ? CYCLE_FADE_OUT_MS : undefined}
				accentSongKeys={outsideHub?.songKeys ?? null}
				accentFillColor={outsideHub?.color ?? null}
				{focusFrame}
				{mapFrame}
				{mapFit}
				{restingTextBottom}
				{theme}
				simpleSongTooltip
				tooltipDetail={scene.interaction.tooltip}
				hexHasPlayableSongs={explorable ? hasFeaturedSongs : null}
				onSongChordsToggle={explorable ? onSongChordsToggle : null}
				openSongId={explorable ? chordsSongKey : null}
				onSelect={() => {}}
				onTransformChange={(transform) => (viewTransform = transform)}
				onOutlinedSongClick={onSampleClick}
				onClusterClick={explorable
					? onClusterPick
					: scene.interaction.pickClusters && onClusterFocus
						? (name) =>
								onClusterFocus(
									name !== null && isPickableCluster(name) ? name : null
								)
						: null}
				onUserMove={explorable ? onUserMove : null}
				onProgressionColors={(colors) => (mapColors.byProgression = colors)}
				onSongColors={(colorOf) => (mapColors.bySong = colorOf)}
				{linkedSongKey}
				onSongHover={onSongHover ?? null}
				mergedTitleClusterName={explorable ? exploredClusterName : null}
				restingOutlineAlpha={explorable ? EXPLORE_RESTING_OUTLINE_ALPHA : 1}
				beckonSongKey={beckon && !beckonPlayed ? beckon.songKey : null}
				onMergedTitleAnchor={onExploredTitleAnchor ?? null}
				{pinCanvas}
				{introduceAnchoredSongs}
			/>

			{#if legendColor !== null && hexDensityFade > 0 && width > 0}
				<div
					class="density-legend-box"
					style:left="{legendBox.x}px"
					style:top="{legendBox.y}px"
					style:width="{legendBox.width}px"
					style:height="{legendBox.height}px"
				>
					<HexDensityLegend
						base={hexDensityBase(HEX_THEME_COLORS[theme])}
						color={legendColor}
						gamma={HEX_DENSITY_GAMMA}
						opacity={hexDensityFade}
					/>
				</div>
			{/if}

			{#if width > 0 && height > 0}
				<div
					class="inset"
					class:visible={insetShown}
					aria-hidden="true"
					style:width="{width * insetScale}px"
					style:height="{insetCrop.height * insetScale}px"
				>
					<div
						class="inset-map"
						style:width="{width}px"
						style:height="{height}px"
						style:transform="scale({insetScale}) translateY({-insetCrop.top}px)"
					>
						<!-- Always the UMAP layout, so other layouts never redraw it. -->
						<EmbeddingScatter
							{songs}
							layout={umapResult}
							songByKey={NO_SONGS}
							selectedSongKey={null}
							coClusterSongKeys={NO_SONG_KEYS}
							method="umap"
							clusters={densityClusters}
							emphasizedClusterHashes={null}
							{progressionSharesBySongKey}
							{clusterRegionBySongKey}
							{clusterNames}
							movable={false}
							hoverable={false}
							showLabels={false}
							pixelRatio={insetScale * (window.devicePixelRatio || 1)}
							{theme}
							onSelect={() => {}}
						/>
					</div>
					<div
						class="view-rect"
						style:left="{viewRect.x}px"
						style:top="{viewRect.y}px"
						style:width="{viewRect.width}px"
						style:height="{viewRect.height}px"
					></div>
				</div>
			{/if}
		</div>
	{/if}
</div>

<style>
	.hex-map {
		width: 100%;
		height: 100%;
	}

	.fade-wrap {
		position: relative;
		width: 100%;
		height: 100%;
	}

	.density-legend-box {
		position: absolute;
		pointer-events: none;
	}

	.hex-map:not(.dark) .density-legend-box {
		--color-bg: white;
		--color-fg: #18181b;
	}

	.hex-map.dark {
		background: #09090b;
	}

	.inset {
		position: fixed;
		bottom: 1rem;
		left: 1rem;
		overflow: hidden;
		border: 1px solid rgba(255, 255, 255, 0.2);
		border-radius: 4px;
		background: #09090b;
		pointer-events: none;
		opacity: 0;
		transition: opacity 300ms ease;
	}

	.inset.visible {
		opacity: 1;
	}

	.hex-map:not(.dark) .inset {
		border-color: rgba(0, 0, 0, 0.2);
		background: white;
	}

	.inset-map {
		transform-origin: top left;
		filter: grayscale(1);
	}

	.view-rect {
		position: absolute;
		box-sizing: border-box;
		border: 1.5px solid white;
	}

	.hex-map:not(.dark) .view-rect {
		border-color: #18181b;
	}
</style>
