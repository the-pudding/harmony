<script lang="ts">
	import { onDestroy, onMount, untrack } from "svelte";
	import { prefersReducedMotion } from "svelte/motion";
	import {
		easeCubicInOut,
		hcl,
		interpolateLab,
		zoomIdentity,
		type ZoomTransform
	} from "d3";
	import { shownName } from "$runes/chordNotation.svelte.js";
	import { createDelayedHoverTooltip } from "../../../routes/demo/shared/delayedHoverTooltip.svelte.js";
	import { createClickAfterDragGuard } from "../../../routes/demo/shared/clickAfterDragGuard.js";
	import {
		anchorFromMouseEvent,
		hoverCardStyle,
		type HoverCardAnchor
	} from "../../../routes/demo/shared/hoverCardPosition.js";
	import {
		gradientStrengthForZoom,
		hexZoomLevel,
		type ClusterRegion
	} from "../embedding/layout/hexBins.js";
	import {
		HEX_ZOOM,
		hexLabelFont,
		clusterFontFamily,
		HEX_LABEL_BOLD_FROM_PX,
		LABEL_MORPH_MS,
		LABEL_MORPH_HANDOFF,
		HOVER_LABEL_FADE_MS,
		NOT_PLAYING_ALPHA,
		PLAYING_TWEEN_MS,
		SMALL_TITLE_ZOOM,
		HEX_MIN_SHARE_FADE,
		DEFAULT_FOCUS_SCALE,
		HEX_FOCUS_SCALE,
		HEX_CLICK_ZOOM_MS,
		POINT_RADIUS,
		HOVER_PICK_RADIUS,
		OUTLINE_COLOR,
		OUTLINED_POINT_RADIUS,
		CLUSTERABLE_METHODS,
		HEX_THEME_COLORS,
		MAX_PIXEL_RATIO,
		TWEEN_DURATION_MS,
		LAYOUT_CHANGE_TWEEN_MS,
		REDUCED_MOTION_FADE_MS,
		FRAME_RESIZE_TWEEN_MS,
		DIMMED_SONG_ALPHA,
		SCRIPTED_FOCUS_TRANSITION_MS,
		REVEAL_STAGGER_WINDOW,
		STAGED_REVEAL_CLUSTER_MOVE_MS,
		STAGED_REVEAL_CLUSTER_TINT_MS,
		STAGED_REVEAL_DIM_MS,
		STAGED_REVEAL_LAST_MOVE_MS,
		STAGED_REVEAL_PAUSE_MS,
		STAGED_REVEAL_WAITING_ALPHA,
		HEX_FADE_IN_MS,
		HEX_FADE_OUT_MS,
		HEX_LABEL_FADE_IN_MS,
		HEX_DENSITY_FADE_MS,
		HEX_DENSITY_GAMMA,
		HEX_DENSITY_PRIOR_WEIGHT,
		CLUSTER_OUTLINE_DRAW_MS,
		INTRODUCE_HEX_FADE_MS,
		PIN_TRAVEL_MS,
		HOVER_OUTLINE_RESTING_ALPHA,
		HOVER_OUTLINE_FADE_MS,
		ARTIST_MARKER_RESTING_ALPHA,
		ARTIST_DOT_LIGHTEN,
		ARTIST_MARKERS_FROM_ZOOM,
		ARTIST_MARKERS_AT_ZOOM
	} from "./scatter/constants.js";
	import type { EmbeddingScatterProps as Props } from "./scatter/props.js";
	import type { DensityCluster } from "../embedding/clustering/densityClusters.js";
	import type {
		Guide,
		LayoutResult
	} from "$components/storymap/layouts/types.js";
	import type {
		ClusterHit,
		LabelSpot,
		MapFrame,
		Point2D,
		Position
	} from "./scatter/types.js";
	import HexRegionTooltip from "./scatter/HexRegionTooltip.svelte";
	import {
		datedBeeswarmSongs,
		yearDomainOf
	} from "$components/charts/beeswarmSongs.js";
	import RotatingLabels from "./scatter/RotatingLabels.svelte";
	import ClusterTitles from "./scatter/ClusterTitles.svelte";
	import {
		clusterTitleSpots,
		placeClusterTitles,
		titleNameCenterY,
		type ClusterTitleSpot
	} from "./scatter/clusterTitles.js";
	import ScatterSongTooltip from "./scatter/ScatterSongTooltip.svelte";
	import { normalizeName } from "./scatter/clusterNames.js";
	import { progressionFor } from "$data/clusterProgression.js";
	import { CHORD_SIZE } from "$routes/demo/design/chord-viz/watercolor.js";
	import SyncedChords from "$components/SyncedChords.svelte";
	import {
		createTransition,
		type TransitionTarget,
		type TransitionTiming
	} from "./scatter/transition.svelte.js";
	import {
		stagedDurationMs,
		type StagePlan
	} from "./scatter/transitionMath.js";
	import type { RevealStages } from "$components/storymap/revealStages.js";
	import {
		introductionEnd,
		introductionStart,
		othersFadeStart,
		othersFadeTiming
	} from "./scatter/introduction.js";
	import { createFade } from "./scatter/fade.svelte.js";
	import { createRecolor } from "./scatter/recolor.svelte.js";
	import { createSpotlightTween } from "./scatter/spotlightTween.svelte.js";
	import { createOutlineFade } from "./scatter/outlineFade.svelte.js";
	import { createCamera } from "./scatter/camera.svelte.js";
	import { createRotatingLabels } from "./scatter/rotatingLabels.svelte.js";
	import { createTooltipSong } from "./scatter/tooltipSong.svelte.js";
	import {
		clusterAt,
		hexKeyAt,
		nearestIndexAt,
		nearestSongAt
	} from "./scatter/hitTesting.js";
	import { resolveClick, type ClickAction } from "./scatter/clickIntent.js";
	import {
		createPointStyle,
		lerp,
		type Spotlight
	} from "./scatter/pointStyle.js";
	import {
		createScene,
		prepareCanvas,
		type Scene
	} from "./scatter/paint/scene.js";
	import {
		drawAxisLabels,
		drawGuides,
		enteringGuidesOf,
		enterSteps,
		transitionGuides,
		type GuideSet
	} from "./scatter/paint/guides.js";
	import {
		createFillBlend,
		createMixFill,
		STAR_FILL
	} from "./scatter/colorMix.js";
	import {
		clusterEllipseHits,
		clusterSpotlightAlpha,
		drawClusterOutlines,
		pickUnoverlappedClusters
	} from "./scatter/paint/clusters.js";
	import {
		createDotFill,
		drawDots,
		drawSelectionRings
	} from "./scatter/paint/dots.js";
	import { drawMarkedSongs } from "./scatter/paint/markedSongs.js";
	import {
		drawGhostSongs,
		drawLabelBeside
	} from "./scatter/paint/ghostSongs.js";
	import { createLabelFlashes } from "./scatter/labelFlashes.svelte.js";
	import { drawOutlinedSongLabels } from "./scatter/paint/outlinedLabels.js";
	import {
		createHexLayoutCache,
		type HexLayout
	} from "./scatter/paint/hexLayout.js";
	import { drawHexes } from "./scatter/paint/hexes.js";
	import {
		binDensity,
		createDensityFill,
		hexDensityBase
	} from "./scatter/paint/densityFill.js";
	import { drawHexRegionLabels } from "./scatter/paint/hexLabels.js";
	import { drawConstellation } from "./scatter/paint/constellation.js";
	import * as view from "./scatter/viewport.js";
	import { songLinks } from "$data/songLinks.js";
	import {
		SONG_LABEL_STYLE,
		canvasFontFor,
		songLabelLines
	} from "./songLabelText.js";
	import { createSongPins } from "./scatter/songPins.svelte.js";
	import { besideLabel, type PinPose } from "./scatter/songPinMath.js";
	import type { MapMark } from "./scatter/songPins.svelte.js";
	import { songDots } from "$runes/songDots.svelte.js";
	import { sameClusterName } from "$data/clusterName.js";
	// DEV-ONLY-REMOVE-BEFORE-PUBLISH (perf meter): see src/utils/perfParam.js.
	import { readPerfParam, createPerfMeter } from "$utils/perfParam";
	import {
		colorsByProgressionName,
		createRegionFills,
		regionColorsByName,
		strayRegionsBySongKey,
		type RegionFills
	} from "./scatter/regionColors.js";

	const {
		songs,
		layout,
		colorLayout = null,
		songByKey,
		loadSong = null,
		songSummaryByKey = null,
		selectedSongKey,
		coClusterSongKeys,
		visibleSongKeys = null,
		dimExceptSongKeys = null,
		dimmedAlpha = DIMMED_SONG_ALPHA,
		dimToGray = false,
		coloredClusterNames = null,
		colorsAfterMove = false,
		labelsAfterMove = false,
		hexes = true,
		hexesDuringZoom = false,
		holdHexes = false,
		revealStagger = null,
		revealOriginSongKey = null,
		revealStages = null,
		onStagedRevealChange = null,
		onMovingChange = null,
		inYearSongKeys = null,
		axisLabels = null,
		method,
		clusters,
		emphasizedClusterHashes,
		onSelect,
		focusSongKey = undefined,
		focusScale = DEFAULT_FOCUS_SCALE,
		focusClusterName = undefined,
		instantCamera = false,
		instantLayout = false,
		selectedClusterName = null,
		zoomSongKey = null,
		zoomSongKeys = null,
		openSongId = null,
		spotlitSongKey = null,
		ghostSongs = [],
		flashSongKeys = [],
		spotlightFadesOthers = true,
		spotlightFadeInMs = undefined,
		spotlightFadeOutMs = undefined,
		focusFrame = null,
		mapFit = "whole",
		restingTextBottom = 0,
		mapFrame = view.NO_MAP_FRAME,
		emphasizedSongKeys = null,
		showClusterOutlines = true,
		showClusterNames = true,
		constellationSongKeys = null,
		hoverOutlineSongKeys = null,
		familyEmphasisSongKeys = null,
		emphasisFillColor = null,
		filledSongKeys = null,
		hexDensity = null,
		onHexDensityFade = null,
		accentSongKeys = null,
		accentFillColor = null,
		outlinedSongKeys: givenOutlinedSongKeys = null,
		outlinedTitlePrefix = null,
		inertOutlinedSongKeys = null,
		smallOutlinedSongKeys = null,
		playingSongKey = null,
		playingClipProgressFraction = 0,
		hexStyle = "hex",
		progressionSharesBySongKey = null,
		clusterRegionBySongKey = null,
		clusterNames = null,
		movable = true,
		hoverable = true,
		clickable = true,
		hoverableSongKeys = null,
		hoverableClusterNames = null,
		labelNamesOnHover = false,
		showLabels = true,
		showRotatingLabels = false,
		labelNames = null,
		labelChords = false,
		stackedLabelNames = [],
		labelChordNames = false,
		theme = "dark",
		onTransformChange = null,
		onOutlinedSongClick = null,
		onClusterClick = null,
		onUserMove = null,
		pixelRatio: pixelRatioOverride = null,
		simpleSongTooltip = false,
		songTooltips = true,
		tooltipDetail = "full",
		hexHasPlayableSongs = null,
		onSongChordsToggle = null,
		onProgressionColors = null,
		onSongColors = null,
		linkedSongKey = null,
		onSongHover = null,
		mergedTitleClusterName = null,
		restingOutlineAlpha = 1,
		fadeOtherClusters = false,
		beckonSongKey = null,
		onMergedTitleAnchor = null,
		pinCanvas = null,
		introduceAnchoredSongs = false
	}: Props = $props();

	const stackedLabelNameSet = $derived(
		new Set(stackedLabelNames.map(normalizeName))
	);
	const labelNameSet = $derived(
		labelNames === null ? null : new Set(labelNames.map(normalizeName))
	);

	const interactive = $derived(movable || hoverable);

	// With only some clusters colored, the unclustered hexes take the same
	// flat muted gray as the uncolored clusters (see regionFills).
	const hexColorsWith = (coloredNames: readonly string[] | null) => {
		const colors = HEX_THEME_COLORS[theme];
		if (coloredNames === null) return colors;
		return {
			...colors,
			unmatched: colors.muted,
			ambiguous: colors.muted
		};
	};
	// (Closures here and below, as recolor is made further down.)
	const hexColors = $derived.by(() => hexColorsWith(recolor.names));

	let containerEl = $state<HTMLDivElement | null>(null);
	let canvasEl = $state<HTMLCanvasElement | null>(null);
	let width = $state(0);
	let height = $state(0);
	let transform = $state<ZoomTransform>(zoomIdentity);
	let hoveredSongKey = $state<string | null>(null);

	const delayedTooltip = createDelayedHoverTooltip();
	const clickGuard = createClickAfterDragGuard();
	onDestroy(() => delayedTooltip.dispose());

	let hoveredClusterHit = $state<ClusterHit | null>(null);

	// The colored hex under the pointer in hex mode and the cluster it
	// belongs to (gray hexes don't count), plus the bins and regions from
	// the last frame so hover can look them up without re-binning.
	let hoveredHex = $state<{
		key: string;
		anchor: HoverCardAnchor;
		region: ClusterRegion;
	} | null>(null);
	let hexFrame: HexLayout | null = null;

	const clusterSizeByHash = $derived(
		new Map(clusters.map((cluster) => [cluster.hash, cluster.songKeys.length]))
	);

	const maxClusterSongCount = $derived(
		Math.max(0, ...clusters.map((cluster) => cluster.songKeys.length))
	);

	const clusterSongKeysByHash = $derived(
		new Map(clusters.map((cluster) => [cluster.hash, cluster.songKeys]))
	);

	// Every dated song's release years, so each cluster's beeswarm shares
	// one time axis.
	const yearDomain = $derived(
		yearDomainOf(
			[...(songSummaryByKey?.values() ?? [])].map((summary) => summary.year)
		)
	);

	// Labels that fit on the current hex frame without overlapping, placed
	// like song positions (0–1 across the plot). Rotating labels are picked
	// from these.
	let labelSpots = $state<LabelSpot[]>([]);

	// The biggest cluster's song count, which sizes names (see clusterLabelPx).
	const mostClusterSongs = $derived(
		Math.max(1, ...clusters.map(({ songKeys }) => songKeys.length))
	);

	// In hex mode at dot zoom, each named cluster's title spot from the last
	// frame; titles are HTML (ClusterTitles), not painted.
	let titleSpots = $state.raw<ClusterTitleSpot[]>([]);
	const setTitleSpots = (spots: ClusterTitleSpot[]) => {
		if (spots.length === 0 && untrack(() => titleSpots.length) === 0) return;
		titleSpots = spots;
	};

	const placedTitles = $derived(
		placeClusterTitles(titleSpots, {
			width,
			height,
			mergedName: mergedTitleClusterName,
			bottom:
				focusFrame && focusFrame.height > 0
					? focusFrame.top + focusFrame.height
					: height
		})
	);

	// Where the merged cluster's player goes, in viewport pixels, reported
	// only when it moves (titles are re-placed on every frame drawn).
	let lastAnchor: { x: number; y: number } | null = null;
	$effect(() => {
		const { merged } = placedTitles;
		if (!onMergedTitleAnchor) return;
		const rect = merged && containerEl?.getBoundingClientRect();
		const anchor =
			merged && rect
				? { x: rect.left + merged.x, y: rect.top + merged.y }
				: null;
		if (anchor?.x === lastAnchor?.x && anchor?.y === lastAnchor?.y) return;
		lastAnchor = anchor;
		onMergedTitleAnchor(anchor);
	});

	// Canvas labels use web fonts, which may arrive after the first paint.
	let fontsLoaded = $state(0);
	onMount(() => {
		void Promise.all(
			[
				hexLabelFont(HEX_LABEL_BOLD_FROM_PX - 1),
				hexLabelFont(HEX_LABEL_BOLD_FROM_PX),
				canvasFontFor("title"),
				canvasFontFor("detail")
			].map((font) => document.fonts.load(font))
		).then(() => fontsLoaded++);
	});

	const resolvedClusterNames = $derived(
		clusterNames ?? new Map<string, string>()
	);
	// The names as painted; everything else looks clusters up by the above.
	const shownClusterNames = $derived(
		new Map(
			[...resolvedClusterNames].map(([hash, name]) => [hash, shownName(name)])
		)
	);

	// The cluster title under the pointer, by name.
	let hoveredTitleName = $state<string | null>(null);

	// Outlines drawn at full strength while restingOutlineAlpha fades the
	// rest: the hovered title's, the selected cluster's and the playing
	// song's.
	const activeOutlineHashes = $derived.by(() => {
		if (restingOutlineAlpha === 1) return null;
		const names = new Set(
			[hoveredTitleName, selectedClusterName]
				.filter((name): name is string => name !== null)
				.map(normalizeName)
		);
		const hashes = new Set<string>();
		for (const cluster of clusters) {
			const name = resolvedClusterNames.get(cluster.hash);
			if (
				(name !== undefined && names.has(normalizeName(name))) ||
				(playingSongKey !== null && cluster.songKeys.includes(playingSongKey))
			) {
				hashes.add(cluster.hash);
			}
		}
		return hashes;
	});

	// Each cluster outline from the last dot frame, so hover and click
	// hit-testing don't refit them on every mousemove.
	let clusterHits: ClusterHit[] = [];

	// Last hex-binning layout, so hexes keep their region colors while
	// fading out for another layout. Before any has been shown, colorLayout
	// stands in, so the colors are right from the first slide.
	let lastHexLayout: LayoutResult | null = null;
	const regionLayout = $derived.by(() => {
		if (layout.aggregate === "hex") lastHexLayout = layout;
		return lastHexLayout ?? colorLayout ?? layout;
	});

	// Computed once per layout, not per frame.
	const restingPoints = $derived.by(() => {
		const { x, y } = regionLayout;
		return songs.keys.flatMap((songKey, index) =>
			Number.isNaN(x[index]) || Number.isNaN(y[index])
				? []
				: [{ songKey, nx: x[index], ny: y[index] }]
		);
	});

	// 0 = hidden by visibleSongKeys, dimmedAlpha = dimmed by dimExceptSongKeys.
	const targetAlpha = $derived.by(() => {
		const alpha = new Float32Array(songs.count);
		for (let index = 0; index < songs.count; index++) {
			const songKey = songs.keys[index];
			alpha[index] =
				visibleSongKeys !== null && !visibleSongKeys.has(songKey)
					? 0
					: dimExceptSongKeys !== null && !dimExceptSongKeys.has(songKey)
						? dimmedAlpha
						: 1;
		}
		return alpha;
	});

	// dimToGray: songs dimmed by dimExceptSongKeys also fade to star gray.
	const targetMix = $derived.by(() => {
		const mix = new Float32Array(songs.count).fill(
			layout.color === "region" ? 1 : 0
		);
		if (dimToGray && dimExceptSongKeys !== null) {
			for (let index = 0; index < songs.count; index++) {
				if (!dimExceptSongKeys.has(songs.keys[index])) mix[index] = 0;
			}
		}
		return mix;
	});

	// Carries what the target was placed for, so timing can tell a resize or
	// frame change from a new layout.
	type PlacedTarget = TransitionTarget & {
		layoutName: string;
		revealing: boolean;
		revealStages: RevealStages | null;
		// The layout's own tween, if it has one (see LayoutResult).
		tween: { key: string; durationMs: number } | null;
		// Framed layouts only (null otherwise).
		frame: MapFrame | null;
		// The canvas size framed and boxed layouts were placed for (0 otherwise).
		width: number;
		height: number;
	};

	const sameFrame = (a: MapFrame | null, b: MapFrame | null): boolean =>
		a === b ||
		(a !== null &&
			b !== null &&
			a.top === b.top &&
			a.right === b.right &&
			a.bottom === b.bottom &&
			a.left === b.left);

	// Stable identity while the insets are unchanged, so a parent re-measuring
	// mapFrame doesn't retarget the songs.
	let placedFrame: MapFrame | null = null;
	const frame = $derived.by((): MapFrame => {
		if (placedFrame === null || !sameFrame(mapFrame, placedFrame)) {
			placedFrame = mapFrame;
		}
		return placedFrame;
	});

	const transitionTarget = $derived.by((): PlacedTarget => {
		const placed = {
			alpha: targetAlpha,
			mix: targetMix,
			stagger: revealStagger ?? layout.stagger ?? null,
			staggerWindow: revealStagger
				? REVEAL_STAGGER_WINDOW
				: (layout.staggerWindow ?? null),
			revealing: revealStagger !== null,
			revealStages,
			tween: layout.tween ?? null,
			layoutName: layout.name
		};
		if (layout.boxed) {
			// Placed across the map box, which only depends on the canvas size.
			const size = { width, height };
			const x = new Float32Array(songs.count);
			const y = new Float32Array(songs.count);
			for (let index = 0; index < songs.count; index++) {
				const position = view.boxedToPlot(size, {
					nx: layout.x[index],
					ny: layout.y[index]
				});
				x[index] = position.nx;
				y[index] = position.ny;
			}
			return { ...placed, x, y, frame: null, width, height };
		}
		if (!layout.framed) {
			return {
				...placed,
				x: layout.x,
				y: layout.y,
				frame: null,
				width: 0,
				height: 0
			};
		}
		const size = { width, height };
		const x = new Float32Array(songs.count);
		const y = new Float32Array(songs.count);
		for (let index = 0; index < songs.count; index++) {
			const position = view.framedToPlot(size, frame, {
				nx: layout.x[index],
				ny: layout.y[index]
			});
			x[index] = position.nx;
			y[index] = position.ny;
		}
		return { ...placed, x, y, frame, width, height };
	});

	// Reveals and layout changes are staggered and keep their pace when
	// retargeted mid-way. Showing hexes fade out before songs move from under
	// them.
	let layoutFlight = false;
	// The stages of the layout change in flight, if it's staged.
	let flightStages: StagePlan | null = null;
	// When everyone else starts fading around the songs being introduced (see
	// introduceAnchoredSongs), or null when none are.
	let othersFadeAtMs: number | null = null;

	const transitionTiming = (
		next: PlacedTarget,
		previous: PlacedTarget | null
	): TransitionTiming => {
		const inFlight = layoutFlight && !transition.settled;
		const stagesInFlight = inFlight ? flightStages : null;
		layoutFlight = false;
		flightStages = null;
		const nowMs = performance.now();
		const canIntroduce =
			introduceAnchoredSongs && !instantLayout && !prefersReducedMotion.current;
		othersFadeAtMs = canIntroduce
			? othersFadeStart({
					from: previous,
					to: next,
					atHexZoom: hexZoomLevel(transform.k, HEX_ZOOM).kind === "hex",
					hexOpacity: hexFade.current,
					runningStartMs: othersFadeAtMs,
					nowMs
				})
			: null;
		if (othersFadeAtMs !== null) return othersFadeTiming(othersFadeAtMs, nowMs);
		if (instantLayout) return { durationMs: 0, instant: true };
		const delayMs =
			hexZoomLevel(transform.k, HEX_ZOOM).kind === "hex"
				? hexFade.current * HEX_FADE_OUT_MS
				: 0;
		const resized =
			previous !== null &&
			next.layoutName === previous.layoutName &&
			(next.width !== previous.width || next.height !== previous.height);
		if (resized) return { durationMs: 0, instant: true };
		if (prefersReducedMotion.current) {
			return { durationMs: REDUCED_MOTION_FADE_MS, delayMs, crossfade: true };
		}
		if (
			next.revealing &&
			(next.stagger !== previous?.stagger || !transition.settled)
		) {
			return { durationMs: SCRIPTED_FOCUS_TRANSITION_MS, delayMs };
		}
		if (
			next.revealStages &&
			previous &&
			next.layoutName !== previous.layoutName
		) {
			return stagedFlight(
				stagePlan(next.revealStages, previous.layoutName === "offstage"),
				delayMs
			);
		}
		// Retargeted mid-way through a staged reveal (e.g. a framed layout
		// refitting as the slide's text settles): start its stages over from
		// where songs are, rather than flying everyone at once.
		if (stagesInFlight && next.layoutName === previous?.layoutName) {
			return stagedFlight(stagesInFlight, delayMs);
		}
		// The layout's own tween, when what it's showing changes in place.
		if (
			next.tween &&
			previous?.layoutName === next.layoutName &&
			previous.tween?.key !== next.tween.key
		) {
			return { durationMs: next.tween.durationMs, delayMs };
		}
		if ((previous && next.layoutName !== previous.layoutName) || inFlight) {
			layoutFlight = true;
			return { durationMs: LAYOUT_CHANGE_TWEEN_MS, delayMs };
		}
		if (previous && !sameFrame(next.frame, previous.frame)) {
			return { durationMs: FRAME_RESIZE_TWEEN_MS, delayMs, staggered: false };
		}
		return { durationMs: TWEEN_DURATION_MS, delayMs, staggered: false };
	};

	const stagedFlight = (
		stages: StagePlan,
		delayMs: number
	): TransitionTiming => {
		layoutFlight = true;
		flightStages = stages;
		return { durationMs: stagedDurationMs(stages), delayMs, stages };
	};

	// Listed songs move first, untinted, in step with their pins (their
	// marks travel on the pin canvas, so the dots under them land together).
	// Songs arriving from off stage decelerate in, so each stage shows up
	// right after the one before.
	const stagePlan = (
		{ stageOf, count, songsFirst }: RevealStages,
		fromOffstage: boolean
	): StagePlan => ({
		stageOf,
		stages: Array.from({ length: count }, (_, stage) => ({
			easeOut: fromOffstage,
			...(stage === count - 1
				? { tintMs: 0, moveMs: STAGED_REVEAL_LAST_MOVE_MS }
				: stage === 0 && songsFirst
					? { tintMs: 0, moveMs: PIN_TRAVEL_MS }
					: {
							tintMs: STAGED_REVEAL_CLUSTER_TINT_MS,
							moveMs: STAGED_REVEAL_CLUSTER_MOVE_MS
						})
		})),
		// Off stage, their way into view stands in for the pause.
		pauseMs: fromOffstage ? 0 : STAGED_REVEAL_PAUSE_MS,
		dimAlpha: STAGED_REVEAL_WAITING_ALPHA,
		dimMs: STAGED_REVEAL_DIM_MS
	});

	// From a staged transition's start until its songs settle and hexes are in.
	let stagedRevealRunning = $state(false);
	const endStagedRevealOnceShown = () => {
		if (
			stagedRevealRunning &&
			transition.settled &&
			hexFade.current === hexFadeTarget()
		) {
			stagedRevealRunning = false;
		}
	};
	$effect(() => {
		if (!stagedRevealRunning) return;
		onStagedRevealChange?.(true);
		return () => onStagedRevealChange?.(false);
	});

	const isDrawnIndex = (index: number | undefined): index is number =>
		index !== undefined &&
		targetAlpha[index] > 0 &&
		!Number.isNaN(transitionTarget.x[index]);

	const isDrawn = (songKey: string): boolean =>
		isDrawnIndex(songs.indexOf.get(songKey));

	// Base (unzoomed) pixels, or null when not placed.
	const restingBasePixel = (index: number | undefined): Point2D | null =>
		index === undefined || Number.isNaN(transitionTarget.x[index])
			? null
			: toBasePixel({
					nx: transitionTarget.x[index],
					ny: transitionTarget.y[index]
				});

	// The density being drawn: hexDensity, kept while it fades out.
	let shownDensity = $state.raw<typeof hexDensity>(untrack(() => hexDensity));
	$effect(() => {
		if (hexDensity !== null) shownDensity = hexDensity;
	});
	const densityBase = $derived(hexDensityBase(HEX_THEME_COLORS[theme]));
	const densityFill = $derived(
		shownDensity === null
			? null
			: createDensityFill({
					base: densityBase,
					color: shownDensity.color,
					gamma: HEX_DENSITY_GAMMA
				})
	);
	// A fill crossfaded toward the density's, by its fade.
	const towardDensity = (own: string, dense: string): string => {
		const fade = densityFade.current;
		if (fade <= 0) return own;
		if (fade >= 1) return dense;
		return interpolateLab(own, dense)(fade);
	};
	// At dot zoom: the density's songs in its color, the rest in its gray.
	const withDensityFill =
		(fill: (songKey: string) => string) =>
		(songKey: string): string => {
			const own = fill(songKey);
			if (shownDensity === null || densityFade.current <= 0) return own;
			return towardDensity(
				own,
				shownDensity.songKeys.has(songKey) ? shownDensity.color : densityBase
			);
		};

	// A picked artist's songs (hoverOutlineSongKeys), lightened so dark and
	// gray ones stand out against the dimmed map; each keeps its hue.
	const brightenedColors = new Map<string, string>();
	const brightened = (color: string): string => {
		let bright = brightenedColors.get(color);
		if (bright === undefined) {
			const { h, c, l } = hcl(color);
			bright = hcl(h, c, l + (100 - l) * ARTIST_DOT_LIGHTEN).formatHex();
			brightenedColors.set(color, bright);
		}
		return bright;
	};
	const brightenArtistSongs =
		(fill: (songKey: string) => string) =>
		(songKey: string): string =>
			hoverOutlineSongKeys?.has(songKey)
				? brightened(fill(songKey))
				: fill(songKey);

	const isAccented = (songKey: string): boolean =>
		accentFillColor !== null && (accentSongKeys?.has(songKey) ?? false);

	// The layout bins songs into hexes when zoomed out (UMAP does), unless
	// hexes are turned off.
	const hexMode = $derived(
		hexes && layout.aggregate === "hex" && progressionSharesBySongKey !== null
	);
	// Clicks pick clusters on a hex layout even while its hexes are turned
	// off (e.g. under an artist's emphasis), as long as clusters can be
	// picked; otherwise picking the background or a sample would never
	// reach onClusterClick.
	const clicksPickClusters = $derived(
		hexMode ||
			(onClusterClick !== null &&
				layout.aggregate === "hex" &&
				progressionSharesBySongKey !== null)
	);

	const regionColorByName = $derived(
		progressionSharesBySongKey === null || clusterRegionBySongKey === null
			? new Map<string, string>()
			: regionColorsByName(restingPoints, clusterRegionBySongKey)
	);

	const regionColorByProgressionName = $derived(
		colorsByProgressionName(clusterRegionBySongKey, regionColorByName)
	);

	$effect(() => {
		onProgressionColors?.(regionColorByProgressionName);
	});

	// A song's dot color at full zoom, as the beeswarms draw it.
	const fullZoomSongFill = (songKey: string) =>
		regionFills.songRegionFill(songKey, 1);

	// Unclustered songs inside a cluster's outline, colored with it.
	const strayRegionBySongKey = $derived(
		clusterRegionBySongKey === null ||
			progressionSharesBySongKey === null ||
			width === 0
			? null
			: strayRegionsBySongKey(
					restingPoints,
					clusterRegionBySongKey,
					progressionSharesBySongKey,
					(point) => view.toBasePixel({ width, height }, point)
				)
	);

	const regionFillsWith = (coloredNames: readonly string[] | null) =>
		createRegionFills({
			colorByRegionName: regionColorByName,
			themeColors: hexColorsWith(coloredNames),
			regionBySongKey: clusterRegionBySongKey,
			strayRegionBySongKey,
			sharesBySongKey: progressionSharesBySongKey,
			isColored:
				coloredNames === null
					? null
					: (name) =>
							coloredNames.some((colored) => sameClusterName(colored, name)),
			grayFill: coloredNames === null ? null : HEX_THEME_COLORS[theme].muted
		});
	const regionFills = $derived.by(() => regionFillsWith(recolor.names));

	// The colors a crossfade leaves (see recolor.svelte.ts), while one runs.
	const outgoingColors = $derived.by(
		() =>
			recolor.outgoing && {
				fills: regionFillsWith(recolor.outgoing.names),
				hexColors: hexColorsWith(recolor.outgoing.names)
			}
	);
	const blendRecolor = createFillBlend();
	const shownRegionFill: RegionFills["regionFill"] = (...args) => {
		const fill = regionFills.regionFill(...args);
		return outgoingColors
			? blendRecolor(
					outgoingColors.fills.regionFill(...args),
					fill,
					recolor.progress
				)
			: fill;
	};
	const shownHexColors = () =>
		outgoingColors
			? {
					...hexColors,
					ambiguous: blendRecolor(
						outgoingColors.hexColors.ambiguous,
						hexColors.ambiguous,
						recolor.progress
					)
				}
			: hexColors;

	// The hovered hex's cluster, as dated songs in their fully zoomed-in
	// dot colors, for the tooltip's beeswarm.
	const hoveredClusterSongs = $derived(
		hoveredHex && songSummaryByKey
			? datedBeeswarmSongs(
					clusterSongKeysByHash.get(hoveredHex.region.id) ?? [],
					(songKey) => songSummaryByKey.get(songKey),
					fullZoomSongFill
				)
			: []
	);

	$effect(() => {
		onSongColors?.(fullZoomSongFill);
	});

	// An artist's playable songs are plain dots while their whole group is in
	// view (fitted), growing into play markers as the view zooms in from
	// ARTIST_MARKERS_FROM_ZOOM to ARTIST_MARKERS_AT_ZOOM times that: 0 to 1.
	// (A closure, as the camera is made further down.)
	const artistMarkerAmount = $derived.by(() => {
		const fitScale = camera.groupFitScale;
		if (hoverOutlineSongKeys === null || fitScale === null) return 1;
		const t =
			(transform.k / fitScale - ARTIST_MARKERS_FROM_ZOOM) /
			(ARTIST_MARKERS_AT_ZOOM - ARTIST_MARKERS_FROM_ZOOM);
		return easeCubicInOut(Math.min(1, Math.max(0, t)));
	});
	// Its own boolean, so the outlined set changes only at the ends.
	const artistZoomedOut = $derived(artistMarkerAmount < 1);
	// While growing (or shrinking), how far each is a marker, for pointStyle's
	// fadingOutlines: a fade that follows the zoom instead of the clock.
	const artistMarkerFades = $derived.by(() => {
		const amount = artistMarkerAmount;
		if (amount <= 0 || amount >= 1 || !givenOutlinedSongKeys) return null;
		return new Map(
			[...givenOutlinedSongKeys].flatMap((songKey) =>
				songKey === playingSongKey ? [] : [[songKey, amount] as const]
			)
		);
	});
	// (The playing one keeps its marker, for its progress ring.)
	const outlinedSongKeys = $derived(
		!artistZoomedOut
			? givenOutlinedSongKeys
			: playingSongKey !== null && givenOutlinedSongKeys?.has(playingSongKey)
				? new Set([playingSongKey])
				: null
	);

	const isOutlined = (songKey: string): boolean =>
		outlinedSongKeys?.has(songKey) ?? false;

	// Outlined and playable (not just drawn like it).
	const isPlayableOutlined = (songKey: string): boolean =>
		isOutlined(songKey) && !(inertOutlinedSongKeys?.has(songKey) ?? false);

	const playableOutlinedSongKeys = $derived(
		outlinedSongKeys && inertOutlinedSongKeys
			? new Set(
					[...outlinedSongKeys].filter(
						(songKey) => !inertOutlinedSongKeys.has(songKey)
					)
				)
			: outlinedSongKeys
	);

	// Accented songs last, so they sit on top.
	const dotLayers = $derived.by(() => {
		const plain: number[] = [];
		const accented: number[] = [];
		for (let index = 0; index < songs.count; index++) {
			(isAccented(songs.keys[index]) ? accented : plain).push(index);
		}
		return [Int32Array.from(plain), Int32Array.from(accented)];
	});

	const clusterMemberIndexes = $derived(
		clusters.map((cluster) =>
			cluster.songKeys.flatMap((songKey) => {
				const index = songs.indexOf.get(songKey);
				return index === undefined ? [] : [index];
			})
		)
	);

	// The clusters holding any of hoverOutlineSongKeys, with their songs by
	// index.
	const hoverOutlineClusters = $derived.by(() => {
		const songCountOf = (cluster: DensityCluster) =>
			hoverOutlineSongKeys === null
				? 0
				: cluster.songKeys.filter((songKey) =>
						hoverOutlineSongKeys.has(songKey)
					).length;
		const kept = clusters.flatMap((cluster, i) => {
			const songCount = songCountOf(cluster);
			return songCount > 0 ? [{ i, songCount }] : [];
		});
		// Most prominent first: holding the most of the songs, then biggest.
		kept.sort(
			(a, b) =>
				b.songCount - a.songCount ||
				clusters[b.i].songKeys.length - clusters[a.i].songKeys.length
		);
		return {
			clusters: kept.map(({ i }) => clusters[i]),
			memberIndexes: kept.map(({ i }) => clusterMemberIndexes[i])
		};
	});

	// constellationSongKeys by index, for drawing.
	const constellationIndexes = $derived(
		constellationSongKeys === null
			? []
			: [...constellationSongKeys].flatMap((songKey) => {
					const index = songs.indexOf.get(songKey);
					return index === undefined ? [] : [index];
				})
	);

	const clustersAvailable = $derived(CLUSTERABLE_METHODS.has(method));

	const viewSize = $derived({ width, height, offsetY: 0 });
	const viewport = $derived({ ...viewSize, transform });
	const plot = $derived(view.plotSize(viewSize));

	const toBasePixel = (position: Position) =>
		view.toBasePixel(viewSize, position);
	const toScreen = (position: Position) => view.toScreen(viewport, position);
	// The resting view: a boxed layout (the UMAP) rests as mapFit says;
	// others unzoomed. Offstage keeps the last layout's, so songs fading out
	// don't shift first.
	let heldHomeTransform: ZoomTransform = zoomIdentity;
	const homeTransform = $derived.by(() => {
		if (layout.name !== "offstage") {
			const next = layout.boxed
				? view.mapFitTransform({ width, height }, mapFit, restingTextBottom)
				: zoomIdentity;
			// Same view, same object, so the camera doesn't re-home.
			const held = heldHomeTransform;
			if (next.k !== held.k || next.x !== held.x || next.y !== held.y) {
				heldHomeTransform = next;
			}
		}
		return heldHomeTransform;
	});

	let watercolorCanvas: HTMLCanvasElement | null = null;
	const watercolorLayer = (): HTMLCanvasElement => {
		watercolorCanvas ??= document.createElement("canvas");
		return watercolorCanvas;
	};

	const hexLayoutFor = createHexLayoutCache();

	// Under each labeled region's name (labelChords), its progression's chords
	// as the player draws them: HTML over the canvas, where the name was
	// painted this frame.
	type ChordLabel = { name: string; x: number; y: number; opacity: number };
	let chordLabels = $state.raw<ChordLabel[]>([]);
	// Each label's chords as drawn, measured once rendered (their line box
	// and the swatches' padding make the element bigger than the paint):
	// the paint's size, and how far its middle sits from the element's.
	type ChordPaint = { width: number; height: number; dx: number; dy: number };
	let chordPaints = $state.raw(new Map<string, ChordPaint>());
	const measureChordPaint = (node: HTMLElement, name: string) => {
		let frame = 0;
		let tries = 0;
		const measure = () => {
			const outer = node.getBoundingClientRect();
			let left = Infinity;
			let top = Infinity;
			let right = -Infinity;
			let bottom = -Infinity;
			for (const svg of node.querySelectorAll("svg")) {
				const rect = svg.getBoundingClientRect();
				const view = svg.viewBox.baseVal;
				let content: DOMRect;
				try {
					content = svg.getBBox();
				} catch {
					continue;
				}
				if (!view || view.width === 0 || content.width === 0) continue;
				const scale = rect.width / view.width;
				left = Math.min(left, rect.left + (content.x - view.x) * scale);
				top = Math.min(top, rect.top + (content.y - view.y) * scale);
				right = Math.max(
					right,
					rect.left + (content.x + content.width - view.x) * scale
				);
				bottom = Math.max(
					bottom,
					rect.top + (content.y + content.height - view.y) * scale
				);
			}
			if (!(right > left)) {
				if (tries++ < 30) frame = requestAnimationFrame(measure);
				return;
			}
			const next = {
				width: right - left,
				height: bottom - top,
				dx: (left + right) / 2 - (outer.left + outer.right) / 2,
				dy: (top + bottom) / 2 - (outer.top + outer.bottom) / 2
			};
			const current = untrack(() => chordPaints.get(name));
			if (
				current &&
				(["width", "height", "dx", "dy"] as const).every(
					(key) => Math.abs(current[key] - next[key]) < 0.5
				)
			)
				return;
			chordPaints = new Map(untrack(() => chordPaints)).set(name, next);
		};
		frame = requestAnimationFrame(measure);
		return { destroy: () => cancelAnimationFrame(frame) };
	};
	// A label's chords block, in px: as measured, else its swatches side by
	// side, scaled.
	const chordBlockSize = (name: string) => {
		const paint = chordPaints.get(name);
		if (paint) return { width: paint.width, height: paint.height };
		const count = progressionFor(name)?.chordProgression.split("-").length ?? 0;
		const side = CHORD_SIZE * SMALL_TITLE_ZOOM;
		return { width: Math.max(count, 1) * side, height: side };
	};
	const setChordLabels = (next: ChordLabel[]) => {
		const current = untrack(() => chordLabels);
		if (
			next.length === current.length &&
			next.every(
				(label, i) =>
					label.name === current[i].name &&
					label.x === current[i].x &&
					label.y === current[i].y &&
					label.opacity === current[i].opacity
			)
		) {
			return;
		}
		chordLabels = next;
	};

	// Drawing runs inside an effect, so this skips needless writes.
	const setLabelSpots = (spots: LabelSpot[]) => {
		if (spots.length === 0 && untrack(() => labelSpots.length) === 0) return;
		labelSpots = spots;
	};

	// Crossing into or out of dot zoom, each cluster's name glides from where
	// it was shown (its hex label, or its title) to where it goes next, and
	// grows or shrinks to its size there, painted here until the names
	// waiting there take over (see LABEL_MORPH_HANDOFF). Names with nowhere
	// to go fade out; names with nowhere to come from fade in.
	type ShownLabel = {
		name: string;
		// The name's middle, in base (unzoomed) pixels, so it rides along
		// with the camera.
		x: number;
		y: number;
		px: number;
		alpha: number;
	};
	// The hex labels the last hex frame placed (screen pixels).
	let hexLabelTargets: ShownLabel[] = [];
	// Names as the last frame showed them.
	let shownLabels: ShownLabel[] = [];
	let labelMode: "hex" | "dots" | null = null;
	let labelMorph: {
		from: ShownLabel[];
		fromNames: Set<string>;
		start: number;
	} | null = null;
	let labelMorphFrame = 0;
	// The glide's eased progress, 0 to 1 (1 when none runs), and the names
	// it brings, which take over at the end; reactive for the titles' fades.
	let labelMorphEase = $state(1);
	let labelMorphNames = $state.raw<Set<string>>(new Set());
	const easeInOut = (t: number) =>
		t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
	const handoffAlpha = (ease: number) =>
		Math.min(
			1,
			Math.max(0, (ease - (1 - LABEL_MORPH_HANDOFF)) / LABEL_MORPH_HANDOFF)
		);
	// How much of a name's new label shows while a glide runs.
	const morphTargetAlpha = (name: string): number =>
		labelMorphEase >= 1
			? 1
			: labelMorphNames.has(normalizeName(name))
				? handoffAlpha(labelMorphEase)
				: labelMorphEase;
	const startLabelMorph = (from: ShownLabel[]) => {
		cancelAnimationFrame(labelMorphFrame);
		const start = performance.now();
		labelMorph = {
			from,
			fromNames: new Set(from.map(({ name }) => normalizeName(name))),
			start
		};
		labelMorphNames = labelMorph.fromNames;
		labelMorphEase = 0;
		const step = () => {
			const t = Math.min(1, (performance.now() - start) / LABEL_MORPH_MS);
			labelMorphEase = easeInOut(t);
			if (t >= 1) labelMorph = null;
			draw();
			if (t < 1) labelMorphFrame = requestAnimationFrame(step);
		};
		labelMorphFrame = requestAnimationFrame(step);
	};
	$effect(() => () => cancelAnimationFrame(labelMorphFrame));

	// This frame's names where they rest (screen pixels), from the hex
	// labels or the titles; paints the glide over them while one runs, and
	// notes what was shown for the next frame.
	const paintLabelMorph = (
		context: CanvasRenderingContext2D,
		mode: "hex" | "dots" | null
	) => {
		const targets: ShownLabel[] =
			mode === "hex"
				? hexLabelTargets
				: mode === "dots"
					? placedTitles.titles.map((title) => ({
							name: title.name,
							x: title.x,
							y: titleNameCenterY(title),
							px: title.px,
							alpha: title.opacity
						}))
					: [];
		const toBase = (label: ShownLabel): ShownLabel => {
			const [x, y] = transform.invert([label.x, label.y]);
			return { ...label, x, y };
		};
		if (!labelMorph) {
			shownLabels = targets.map(toBase);
			return;
		}
		const ease = labelMorphEase;
		const targetByName = new Map(
			targets.map((target) => [normalizeName(target.name), target])
		);
		const family = clusterFontFamily();
		const drawn: ShownLabel[] = labelMorph.from.flatMap((from) => {
			const [fromX, fromY] = transform.apply([from.x, from.y]);
			const target = targetByName.get(normalizeName(from.name));
			if (!target) {
				return [
					{ ...from, x: fromX, y: fromY, alpha: from.alpha * (1 - ease) }
				];
			}
			return [
				{
					name: from.name,
					x: fromX + (target.x - fromX) * ease,
					y: fromY + (target.y - fromY) * ease,
					px: from.px + (target.px - from.px) * ease,
					alpha:
						(from.alpha + (target.alpha - from.alpha) * ease) *
						(1 - handoffAlpha(ease))
				}
			];
		});
		context.save();
		context.textAlign = "center";
		context.textBaseline = "middle";
		context.lineJoin = "round";
		context.lineWidth = 3;
		context.strokeStyle = hexColors.labelHalo;
		context.fillStyle = hexColors.labelText;
		for (const { name, x, y, px, alpha } of drawn) {
			if (alpha <= 0) continue;
			context.globalAlpha = alpha;
			context.font = hexLabelFont(px, family);
			context.strokeText(shownName(name), x, y);
			context.fillText(shownName(name), x, y);
		}
		context.restore();
		shownLabels = [
			...drawn,
			...targets
				.filter(({ name }) => !labelMorph!.fromNames.has(normalizeName(name)))
				.map((target) => ({ ...target, alpha: target.alpha * ease }))
		]
			.filter(({ alpha }) => alpha > 0.01)
			.map(toBase);
	};

	// Repaints the whole canvas; also run on each transition and tween frame.
	// DEV-ONLY-REMOVE-BEFORE-PUBLISH (perf meter): the main map only, not the inset.
	const perfMeter = $derived(
		pixelRatioOverride === null && readPerfParam() ? createPerfMeter() : null
	);
	let perfEl = $state<HTMLPreElement | null>(null);
	let rotatingLabelsEl = $state<HTMLDivElement | null>(null);
	// The beckoning song's pulse, moved onto its dot in draw().
	let beckonEl = $state<HTMLDivElement | null>(null);
	let drawnDots = 0;

	// Each marked song's resting radius and placed label offset, from the
	// last frame drawn, so a pinned mark can travel back to it.
	let placedMarks = new Map<
		string,
		{ r: number; label: { labelDx: number; labelDy: number } | null }
	>();

	// placedMarks from the last frame before the songs went offstage, so a
	// mark leaving the map for an anchor sets off looking as it did there.
	let departingMarks: typeof placedMarks = new Map();

	const draw = () => {
		const perfStart = perfMeter ? performance.now() : 0; // perf meter
		const pixelRatio =
			pixelRatioOverride ??
			Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
		const context =
			canvasEl && prepareCanvas(canvasEl, width, height, pixelRatio);
		if (!context) return;
		void fontsLoaded;
		placedMarks = new Map();
		const scene = createScene({
			context,
			viewport,
			x: transition.x,
			y: transition.y,
			alpha: transition.alpha,
			indexOf: songs.indexOf,
			themeColors: shownHexColors()
		});
		drawAxisLabels(scene, axisLabels);
		const guides = guideSets();
		drawGuides(scene, guides, frame, "under");
		const zoomLevel =
			hexMode || hexFade.current > 0
				? hexZoomLevel(transform.k, HEX_ZOOM)
				: null;
		const hexOpacity = zoomLevel?.kind === "hex" ? hexFade.current : 0;
		if (hexOpacity === 0) {
			hexFrame = null;
			setLabelSpots([]);
		}
		// Plain names only: not chords, hover names or rotating labels.
		const nextLabelMode =
			hexMode &&
			zoomLevel &&
			showLabels &&
			showClusterNames &&
			!labelChords &&
			!labelNamesOnHover &&
			!showRotatingLabels
				? zoomLevel.kind
				: null;
		if (nextLabelMode !== labelMode) {
			const from = shownLabels.filter(({ alpha }) => alpha > 0.01);
			labelMode = nextLabelMode;
			shownLabels = [];
			if (
				nextLabelMode !== null &&
				from.length > 0 &&
				!prefersReducedMotion.current
			) {
				startLabelMorph(from);
			} else {
				cancelAnimationFrame(labelMorphFrame);
				labelMorph = null;
				labelMorphEase = 1;
			}
		}
		hexLabelTargets = [];
		drawnDots = // perf meter
			hexOpacity < 1
				? drawDotFrame(
						hexOpacity === 0 ? scene : fadedScene(scene, 1 - hexOpacity),
						hexOpacity === 0,
						// markers belong to a hex layout's dot zoom, not to its
						// dots flying in, fading under hexes or zooming out to them
						!(hexMode && zoomLevel?.kind === "hex") && !zoomingOutToHexes(),
						// under song marks and labels
						() => drawGuides(scene, guides, frame, "over")
					)
				: 0;
		if (zoomLevel?.kind === "hex" && hexOpacity > 0) {
			drawHexFrame(scene, zoomLevel.radius, hexOpacity, pixelRatio);
		}
		if (hexOpacity >= 1) drawGuides(scene, guides, frame, "over");
		context.globalAlpha = 1;
		paintLabelMorph(context, labelMode);
		if (beckonEl) {
			const mark = beckonSongKey ? mapMarkOf(beckonSongKey)?.now : null;
			beckonEl.style.visibility = mark ? "visible" : "hidden";
			if (mark) {
				beckonEl.style.transform = `translate(${mark.x}px, ${mark.y}px)`;
				beckonEl.style.setProperty("--dot-radius", `${mark.r}px`);
			}
		}
		const labelsOpacity =
			hexLabelFade.current === 1 ? "" : String(hexLabelFade.current);
		if (rotatingLabelsEl && rotatingLabelsEl.style.opacity !== labelsOpacity) {
			rotatingLabelsEl.style.opacity = labelsOpacity;
		}
		// perf meter
		if (perfMeter && perfEl) {
			const text = perfMeter.record(performance.now() - perfStart, drawnDots);
			if (text !== null) perfEl.textContent = text;
		}
	};

	// Current and previous layouts' guides, moved or crossfaded by
	// transitionGuides until the songs arrive.
	const NO_GUIDES: readonly Guide[] = [];
	// Each enter step's fade, one after another once the songs settle.
	const GUIDE_ENTER_STEP_MS = 450;
	// Settled this long after a layout change, its songs had nowhere to move.
	const ENTER_NO_MOVE_WAIT_MS = 100;
	// Any new layout result counts, so a chart's guides also move when only
	// its params change (e.g. the progression it features).
	let guideLayout: LayoutResult | null = null;
	let guidesBefore = NO_GUIDES;
	let outgoingGuides = NO_GUIDES;
	// This layout's guides with an enter step that didn't move from the last
	// layout's, and when the songs settled (they wait until then).
	let enteringGuides = new Set<Guide>();
	// What was drawn last frame (by id, else the guide): a new layout's
	// guides only move from, or leave as, guides actually seen, so a layout
	// replaced before its guides showed (e.g. a chart before its stage
	// picks the progression) hands nothing on.
	let shownGuides = new Set<Guide | string>();
	const shownKey = (guide: Guide) =>
		("id" in guide ? guide.id : undefined) ?? guide;
	// The layout's change, and whether its songs have moved since: its
	// transition starts in an effect after the layout arrives, so "settled"
	// right then is the last move's.
	let layoutChangedAtMs = 0;
	let movedSinceChange = false;
	let enterStartMs: number | null = null;
	let enterFrame = 0;
	$effect(() => () => cancelAnimationFrame(enterFrame));
	const repaintNextFrame = () => {
		if (enterFrame) return;
		enterFrame = requestAnimationFrame(() => {
			enterFrame = 0;
			draw();
		});
	};
	const guideSets = (): readonly GuideSet[] => {
		if (guideLayout !== layout) {
			outgoingGuides = guidesBefore.filter((guide) =>
				shownGuides.has(shownKey(guide))
			);
			guideLayout = layout;
			enteringGuides = enteringGuidesOf(outgoingGuides, layout.guides);
			enterStartMs = null;
			layoutChangedAtMs = performance.now();
			movedSinceChange = false;
		}
		guidesBefore = layout.guides;
		if (transition.progress >= 1) outgoingGuides = NO_GUIDES;
		const sets = withEntering();
		shownGuides = new Set(
			sets
				.filter(({ opacity }) => opacity > 0)
				.flatMap(({ guides }) => guides.map(shownKey))
		);
		return sets;
	};
	const withEntering = (): readonly GuideSet[] => {
		if (enteringGuides.size === 0) {
			return transitionGuides(
				outgoingGuides,
				layout.guides,
				transition.progress
			);
		}
		if (!transition.settled) movedSinceChange = true;
		const now = performance.now();
		if (
			enterStartMs === null &&
			transition.settled &&
			transition.progress >= 1 &&
			(movedSinceChange || now - layoutChangedAtMs > ENTER_NO_MOVE_WAIT_MS)
		) {
			enterStartMs = now;
		}
		const steps = enterSteps(
			[...enteringGuides],
			enterStartMs === null ? -1 : now - enterStartMs,
			GUIDE_ENTER_STEP_MS
		);
		// keeps painting until the last step is in
		if (steps.some(({ opacity }) => opacity < 1)) repaintNextFrame();
		return [
			...transitionGuides(
				outgoingGuides,
				layout.guides.filter((guide) => !enteringGuides.has(guide)),
				transition.progress
			),
			...steps
		];
	};

	// Reuses one alpha buffer across frames.
	let fadedAlpha = new Float32Array(0);
	const fadedScene = (scene: Scene, opacity: number): Scene => {
		const { alpha } = scene;
		if (fadedAlpha.length !== alpha.length) {
			fadedAlpha = new Float32Array(alpha.length);
		}
		for (let index = 0; index < alpha.length; index++) {
			fadedAlpha[index] = alpha[index] * opacity;
		}
		return { ...scene, alpha: fadedAlpha };
	};

	// Hexes paint here at full strength, then composite at their opacity so
	// overlaps leave no seams.
	let hexFadeCanvas: HTMLCanvasElement | null = null;

	const drawHexFrame = (
		mainScene: Scene,
		radius: number,
		opacity: number,
		pixelRatio: number
	) => {
		const fadeContext =
			opacity < 1
				? prepareCanvas(
						(hexFadeCanvas ??= document.createElement("canvas")),
						width,
						height,
						pixelRatio
					)
				: null;
		const scene = fadeContext
			? { ...mainScene, context: fadeContext }
			: mainScene;
		const layout = hexLayoutFor({
			radius,
			size: viewSize,
			songKeys: songs.keys,
			x: transition.x,
			y: transition.y,
			positionsVersion: transition.positionsVersion,
			visible: targetAlpha,
			regionBySongKey: clusterRegionBySongKey,
			sharesBySongKey: progressionSharesBySongKey
		});
		hexFrame = layout;
		setTitleSpots([]);
		const density =
			shownDensity !== null && densityFill !== null && densityFade.current > 0
				? {
						songKeys: shownDensity.songKeys,
						fill: densityFill,
						prior: {
							share:
								shownDensity.songKeys.size / Math.max(1, songs.keys.length),
							weight: HEX_DENSITY_PRIOR_WEIGHT
						}
					}
				: null;
		drawHexes(scene, {
			layout,
			mode: hexStyle,
			regionFill: shownRegionFill,
			selectedSongKey,
			hoveredRegionId: hoveredHex?.region.id ?? null,
			watercolorLayer,
			binFill: density
				? (bin, defaultFill) =>
						towardDensity(
							defaultFill,
							density.fill(
								binDensity(bin.songKeys, density.songKeys, density.prior)
							)
						)
				: undefined,
			skipHoverOutline: shownDensity !== null
		});
		if (fadeContext && hexFadeCanvas) {
			mainScene.context.globalAlpha = opacity;
			mainScene.context.drawImage(hexFadeCanvas, 0, 0, width, height);
		}
		mainScene.context.globalAlpha = hexLabelFade.current;
		const spots =
			showLabels || showRotatingLabels
				? drawHexRegionLabels(mainScene, {
						layout,
						draw: showLabels && hexLabelFade.current > 0,
						isAllowed: (name) =>
							labelNameSet === null || labelNameSet.has(normalizeName(name)),
						shownNameOf: shownName,
						// Named labels are all shown, since the slide names them.
						keepAll: labelNameSet !== null,
						chordBlockOf: labelChords ? chordBlockSize : null,
						namesOnHover: labelNamesOnHover && !labelChordNames,
						isStacked: (name) => stackedLabelNameSet.has(normalizeName(name)),
						textAlphaOf:
							labelNamesOnHover && !labelChordNames
								? (name) =>
										hoverLabelName !== null &&
										sameClusterName(name, hoverLabelName)
											? hoverLabelFade.current
											: 0
								: labelMorph
									? morphTargetAlpha
									: null
					})
				: [];
		setLabelSpots(spots);
		hexLabelTargets =
			showLabels && hexLabelFade.current > 0
				? spots.map((spot) => ({
						name: spot.text,
						...toScreen(spot),
						px: spot.px,
						alpha: hexLabelFade.current
					}))
				: [];
		setChordLabels(
			labelChords && showLabels && hexLabelFade.current > 0
				? spots.flatMap((spot) =>
						progressionFor(spot.text)
							? [
									{
										name: spot.text,
										...toScreen(spot),
										opacity: hexLabelFade.current
									}
								]
							: []
					)
				: []
		);
	};

	const mixFill = $derived(
		createMixFill((songKey) => regionFills.songRegionFill(songKey, 1))
	);

	// Avoids re-interpolating colors every frame while fills and gradient hold.
	let songFillCache: {
		fills: RegionFills | null;
		gradient: number;
		bySongKey: Map<string, string>;
	} = { fills: null, gradient: NaN, bySongKey: new Map() };
	const songRegionFillAt = (gradient: number) => {
		const fills = regionFills;
		if (songFillCache.fills !== fills || songFillCache.gradient !== gradient) {
			songFillCache = { fills, gradient, bySongKey: new Map() };
		}
		const { bySongKey } = songFillCache;
		return (songKey: string): string => {
			let fill = bySongKey.get(songKey);
			if (fill === undefined) {
				fill = fills.songRegionFill(songKey, gradient);
				bySongKey.set(songKey, fill);
			}
			return fill;
		};
	};

	// Eases from the previous layout's radius (sky stars are smaller than UMAP dots).
	let radiusLayoutName: string | null = null;
	let radiusFrom = POINT_RADIUS;
	let drawnRadius = POINT_RADIUS;
	const dotRadius = (): number => {
		if (radiusLayoutName !== layout.name) {
			radiusFrom = radiusLayoutName === null ? layout.pointRadius : drawnRadius;
			radiusLayoutName = layout.name;
		}
		const { progress } = transition;
		drawnRadius =
			progress >= 1
				? layout.pointRadius
				: radiusFrom + (layout.pointRadius - radiusFrom) * progress;
		return drawnRadius;
	};

	// Each song's radius as a multiple of the layout's pointRadius (null when
	// the layout sizes every dot alike), eased from the previous layout's
	// until the songs arrive.
	const radiusScales = new WeakMap<LayoutResult, Float32Array | null>();
	const radiusScalesOf = (of: LayoutResult): Float32Array | null => {
		if (!radiusScales.has(of)) {
			radiusScales.set(
				of,
				of.radius
					? Float32Array.from(of.radius, (radius) =>
							Number.isNaN(radius) ? 1 : radius / of.pointRadius
						)
					: null
			);
		}
		return radiusScales.get(of) ?? null;
	};
	let scaleLayout: LayoutResult | null = null;
	// Set while easing from another layout: its scales (null = all 1).
	let scalesFrom: { scales: Float32Array | null } | null = null;
	const scaleAt = (scales: Float32Array | null, index: number): number =>
		scales?.[index] ?? 1;
	const radiusScaleFor = (): ((songKey: string) => number) | null => {
		const incoming = radiusScalesOf(layout);
		if (scaleLayout !== layout) {
			scalesFrom =
				scaleLayout === null ? null : { scales: radiusScalesOf(scaleLayout) };
			scaleLayout = layout;
		}
		const { progress } = transition;
		if (progress >= 1 || scalesFrom?.scales === incoming) scalesFrom = null;
		const from = scalesFrom;
		if (from === null) {
			return incoming === null
				? null
				: (songKey) => scaleAt(incoming, songs.indexOf.get(songKey) ?? -1);
		}
		return (songKey) => {
			const index = songs.indexOf.get(songKey) ?? -1;
			const start = scaleAt(from.scales, index);
			return start + (scaleAt(incoming, index) - start) * progress;
		};
	};

	// The layout's per-song fills, blended from the previous layout's until
	// the songs arrive. A side without a fill for the song is its region
	// color on a region-colored layout, else star white, so a chart's fill
	// goes straight to the map's cluster color and back, never through
	// white. Songs the new layout doesn't show keep their old fill.
	const blendFill = createFillBlend();
	// A layout without fills is all star white.
	const STAR_FILLS: readonly (string | null)[] = [];
	let fillLayout: LayoutResult | null = null;
	let fillsBefore = STAR_FILLS;
	let regionBefore = false;
	let outgoingFills: readonly (string | null)[] | null = null;
	let outgoingRegion = false;
	// starFill is the settled layout's fill; blend, while one runs, the
	// blend for songs with a fill on either side (it beats the star/region
	// mix, which would pass through white).
	const layoutFill = (
		regionFill: (songKey: string) => string
	): {
		starFill: ((index: number) => string | null) | null;
		blend: ((index: number) => string | null) | null;
	} => {
		const incoming = layout.fill ?? STAR_FILLS;
		const incomingRegion = layout.color === "region";
		if (fillLayout !== layout) {
			// Replaced mid-blend (e.g. a chart the slide's stage picks a
			// progression for a frame later), it keeps blending from where
			// it started, not from a layout never really shown.
			if (fillLayout !== null && outgoingFills === null) {
				outgoingFills = fillsBefore;
				outgoingRegion = regionBefore;
			}
			fillLayout = layout;
		}
		fillsBefore = incoming;
		regionBefore = incomingRegion;
		const { progress } = transition;
		if (progress >= 1 || outgoingFills === incoming) outgoingFills = null;
		const outgoing = outgoingFills;
		const starFill =
			incoming === STAR_FILLS ? null : (index: number) => incoming[index];
		if (outgoing === null) return { starFill, blend: null };
		const sideFill = (
			fills: readonly (string | null)[],
			region: boolean,
			index: number
		) => fills[index] ?? (region ? regionFill(songs.keys[index]) : STAR_FILL);
		const fromRegion = outgoingRegion;
		return {
			starFill,
			blend: (index) => {
				if (outgoing[index] == null && incoming[index] == null) return null;
				// Songs leaving keep their color as they fade.
				if (!isDrawnIndex(index)) return outgoing[index];
				return blendFill(
					sideFill(outgoing, fromRegion, index),
					sideFill(incoming, incomingRegion, index),
					progress
				);
			}
		};
	};

	// Ghosts' rings and labels, and flashed songs' labels, fading as they
	// come and go.
	const labelFlashes = createLabelFlashes({
		get ghosts() {
			return ghostSongs;
		},
		get flashSongKeys() {
			return flashSongKeys;
		},
		onFrame: () => draw()
	});

	// labelNamesOnHover: the hovered cluster's name, kept while it fades out.
	let hoverLabelName = $state<string | null>(null);
	$effect(() => {
		if (labelNamesOnHover && hoveredHex)
			hoverLabelName = hoveredHex.region.name;
	});
	const hoverLabelFade = createFade({
		get target() {
			return labelNamesOnHover && hoveredHex ? 1 : 0;
		},
		riseMs: HOVER_LABEL_FADE_MS,
		fallMs: HOVER_LABEL_FADE_MS,
		onFrame: () => draw()
	});

	const NO_SPOTLIGHT = { emphasis: new Map<string, number>(), fade: 0 };

	// fadeOtherClusters: while a cluster is selected, every other cluster's
	// outline and title fades as it does while a song plays (their dots
	// don't). The cluster's name is kept while the fade goes back out.
	let fadedAroundName = $state<string | null>(null);
	$effect(() => {
		if (fadeOtherClusters && selectedClusterName !== null) {
			fadedAroundName = normalizeName(selectedClusterName);
		}
	});
	const otherClustersFade = createFade({
		get target() {
			return fadeOtherClusters && selectedClusterName !== null ? 1 : 0;
		},
		riseMs: PLAYING_TWEEN_MS,
		fallMs: PLAYING_TWEEN_MS,
		onFrame: () => draw()
	});
	// A cluster's outline and title alpha: the spotlit song's fade, or the
	// selected cluster's, whichever is fainter (they don't compound).
	const clusterAnnotationFade = (
		cluster: DensityCluster,
		spot: Spotlight
	): number => {
		const spotAlpha = clusterSpotlightAlpha(cluster, spot);
		const fade = otherClustersFade.current;
		if (fade === 0 || fadedAroundName === null) return spotAlpha;
		const name = resolvedClusterNames.get(cluster.hash);
		if (name !== undefined && normalizeName(name) === fadedAroundName) {
			return spotAlpha;
		}
		return Math.min(spotAlpha, lerp(1, NOT_PLAYING_ALPHA, fade));
	};

	// In hexMode, songs' region colors at the zoom's gradient (null otherwise):
	// a marked song's fill inside its ring, else OUTLINE_COLOR.
	const markFill = (): ((songKey: string) => string) | null =>
		hexMode
			? songRegionFillAt(
					gradientStrengthForZoom(transform.k, HEX_ZOOM, HEX_MIN_SHARE_FADE)
				)
			: null;
	const markInnerFillOf = (songKey: string): string =>
		markFill()?.(songKey) ?? OUTLINE_COLOR;

	// Outlines, dots, overDots (e.g. chart boxes), markers and labels, then
	// selection rings, so song marks and labels are drawn over everything.
	// hoverOutlineSongKeys: the clusters holding any of them, the most
	// prominent outlined and named faintly, the hovered one in full. Returns
	// all their regions, for hovering.
	// The faint outlines' fades (0 to 1) by cluster hash, stepped each frame
	// toward shown (1) or not (0), and the frame that steps them on.
	let hoverOutlineFades = new Map<string, number>();
	let hoverOutlineShown = new Set<string>();
	let hoverOutlineFadeMs: number | null = null;
	let hoverOutlineFadeFrame = 0;
	$effect(() => () => cancelAnimationFrame(hoverOutlineFadeFrame));

	const stepHoverOutlineFades = (shown: ReadonlySet<string>) => {
		const nowMs = performance.now();
		// a long gap (nothing drawn a while) finishes any fade
		const step =
			hoverOutlineFadeMs === null
				? 1
				: Math.min(1, (nowMs - hoverOutlineFadeMs) / HOVER_OUTLINE_FADE_MS);
		const fades = new Map<string, number>();
		let fading = false;
		for (const hash of new Set([...hoverOutlineFades.keys(), ...shown])) {
			const from = hoverOutlineFades.get(hash) ?? 0;
			const fade = shown.has(hash)
				? Math.min(1, from + step)
				: Math.max(0, from - step);
			if (fade > 0) fades.set(hash, fade);
			if (fade > 0 && fade < 1) fading = true;
		}
		hoverOutlineFades = fades;
		hoverOutlineFadeMs = fading ? nowMs : null;
		if (fading && hoverOutlineFadeFrame === 0) {
			hoverOutlineFadeFrame = requestAnimationFrame(() => {
				hoverOutlineFadeFrame = 0;
				draw();
			});
		}
	};

	const drawHoveredClusterOutline = (scene: Scene): ClusterHit[] => {
		const { clusters: outlined, memberIndexes } = hoverOutlineClusters;
		const hash = hoveredClusterHit?.cluster.hash;
		const hits = clusterEllipseHits(scene, outlined, memberIndexes);
		// As many as fit without overlapping, most prominent first (those
		// already shown before the rest), each fading in or out as it changes.
		hoverOutlineShown = pickUnoverlappedClusters(
			scene.context,
			hits,
			showClusterNames ? shownClusterNames : new Map(),
			hoverOutlineShown
		);
		stepHoverOutlineFades(hoverOutlineShown);
		const drawn = outlined.flatMap((cluster, i) =>
			cluster.hash === hash || hoverOutlineFades.has(cluster.hash) ? [i] : []
		);
		drawClusterOutlines(scene, {
			clusters: drawn.map((i) => outlined[i]),
			memberIndexes: drawn.map((i) => memberIndexes[i]),
			names: shownClusterNames,
			emphasizedClusterHashes: null,
			familyEmphasisSongKeys: null,
			showNames: showClusterNames,
			countClusterHash: null,
			drawnFraction: 1,
			spotlight: spotlight.current,
			restingOutlineAlpha: (clusterHash) =>
				HOVER_OUTLINE_RESTING_ALPHA * (hoverOutlineFades.get(clusterHash) ?? 0),
			activeClusterHashes: hash === undefined ? null : new Set([hash])
		});
		return hits;
	};

	// Markers are left out of dots flying in or fading under hexes; outlines
	// and titles also while songs move. Returns how many plain dots it drew.
	const drawDotFrame = (
		scene: Scene,
		alone: boolean,
		markers: boolean,
		overDots: () => void
	): number => {
		const outlined =
			showClusterOutlines &&
			hexMode &&
			alone &&
			markers &&
			transition.revealArrived;
		const songRegionFill = markFill();
		const style = createPointStyle({
			pointRadius: dotRadius(),
			radiusScaleFor: radiusScaleFor(),
			spotlight: markers ? spotlight.current : NO_SPOTLIGHT,
			outlinedSongKeys: markers ? outlinedSongKeys : null,
			fadingOutlines: markers
				? artistMarkerFades
					? new Map([...outlineFade.current, ...artistMarkerFades])
					: outlineFade.current
				: null,
			smallOutlinedSongKeys,
			hoveredSongKey,
			selectedSongKey,
			coClusterSongKeys,
			emphasizedSongKeys,
			inYearSongKeys,
			pinnedSongKeys: songPins.pinnedSongKeys
		});

		const outlinedOnHover =
			hoverOutlineSongKeys !== null &&
			!hexMode &&
			alone &&
			markers &&
			transition.settled;
		clusterHits = outlinedOnHover
			? drawHoveredClusterOutline(scene)
			: outlined
				? drawClusterOutlines(scene, {
						clusters,
						memberIndexes: clusterMemberIndexes,
						names: shownClusterNames,
						emphasizedClusterHashes,
						familyEmphasisSongKeys,
						// Hex maps title clusters in HTML instead (see titleSpots).
						showNames: showClusterNames && !hexMode,
						// Hex maps already show the count in the hex tooltip.
						countClusterHash: hexMode
							? null
							: (hoveredClusterHit?.cluster.hash ?? null),
						drawnFraction: outlineDraw.current,
						spotlight: markers ? spotlight.current : NO_SPOTLIGHT,
						annotationAlpha: (cluster) =>
							clusterAnnotationFade(
								cluster,
								markers ? spotlight.current : NO_SPOTLIGHT
							),
						restingOutlineAlpha,
						activeClusterHashes: activeOutlineHashes
					})
				: [];
		setTitleSpots(
			hexMode && showClusterNames && outlined
				? clusterTitleSpots(
						clusterHits,
						resolvedClusterNames,
						({ cluster }) =>
							clusterAnnotationFade(
								cluster,
								markers ? spotlight.current : NO_SPOTLIGHT
							),
						mostClusterSongs
					)
				: []
		);

		const dotRegionFill = brightenArtistSongs(
			withDensityFill(songRegionFill ?? songRegionFillAt(1))
		);

		// under the dots, so each line meets its stars at their edges
		if (markers && constellationIndexes.length > 1) {
			drawConstellation(scene, constellationIndexes);
		}

		const drawnDotCount = drawDots(scene, {
			layers: dotLayers,
			songKeys: songs.keys,
			style,
			fill: createDotFill({
				emphasisFillColor,
				emphasizedSongKeys: emphasizedSongKeys ?? filledSongKeys,
				mix: transition.mix,
				// In hexMode, region colors follow the zoom's gradient.
				regionFill: dotRegionFill,
				mixFill,
				accentFillColor,
				isAccented,
				...layoutFill(dotRegionFill)
			})
		});

		overDots();

		drawMarkedSongs(scene, {
			style,
			innerFill: brightenArtistSongs(songRegionFill ?? (() => OUTLINE_COLOR)),
			hoveredSongKey,
			isPlayable: isPlayableOutlined,
			playingSongKey,
			playback: { progressFraction: playingClipProgressFraction },
			// An artist's playable songs, quieter than their lines and clusters
			restingAlpha:
				hoverOutlineSongKeys === null ? 1 : ARTIST_MARKER_RESTING_ALPHA
		});

		const labelOffsets = songSummaryByKey
			? drawOutlinedSongLabels(scene, {
					style,
					summaries: songSummaryByKey,
					titlePrefix: outlinedTitlePrefix,
					isPrefixed: isPlayableOutlined,
					// An artist's playable songs go unlabeled; hovering one shows
					// its tooltip, as for any other song.
					isLabeled: (songKey) =>
						hoverOutlineSongKeys === null &&
						!(smallOutlinedSongKeys?.has(songKey) ?? false),
					restingScreenOf
				})
			: null;
		for (const songKey of style.markedInLabelOrder()) {
			placedMarks.set(songKey, {
				r: style.restingRadiusFor(songKey),
				label: labelOffsets?.get(songKey) ?? null
			});
		}

		if (markers) {
			drawGhostSongs(scene, labelFlashes.ghostFrames(), toScreen, width);
			for (const { songKey, alpha } of labelFlashes.songFlashFrames()) {
				const at = songScreen(songKey);
				const summary = songSummaryByKey?.get(songKey);
				if (!at || !summary) continue;
				drawLabelBeside(
					scene,
					{ ...at, r: style.restingRadiusFor(songKey) },
					songLabelLines(summary),
					alpha,
					width
				);
			}
		}

		drawSelectionRings(
			scene,
			[selectedSongKey, hoveredSongKey].filter(
				(songKey): songKey is string => songKey !== null && isDrawn(songKey)
			),
			style
		);
		return drawnDotCount;
	};

	// Hit-testing against the last frame drawn.
	// Songs fading out (e.g. everyone but songs.only) can't be picked.
	const songScreen = (songKey: string): Point2D | null => {
		const index = songs.indexOf.get(songKey);
		if (!isDrawnIndex(index) || !(transition.alpha[index] > 0)) return null;
		return toScreen({ nx: transition.x[index], ny: transition.y[index] });
	};

	// Where a song's dot is drawn, in viewport px (e.g. to keep a spotlight
	// off text over the map), or null if it isn't drawn.
	export const songViewportPoint = (songKey: string): Point2D | null => {
		const point = songScreen(songKey);
		if (!point || !canvasEl) return null;
		const { left, top } = canvasEl.getBoundingClientRect();
		return { x: left + point.x, y: top + point.y };
	};

	// The outlinedSongKeys song whose marker is under the anchor, give or
	// take the same slack plain dots get.
	const findOutlinedSongAt = (anchor: Point2D): string | null =>
		playableOutlinedSongKeys
			? nearestSongAt(
					anchor,
					playableOutlinedSongKeys,
					songScreen,
					OUTLINED_POINT_RADIUS + HOVER_PICK_RADIUS - POINT_RADIUS
				)
			: null;

	const pickableIndexes = $derived.by(() => {
		const indexes: number[] = [];
		for (let index = 0; index < songs.count; index++) {
			if (
				isDrawnIndex(index) &&
				(hoverableSongKeys?.has(songs.keys[index]) ?? true)
			) {
				indexes.push(index);
			}
		}
		return Int32Array.from(indexes);
	});

	const nearestPickableSongAt = (anchor: Point2D): string | null => {
		const index = nearestIndexAt(
			anchor,
			pickableIndexes,
			{
				x: transition.x,
				y: transition.y,
				alpha: transition.alpha,
				projection: view.screenProjection(viewport)
			},
			HOVER_PICK_RADIUS
		);
		return index === -1 ? null : songs.keys[index];
	};

	// The song under the anchor; markers first, since they sit on top, and
	// picked at their bigger size. Every outlined song can be hovered,
	// playable or not (hoverableSongKeys only limits plain dots).
	const findSongAt = (anchor: Point2D): string | null =>
		(outlinedSongKeys
			? nearestSongAt(
					anchor,
					outlinedSongKeys,
					songScreen,
					OUTLINED_POINT_RADIUS + HOVER_PICK_RADIUS - POINT_RADIUS
				)
			: null) ?? nearestPickableSongAt(anchor);

	const handlePointerMove = (event: MouseEvent) => {
		if (!containerEl) return;
		clickGuard.onPointerMove(event);
		if (!hoverable) return;
		const anchor = anchorFromMouseEvent(event, containerEl);
		if (hexFrame) {
			const key = hexKeyAt(anchor, transform, hexFrame);
			const region =
				key === null ? null : (hexFrame.regionByKey.get(key) ?? null);
			const regionHoverable =
				region !== null &&
				(hoverableClusterNames === null ||
					hoverableClusterNames.some((name) =>
						sameClusterName(name, region.name)
					));
			hoveredHex =
				key === null || region === null || !regionHoverable
					? null
					: { key, anchor, region };
			setPointerHover(null);
			delayedTooltip.clearHover();
			hoveredClusterHit = null;
			return;
		}
		hoveredHex = null;
		const songKey = findSongAt(anchor);
		setPointerHover(songKey);
		delayedTooltip.setHover(songKey, songKey === null ? null : anchor);
		hoveredClusterHit =
			songKey === null || hoverOutlineSongKeys !== null
				? clusterAt(anchor, clusterHits)
				: null;
	};

	// The song under the pointer, reported out only when it changes (a
	// linkedSongKey hover isn't reported back).
	let pointerSongKey: string | null = null;
	const setPointerHover = (songKey: string | null) => {
		hoveredSongKey = songKey;
		if (songKey === pointerSongKey) return;
		pointerSongKey = songKey;
		onSongHover?.(songKey);
	};

	const handlePointerLeave = () => {
		hoveredHex = null;
		setPointerHover(null);
		delayedTooltip.clearHover();
		hoveredClusterHit = null;
	};

	// A linked song highlights as if the pointer were on it, until it
	// changes, but without a tooltip: whatever's linked to it shows its own.
	$effect(() => {
		const songKey = linkedSongKey;
		if (songKey === null) return;
		untrack(() => {
			hoveredSongKey = songKey;
		});
		return () => {
			if (hoveredSongKey !== songKey) return;
			hoveredSongKey = null;
		};
	});

	const handleClick = (event: MouseEvent) => {
		if (!clickable || clickGuard.shouldSuppressClick() || !containerEl) return;
		const anchor = anchorFromMouseEvent(event, containerEl);
		// Songs (and their labels) are only drawn at dot zoom, so they can
		// only be clicked then.
		const clickedHexKey = hexFrame
			? hexKeyAt(anchor, transform, hexFrame)
			: null;
		const outlinedSongKey = hexFrame ? null : findOutlinedSongAt(anchor);
		const songKey = hexFrame ? null : findSongAt(anchor);
		// Opens in a new tab, and the click still does what it normally does
		// (opening the song's chords), so they're there when you come back.
		const songLink = songKey === null ? undefined : songLinks[songKey];
		if (songLink) window.open(songLink, "_blank", "noopener");
		const region = hexFrame
			? clickedHexKey === null
				? null
				: hexFrame.regionByKey.get(clickedHexKey)
			: songKey === null
				? null
				: clusterRegionBySongKey?.get(songKey);
		const actions = resolveClick({
			atHexZoom: hexFrame !== null,
			hexMode: clicksPickClusters,
			outlinedSongKey,
			songKey,
			regionName: region?.name ?? null,
			onHex: clickedHexKey !== null,
			playingSongKey,
			openSongId,
			selectedSongKey,
			canToggleChords: onSongChordsToggle !== null,
			movable,
			hoverable
		});
		for (const action of actions) runClickAction(action, anchor);
	};

	const runClickAction = (action: ClickAction, anchor: Point2D) => {
		switch (action.kind) {
			case "toggleChords":
				onSongChordsToggle?.(action.songKey);
				break;
			case "outlinedSongClick":
				onOutlinedSongClick?.(action.songKey);
				break;
			case "clusterClick":
				onClusterClick?.(action.name, action.songKey);
				break;
			case "zoomToHex":
				camera.scaleAround(anchor, HEX_FOCUS_SCALE, HEX_CLICK_ZOOM_MS);
				break;
			case "select":
				onSelect(action.songKey);
				break;
		}
	};

	$effect(() => {
		if (!clustersAvailable) {
			hoveredClusterHit = null;
		}
	});

	// A song's mark on the map at a plot position, for a pin travelling to
	// or from it: its dot's screen position and resting size, and its label
	// as placed (hidden when the map doesn't label it). Until the map
	// places it (while its dot flies in), the label goes beside the dot.
	const mapPoseAt = (songKey: string, nx: number, ny: number): PinPose => {
		const { x, y } = toScreen({ nx, ny });
		const labelPx = SONG_LABEL_STYLE.title.fontSizePx;
		const placed =
			placedMarks.get(songKey) ??
			(layout.name === "offstage" ? departingMarks.get(songKey) : undefined);
		const r = placed?.r ?? drawnRadius;
		const labeled =
			(placed?.label ?? null) !== null ||
			((outlinedSongKeys?.has(songKey) ?? false) &&
				!(smallOutlinedSongKeys?.has(songKey) ?? false));
		const pose = {
			x,
			y,
			r,
			labelPx,
			alpha: 1,
			labelAlpha: labeled ? 1 : 0,
			fill: markInnerFillOf(songKey)
		};
		return placed?.label
			? { ...pose, ...placed.label }
			: besideLabel({ ...pose, labelDx: 0, labelDy: 0 });
	};

	// Where a song's dot will come to rest on screen, or null if unplaced.
	const restingScreenOf = (songKey: string): Point2D | null => {
		const index = songs.indexOf.get(songKey);
		if (!isDrawnIndex(index)) return null;
		return toScreen({
			nx: transitionTarget.x[index],
			ny: transitionTarget.y[index]
		});
	};

	// The mark of a song still fading out on its way offstage, or null.
	const departingPoseOf = (songKey: string): PinPose | null => {
		const index = songs.indexOf.get(songKey);
		if (
			layout.name !== "offstage" ||
			index === undefined ||
			!(transition.alpha[index] > 0)
		) {
			return null;
		}
		return {
			...mapPoseAt(songKey, transition.x[index], transition.y[index]),
			fill:
				transition.mix[index] > 0 ? fullZoomSongFill(songKey) : OUTLINE_COLOR
		};
	};

	// Closer than this to where it's heading, a song's mark has arrived.
	const AT_REST_PX = 0.5;
	const mapMarkOf = (songKey: string): MapMark | null => {
		const index = songs.indexOf.get(songKey);
		if (!isDrawnIndex(index)) {
			const now = departingPoseOf(songKey);
			return now && { now, resting: null, atRest: false };
		}
		const resting = mapPoseAt(
			songKey,
			transitionTarget.x[index],
			transitionTarget.y[index]
		);
		const now =
			transition.alpha[index] > 0
				? mapPoseAt(songKey, transition.x[index], transition.y[index])
				: null;
		return {
			now,
			resting,
			atRest:
				now !== null &&
				Math.hypot(now.x - resting.x, now.y - resting.y) < AT_REST_PX
		};
	};

	const songPins = createSongPins({
		get canvas() {
			return pinCanvas;
		},
		mapMarkOf,
		introductionOf: (songKey) => {
			if (othersFadeAtMs === null) return null;
			const dot = departingPoseOf(songKey);
			return (
				dot && {
					dot: { ...dot, labelAlpha: 0 },
					startMs: introductionStart(othersFadeAtMs),
					endMs: introductionEnd(othersFadeAtMs)
				}
			);
		},
		lookOf: (songKey) => {
			const summary = songSummaryByKey?.get(songKey);
			return {
				fill: fullZoomSongFill(songKey),
				lines: summary ? songLabelLines(summary) : [],
				textColor: hexColors.labelText,
				haloColor: hexColors.labelHalo
			};
		}
	});

	$effect(() => {
		if (pinCanvas && songSummaryByKey) songDots.summaries = songSummaryByKey;
	});

	const transition = createTransition({
		get target() {
			return transitionTarget;
		},
		timing: (next, previous) => {
			if (
				next.layoutName === "offstage" &&
				previous?.layoutName !== "offstage"
			) {
				departingMarks = placedMarks;
			}
			const timing = transitionTiming(next, previous);
			stagedRevealRunning = timing.stages != null;
			return timing;
		},
		onFrame: () => {
			draw();
			endStagedRevealOnceShown();
		}
	});

	let cameraMovingByScript = $state(false);
	// The zoom a scripted move started at (null when none is under way).
	let scriptedMoveFromK: number | null = null;
	// With hexesDuringZoom, a scripted zoom out (to hexes) leaves the song
	// markers out, which would only clutter the dots on their way out.
	const zoomingOutToHexes = () =>
		hexMode &&
		hexesDuringZoom &&
		cameraMovingByScript &&
		scriptedMoveFromK !== null &&
		transform.k < scriptedMoveFromK;
	const hexFadeTarget = () =>
		hexMode &&
		!holdHexes &&
		transition.settled &&
		(!cameraMovingByScript ||
			(hexesDuringZoom && transform.k < HEX_ZOOM.dotsAtZoom))
			? 1
			: 0;
	// Flips only when the hexes reach or leave full opacity.
	let hexesFullyShown = $state(hexFadeTarget() === 1);
	const hexFade = createFade({
		get target() {
			return hexFadeTarget();
		},
		riseMs: HEX_FADE_IN_MS,
		get fallMs() {
			return othersFadeAtMs === null ? HEX_FADE_OUT_MS : INTRODUCE_HEX_FADE_MS;
		},
		onFrame: () => {
			hexesFullyShown = hexFade.current === 1;
			draw();
			endStagedRevealOnceShown();
		}
	});
	const outlineDraw = createFade({
		get target() {
			return transition.revealArrived ? 1 : 0;
		},
		get riseMs() {
			return prefersReducedMotion.current ? 0 : CLUSTER_OUTLINE_DRAW_MS;
		},
		fallMs: 0,
		onFrame: draw
	});
	// Out while a scene shows none, so the next one's always fade in.
	const hexLabelTarget = () =>
		(showLabels || showRotatingLabels) &&
		hexesFullyShown &&
		hexDensity === null &&
		densityGone &&
		!(labelsAfterMove && cameraMovingByScript)
			? 1
			: 0;
	// Whether the labels, and the density, are faded all the way out
	// (updated as their fades step). A density there from the start shows
	// at once, with no labels.
	let densityGone = $state(untrack(() => hexDensity === null));
	let labelsGone = $state(untrack(() => hexLabelTarget() === 0));
	// A hex density waits for the labels to fade out, and they wait for it
	// to fade out; a jump (instantCamera) skips both fades.
	const densityInstant = $derived(
		instantCamera && (hexDensity !== null || shownDensity !== null)
	);
	const hexLabelFade = createFade({
		get target() {
			return hexLabelTarget();
		},
		riseMs: HEX_LABEL_FADE_IN_MS,
		get fallMs() {
			return densityInstant ? 0 : HEX_FADE_OUT_MS;
		},
		onFrame: () => {
			labelsGone = hexLabelFade.current === 0;
			draw();
		}
	});
	const densityFade = createFade({
		get target() {
			return hexDensity !== null && (labelsGone || densityInstant) ? 1 : 0;
		},
		get riseMs() {
			return densityInstant ? 0 : HEX_DENSITY_FADE_MS;
		},
		get fallMs() {
			return densityInstant ? 0 : HEX_DENSITY_FADE_MS;
		},
		onFrame: () => {
			densityGone = densityFade.current === 0;
			if (densityGone && hexDensity === null) shownDensity = null;
			onHexDensityFade?.(densityFade.current);
			draw();
		}
	});

	// Marks on their way back to the map, with no anchor left.
	const marksReturning = $derived(
		[...songPins.pinnedSongKeys].some(
			(songKey) => !songDots.anchors.has(songKey)
		)
	);
	// Outlines only exist on a hex layout; elsewhere their fade runs unseen.
	const outlinesDrawing = $derived(
		hexMode && showClusterOutlines && !outlineDraw.settled
	);
	const moving = $derived.by(
		() =>
			!transition.revealArrived ||
			cameraMovingByScript ||
			!hexFade.settled ||
			!hexLabelFade.settled ||
			!densityFade.settled ||
			(hexDensity !== null && densityGone) ||
			outlinesDrawing ||
			marksReturning ||
			recolor.running
	);
	$effect(() => onMovingChange?.(moving));

	const revealSpotlightSongKey = $derived(
		revealStagger !== null && !transition.settled ? revealOriginSongKey : null
	);

	const spotlightSongKey = $derived(
		playingSongKey ??
			openSongId ??
			zoomSongKey ??
			spotlitSongKey ??
			revealSpotlightSongKey
	);

	// Songs that stop being outlined shrink back and fade their labels.
	// (The given songs: an artist's markers shrinking as the view zooms out
	// follow the zoom, in artistMarkerFades, not this.)
	const outlineFade = createOutlineFade({
		get outlinedSongKeys() {
			return givenOutlinedSongKeys;
		},
		onFrame: () => draw()
	});
	const spotlight = createSpotlightTween({
		get songKey() {
			return spotlightSongKey;
		},
		// spotlitSongKey follows spotlightFadesOthers; a reveal's origin never
		// fades the rest.
		get fadesOthers() {
			if (spotlightSongKey === spotlitSongKey) return spotlightFadesOthers;
			return spotlightSongKey !== revealSpotlightSongKey;
		},
		get fadeInMs() {
			return spotlightFadeInMs;
		},
		get fadeOutMs() {
			return spotlightFadeOutMs;
		},
		onFrame: () => draw()
	});

	const camera = createCamera({
		get canvas() {
			return canvasEl;
		},
		get movable() {
			return movable;
		},
		get width() {
			return width;
		},
		get height() {
			return height;
		},
		get viewSize() {
			return viewSize;
		},
		get transform() {
			return transform;
		},
		get homeTransform() {
			return homeTransform;
		},
		get hexMode() {
			return hexMode;
		},
		get focusFrame() {
			return focusFrame;
		},
		get focusScale() {
			return focusScale;
		},
		get focusSongKey() {
			return focusSongKey;
		},
		get focusClusterName() {
			return focusClusterName;
		},
		get instantCamera() {
			return instantCamera;
		},
		get selectedClusterName() {
			return selectedClusterName;
		},
		get zoomSongKey() {
			return zoomSongKey;
		},
		get zoomSongKeys() {
			return zoomSongKeys;
		},
		get selectedSongKey() {
			return selectedSongKey;
		},
		get clusters() {
			return clusters;
		},
		get clusterNames() {
			return resolvedClusterNames;
		},
		basePixelOf: (songKey) => {
			const index = songs.indexOf.get(songKey);
			return isDrawnIndex(index) ? restingBasePixel(index) : null;
		},
		anyBasePixelOf: (songKey) => restingBasePixel(songs.indexOf.get(songKey)),
		onZoom: (next, byUser) => {
			transform = next;
			onTransformChange?.(next);
			if (byUser) onUserMove?.();
			// Hexes re-bin as the zoom changes, so a hovered hex is stale.
			hoveredHex = null;
		},
		onGestureStart: () => delayedTooltip.startDrag(),
		onGestureEnd: () => delayedTooltip.endDrag(),
		onScriptedMoveChange: (moving) => {
			cameraMovingByScript = moving;
			// Untracked: this runs inside the camera's effects, which mustn't
			// rerun (restarting the move) on every frame's transform.
			scriptedMoveFromK = moving ? untrack(() => transform.k) : null;
		}
	});

	const recolor = createRecolor({
		get names() {
			return coloredClusterNames;
		},
		get waits() {
			return colorsAfterMove;
		},
		get atRest() {
			return !cameraMovingByScript && transition.settled && hexFade.settled;
		},
		onFrame: () => draw()
	});

	// Repaints whenever anything draw() reads changes.
	$effect(draw);

	const rotating = createRotatingLabels({
		get enabled() {
			return showRotatingLabels;
		},
		get spots() {
			return labelSpots;
		}
	});

	const tooltip = createTooltipSong({
		get songKey() {
			return delayedTooltip.tooltipSongKey;
		},
		get songByKey() {
			return songByKey;
		},
		get loadSong() {
			return loadSong;
		},
		get summaries() {
			return songSummaryByKey;
		}
	});

	// The basic tooltip is just a few short lines.
	const BASIC_TOOLTIP_WIDTH = 260;
	const tooltipStyle = $derived(
		hoverCardStyle(
			delayedTooltip.tooltipAnchor,
			width,
			tooltipDetail === "full" ? undefined : BASIC_TOOLTIP_WIDTH
		)
	);

	// What clicking the hovered song does, for the simple tooltip.
	const songTooltipHint = $derived.by(() => {
		const songKey = delayedTooltip.tooltipSongKey;
		if (!onSongChordsToggle || isOutlined(songKey ?? "")) return "";
		return songKey === openSongId
			? "👆 Click to hide the full chords"
			: "👆 Click to show the full chords";
	});

	const tooltipVisible = $derived(
		songTooltips &&
			delayedTooltip.tooltipSongKey !== null &&
			isDrawn(delayedTooltip.tooltipSongKey)
	);
</script>

<div
	class="scatter"
	bind:this={containerEl}
	bind:clientWidth={width}
	bind:clientHeight={height}
	{...interactive ? { role: "button", tabindex: 0 } : { role: "img" }}
	aria-label="Song embedding scatter plot"
	onmousemove={(event) => interactive && handlePointerMove(event)}
	onpointerdown={(event) => interactive && clickGuard.onPointerDown(event)}
	onpointerup={() => interactive && clickGuard.onPointerUp()}
	onpointercancel={() => interactive && clickGuard.onPointerUp()}
	onmouseleave={() => interactive && handlePointerLeave()}
	onclick={(event) => interactive && handleClick(event)}
	onkeydown={(event) => {
		if (!interactive) return;
		if (event.key === "Enter" || event.key === " ") {
			if (clickable && hoveredSongKey !== null) {
				onSelect(hoveredSongKey === selectedSongKey ? null : hoveredSongKey);
			}
		}
		if (event.key === "Escape") onSelect(null);
	}}
>
	<!-- DEV-ONLY-REMOVE-BEFORE-PUBLISH (perf meter) -->
	{#if perfMeter}
		<pre class="perf-overlay" bind:this={perfEl}></pre>
	{/if}
	<canvas
		bind:this={canvasEl}
		class:inert={!interactive}
		class:grabbable={movable}
		class:clickable={clickable &&
			(hoveredHex !== null ||
				(hoveredSongKey !== null && isPlayableOutlined(hoveredSongKey)))}
		style:width="{width}px"
		style:height="{height}px"
	></canvas>

	{#if hoveredHex && !labelNamesOnHover}
		{@const { region } = hoveredHex}
		<HexRegionTooltip
			{region}
			style={hoverCardStyle(hoveredHex.anchor, width)}
			color={regionColorByName.get(region.name) ?? hexColors.unmatched}
			songCount={clusterSizeByHash.get(region.id) ?? 0}
			{yearDomain}
			{maxClusterSongCount}
			songs={hoveredClusterSongs}
			titlePrefix={outlinedTitlePrefix && hexHasPlayableSongs?.(region.name)
				? outlinedTitlePrefix
				: null}
		/>
	{/if}

	{#each chordLabels as label (label.name)}
		<div
			class="label-chords"
			use:measureChordPaint={label.name}
			style:left="{label.x - (chordPaints.get(label.name)?.dx ?? 0)}px"
			style:top="{label.y - (chordPaints.get(label.name)?.dy ?? 0)}px"
			style:opacity={label.opacity}
			aria-hidden="true"
		>
			<div style:zoom={SMALL_TITLE_ZOOM}>
				<SyncedChords cluster={label.name} chords={undefined} currentTime={0} />
			</div>
		</div>
	{/each}

	<ClusterTitles
		titles={placedTitles.titles}
		nameFadeOf={labelMorphEase < 1 ? morphTargetAlpha : null}
		chordsFade={labelMorphEase}
		isPlayable={hexHasPlayableSongs}
		onHover={(name) => (hoveredTitleName = name)}
		onSelect={onClusterClick
			? (name) => {
					delayedTooltip.clearHover();
					onClusterClick?.(name, null);
				}
			: null}
	/>

	{#if beckonSongKey}
		<!-- placed on the song's dot in draw(); a ring pulses out from it -->
		<div class="beckon" bind:this={beckonEl} aria-hidden="true">
			<span class="beckon-ring"></span>
		</div>
	{/if}

	<!-- faded with the hex labels in draw() -->
	<div class="rotating-labels" bind:this={rotatingLabelsEl}>
		<RotatingLabels
			labels={rotating.labels}
			screenOf={toScreen}
			textColor={hexColors.labelText}
			haloColor={hexColors.labelHalo}
		/>
	</div>

	{#if tooltipVisible && delayedTooltip.tooltipAnchor}
		<ScatterSongTooltip
			style={tooltipStyle}
			song={tooltip.song}
			summary={tooltip.summary}
			simple={simpleSongTooltip}
			basic={tooltipDetail === "basic"}
			labelOnly={tooltipDetail === "label"}
			hint={songTooltipHint}
			colorForProgression={(name) => regionColorByProgressionName.get(name)}
		/>
	{/if}
</div>

<style>
	.scatter {
		position: relative;
		width: 100%;
		height: 100%;
		overflow: hidden;
	}

	/* DEV-ONLY-REMOVE-BEFORE-PUBLISH (perf meter) */
	.perf-overlay {
		position: fixed;
		top: 4px;
		left: 4px;
		z-index: 1000;
		margin: 0;
		padding: 4px 6px;
		border-radius: 4px;
		background: rgba(0, 0, 0, 0.75);
		color: #7cfc9a;
		font:
			11px/1.3 ui-monospace,
			monospace;
		pointer-events: none;
	}

	.rotating-labels {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	/* At the dot's center (translated there in draw()), --dot-radius wide. */
	.beckon {
		position: absolute;
		top: 0;
		left: 0;
		width: 0;
		height: 0;
		pointer-events: none;
		visibility: hidden;
	}

	.beckon-ring {
		position: absolute;
		left: calc(-1 * var(--dot-radius, 8px));
		top: calc(-1 * var(--dot-radius, 8px));
		width: calc(2 * var(--dot-radius, 8px));
		height: calc(2 * var(--dot-radius, 8px));
		border: 2px solid #fff;
		border-radius: 50%;
		animation: beckon-pulse 1.8s ease-out infinite;
	}

	@keyframes beckon-pulse {
		0% {
			transform: scale(1);
			opacity: 1;
		}
		100% {
			transform: scale(3);
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.beckon-ring {
			animation: none;
			opacity: 0.6;
		}
	}

	canvas {
		display: block;
		cursor: default;
	}

	canvas.grabbable {
		cursor: grab;
	}

	canvas.clickable {
		cursor: pointer;
	}

	canvas.grabbable:active {
		cursor: grabbing;
	}

	canvas.inert {
		cursor: default;
		pointer-events: none;
	}

	/* labelChords: centered on its placed spot, scaled like the small titles */
	.label-chords {
		position: absolute;
		transform: translate(-50%, -50%);
		pointer-events: none;
		white-space: nowrap;
	}
</style>
