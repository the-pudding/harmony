// The "night sky": one still star per song, scattered at random across (and
// a little past) the screen, in no order, some fainter than others. The songs
// the story names (SKY_PINNED_SONGS) are kept clear of the text column, where
// the story text, videos and title card sit, so they're never behind them.
import { SKY_OPENING_SONG, SKY_PINNED_SONGS } from "$data/skySongs.js";
import {
	STAR_ALPHA,
	STAR_FILL_RGB
} from "$components/hexmap/components/scatter/constants.js";
import { hashUnit } from "./seededRandom.js";
import {
	PHONE_MAX_FRAME_WIDTH,
	PHONE_STAR_RADIUS,
	STAR_RADIUS
} from "./timeline.js";
import type { Layout, LayoutFrame } from "./types.js";

export type SkyParams = {
	// Songs gathered in a clump below the text, the other stars making room.
	gather?: readonly string[];
	// Where the story text ends, px down from the frame's top: a clump it
	// would cover moves down below it, no lower than near the bottom edge.
	textBottom?: number;
};

// Stars run this far past the frame on every side, so zooming out from the
// opening song never shows where they end.
const SKY_BLEED = 0.15;
// The opening song, which slide 1 zooms in on: centered across, so the sky
// reaches as far either way, and low, below the text, videos and title card
// (on a phone, in the bottom band, above the corner's controls).
const OPENING_SPOT: [number, number] = [0.5, 0.17];
// A few brightness levels (few, so dots still batch), faint to full.
const STAR_FILLS = [0.4, 0.6, 0.8, 1].map(
	(level) =>
		`rgba(${STAR_FILL_RGB[0]},${STAR_FILL_RGB[1]},${STAR_FILL_RGB[2]},${STAR_ALPHA * level})`
);

// The story's text column (--col-width in app.css), plus a gap to keep
// named songs' dots clear of it, in px.
const TEXT_COLUMN_WIDTH = 550;
const COLUMN_GAP = 40;
// The narrowest side band named songs go in; narrower frames (phones) put
// them along the bottom instead.
const MIN_SIDE_BAND = 60;
// Kept off the frame's very edge, 0–1.
const EDGE = 0.03;
// A phone's band of named songs, 0–1 up the frame: the sky under the text
// and its video (at most 30svh, just under the text), down to near the
// bottom edge; spots under the corner's controls are drawn again.
const PHONE_BAND = { y0: 0.04, y1: 0.38 };
// The opening song's height on a phone, 0–1 (y up): just above the corner's
// controls, below the slide 1 note under the right tab (IntroHints.svelte).
const PHONE_OPENING_HEIGHT = 0.045;

// The page's fixed controls over the sky, in px from the frame's edges, kept
// clear of named songs' dots and labels (which run right of their dots):
// the previous/next tabs (Tap.svelte: 40px wide, 56px tall, centered on the
// height) and, bottom right, the mute toggle with the sound note above it
// (IntroHints.svelte).
const TAB_CLEARANCE = { left: 64, right: 200, halfHeight: 60 };
const CORNER_CLEARANCE = { width: 240, height: 108 };
// Tries at a spot clear of them before keeping the last.
const SPOT_TRIES = 16;

// The clump of gathered songs: centered across, low (y up), below the
// story text, its dots this far apart (px) in a sunflower spiral.
const GATHER_CENTER: [number, number] = [0.5, 0.22];
const GATHER_SPACING = 16;
const GATHER_SCALE = GATHER_SPACING / Math.sqrt(Math.PI);
// Kept this far (px) under the text when it has to move down, and at least
// this far off the bottom edge (centered, it's clear of the corner's mute
// toggle; the sound note over that may cover it).
const GATHER_TEXT_GAP = 12;
const GATHER_BOTTOM_GAP = 16;
// Other stars are squeezed out of a disk this much wider than the clump
// into a band this wide around it, the nearest moved most.
const GATHER_CLEARANCE = 14;
const GATHER_FALLOFF = 70;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
// Going to (or from) the clump, over about two seconds: the others make
// room at once, and the gathered songs set off slightly staggered, in order,
// each moving over this share of it.
export const GATHER_TWEEN_MS = 2000;
const GATHER_STAGGER_WINDOW = 0.6;

// The clump's center, 0–1 (y up): GATHER_CENTER, unless the text reaches
// down over it (on a phone, its long text often does); then just under the
// text, but kept off the bottom edge.
export const gatherCenter = (
	count: number,
	frame: LayoutFrame,
	textBottom?: number
): [number, number] => {
	if (textBottom === undefined) return GATHER_CENTER;
	const height = Math.max(frame.height, 1);
	const radius = GATHER_SCALE * Math.sqrt(count);
	const belowText = height - textBottom - GATHER_TEXT_GAP - radius;
	const aboveEdge = GATHER_BOTTOM_GAP + radius;
	const y = Math.max(
		aboveEdge,
		Math.min(GATHER_CENTER[1] * height, belowText)
	);
	return [GATHER_CENTER[0], y / height];
};

// The clump's spots, 0–1 across the frame (y up), in the order given, and
// the radius (px) around its center it clears.
export const gatherSpots = (
	count: number,
	frame: LayoutFrame,
	center: [number, number] = GATHER_CENTER
): { spots: [number, number][]; clearRadius: number } => {
	// Vogel's spiral: neighbors about GATHER_SPACING apart.
	const spots = Array.from({ length: count }, (_, i): [number, number] => {
		const radius = GATHER_SCALE * Math.sqrt(i + 0.5);
		const angle = i * GOLDEN_ANGLE;
		return [
			center[0] + (radius * Math.cos(angle)) / Math.max(frame.width, 1),
			center[1] + (radius * Math.sin(angle)) / Math.max(frame.height, 1)
		];
	});
	return {
		spots,
		clearRadius: GATHER_SCALE * Math.sqrt(count) + GATHER_CLEARANCE
	};
};

// Moves a star out of the clump's disk (radius clearRadius, px): one inside
// it, or in the band past it, is squeezed into that band, keeping its
// direction, so the sky stays continuous outside.
export const makeRoom = (
	[x, y]: [number, number],
	clearRadius: number,
	frame: LayoutFrame,
	center: [number, number] = GATHER_CENTER
): [number, number] => {
	const dx = (x - center[0]) * frame.width;
	const dy = (y - center[1]) * frame.height;
	const distance = Math.hypot(dx, dy);
	const reach = clearRadius + GATHER_FALLOFF;
	if (distance >= reach) return [x, y];
	// A star dead center has no direction; send it straight up.
	const [ux, uy] = distance > 0 ? [dx / distance, dy / distance] : [0, 1];
	const moved = clearRadius + (distance * GATHER_FALLOFF) / reach;
	return [
		center[0] + (ux * moved) / Math.max(frame.width, 1),
		center[1] + (uy * moved) / Math.max(frame.height, 1)
	];
};

type Band = { x0: number; x1: number; y0: number; y1: number };

// Where named songs go, 0–1 across the frame, y up: down both sides of the
// text column, or, without room there, across the lower sky below it.
const namedSongBands = (frame: LayoutFrame): Band[] => {
	const width = Math.max(frame.width, 1);
	const columnEdge = 0.5 + (TEXT_COLUMN_WIDTH / 2 + COLUMN_GAP) / width;
	const sideWidth = (1 - EDGE - columnEdge) * width;
	if (sideWidth >= MIN_SIDE_BAND) {
		return [
			{ x0: EDGE, x1: 1 - columnEdge, y0: 0.06, y1: 0.94 },
			{ x0: columnEdge, x1: 1 - EDGE, y0: 0.06, y1: 0.94 }
		];
	}
	return [{ x0: 0.08, x1: 0.92, ...PHONE_BAND }];
};

// Whether a spot (0–1, y up) is under the tabs or the corner's controls.
const underControls = ([x, y]: [number, number], frame: LayoutFrame) => {
	const px = x * frame.width;
	const fromBottom = y * frame.height;
	const fromMiddle = Math.abs(fromBottom - frame.height / 2);
	const byTabs =
		fromMiddle < TAB_CLEARANCE.halfHeight &&
		(px < TAB_CLEARANCE.left || px > frame.width - TAB_CLEARANCE.right);
	const byCorner =
		px > frame.width - CORNER_CLEARANCE.width &&
		fromBottom < CORNER_CLEARANCE.height;
	return byTabs || byCorner;
};

const spotIn = (
	bands: Band[],
	songKey: string,
	frame: LayoutFrame
): [number, number] => {
	let spot = bandSpot(bands, songKey, 0);
	for (let attempt = 1; attempt < SPOT_TRIES; attempt++) {
		if (!underControls(spot, frame)) break;
		spot = bandSpot(bands, songKey, attempt);
	}
	return spot;
};

// A song's spot in the bands, 0–1, y up; a later attempt draws another
// (the first is the same as ever, so songs clear of everything don't move).
const bandSpot = (
	bands: Band[],
	songKey: string,
	attempt: number
): [number, number] => {
	const salt = attempt === 0 ? "" : `-${attempt}`;
	const areas = bands.map(({ x0, x1, y0, y1 }) => (x1 - x0) * (y1 - y0));
	const total = areas.reduce((sum, area) => sum + area, 0);
	let pick = hashUnit(songKey, `sky-band${salt}`) * total;
	let band = bands[bands.length - 1];
	for (let index = 0; index < bands.length; index++) {
		if (pick < areas[index]) {
			band = bands[index];
			break;
		}
		pick -= areas[index];
	}
	return [
		band.x0 + hashUnit(songKey, `sky-named-x${salt}`) * (band.x1 - band.x0),
		band.y0 + hashUnit(songKey, `sky-named-y${salt}`) * (band.y1 - band.y0)
	];
};

export const skyLayout: Layout<SkyParams> = {
	name: "sky",
	framed: true,
	compute: ({ songs, frame }, { gather = [], textBottom }) => {
		const bands = namedSongBands(frame);
		const gathered = gather.filter((songKey) => songs.indexOf.has(songKey));
		const center = gatherCenter(gathered.length, frame, textBottom);
		const clump = gatherSpots(gathered.length, frame, center);
		const gatherIndex = new Map(gathered.map((songKey, i) => [songKey, i]));
		// The others first (0), then the gathered songs in order.
		const stagger =
			gathered.length > 0 ? new Float32Array(songs.count) : undefined;
		const x = new Float32Array(songs.count);
		const y = new Float32Array(songs.count);
		const fill: (string | null)[] = new Array(songs.count).fill(null);
		for (let index = 0; index < songs.count; index++) {
			const songKey = songs.keys[index];
			if (songKey === SKY_OPENING_SONG) {
				[x[index], y[index]] =
					bands.length > 1
						? OPENING_SPOT
						: [
							0.5,
							CORNER_CLEARANCE.height / Math.max(frame.height, 1) +
								PHONE_OPENING_HEIGHT
						];
				continue;
			}
			if (SKY_PINNED_SONGS.has(songKey)) {
				[x[index], y[index]] = spotIn(bands, songKey, frame);
				continue;
			}
			const span = 1 + SKY_BLEED * 2;
			x[index] = hashUnit(songKey, "sky-x") * span - SKY_BLEED;
			y[index] = hashUnit(songKey, "sky-y") * span - SKY_BLEED;
			fill[index] =
				STAR_FILLS[
					Math.floor(hashUnit(songKey, "sky-glow") * STAR_FILLS.length)
				];
		}
		if (gathered.length > 0) {
			for (let index = 0; index < songs.count; index++) {
				const spot = gatherIndex.get(songs.keys[index]);
				if (spot === undefined) {
					[x[index], y[index]] = makeRoom(
						[x[index], y[index]],
						clump.clearRadius,
						frame,
						center
					);
					continue;
				}
				[x[index], y[index]] = clump.spots[spot];
				stagger![index] = (spot + 1) / gathered.length;
			}
		}
		return {
			name: "sky",
			x,
			y,
			framed: true,
			aggregate: "none",
			color: "star",
			fill,
			pointRadius:
				frame.width < PHONE_MAX_FRAME_WIDTH ? PHONE_STAR_RADIUS : STAR_RADIUS,
			guides: [],
			...(stagger && { stagger, staggerWindow: GATHER_STAGGER_WINDOW }),
			tween: { key: gathered.join(","), durationMs: GATHER_TWEEN_MS }
		};
	}
};
