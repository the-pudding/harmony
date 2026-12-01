// Section 4's chart, drawn with the songs themselves: a column per release
// year, where the songs that contain the featured progression stack from
// the bottom in its color, each standing for its share of that year's songs
// (as in tasks/build-charts.ts), so a stack's height is the progression's
// share of the year whatever the year's song count. Other songs aren't
// placed. The y axis tops out at the highest share any of axisProgressions
// (the story's charts) reaches, so it holds still from chart to chart.
import { GUIDE_BOTTOM_RIGHT_CLEARANCE } from "$components/hexmap/components/scatter/constants.js";
import type { SongTable } from "../songTable.js";
import { hashUnit } from "./seededRandom.js";
import {
	PHONE_MAX_FRAME_WIDTH,
	STAR_RADIUS,
	TIMELINE_FIRST_YEAR,
	TIMELINE_LAST_YEAR
} from "./timeline.js";
import type { Guide, Layout, LayoutFrame } from "./types.js";

// Years, end exclusive.
export type YearSpan = { start: number; end: number };

export type ProgressionOverTimeParams = {
	// The progression whose songs fill the bottom of each year; null = none.
	progression: string | null;
	// Its songs' fill.
	color: string;
	// Shaded, with its share of songs over it.
	highlight: YearSpan | null;
	// Every progression the chart will feature, so its y axis fits them all.
	axisProgressions: readonly string[];
};

export const DEFAULT_PROGRESSION_OVER_TIME_PARAMS: ProgressionOverTimeParams = {
	progression: null,
	color: "#f4f4f5",
	highlight: null,
	axisProgressions: []
};

// Room in px, inside the frame, for the % labels on the left and the decade
// labels under the columns; the right side stays clear of the mute button.
const GUTTER_PX = { phone: 36, wide: 48 };
const RIGHT_PX = GUIDE_BOTTOM_RIGHT_CLEARANCE;
const FOOTER_PX = 24;
const LABEL_GAP_PX = 8;
// Between the highlighted decade's tallest stack and its share.
const SHARE_GAP_PX = 18;
// A dot's radius as a share of its cell's shorter side: just touching.
const RADIUS_PER_CELL = 0.5;
const MIN_RADIUS = 1;
// Tick steps (shares) to choose from, finest first: the finest that puts at
// most MAX_Y_TICK_STEPS ticks above 0.
const Y_TICK_STEPS = [0.01, 0.02, 0.05, 0.1, 0.2];
const MAX_Y_TICK_STEPS = 5;
const DECADE_LENGTH = 10;

const YEAR_COUNT = TIMELINE_LAST_YEAR - TIMELINE_FIRST_YEAR + 1;

// Whether the song's coverage lists the progression.
export const containsProgression = (
	songs: SongTable,
	index: number,
	progression: string
): boolean => songs.coverage[index].some(({ name }) => name === progression);

// Song indexes by year column, each in a seeded order that doesn't depend
// on the progression, so songs keep their places relative to their group.
const songsByYear = (songs: SongTable): number[][] => {
	const columns = Array.from({ length: YEAR_COUNT }, () => [] as number[]);
	const tieBreak = new Float64Array(songs.count);
	for (let index = 0; index < songs.count; index++) {
		const year = songs.year[index];
		if (year === 0) continue;
		const column =
			Math.min(TIMELINE_LAST_YEAR, Math.max(TIMELINE_FIRST_YEAR, year)) -
			TIMELINE_FIRST_YEAR;
		columns[column].push(index);
		tieBreak[index] = hashUnit(songs.keys[index], "x");
	}
	for (const members of columns) {
		members.sort((a, b) => tieBreak[a] - tieBreak[b]);
	}
	return columns;
};

const percent = (share: number) => `${Math.round(share * 100)}%`;

// The highest share of any year's songs that contain any of progressions.
const highestShare = (
	songs: SongTable,
	columns: readonly number[][],
	progressions: readonly string[]
): number => {
	let highest = 0;
	for (const progression of progressions) {
		for (const members of columns) {
			if (members.length === 0) continue;
			let matching = 0;
			for (const index of members) {
				if (containsProgression(songs, index, progression)) matching++;
			}
			highest = Math.max(highest, matching / members.length);
		}
	}
	return highest;
};

// The axis tops out at exactly the highest share, ticked at a round step.
export const yAxisFor = (highest: number): { top: number; step: number } => {
	const top = Math.min(1, Math.max(highest, Y_TICK_STEPS[0]));
	const step =
		Y_TICK_STEPS.find(
			(step) => Math.floor(top / step + 1e-9) <= MAX_Y_TICK_STEPS
		) ?? Y_TICK_STEPS[Y_TICK_STEPS.length - 1];
	return { top, step };
};

export const progressionOverTimeLayout: Layout<ProgressionOverTimeParams> = {
	name: "progressionOverTime",
	framed: true,
	compute: (
		{ songs, frame },
		{ progression, color, highlight, axisProgressions }
	) => {
		const phone = frame.width < PHONE_MAX_FRAME_WIDTH;
		const gutter = phone ? GUTTER_PX.phone : GUTTER_PX.wide;
		const plot = {
			x: gutter,
			y: FOOTER_PX,
			width: Math.max(1, frame.width - gutter - RIGHT_PX),
			height: Math.max(1, frame.height - FOOTER_PX)
		};
		const columnWidth = plot.width / YEAR_COUNT;
		const columns = songsByYear(songs);
		const axis = yAxisFor(
			highestShare(songs, columns, [
				...axisProgressions,
				...(progression === null ? [] : [progression])
			])
		);
		// The height a year's every song would stack to.
		const fullHeight = plot.height / axis.top;
		// One dot-column count for every year, so dots line up across years;
		// only their row spacing differs. Square cells for the busiest year,
		// so its dots aren't squeezed (the rest get taller cells).
		const busiest = Math.max(1, ...columns.map((members) => members.length));
		const spacing = Math.sqrt((columnWidth * fullHeight) / busiest);
		const perRow = Math.max(1, Math.round(columnWidth / spacing));
		const cellWidth = columnWidth / perRow;

		const x = new Float32Array(songs.count).fill(NaN);
		const y = new Float32Array(songs.count).fill(NaN);
		const fill: (string | null)[] = new Array(songs.count).fill(null);
		// Px tops of each year's colored stack, and its share of the year.
		const stackTop = new Float64Array(YEAR_COUNT);
		const matchCount = new Int32Array(YEAR_COUNT);
		let smallestCell = Infinity;
		columns.forEach((members, column) => {
			if (members.length === 0) return;
			const matching = members.filter(
				(index) =>
					progression !== null && containsProgression(songs, index, progression)
			);
			const rows = Math.ceil(members.length / perRow);
			const cellHeight = fullHeight / rows;
			if (matching.length > 0) {
				smallestCell = Math.min(smallestCell, cellWidth, cellHeight);
			}
			const left = plot.x + column * columnWidth;
			matching.forEach((index, order) => {
				fill[index] = color;
				x[index] = (left + ((order % perRow) + 0.5) * cellWidth) / frame.width;
				y[index] =
					(plot.y + (Math.floor(order / perRow) + 0.5) * cellHeight) /
					frame.height;
			});
			matchCount[column] = matching.length;
			stackTop[column] =
				plot.y + Math.ceil(matching.length / perRow) * cellHeight;
		});

		return {
			name: "progressionOverTime",
			x,
			y,
			framed: true,
			aggregate: "none",
			color: "star",
			fill,
			pointRadius: Number.isFinite(smallestCell)
				? Math.max(
						MIN_RADIUS,
						Math.min(STAR_RADIUS, smallestCell * RADIUS_PER_CELL)
					)
				: STAR_RADIUS,
			guides: [
				...axisGuides(frame, plot, phone, axis),
				...(progression === null
					? []
					: [
							trendLine(frame, plot, color, axis.top, {
								columns,
								matchCount
							})
						]),
				...(highlight
					? highlightGuides(frame, plot, highlight, color, {
							columns,
							matchCount,
							stackTop
						})
					: [])
			]
		};
	}
};

type Plot = { x: number; y: number; width: number; height: number };

// Each year's share of songs with the progression, at its column's
// middle: the old time-series line, along the top of the colored stacks.
// It morphs into the next progression's.
const trendLine = (
	frame: LayoutFrame,
	plot: Plot,
	color: string,
	axisTop: number,
	{ columns, matchCount }: { columns: number[][]; matchCount: Int32Array }
): Guide => ({
	kind: "line",
	id: "progressionOverTime:trend",
	color,
	points: columns.flatMap((members, column) =>
		members.length === 0
			? []
			: [
					{
						x: columnX(plot, TIMELINE_FIRST_YEAR + column + 0.5) / frame.width,
						y:
							(plot.y +
								(matchCount[column] / members.length / axisTop) * plot.height) /
							frame.height
					}
				]
	)
});

const columnX = (plot: Plot, year: number) =>
	plot.x + ((year - TIMELINE_FIRST_YEAR) / YEAR_COUNT) * plot.width;

// Ids keep them in place, at full opacity, while the chart updates.
const axisGuides = (
	frame: LayoutFrame,
	plot: Plot,
	phone: boolean,
	{ top, step }: { top: number; step: number }
): Guide[] => {
	const ticks = Array.from(
		{ length: Math.floor(top / step + 1e-9) + 1 },
		(_, tick): Guide => {
			const share = tick * step;
			return {
				kind: "label",
				id: `progressionOverTime:y:${tick}`,
				text: percent(share),
				x: (plot.x - LABEL_GAP_PX) / frame.width,
				y: (plot.y + (share / top) * plot.height) / frame.height,
				align: "right"
			};
		}
	);
	const decades: Guide[] = [];
	const firstDecade =
		Math.ceil(TIMELINE_FIRST_YEAR / DECADE_LENGTH) * DECADE_LENGTH;
	for (
		let decade = firstDecade;
		decade <= TIMELINE_LAST_YEAR;
		decade += DECADE_LENGTH
	) {
		decades.push({
			kind: "label",
			id: `progressionOverTime:decade:${decade}`,
			text: phone ? `’${String(decade).slice(2)}` : String(decade),
			x: columnX(plot, decade) / frame.width,
			y: FOOTER_PX / 2 / frame.height,
			align: "left"
		});
	}
	return [...ticks, ...decades];
};

// The highlighted years shaded, and their share of songs over their
// tallest stack; both move to the next highlight rather than fading.
const highlightGuides = (
	frame: LayoutFrame,
	plot: Plot,
	{ start, end }: YearSpan,
	color: string,
	{
		columns,
		matchCount,
		stackTop
	}: { columns: number[][]; matchCount: Int32Array; stackTop: Float64Array }
): Guide[] => {
	const first = Math.max(TIMELINE_FIRST_YEAR, start);
	const last = Math.min(TIMELINE_LAST_YEAR + 1, end);
	if (!(last > first)) return [];
	let songCount = 0;
	let matching = 0;
	let top = plot.y;
	for (let year = first; year < last; year++) {
		const column = year - TIMELINE_FIRST_YEAR;
		songCount += columns[column].length;
		matching += matchCount[column];
		top = Math.max(top, stackTop[column]);
	}
	const left = columnX(plot, first);
	const right = columnX(plot, last);
	return [
		{
			kind: "box",
			id: "progressionOverTime:highlight",
			style: "shade",
			x: left / frame.width,
			y: plot.y / frame.height,
			width: (right - left) / frame.width,
			height: plot.height / frame.height
		},
		{
			kind: "label",
			id: "progressionOverTime:highlight:share",
			text: percent(songCount === 0 ? 0 : matching / songCount),
			x: (left + right) / 2 / frame.width,
			y: Math.min(plot.y + plot.height, top + SHARE_GAP_PX) / frame.height,
			align: "center",
			color,
			weight: "bold",
			size: "xlarge",
			layer: "over"
		}
	];
};
