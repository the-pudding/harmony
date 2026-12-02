import { untrack } from "svelte";
import { prefersReducedMotion } from "svelte/motion";
import { songDots, type DotAnchor } from "$runes/songDots.svelte.js";
import type { SongLabelLine } from "../songLabelText.js";
import {
	INTRODUCE_LABEL_MS,
	MAX_PIXEL_RATIO,
	OUTLINED_LABEL_PADDING,
	OUTLINED_POINT_RADIUS,
	PIN_TRAVEL_MS
} from "./constants.js";
import { markerWidths } from "./paint/markedSongs.js";
import { prepareCanvas } from "./paint/scene.js";
import {
	drawSongDot,
	drawSongLabel,
	measureSongLabel,
	type DotLook
} from "./paint/songMark.js";
import {
	anchorPose,
	besideLabelWithin,
	createPin,
	idlePlayIconAlpha,
	labelRoom,
	landed,
	poseAt,
	retarget,
	type Pin,
	type PinPose
} from "./songPinMath.js";

export type PinLook = {
	fill: string;
	lines: readonly SongLabelLine[];
	textColor: string;
	haloColor: string;
};

// A song's mark on the map: where it's drawn now (null when it isn't),
// where it's heading (null when it's leaving the map), and whether it's
// there.
export type MapMark = {
	now: PinPose | null;
	resting: PinPose | null;
	atRest: boolean;
};

// A song shown where it is on the map before it travels to its anchor: from
// startMs its plain dot grows into a labeled mark, which leaves at endMs.
export type Introduction = { dot: PinPose; startMs: number; endMs: number };

// How a mark is getting where it's going: first introduced, as a labeled mark
// held on the map until endMs; leaving the map for its anchor, drawn outside
// the anchor's box and clip until it lands; or neither.
type Trip =
	| { kind: "introduced"; pose: PinPose; endMs: number }
	| { kind: "leavingMap" }
	| { kind: "direct" };

type PinnedSong = {
	pin: Pin;
	// What it's heading to: an anchor, or (null) its place on the map.
	anchor: DotAnchor | null;
	settled: boolean;
	trip: Trip;
};

type PinFrame = {
	pose: PinPose;
	anchor: DotAnchor | null;
	look: PinLook;
	maxWidth: number;
	clip: DOMRect | null;
};

// Draws each anchored song's mark (see songDots) on the pin canvas at its
// anchor, travelling there from wherever the mark was (its place on the
// map, or another anchor) and back to the map once its anchor goes away.
// A frame loop runs only while there are anchors or marks travelling; it
// repaints only when something drawn changed.
export const createSongPins = ({
	canvas,
	mapMarkOf,
	introductionOf,
	lookOf
}: {
	readonly canvas: HTMLCanvasElement | null;
	// Null when the map doesn't draw the song.
	mapMarkOf: (songKey: string) => MapMark | null;
	// Null when the song goes straight to its anchor.
	introductionOf: (songKey: string) => Introduction | null;
	lookOf: (songKey: string) => PinLook;
}) => {
	const pinned = new Map<string, PinnedSong>();
	// Changes only when a song is pinned or let go, so the map redraws then.
	let pinnedSongKeys = $state.raw<ReadonlySet<string>>(new Set());
	let paintedSignature = "";
	// Songs already anchored when this map starts drawing get their marks
	// there at once, without travelling.
	let placeAtOnce = false;

	const travelMs = () => (prefersReducedMotion.current ? 0 : PIN_TRAVEL_MS);

	const travelDelayOf = (anchor: DotAnchor | null) =>
		prefersReducedMotion.current ? 0 : (anchor?.travelDelayMs ?? 0);

	const syncPinnedSongKeys = () => {
		if (
			pinned.size === pinnedSongKeys.size &&
			[...pinned.keys()].every((songKey) => pinnedSongKeys.has(songKey))
		) {
			return;
		}
		pinnedSongKeys = new Set(pinned.keys());
	};

	// Grows the song's plain dot into a labeled mark where it is.
	const introducePin = (
		context: CanvasRenderingContext2D,
		{ dot, endMs }: Introduction,
		anchor: DotAnchor,
		look: PinLook,
		nowMs: number
	): PinnedSong => ({
		pin: createPin(dot, nowMs, INTRODUCE_LABEL_MS),
		anchor,
		settled: false,
		trip: {
			kind: "introduced",
			pose: besideLabelWithin(
				{ ...dot, r: OUTLINED_POINT_RADIUS, labelAlpha: 1 },
				measureSongLabel(context, look.lines, dot.labelPx),
				(canvas?.clientWidth ?? Infinity) - OUTLINED_LABEL_PADDING
			),
			endMs
		}
	});

	// Sets off from the mark's place on the map, or with none, starts at target.
	const startPin = (
		from: PinPose | null,
		target: PinPose,
		anchor: DotAnchor | null,
		nowMs: number
	): PinnedSong => ({
		pin: from
			? createPin(from, nowMs, travelMs(), travelDelayOf(anchor))
			: createPin(target, nowMs, 0),
		anchor,
		settled: false,
		trip: { kind: from ? "leavingMap" : "direct" }
	});

	const frameFor = (
		context: CanvasRenderingContext2D,
		songKey: string,
		nowMs: number
	): PinFrame | null => {
		const anchor = songDots.anchors.get(songKey) ?? null;
		const look = lookOf(songKey);
		const rect = anchor?.el.getBoundingClientRect() ?? null;
		const mapMark = mapMarkOf(songKey);
		const target =
			anchor && rect
				? anchorPose(rect, anchor, {
						lineCount: look.lines.length,
						fill: look.fill,
						textWidth:
							anchor.label === "beside"
								? measureSongLabel(context, look.lines, anchor.labelPx)
								: 0
					})
				: (mapMark?.resting ?? null);
		if (!target) {
			pinned.delete(songKey);
			return null;
		}

		let song = pinned.get(songKey);
		const introduction =
			!song && anchor && !placeAtOnce ? introductionOf(songKey) : null;
		// Until then the map draws its dot.
		if (introduction && nowMs < introduction.startMs) return null;
		if (introduction && anchor) {
			song = introducePin(context, introduction, anchor, look, nowMs);
			pinned.set(songKey, song);
		} else if (!song) {
			const from = placeAtOnce ? null : (mapMark?.now ?? null);
			song = startPin(from, target, anchor, nowMs);
			pinned.set(songKey, song);
		} else if (song.anchor !== anchor) {
			song.pin = retarget(song.pin, nowMs, travelMs(), travelDelayOf(anchor));
			song.anchor = anchor;
			song.settled = false;
			if (song.trip.kind === "introduced") song.trip = { kind: "leavingMap" };
		} else if (song.trip.kind === "introduced" && nowMs >= song.trip.endMs) {
			song.pin = retarget(song.pin, nowMs, travelMs());
			song.trip = { kind: "leavingMap" };
		}

		const pose = poseAt(
			song.pin,
			nowMs,
			song.trip.kind === "introduced" ? song.trip.pose : target
		);
		song.pin.current = pose;
		if (song.trip.kind !== "introduced" && landed(song.pin, nowMs)) {
			song.trip = { kind: "direct" };
			// Back on the map, it's let go once its dot there arrives too.
			if (!anchor && mapMark?.atRest) {
				pinned.delete(songKey);
				return null;
			}
			if (!song.settled) {
				song.settled = true;
				songDots.settle(songKey);
			}
		}
		return {
			pose,
			anchor,
			look,
			// A mark leaving the map starts outside its anchor's box, so on the
			// way its label gets the room it will have there.
			maxWidth:
				!rect || song.trip.kind === "introduced"
					? Infinity
					: labelRoom(rect, song.trip.kind === "leavingMap" ? target : pose),
			clip:
				song.trip.kind === "direct"
					? (anchor?.clipEl?.getBoundingClientRect() ?? null)
					: null
		};
	};

	const signatureOf = (frames: readonly PinFrame[]): string =>
		[
			canvas?.clientWidth,
			canvas?.clientHeight,
			window.devicePixelRatio,
			...frames.map(({ pose, anchor, look, maxWidth, clip }) =>
				[
					...Object.values(pose).map((value) =>
						typeof value === "number" ? value.toFixed(2) : value
					),
					Math.round(maxWidth),
					clip && [clip.left, clip.top, clip.width, clip.height].join(),
					anchor?.playable,
					anchor?.playing,
					anchor?.playing && anchor.progress.toFixed(3),
					anchor?.hovered,
					look.fill,
					look.textColor,
					look.lines.flat().map(({ text }) => text)
				].join()
			)
		].join("|");

	const dotLookOf = ({ pose, anchor, look }: PinFrame): DotLook => {
		const playing = anchor?.playing ?? false;
		return {
			fill: pose.fill,
			alpha: 1,
			...markerWidths({
				restingRadius: pose.r,
				emphasis: playing ? 1 : 0,
				outlined: true
			}),
			icon: playing
				? {
						kind: "playing",
						emphasis: 1,
						playback: {
							progressFraction: anchor?.progress ?? 0
						}
					}
				: anchor?.playable
					? {
							kind: "play",
							alpha: anchor.hovered ? 1 : idlePlayIconAlpha(pose.r)
						}
					: { kind: "none" }
		};
	};

	const clipped = (
		context: CanvasRenderingContext2D,
		clip: DOMRect | null,
		draw: () => void
	) => {
		context.save();
		if (clip) {
			context.beginPath();
			context.rect(clip.left, clip.top, clip.width, clip.height);
			context.clip();
		}
		draw();
		context.restore();
	};

	const paint = (frames: readonly PinFrame[]) => {
		if (!canvas) return;
		const context = prepareCanvas(
			canvas,
			canvas.clientWidth,
			canvas.clientHeight,
			Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1)
		);
		if (!context) return;
		for (const frame of frames) {
			clipped(context, frame.clip, () =>
				drawSongDot(context, frame.pose, dotLookOf(frame))
			);
		}
		for (const { pose, look, maxWidth, clip } of frames) {
			if (pose.labelAlpha <= 0 || look.lines.length === 0) continue;
			clipped(context, clip, () =>
				drawSongLabel(context, pose, {
					lines: look.lines,
					alpha: pose.labelAlpha,
					textColor: look.textColor,
					haloColor: look.haloColor,
					maxWidth
				})
			);
		}
	};

	const tick = (nowMs: number) => {
		const context = canvas?.getContext("2d");
		if (!context) return;
		const songKeys = new Set([...songDots.anchors.keys(), ...pinned.keys()]);
		const frames = [...songKeys].flatMap(
			(songKey) => frameFor(context, songKey, nowMs) ?? []
		);
		placeAtOnce = false;
		syncPinnedSongKeys();
		const signature = signatureOf(frames);
		if (signature === paintedSignature) return;
		paintedSignature = signature;
		paint(frames);
	};

	$effect(() => {
		if (!canvas) return;
		placeAtOnce = untrack(() => songDots.anchors.size > 0);
		return songDots.connectPainter();
	});

	$effect(() => {
		if (!canvas) return;
		if (songDots.anchors.size === 0 && pinnedSongKeys.size === 0) {
			if (paintedSignature !== "") paint([]);
			paintedSignature = "";
			return;
		}
		// Labels may be painted before their web fonts arrive.
		const repaint = () => (paintedSignature = "");
		document.fonts.addEventListener("loadingdone", repaint);
		let frame = requestAnimationFrame(function loop(nowMs) {
			tick(nowMs);
			frame = requestAnimationFrame(loop);
		});
		return () => {
			cancelAnimationFrame(frame);
			document.fonts.removeEventListener("loadingdone", repaint);
		};
	});

	return {
		// Songs whose mark is drawn here, so the map leaves them out.
		get pinnedSongKeys(): ReadonlySet<string> {
			return pinnedSongKeys;
		}
	};
};
