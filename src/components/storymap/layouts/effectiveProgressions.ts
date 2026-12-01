// Section 3's charts, drawn with the songs themselves: each song is a dot in
// a 100% stacked bar of its effective-progression band (≈1 at the bottom, 6+
// on top), oldest songs on the left. "effectiveProgressions" is one bar of
// every song; "effectiveProgressionsByDecade" splits it into a bar per
// decade, so going from one to the other the bar comes apart by decade.
// Songs with no effective count aren't placed.
import {
	HOMOGENEITY_BANDS,
	homogeneityBandFor
} from "$routes/demo/shared/progressionHomogeneity.js";
import { GUIDE_BOTTOM_RIGHT_CLEARANCE } from "$components/hexmap/components/scatter/constants.js";
import type { SongTable } from "../songTable.js";
import { hashUnit } from "./seededRandom.js";
import { yearStagger } from "./stagger.js";
import { PHONE_MAX_FRAME_WIDTH, type TimelineParams } from "./timeline.js";
import type { Guide, Layout, LayoutFrame, LayoutResult } from "./types.js";

export type EffectiveProgressionsParams = TimelineParams;

// The band every chart draws attention to: songs that are about one loop.
const LOOP_BAND = HOMOGENEITY_BANDS[0];

// Room in px, inside the frame, for the band labels on the left and the
// labels under the bars; the right side stays clear of the mute button.
const GUTTER_PX = { phone: 80, wide: 96 };
const RIGHT_PX = GUIDE_BOTTOM_RIGHT_CLEARANCE;
const SINGLE_BAR_FOOTER_PX = 20;
const DECADE_FOOTER_PX = 24;
// Between stacked bands; above ≈1 it's also wide enough to still show
// between its box's thick border and the band above.
const BAND_GAP_PX = 10;
// How far each decade's ≈1 box sits outside its songs.
const BOX_OUTSET_PX = 1.5;
const DECADE_GAP_PX = { phone: 4, wide: 14 };
// Bars, and bands within them, differ in how many songs they hold, so each
// band's dots are sized to its own grid: neighbors overlap by the same
// amount everywhere, this share of the tightest grid's spacing.
const OVERLAP_PER_SPACING = 0.12;
const MIN_RADIUS = 1;
// So a chart of few songs doesn't draw them as blobs.
const MAX_RADIUS = 8;
const LABEL_GAP_PX = 8;
const LINE_HEIGHT_PX = { regular: 14, medium: 16, large: 20 };

type Rect = { x: number; y: number; width: number; height: number };

type Bar = {
	// Song indexes, oldest first.
	songs: readonly number[];
	rect: Rect;
	label?: string;
};

type PackedBar = {
	// One per band, bottom to top; empty bands have no height.
	segments: {
		band: (typeof HOMOGENEITY_BANDS)[number];
		share: number;
		rect: Rect;
	}[];
	// The smallest distance between neighboring dots, in px.
	spacing: number;
};

const phoneSized = (frame: LayoutFrame) => frame.width < PHONE_MAX_FRAME_WIDTH;

const bandIndexOf = (songs: SongTable): Int8Array => {
	const bandIndex = new Int8Array(songs.count).fill(-1);
	for (let index = 0; index < songs.count; index++) {
		const homogeneity = songs.homogeneity[index];
		if (!homogeneity) continue;
		const band = homogeneityBandFor(homogeneity.effectiveProgressionCount);
		bandIndex[index] = HOMOGENEITY_BANDS.indexOf(band);
	}
	return bandIndex;
};

// Placed songs, oldest first; songs from the same year in a seeded order.
const chronological = (songs: SongTable, bandIndex: Int8Array): number[] => {
	const placed: number[] = [];
	const tieBreak = new Float64Array(songs.count);
	for (let index = 0; index < songs.count; index++) {
		if (bandIndex[index] < 0) continue;
		placed.push(index);
		tieBreak[index] = hashUnit(songs.keys[index], "x");
	}
	return placed.sort(
		(a, b) => songs.year[a] - songs.year[b] || tieBreak[a] - tieBreak[b]
	);
};

// Stacks a bar's bands in its rect (px, y up) and fills each band's
// rectangle with its songs in a grid, column by column, so earlier songs sit
// left of later ones. Writes px positions into x and y, and each song's
// grid spacing (its cell's narrower side) into cell.
const packBar = (
	{ songs, rect }: Bar,
	bandIndex: Int8Array,
	x: Float32Array,
	y: Float32Array,
	cell: Float32Array
): PackedBar => {
	const byBand = HOMOGENEITY_BANDS.map(() => [] as number[]);
	for (const index of songs) byBand[bandIndex[index]].push(index);
	const stackHeight =
		rect.height -
		byBand
			.slice(0, -1)
			.reduce(
				(total, members) => total + (members.length > 0 ? BAND_GAP_PX : 0),
				0
			);
	const spacing = Math.sqrt(
		(rect.width * stackHeight) / Math.max(1, songs.length)
	);
	// The tightest grid cell actually used, which rounding to whole rows and
	// columns can make a little smaller than the nominal spacing.
	let tightest = spacing;
	let bottom = rect.y;
	const segments = byBand.map((members, band) => {
		const share = songs.length === 0 ? 0 : members.length / songs.length;
		const segment = {
			x: rect.x,
			y: bottom,
			width: rect.width,
			height: stackHeight * share
		};
		if (members.length > 0) {
			bottom += segment.height + BAND_GAP_PX;
			const rows = Math.max(1, Math.round(segment.height / spacing));
			const columns = Math.ceil(members.length / rows);
			const cellWidth = segment.width / columns;
			const cellHeight = segment.height / rows;
			tightest = Math.min(tightest, cellWidth, cellHeight);
			members.forEach((index, order) => {
				cell[index] = Math.min(cellWidth, cellHeight);
				x[index] = segment.x + (Math.floor(order / rows) + 0.5) * cellWidth;
				y[index] = segment.y + ((order % rows) + 0.5) * cellHeight;
			});
		}
		return { band: HOMOGENEITY_BANDS[band], share, rect: segment };
	});
	return { segments, spacing: tightest };
};

const percent = (share: number) => `${Math.round(share * 100)}%`;

type GutterLine = {
	id?: string;
	text: string;
	color?: string;
	weight?: "regular" | "bold";
	size?: "regular" | "medium" | "large";
	// Takes its room in the stack but isn't drawn.
	hidden?: boolean;
};

// Lines in the gutter beside a rect, centered on its middle.
const gutterLabel = (
	frame: LayoutFrame,
	rect: Rect,
	lines: readonly GutterLine[]
): Guide[] => {
	const heights = lines.map(({ size }) => LINE_HEIGHT_PX[size ?? "regular"]);
	let top =
		rect.y +
		rect.height / 2 +
		heights.reduce((total, height) => total + height, 0) / 2;
	return lines.flatMap(({ hidden, ...line }, index) => {
		const center = top - heights[index] / 2;
		top -= heights[index];
		if (hidden) return [];
		return {
			kind: "label" as const,
			...line,
			x: (rect.x - LABEL_GAP_PX) / frame.width,
			y: center / frame.height,
			align: "right" as const
		};
	});
};

// A band's name in the gutter. Readers start at the top, so the top band's
// also says what the names count, and its share what it's of. Hidden shares
// still take their room, so the names sit where they did when shown.
const bandLabel = (
	frame: LayoutFrame,
	{ band, share, rect }: PackedBar["segments"][number],
	{ explained, shareHidden }: { explained: boolean; shareHidden: boolean }
): Guide[] =>
	gutterLabel(frame, rect, [
		{
			id: `${band.id}:name`,
			text: band.shortLabel,
			color: band.color,
			weight: "bold",
			size: "large"
		},
		...(explained
			? [
					{ id: `${band.id}:effective`, text: "effective", color: band.color },
					{
						id: `${band.id}:progressions`,
						text: "progressions",
						color: band.color
					}
				]
			: []),
		{ text: percent(share), size: "medium", hidden: shareHidden },
		...(explained ? [{ text: "of all songs", hidden: shareHidden }] : [])
	]);

// Labels for a bar's non-empty bands, the top one explained.
const bandLabels = (
	frame: LayoutFrame,
	{ segments }: PackedBar,
	shareHidden: boolean
): Guide[] => {
	const shown = segments.filter(({ share }) => share > 0);
	return shown.flatMap((segment, index) =>
		bandLabel(frame, segment, {
			explained: index === shown.length - 1,
			shareHidden
		})
	);
};

// Lays out the bars, converts px to 0–1 across the frame and leaves songs
// that aren't in any bar unplaced.
const chartLayout = (
	name: string,
	songs: SongTable,
	frame: LayoutFrame,
	bars: (placed: readonly number[]) => Bar[],
	guidesFor: (packed: PackedBar[], bars: Bar[]) => Guide[]
): LayoutResult => {
	const bandIndex = bandIndexOf(songs);
	const x = new Float32Array(songs.count).fill(NaN);
	const y = new Float32Array(songs.count).fill(NaN);
	const chartBars = bars(chronological(songs, bandIndex));
	const cell = new Float32Array(songs.count).fill(NaN);
	const packed = chartBars.map((bar) => packBar(bar, bandIndex, x, y, cell));
	for (let index = 0; index < songs.count; index++) {
		x[index] /= frame.width;
		y[index] /= frame.height;
	}
	const tightest = Math.min(...packed.map((bar) => bar.spacing));
	const overlap = tightest * OVERLAP_PER_SPACING;
	const radiusFor = (spacing: number) =>
		Math.max(MIN_RADIUS, Math.min(MAX_RADIUS, (spacing + overlap) / 2));
	const radius = Float32Array.from(cell, (spacing) =>
		Number.isNaN(spacing) ? NaN : radiusFor(spacing)
	);
	return {
		name,
		x,
		y,
		framed: true,
		aggregate: "none",
		color: "star",
		fill: Array.from(bandIndex, (band) =>
			band < 0 ? null : HOMOGENEITY_BANDS[band].color
		),
		pointRadius: radiusFor(tightest),
		radius,
		stagger: yearStagger(songs),
		guides: guidesFor(packed, chartBars)
	};
};

export const effectiveProgressionsLayout: Layout<EffectiveProgressionsParams> =
	{
		name: "effectiveProgressions",
		framed: true,
		compute: ({ songs, frame }) => {
			const gutter = phoneSized(frame) ? GUTTER_PX.phone : GUTTER_PX.wide;
			const rect = {
				x: gutter,
				y: SINGLE_BAR_FOOTER_PX,
				width: frame.width - gutter - RIGHT_PX,
				height: frame.height - SINGLE_BAR_FOOTER_PX
			};
			const footerY = SINGLE_BAR_FOOTER_PX / 2 / frame.height;
			return chartLayout(
				"effectiveProgressions",
				songs,
				frame,
				(placed) => [{ songs: placed, rect }],
				([bar]) => [
					...bandLabels(frame, bar, false),
					{
						kind: "label",
						text: "← older",
						x: rect.x / frame.width,
						y: footerY,
						align: "left"
					},
					{
						kind: "label",
						text: "newer →",
						x: (rect.x + rect.width) / frame.width,
						y: footerY,
						align: "right"
					}
				]
			);
		}
	};

const DECADE_LENGTH = 10;

export const effectiveProgressionsByDecadeLayout: Layout<EffectiveProgressionsParams> =
	{
		name: "effectiveProgressionsByDecade",
		framed: true,
		compute: ({ songs, frame }) => {
			const phone = phoneSized(frame);
			const gutter = phone ? GUTTER_PX.phone : GUTTER_PX.wide;
			const gap = phone ? DECADE_GAP_PX.phone : DECADE_GAP_PX.wide;
			return chartLayout(
				"effectiveProgressionsByDecade",
				songs,
				frame,
				(placed) => {
					const byDecade = new Map<number, number[]>();
					for (const index of placed) {
						const decade =
							Math.floor(songs.year[index] / DECADE_LENGTH) * DECADE_LENGTH;
						const members = byDecade.get(decade) ?? [];
						members.push(index);
						byDecade.set(decade, members);
					}
					const decades = [...byDecade].sort(([a], [b]) => a - b);
					// Bars are as wide as the years they cover, so the first and
					// last decades' are narrower (the songs run from 1958 to
					// 2026), and those are labeled with their years.
					const years = placed.map((i) => songs.year[i]);
					const firstYear = Math.min(...years);
					const lastYear = Math.max(...years);
					const spanOf = (decade: number) => ({
						start: Math.max(decade, firstYear),
						end: Math.min(decade + DECADE_LENGTH - 1, lastYear)
					});
					const yearsOf = (decade: number) => {
						const { start, end } = spanOf(decade);
						return end - start + 1;
					};
					const labelOf = (decade: number) => {
						const { start, end } = spanOf(decade);
						const short = (year: number) => `’${String(year).slice(2)}`;
						if (yearsOf(decade) === DECADE_LENGTH) {
							return phone ? short(decade) : `${decade}s`;
						}
						const range = `${String(end).slice(2)}`;
						return phone ? `${short(start)}–${range}` : `${start}–${range}`;
					};
					const totalYears = decades.reduce(
						(total, [decade]) => total + yearsOf(decade),
						0
					);
					const yearWidth =
						(frame.width - gutter - RIGHT_PX - gap * (decades.length - 1)) /
						totalYears;
					let left = gutter;
					return decades.map(([decade, members]) => {
						const width = yearsOf(decade) * yearWidth;
						const x = left;
						left += width + gap;
						return {
							songs: members,
							label: labelOf(decade),
							rect: {
								x,
								y: DECADE_FOOTER_PX,
								width,
								height: frame.height - DECADE_FOOTER_PX
							}
						};
					});
				},
				(packed, bars) => [
					// Bands are named beside the first decade's bar.
					...bandLabels(frame, packed[0], true),
					// Each decade's ≈1 band is boxed, its share on the box's top
					// edge, over the songs.
					...packed.flatMap(({ segments: [loop] }, column) => {
						const { rect } = bars[column];
						const centerX = (rect.x + rect.width / 2) / frame.width;
						const outset = BOX_OUTSET_PX;
						const boxTop = loop.rect.y + loop.rect.height + outset;
						return [
							{
								kind: "box",
								x: (loop.rect.x - outset) / frame.width,
								y: (loop.rect.y - outset) / frame.height,
								width: (loop.rect.width + outset * 2) / frame.width,
								height: (loop.rect.height + outset * 2) / frame.height,
								layer: "over"
							},
							{
								kind: "label",
								text: percent(loop.share),
								x: centerX,
								y: boxTop / frame.height,
								align: "center",
								color: LOOP_BAND.color,
								weight: "bold",
								// Wider than a phone's bars at the large size.
								size: phone ? "medium" : "xlarge",
								layer: "over"
							},
							{
								kind: "label",
								text: bars[column].label ?? "",
								x: centerX,
								y: DECADE_FOOTER_PX / 2 / frame.height,
								align: "center"
							}
						] satisfies Guide[];
					})
				]
			);
		}
	};
