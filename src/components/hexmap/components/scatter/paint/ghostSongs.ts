import {
	SONG_LABEL_STYLE,
	songLabelLines,
	type SongLabelLine
} from "../../songLabelText.js";
import type { GhostFrame } from "../labelFlashes.svelte.js";
import {
	OUTLINE_COLOR,
	OUTLINED_LABEL_PADDING,
	OUTLINED_POINT_RADIUS,
	SMALL_OUTLINED_POINT_RADIUS
} from "../constants.js";
import { besideLabelWithin } from "../songPinMath.js";
import type { Point2D, Position } from "../types.js";
import type { Scene } from "./scene.js";
import { drawSongLabel, measureSongLabel } from "./songMark.js";

// A song a video plays that isn't in our data (not a top-20 hit with
// chords), so it has no place on the map: it's drawn in the sky anyway, a
// dotted ring, labeled while it's the one playing.
export type GhostSong = {
	id: string;
	title: string;
	artist: string;
	year?: number;
	current: boolean;
};

const NOT_IN_DATA_NOTE = "(Not in Billboard Top-20)";
// Keeps ghosts off the plot's edges, so their labels fit.
const GHOST_MARGIN = 0.15;
const DASH = [2, 2.5];

// A fixed spot in the plot for each ghost, from its id: the same every
// time, and spread out like the stars around it.
export const ghostPosition = (id: string): Position => {
	let hash = 2166136261;
	for (let i = 0; i < id.length; i++) {
		hash = Math.imul(hash ^ id.charCodeAt(i), 16777619);
	}
	const unit = (bits: number) => (bits >>> 0) / 2 ** 32;
	const span = 1 - 2 * GHOST_MARGIN;
	return {
		nx: GHOST_MARGIN + unit(hash) * span,
		ny: GHOST_MARGIN + unit(Math.imul(hash, 2654435761)) * span
	};
};

export const ghostLabelLines = ({ title, artist, year }: GhostSong) => [
	...songLabelLines({ title, year, artists: [artist] }),
	[{ role: "detail" as const, text: NOT_IN_DATA_NOTE }]
];

// Each ghost as a dotted ring (the one playing bigger), its label beside
// it, at the alphas labelFlashes gives them.
export const drawGhostSongs = (
	scene: Scene,
	frames: readonly GhostFrame[],
	toScreen: (position: Position) => Point2D,
	rightEdge: number
) => {
	const { context, themeColors } = scene;
	for (const { ghost, ringAlpha, labelAlpha } of frames) {
		const { x, y } = toScreen(ghostPosition(ghost.id));
		const r = ghost.current
			? OUTLINED_POINT_RADIUS
			: SMALL_OUTLINED_POINT_RADIUS;

		context.save();
		context.beginPath();
		context.arc(x, y, r, 0, Math.PI * 2);
		context.fillStyle = themeColors.labelHalo;
		context.globalAlpha = (ghost.current ? 0.6 : 0.4) * ringAlpha;
		context.fill();
		context.globalAlpha = (ghost.current ? 1 : 0.7) * ringAlpha;
		context.setLineDash(DASH);
		context.lineWidth = ghost.current ? 1.5 : 1;
		context.strokeStyle = OUTLINE_COLOR;
		context.stroke();
		context.restore();

		if (labelAlpha > 0) {
			drawLabelBeside(
				scene,
				{ x, y, r },
				ghostLabelLines(ghost),
				labelAlpha,
				rightEdge
			);
		}
	}
};

// A label just beside a dot (left of it if it would pass rightEdge).
export const drawLabelBeside = (
	{ context, themeColors }: Scene,
	{ x, y, r }: Point2D & { r: number },
	lines: readonly SongLabelLine[],
	alpha: number,
	rightEdge: number
) => {
	const labelPx = SONG_LABEL_STYLE.title.fontSizePx;
	const pose = besideLabelWithin(
		{
			x,
			y,
			r,
			labelPx,
			labelDx: 0,
			labelDy: 0,
			alpha: 1,
			labelAlpha: alpha,
			fill: ""
		},
		measureSongLabel(context, lines, labelPx),
		rightEdge - OUTLINED_LABEL_PADDING
	);
	drawSongLabel(context, pose, {
		lines,
		alpha,
		textColor: themeColors.labelText,
		haloColor: themeColors.labelHalo
	});
};
