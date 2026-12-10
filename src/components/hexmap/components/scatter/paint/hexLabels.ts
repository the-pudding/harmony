import {
	HEX_LABEL_EXTRA_PADDING_UNTIL_ZOOM,
	HEX_LABEL_EXTRA_PADDING_ZOOMED_OUT,
	HEX_LABEL_CHORDS_GAP_PX,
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
import { placeCenteredLabels, placeNearestBlocks } from "../labelPlacement.js";
import type { LabelSpot } from "../types.js";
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
		keepAll = false,
		extraBottom = 0,
		textAlphaOf = null,
		chordBlockOf = null
	}: {
		layout: HexLayout;
		draw: boolean;
		isAllowed: (name: string) => boolean;
		// Place every allowed label, nudging any that would collide (see
		// placeCenteredLabels), with extraBottom px kept free under each.
		keepAll?: boolean;
		extraBottom?: number;
		// Each label's text drawn at this share of the current alpha (0
		// places it without drawing it); null draws every one in full.
		textAlphaOf?: ((name: string) => number) | null;
		// With labelChords: each label's chords block (px), drawn over the
		// canvas at the returned spot. Every label is then placed as its
		// block, as near its region's middle as it fits clear of the others
		// (the name, drawn above the block, may overlap a neighbor's, as
		// only one name shows at a time); null places names as usual.
		chordBlockOf?: ((name: string) => { width: number; height: number }) | null;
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
				x: transform.applyX(anchor.x),
				y: transform.applyY(anchor.y),
				songCount: layout.songCountByRegionId.get(region.name) ?? 0
			}
		];
	});
	// Bigger clusters claim their spots first, so a collision drops the
	// smaller cluster's label.
	requests.sort((a, b) => b.songCount - a.songCount);

	const extraPadding = extraLabelPadding(transform.k);
	const placed: { text: string; x: number; y: number; nameY: number }[] =
		chordBlockOf
			? placeNearestBlocks(
					requests.map((request) => ({
						...request,
						...chordBlockOf(request.text)
					})),
					{
						width: viewport.width,
						height: viewport.height,
						gap: HEX_LABEL_CHORDS_GAP_PX
					}
				).map(({ item, x, y, height }) => ({
					text: requests.find((request) => request.item === item)!.text,
					x,
					y,
					nameY: y - height / 2 - HEX_LABEL_NAME_ABOVE_CHORDS_PX
				}))
			: placeCenteredLabels(requests, {
					measure: (text) => {
						context.font = fontOf(text);
						return context.measureText(text).width;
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

	if (draw) {
		const baseAlpha = context.globalAlpha;
		for (const { text, x, nameY } of placed) {
			const share = textAlphaOf?.(text) ?? 1;
			if (share <= 0) continue;
			context.globalAlpha = baseAlpha * share;
			context.font = fontOf(text);
			context.strokeStyle = themeColors.labelHalo;
			context.lineWidth = 3;
			context.strokeText(text, x, nameY);
			context.fillStyle = themeColors.labelText;
			context.fillText(text, x, nameY);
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
