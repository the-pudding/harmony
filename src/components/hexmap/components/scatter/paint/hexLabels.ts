import {
	HEX_LABEL_EXTRA_PADDING_UNTIL_ZOOM,
	HEX_LABEL_EXTRA_PADDING_ZOOMED_OUT,
	HEX_LABEL_CHORDS_GAP_PX,
	HEX_LABEL_LEADER_ALPHA,
	HEX_LABEL_LEADER_DASH,
	HEX_LABEL_LEADER_WIDTH,
	HEX_LABEL_STACK_ENTRY_GAP_PX,
	HEX_LABEL_STACK_SHIFT_DOWN_PX,
	HEX_LABEL_STACK_SIDE_GAP_PX,
	HEX_LABEL_MIN_PX,
	clusterFontFamily,
	clusterLabelPx,
	hexLabelFont,
	HEX_LABEL_NAME_ABOVE_CHORDS_PX,
	HEX_LABEL_PADDING_X,
	HEX_LABEL_PADDING_Y,
	HEX_LABEL_REPEAT_DISTANCE_PX,
	MIN_ZOOM
} from "../constants.js";
import {
	placeCenteredLabels,
	placeNearestBlocks,
	placeStackedBlocks
} from "../labelPlacement.js";
import type { Box, LabelSpot, Point2D } from "../types.js";
import { fromBasePixel } from "../viewport.js";
import type { HexLayout } from "./hexLayout.js";
import type { Scene } from "./scene.js";

// Extra space around labels when fully zoomed out, where they'd otherwise
// crowd, easing away by HEX_LABEL_EXTRA_PADDING_UNTIL_ZOOM.
const extraLabelPadding = (zoom: number): number =>
	HEX_LABEL_EXTRA_PADDING_ZOOMED_OUT *
	Math.max(
		0,
		1 - (zoom - MIN_ZOOM) / (HEX_LABEL_EXTRA_PADDING_UNTIL_ZOOM - MIN_ZOOM)
	);

// One label per cluster with a colored patch, at its centroid (see
// centroidByRegionId), placed biggest cluster first, skipping any
// that would collide with a (bigger cluster's) label already placed, fall
// off screen, or that allowedNames leaves out. Draws
// them when draw is set. Returns every label that fit, placed like song
// positions, so rotating labels can pick from them.
export const drawHexRegionLabels = (
	scene: Scene,
	{
		layout,
		draw,
		isAllowed,
		shownNameOf = (name) => name,
		keepAll = false,
		extraBottom = 0,
		textAlphaOf = null,
		chordBlockOf = null,
		namesOnHover = false,
		isStacked = () => false
	}: {
		layout: HexLayout;
		draw: boolean;
		isAllowed: (name: string) => boolean;
		// A label's name as it's written on the map (e.g. its numerals as
		// numbers); every other option, and the returned spots, take the name.
		shownNameOf?: (name: string) => string;
		// Place every allowed label, nudging any that would collide (see
		// placeCenteredLabels), with extraBottom px kept free under each.
		keepAll?: boolean;
		extraBottom?: number;
		// Each label's text drawn at this share of the current alpha (0
		// places it without drawing it); null draws every one in full.
		textAlphaOf?: ((name: string) => number) | null;
		// With labelChords: each label's chords block (px), drawn over the
		// canvas at the returned spot. Every label is then placed as its
		// block, clear of the others and never over its own cluster's hexes:
		// beneath the cluster if it fits, else beside it (see
		// placeNearestBlocks). The name, drawn above the block, may overlap
		// a neighbor's, as only one name shows at a time; null places names
		// as usual.
		chordBlockOf?: ((name: string) => { width: number; height: number }) | null;
		// Names show only on hover: a block then needn't keep room for its
		// name, so it sits right against its cluster (the name, on hover,
		// may cover it). Otherwise each name is placed with its block.
		namesOnHover?: boolean;
		// With chordBlockOf, these labels' blocks go in one column beside
		// their clusters, each with a dashed leader to its own (see
		// placeStackedBlocks).
		isStacked?: (name: string) => boolean;
	}
): (LabelSpot & { px: number })[] => {
	const { context, viewport, themeColors } = scene;
	const { transform } = viewport;
	// Each name's font, sized by its cluster's songs.
	const family = clusterFontFamily();
	const pxByName = new Map<string, number>();
	for (const [id, count] of layout.songCountByRegionId) {
		const name = layout.nameByRegionId.get(id);
		if (name === undefined) continue;
		pxByName.set(
			name,
			Math.max(pxByName.get(name) ?? 0, clusterLabelPx(count, layout.mostSongs))
		);
	}
	const pxOf = (name: string) => pxByName.get(name) ?? HEX_LABEL_MIN_PX;
	const fontOf = (name: string) => hexLabelFont(pxOf(name), family);
	context.textAlign = "center";
	context.textBaseline = "middle";
	context.lineJoin = "round";

	const consideredRegionIds = new Set<string>();
	const requests = layout.labelRegions.flatMap((region) => {
		if (consideredRegionIds.has(region.name)) return [];
		consideredRegionIds.add(region.name);
		const text = layout.nameByRegionId.get(region.name);
		if (text === undefined || !isAllowed(text)) return [];
		const anchor = layout.centroidByRegionId.get(region.name) ?? region;
		return [
			{
				item: region,
				text,
				regionId: region.name,
				x: transform.applyX(anchor.x),
				y: transform.applyY(anchor.y),
				songCount: layout.songCountByRegionId.get(region.name) ?? 0
			}
		];
	});
	// Bigger clusters claim their spots first, so a collision drops the
	// smaller cluster's label.
	requests.sort((a, b) => b.songCount - a.songCount);

	// With chordBlockOf, each labeled cluster's hexes (screen boxes), which
	// its block keeps off and the others' blocks try to.
	const hexBoxesByRegionId = new Map<string, Box[]>();
	if (chordBlockOf) {
		const wanted = new Set(requests.map((request) => request.regionId));
		const halfWidth = (layout.radius * transform.k * Math.sqrt(3)) / 2;
		const halfHeight = layout.radius * transform.k;
		for (const { bin, region } of layout.orderedBins) {
			if (region === null || !wanted.has(region.id)) continue;
			const x = transform.applyX(bin.x);
			const y = transform.applyY(bin.y);
			const boxes = hexBoxesByRegionId.get(region.id) ?? [];
			boxes.push({
				left: x - halfWidth,
				right: x + halfWidth,
				top: y - halfHeight,
				bottom: y + halfHeight
			});
			hexBoxesByRegionId.set(region.id, boxes);
		}
	}

	const extraPadding = extraLabelPadding(transform.k);
	type Placed = {
		text: string;
		x: number;
		y: number;
		nameY: number;
		leader?: { from: Point2D; to: Point2D };
	};
	const placeBlocks = (blockOf: NonNullable<typeof chordBlockOf>): Placed[] => {
		// Each block's chords, and (unless names only show on hover) its
		// name above them: placed as one, so the name keeps clear of the
		// clusters and the other labels too.
		const chordsOf = new Map(
			requests.map((request) => [request.text, blockOf(request.text)])
		);
		const nameHeightOf = (text: string) =>
			namesOnHover ? 0 : HEX_LABEL_NAME_ABOVE_CHORDS_PX + pxOf(text) / 2;
		const nameWidthOf = (text: string) => {
			if (namesOnHover) return 0;
			context.font = fontOf(text);
			return context.measureText(shownNameOf(text)).width;
		};
		// Keyed by name, which each placed block comes back with.
		const blocks = requests.map((request) => {
			const chords = chordsOf.get(request.text)!;
			return {
				...request,
				item: request.text,
				width: Math.max(chords.width, nameWidthOf(request.text)),
				height: chords.height + nameHeightOf(request.text),
				own: hexBoxesByRegionId.get(request.regionId) ?? []
			};
		});
		const options = {
			width: viewport.width,
			height: viewport.height,
			gap: HEX_LABEL_CHORDS_GAP_PX,
			obstacles: [...hexBoxesByRegionId.values()].flat()
		};
		const stacked = placeStackedBlocks(
			blocks.filter((block) => isStacked(block.item)),
			{
				...options,
				sideGap: HEX_LABEL_STACK_SIDE_GAP_PX,
				entryGap: HEX_LABEL_STACK_ENTRY_GAP_PX,
				shiftY: HEX_LABEL_STACK_SHIFT_DOWN_PX
			}
		);
		const stackedTexts = new Set(stacked.map((block) => block.item));
		const rest = placeNearestBlocks(
			blocks.filter((block) => !stackedTexts.has(block.item)),
			{ ...options, taken: stacked.map((block) => block.box) }
		);
		const toPlaced = (block: {
			item: string;
			x: number;
			y: number;
			height: number;
			leader?: Placed["leader"];
		}): Placed => {
			// The chords sit at the block's bottom, the name above them.
			const chords = chordsOf.get(block.item)!;
			const y = block.y + block.height / 2 - chords.height / 2;
			return {
				text: block.item,
				x: block.x,
				y,
				nameY: y - chords.height / 2 - HEX_LABEL_NAME_ABOVE_CHORDS_PX,
				leader: block.leader
			};
		};
		return [...stacked.map(toPlaced), ...rest.map(toPlaced)];
	};
	const placed: Placed[] = chordBlockOf
		? placeBlocks(chordBlockOf)
		: placeCenteredLabels(requests, {
				measure: (text) => {
					context.font = fontOf(text);
					return context.measureText(shownNameOf(text)).width;
				},
				width: viewport.width,
				height: viewport.height,
				paddingX: HEX_LABEL_PADDING_X + extraPadding,
				paddingY: HEX_LABEL_PADDING_Y + extraPadding,
				halfHeightOf: (text) => pxOf(text) / 2,
				repeatDistance: HEX_LABEL_REPEAT_DISTANCE_PX,
				keepAll,
				extraBottom
			}).map(({ text, x, y }) => ({ text, x, y, nameY: y }));

	// A stacked block's dashed leader to its cluster.
	if (draw) {
		context.save();
		context.setLineDash(HEX_LABEL_LEADER_DASH);
		context.lineWidth = HEX_LABEL_LEADER_WIDTH;
		context.strokeStyle = themeColors.labelText;
		context.globalAlpha *= HEX_LABEL_LEADER_ALPHA;
		for (const { leader } of placed) {
			if (!leader) continue;
			context.beginPath();
			context.moveTo(leader.from.x, leader.from.y);
			context.lineTo(leader.to.x, leader.to.y);
			context.stroke();
		}
		context.restore();
	}

	if (draw) {
		const baseAlpha = context.globalAlpha;
		for (const { text, x, nameY } of placed) {
			const share = textAlphaOf?.(text) ?? 1;
			if (share <= 0) continue;
			context.globalAlpha = baseAlpha * share;
			context.font = fontOf(text);
			context.strokeStyle = themeColors.labelHalo;
			context.lineWidth = 3;
			context.strokeText(shownNameOf(text), x, nameY);
			context.fillStyle = themeColors.labelText;
			context.fillText(shownNameOf(text), x, nameY);
		}
		context.globalAlpha = baseAlpha;
	}

	// Stored like song positions (0–1 across the plot), so a label already
	// showing stays put on the map when the plot resizes.
	// Where each was drawn, which keepAll may have nudged off its region
	// (with chordBlockOf, its block's middle).
	return placed.map(({ text, x, y }) => ({
		text,
		px: pxOf(text),
		...fromBasePixel(viewport, {
			x: transform.invertX(x),
			y: transform.invertY(y)
		})
	}));
};
