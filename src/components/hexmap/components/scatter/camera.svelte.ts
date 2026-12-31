import { untrack } from "svelte";
import { select, zoom, type ZoomTransform } from "d3";
import { prefersReducedMotion } from "svelte/motion";
import type { DensityCluster } from "../../embedding/clustering/densityClusters.js";
import { findNamedCluster } from "./clusterNames.js";
import {
	FLY_TO_TRANSITION_MS,
	FLY_TO_ZOOM_OUT_FACTOR,
	FOCUS_TRANSITION_MS,
	HEX_FOCUS_SCALE,
	HEX_ZOOM,
	HOME_REFIT_TRANSITION_MS,
	MAX_ZOOM,
	MIN_ZOOM,
	SCRIPTED_FOCUS_TRANSITION_MS,
	ZOOM_OUT_TRANSITION_MS,
	ZOOM_SONG_HEX_FACTOR
} from "./constants.js";
import type { FocusFrame, Point2D, ViewSize } from "./types.js";
import * as view from "./viewport.js";

// How long a scripted move to the full map takes: a slow zoom out from a
// cluster or song (which rest at dot zoom), or a quick refit from one
// zoomed-out view to another, however different their sizes.
export const homeMoveMs = (fromScale: number): number =>
	fromScale >= HEX_ZOOM.dotsAtZoom
		? ZOOM_OUT_TRANSITION_MS
		: HOME_REFIT_TRANSITION_MS;

export type CameraInput = {
	readonly canvas: HTMLCanvasElement | null;
	readonly movable: boolean;
	readonly width: number;
	readonly height: number;
	readonly viewSize: ViewSize;
	readonly transform: ZoomTransform;
	// The resting, zoomed-out view (see mapFitTransform).
	readonly homeTransform: ZoomTransform;
	readonly hexMode: boolean;
	readonly focusFrame: FocusFrame | null;
	readonly focusScale: number;
	readonly focusSongKey: string | null | undefined;
	readonly focusClusterName: string | null | undefined;
	// Scripted focus moves jump instead of animating.
	readonly instantCamera: boolean;
	readonly selectedClusterName: string | null;
	readonly zoomSongKey: string | null;
	readonly zoomSongKeys: ReadonlySet<string> | null;
	readonly selectedSongKey: string | null;
	readonly clusters: readonly DensityCluster[];
	readonly clusterNames: ReadonlyMap<string, string>;
	// A drawn song's base (unzoomed) pixel, or null.
	basePixelOf: (songKey: string) => Point2D | null;
	// Any song's base pixel, drawn or filtered out, or null.
	anyBasePixelOf: (songKey: string) => Point2D | null;
	// Called on every view change; byUser for drags, wheels and pinches.
	onZoom: (transform: ZoomTransform, byUser: boolean) => void;
	onGestureStart: () => void;
	onGestureEnd: () => void;
	// True from a scripted move's start until it ends.
	onScriptedMoveChange: (moving: boolean) => void;
};

// Pan and zoom: d3's zoom behavior on the canvas (user gestures, only when
// movable), plus every scripted camera move driven by props.
export const createCamera = (input: CameraInput) => {
	let zoomBehavior: ReturnType<typeof zoom<HTMLCanvasElement, unknown>> | null =
		null;

	// The resting view goes exactly where it was put, as when it's jumped to:
	// a "low" one sits past the pan limit, and would otherwise rest elsewhere
	// after a move than on a fresh load.
	const constrain = (t: ZoomTransform) =>
		t === input.homeTransform ? t : view.constrainTransform(input.viewSize, t);

	const isThere = (target: ZoomTransform): boolean => {
		const { k, x, y } = untrack(() => input.transform);
		return (
			Math.abs(target.k / k - 1) < 1e-3 &&
			Math.abs(target.x - x) < 0.5 &&
			Math.abs(target.y - y) < 0.5
		);
	};

	// Under prefers-reduced-motion every move jumps, and so does one to where
	// the view already is, or it would count as moving for its whole
	// duration. Returns whether it animates.
	const animateTo = (
		canvas: HTMLCanvasElement,
		target: ZoomTransform,
		durationMs: number
	): boolean => {
		if (!zoomBehavior) return false;
		if (untrack(() => prefersReducedMotion.current) || isThere(target)) {
			jumpTo(canvas, target);
			return false;
		}
		select(canvas)
			.transition()
			.duration(durationMs)
			.call(zoomBehavior.transform, target);
		return true;
	};

	// Moves the view instantly. d3 runs the zoom handlers synchronously here,
	// and they read hover state, so it's untracked: otherwise the calling
	// effect would re-run (and zoom back) whenever a song is hovered.
	// Stops any move still animating first, or it would carry on past the jump.
	const jumpTo = (canvas: HTMLCanvasElement, target: ZoomTransform) => {
		untrack(() => {
			if (!zoomBehavior) return;
			select(canvas).interrupt().call(zoomBehavior.transform, target);
		});
	};

	// Fits the biggest cluster with this name (case-insensitive) to the
	// view, or null if there's none or none of its songs are drawn.
	const clusterTarget = (clusterName: string): ZoomTransform | null => {
		const cluster = findNamedCluster(
			input.clusters,
			input.clusterNames,
			clusterName
		);
		if (!cluster) return null;
		return view.clusterFocusTransform(
			input.viewSize,
			cluster.songKeys.flatMap((songKey) => {
				const base = input.basePixelOf(songKey);
				return base ? [base] : [];
			}),
			{ hexMode: input.hexMode, focusFrame: input.focusFrame }
		);
	};

	// The resting view can zoom out past MIN_ZOOM (a "whole" map that has to
	// fit under tall text), and so can a fit group (zoomSongKeys), so
	// gestures may go as far out as they do.
	let groupFitScale = $state<number | null>(null);
	const scaleExtent = (): [number, number] => [
		Math.min(MIN_ZOOM, input.homeTransform.k, groupFitScale ?? Infinity),
		MAX_ZOOM
	];
	$effect(() => {
		void input.canvas;
		void input.movable;
		// read first: behind ?. it would go unread (and untracked) while
		// there's no behavior yet, and never re-run for a new fit
		const extent = scaleExtent();
		zoomBehavior?.scaleExtent(extent);
	});

	const isScripted = () =>
		input.focusClusterName !== undefined || input.focusSongKey !== undefined;

	// The zoom behavior itself, rebuilt when the canvas or movable changes.
	$effect(() => {
		const canvas = input.canvas;
		if (!canvas) return;
		const canMove = input.movable;
		zoomBehavior = zoom<HTMLCanvasElement, unknown>()
			// as wide as the effect above sets it: a rebuild after that runs
			// would otherwise stop gestures at MIN_ZOOM
			.scaleExtent(untrack(scaleExtent))
			.constrain(constrain)
			// d3's default filter (no ctrl-drag, primary button only), and
			// nothing at all unless movable. Scripted zooms bypass the filter.
			.filter((event) => {
				if (!canMove) return false;
				if (event.ctrlKey && event.type !== "wheel") return false;
				return !event.button;
			})
			.on("start", (event) => {
				input.onGestureStart();
				if (!event.sourceEvent) input.onScriptedMoveChange(true);
			})
			.on("end", () => {
				input.onGestureEnd();
				input.onScriptedMoveChange(false);
			})
			// Scripted zooms have no sourceEvent.
			.on("zoom", (event) =>
				input.onZoom(event.transform, !!event.sourceEvent)
			);
		select(canvas).call(zoomBehavior);
		return () => {
			select(canvas).on(".zoom", null);
			zoomBehavior = null;
		};
	});

	// Scripted zoom (e.g. /story's beats): fully inert when both focusSongKey
	// and focusClusterName are undefined (their prop defaults), so ordinary
	// interactive pages never trigger this. focusClusterName takes priority
	// when both are set. For either: a string animates the view to center on
	// it (fitting the whole cluster, for focusClusterName), null animates
	// back out to the full view. A focus set from the start jumps straight
	// there; once the map has been shown, focus changes animate, unless
	// instantCamera is on: then every move jumps, re-targets too (e.g. the
	// frame settling as the slide's text and panel take their room).
	let hasFocused = false;
	$effect(() => {
		const canvas = input.canvas;
		if (!canvas || !zoomBehavior || input.width === 0 || input.height === 0) {
			return;
		}
		const { focusClusterName, focusSongKey } = input;
		if (focusClusterName === undefined && focusSongKey === undefined) {
			hasFocused = true;
			return;
		}

		const target = ((): ZoomTransform | null => {
			if (focusClusterName !== undefined) {
				if (focusClusterName === null) return input.homeTransform;
				return clusterTarget(focusClusterName);
			}
			if (focusSongKey === null) return input.homeTransform;
			if (focusSongKey === undefined) return null;
			const base = input.anyBasePixelOf(focusSongKey);
			if (!base) return null;
			return view.transformCenteredOn(input.viewSize, base, input.focusScale);
		})();
		if (!target) return;

		const focus =
			focusClusterName !== undefined
				? focusClusterName
				: (focusSongKey ?? null);
		if (!hasFocused || untrack(() => input.instantCamera)) {
			hasFocused = true;
			const constrained = constrain(target);
			const transform = untrack(() => input.transform);
			if (
				constrained.k !== transform.k ||
				constrained.x !== transform.x ||
				constrained.y !== transform.y
			) {
				jumpTo(canvas, constrained);
			}
			return;
		}
		const constrained = constrain(target);
		const animates = animateTo(
			canvas,
			constrained,
			focus === null
				? homeMoveMs(untrack(() => input.transform).k)
				: SCRIPTED_FOCUS_TRANSITION_MS
		);
		if (animates) input.onScriptedMoveChange(true);
	});

	// Fits selectedClusterName, again whenever the frame or size changes
	// (e.g. a panel opening below the map shrinks the frame). A zoomSongKey
	// takes priority (see below).
	$effect(() => {
		const clusterName = input.selectedClusterName;
		const canvas = input.canvas;
		void input.focusFrame;
		if (input.zoomSongKey) return;
		if (!clusterName || !canvas || !zoomBehavior) return;
		if (input.width === 0 || input.height === 0) return;
		untrack(() => {
			const target = clusterTarget(clusterName);
			if (target) animateTo(canvas, constrain(target), FOCUS_TRANSITION_MS);
		});
	});

	// Fits zoomSongKeys, again whenever the frame or size changes, unless a
	// picked cluster or song takes the view. Let go of (with nothing else
	// taking the view), it goes back to the home view, since the fit may
	// have gone out past where gestures reach.
	let groupFitted = false;
	$effect(() => {
		const songKeys = input.zoomSongKeys;
		const canvas = input.canvas;
		void input.focusFrame;
		if (input.zoomSongKey || input.selectedClusterName) {
			groupFitted = false;
			return;
		}
		if (!canvas || !zoomBehavior) return;
		if (input.width === 0 || input.height === 0) return;
		if (!songKeys || songKeys.size === 0) {
			if (!groupFitted) return;
			groupFitted = false;
			groupFitScale = null;
			untrack(() => {
				const home = constrain(input.homeTransform);
				animateTo(canvas, home, homeMoveMs(input.transform.k));
			});
			return;
		}
		groupFitted = true;
		untrack(() => {
			const target = view.clusterFocusTransform(
				input.viewSize,
				[...songKeys].flatMap((songKey) => {
					const base = input.basePixelOf(songKey);
					return base ? [base] : [];
				}),
				{
					hexMode: input.hexMode,
					focusFrame: input.focusFrame,
					fitInFrame: true
				}
			);
			if (!target) return;
			groupFitScale = target.k;
			animateTo(canvas, constrain(target), FOCUS_TRANSITION_MS);
		});
	});

	// Centers zoomSongKey, in focusFrame when there is one, again whenever
	// the frame or size changes.
	$effect(() => {
		const songKey = input.zoomSongKey;
		const canvas = input.canvas;
		const frame = input.focusFrame;
		if (!songKey || !canvas || !zoomBehavior) return;
		if (input.width === 0 || input.height === 0) return;
		untrack(() => {
			const base = input.basePixelOf(songKey);
			if (!base) return;
			const scale = input.hexMode
				? Math.min(HEX_FOCUS_SCALE * ZOOM_SONG_HEX_FACTOR, MAX_ZOOM)
				: input.focusScale;
			const target =
				frame && frame.height > 0
					? view.transformCenteredInFrame(input.width, frame, base, scale)
					: view.transformCenteredOn(input.viewSize, base, scale);
			animateTo(canvas, constrain(target), FOCUS_TRANSITION_MS);
		});
	});

	// Without a scripted focus, moves to the resting view when it changes:
	// a jump the first time, then animated. (With one, the effect above
	// re-targets instead.)
	let hasPlacedHome = false;
	$effect(() => {
		const target = input.homeTransform;
		const canvas = input.canvas;
		if (!canvas || !zoomBehavior) return;
		if (untrack(isScripted)) return;
		if (!hasPlacedHome) {
			hasPlacedHome = true;
			jumpTo(canvas, target);
			return;
		}
		const animates = animateTo(canvas, target, FOCUS_TRANSITION_MS);
		if (animates) input.onScriptedMoveChange(true);
	});

	// When a song is selected off screen, flies to it, zooming out a bit.
	$effect(() => {
		const songKey = input.selectedSongKey;
		if (songKey === null || isScripted()) return;
		untrack(() => {
			const canvas = input.canvas;
			const base = input.basePixelOf(songKey);
			const { width, height } = input;
			if (!canvas || !zoomBehavior || !base || width === 0 || height === 0) {
				return;
			}
			const { transform } = input;
			const screen = {
				x: transform.applyX(base.x),
				y: transform.applyY(base.y)
			};
			if (view.isOnScreen(input.viewSize, screen)) return;
			const scale = Math.max(MIN_ZOOM, transform.k * FLY_TO_ZOOM_OUT_FACTOR);
			animateTo(
				canvas,
				constrain(view.transformCenteredOn(input.viewSize, base, scale)),
				FLY_TO_TRANSITION_MS
			);
		});
	});

	return {
		// The zoom a fit group (zoomSongKeys) was fitted at, while fitted.
		get groupFitScale() {
			return groupFitScale;
		},
		// Zooms to scale around a screen point, e.g. a clicked hex.
		scaleAround: (anchor: Point2D, scale: number, durationMs: number) => {
			const canvas = input.canvas;
			if (!canvas || !zoomBehavior) return;
			select(canvas)
				.transition()
				.duration(durationMs)
				.call(zoomBehavior.scaleTo, scale, [anchor.x, anchor.y]);
		}
	};
};
