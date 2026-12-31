import { zoomIdentity, type ZoomTransform } from "d3";
import { fitClusterEllipse2D } from "../../embedding/clustering/clusterBounds.js";
import {
	CLUSTER_FOCUS_PADDING,
	GROUP_FIT_MARGIN,
	CLUSTER_LABEL_GAP,
	CLUSTER_RADIUS_PADDING,
	FRAME_FOCUS_FILL,
	HEX_FOCUS_SCALE,
	MAP_ASPECT,
	MAP_EDGE_MARGIN,
	MAP_EDGE_MIN_WIDTH,
	MAP_EDGE_TOP,
	MAP_LOW,
	MAP_MAX_WIDTH,
	MAP_BOX_MARGIN,
	MAP_WHOLE_MARGIN,
	MAP_WHOLE_TEXT_GAP,
	MAX_CLUSTER_FOCUS_SCALE,
	MAX_ZOOM,
	MIN_ZOOM,
	PAN_EDGE_PADDING,
	PLOT_MARGIN
} from "./constants.js";
import type {
	FocusFrame,
	MapFrame,
	Point2D,
	Position,
	ViewSize,
	Viewport
} from "./types.js";

// The plotted area inside the margins, in pixels.
export const plotSize = ({
	width,
	height
}: Pick<ViewSize, "width" | "height">): { width: number; height: number } => ({
	width: Math.max(0, width - PLOT_MARGIN * 2),
	height: Math.max(0, height - PLOT_MARGIN * 2)
});

// A position in base (unzoomed) pixels.
export const toBasePixel = (
	size: Pick<ViewSize, "width" | "height">,
	position: Position
): Point2D => {
	const plot = plotSize(size);
	return {
		x: PLOT_MARGIN + position.nx * plot.width,
		y: PLOT_MARGIN + (1 - position.ny) * plot.height
	};
};

// The inverse of toBasePixel.
export const fromBasePixel = (
	size: Pick<ViewSize, "width" | "height">,
	base: Point2D
): Position => {
	const plot = plotSize(size);
	return {
		nx: (base.x - PLOT_MARGIN) / Math.max(plot.width, 1),
		ny: 1 - (base.y - PLOT_MARGIN) / Math.max(plot.height, 1)
	};
};

// No insets: the plot itself.
export const NO_MAP_FRAME: MapFrame = {
	top: PLOT_MARGIN,
	right: PLOT_MARGIN,
	bottom: PLOT_MARGIN,
	left: PLOT_MARGIN
};

// The rect a framed layout fills, in base pixels. Ignores PLOT_MARGIN.
export const frameRect = (
	{ width, height }: Pick<ViewSize, "width" | "height">,
	frame: MapFrame
): { x: number; y: number; width: number; height: number } => {
	const top = Math.max(0, frame.top);
	const right = Math.max(0, frame.right);
	const bottom = Math.max(0, frame.bottom);
	const left = Math.max(0, frame.left);
	return {
		x: left,
		y: top,
		width: Math.max(0, width - left - right),
		height: Math.max(0, height - top - bottom)
	};
};

// Converts a position across the frame rect (y up) to one across the plot.
export const framedToPlot = (
	size: Pick<ViewSize, "width" | "height">,
	frame: MapFrame,
	position: Position
): Position => {
	const rect = frameRect(size, frame);
	return fromBasePixel(size, {
		x: rect.x + position.nx * rect.width,
		y: rect.y + (1 - position.ny) * rect.height
	});
};

// The box a boxed layout (the UMAP) fills, in base pixels: as big as fits
// inside MAP_BOX_MARGIN, at most MAP_MAX_WIDTH wide, its ratio clamped to
// MAP_ASPECT, centered on the canvas.
export const mapBox = ({
	width,
	height
}: Pick<ViewSize, "width" | "height">): {
	x: number;
	y: number;
	width: number;
	height: number;
} => {
	const roomWidth = Math.max(1, width - MAP_BOX_MARGIN * 2);
	const roomHeight = Math.max(1, height - MAP_BOX_MARGIN * 2);
	const aspect = Math.min(
		Math.max(roomWidth / roomHeight, MAP_ASPECT.min),
		MAP_ASPECT.max
	);
	const boxWidth = Math.min(MAP_MAX_WIDTH, roomWidth, roomHeight * aspect);
	const boxHeight = boxWidth / aspect;
	return {
		x: (width - boxWidth) / 2,
		y: (height - boxHeight) / 2,
		width: boxWidth,
		height: boxHeight
	};
};

// Converts a position across the map box (y up) to one across the plot.
export const boxedToPlot = (
	size: Pick<ViewSize, "width" | "height">,
	position: Position
): Position => {
	const box = mapBox(size);
	return fromBasePixel(size, {
		x: box.x + position.nx * box.width,
		y: box.y + (1 - position.ny) * box.height
	});
};

// How the zoomed-out map rests: "whole" fits the map box below textBottom
// (the bottom of any text over the map, in canvas pixels), with
// MAP_WHOLE_MARGIN around it, zooming out if it doesn't fit; "edge" zooms in until the box reaches MAP_EDGE_MARGIN from
// the canvas's sides or top and bottom (no wider than MAP_MAX_WIDTH), and
// at least to MAP_EDGE_MIN_WIDTH wide, cropping its sides on a phone;
// "low" is "edge" zoomed out a little and moved down, out from under most
// of the text (see MAP_LOW). Like "edge", it ignores textBottom.
export type MapFit = "edge" | "whole" | "low";

// How much lower the "edge" map starts on a tall screen (see MAP_EDGE_TOP).
export const edgeTopInset = ({
	width,
	height
}: Pick<ViewSize, "width" | "height">): number =>
	width <= MAP_EDGE_TOP.minWidth
		? 0
		: Math.min(
				MAP_EDGE_TOP.max,
				Math.max(0, (height - MAP_EDGE_TOP.fromHeight) * MAP_EDGE_TOP.fraction)
			);

export const mapFitTransform = (
	size: Pick<ViewSize, "width" | "height">,
	fit: MapFit,
	textBottom = 0
): ZoomTransform => {
	const box = mapBox(size);
	if (box.width <= 0 || box.height <= 0) return zoomIdentity;
	if (fit === "whole") {
		const margin = Math.max(
			MAP_WHOLE_MARGIN.min,
			size.width * MAP_WHOLE_MARGIN.fraction
		);
		const top = Math.max(margin, textBottom + MAP_WHOLE_TEXT_GAP);
		const bottom = size.height - margin;
		const roomWidth = Math.max(1, size.width - margin * 2);
		const roomHeight = Math.max(1, bottom - top);
		const scale = Math.min(1, roomWidth / box.width, roomHeight / box.height);
		return zoomIdentity
			.translate(
				size.width / 2 - (box.x + box.width / 2) * scale,
				(top + bottom) / 2 - (box.y + box.height / 2) * scale
			)
			.scale(scale);
	}
	const top = MAP_EDGE_MARGIN + edgeTopInset(size);
	const bottom = size.height - MAP_EDGE_MARGIN;
	const fill = Math.min(
		(size.width - MAP_EDGE_MARGIN * 2) / box.width,
		(bottom - top) / box.height,
		MAP_MAX_WIDTH / box.width
	);
	let scale = Math.max(fill, MAP_EDGE_MIN_WIDTH / box.width);
	let centerY = (top + bottom) / 2;
	if (fit === "low") {
		const lowTop = size.height * MAP_LOW.top;
		const room = size.height * (1 + MAP_LOW.overflow) - lowTop;
		scale = Math.min(scale * MAP_LOW.zoom, room / box.height);
		// never higher than "edge" (a very tall screen already starts it low)
		centerY = Math.max(centerY, lowTop + (box.height * scale) / 2);
	}
	return zoomIdentity
		.translate(
			size.width / 2 - (box.x + box.width / 2) * scale,
			centerY - (box.y + box.height / 2) * scale
		)
		.scale(scale);
};

export const toScreen = (viewport: Viewport, position: Position): Point2D => {
	const base = toBasePixel(viewport, position);
	return {
		x: viewport.transform.applyX(base.x),
		y: viewport.transform.applyY(base.y)
	};
};

// toScreen without allocation, for loops over every song.
export type ScreenProjection = {
	margin: number;
	plotWidth: number;
	plotHeight: number;
	k: number;
	x: number;
	y: number;
};

export const screenProjection = (viewport: Viewport): ScreenProjection => {
	const plot = plotSize(viewport);
	const { k, x, y } = viewport.transform;
	return {
		margin: PLOT_MARGIN,
		plotWidth: plot.width,
		plotHeight: plot.height,
		k,
		x,
		y
	};
};

export const screenX = (p: ScreenProjection, nx: number): number =>
	(p.margin + nx * p.plotWidth) * p.k + p.x;

export const screenY = (p: ScreenProjection, ny: number): number =>
	(p.margin + (1 - ny) * p.plotHeight) * p.k + p.y;

// Whether a screen point is on the canvas, or within margin pixels of it.
export const isOnScreen = (
	{ width, height }: Pick<ViewSize, "width" | "height">,
	screen: Point2D,
	margin = 0
): boolean =>
	screen.x >= -margin &&
	screen.y >= -margin &&
	screen.x <= width + margin &&
	screen.y <= height + margin;

// A view at this scale with base centered on the canvas (below offsetY).
export const transformCenteredOn = (
	{ width, height, offsetY }: ViewSize,
	base: Point2D,
	scale: number
): ZoomTransform =>
	zoomIdentity
		.scale(scale)
		.translate(
			width / (2 * scale) - base.x,
			(height / 2 + offsetY) / scale - base.y
		);

// A view at this scale with base centered across the canvas and in the
// middle of frame vertically.
export const transformCenteredInFrame = (
	width: number,
	frame: FocusFrame,
	base: Point2D,
	scale: number
): ZoomTransform =>
	zoomIdentity
		.translate(
			width / 2 - base.x * scale,
			frame.top + frame.height / 2 - base.y * scale
		)
		.scale(scale);

// Keeps the plot (its full unzoomed frame, margins included) from being
// panned off screen: each edge can come at most PAN_EDGE_PADDING past the
// matching viewport edge, and the top edge is measured from offsetY down
// (below any text over the map). The padding lets clusters near the edge
// get roughly centered. Used for user gestures and scripted targets alike.
export const constrainTransform = (
	{ width, height, offsetY }: ViewSize,
	t: ZoomTransform
): ZoomTransform => {
	const clamp = (value: number, a: number, b: number) =>
		Math.min(Math.max(value, Math.min(a, b)), Math.max(a, b));
	const pad = PAN_EDGE_PADDING;
	const x = clamp(t.x, width - t.k * width - pad, pad);
	const y = clamp(t.y, height - t.k * height - pad, offsetY + pad);
	return x === t.x && y === t.y ? t : zoomIdentity.translate(x, y).scale(t.k);
};

// Fits a set of base pixels (a cluster's songs) to the view. In hex mode
// with a focusFrame, the box nearly fills the frame but zooms at least to
// dot zoom; in hex mode without one, it zooms just to dot zoom; otherwise
// it fits the viewport with padding. Null when there are no points.
export const clusterFocusTransform = (
	size: ViewSize,
	basePoints: readonly Point2D[],
	{
		hexMode,
		focusFrame,
		fitInFrame = false
	}: {
		hexMode: boolean;
		focusFrame: FocusFrame | null;
		// Off hexes, fit the points in focusFrame (e.g. above a panel)
		// rather than the whole view, zooming out past MIN_ZOOM if need be.
		fitInFrame?: boolean;
	}
): ZoomTransform | null => {
	if (basePoints.length === 0) return null;
	const minX = Math.min(...basePoints.map((point) => point.x));
	const maxX = Math.max(...basePoints.map((point) => point.x));
	const minY = Math.min(...basePoints.map((point) => point.y));
	const maxY = Math.max(...basePoints.map((point) => point.y));
	const boxWidth = Math.max(maxX - minX, 1);
	const boxHeight = Math.max(maxY - minY, 1);
	const center = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };

	if (hexMode && focusFrame && focusFrame.height > 0) {
		// Capped by width too, so a wide cluster doesn't spill off the sides.
		// Never below dot zoom, so a big cluster still shows as dots even if
		// it then overflows the frame.
		const frameScale = Math.min(
			Math.max(
				Math.min(
					(focusFrame.height * FRAME_FOCUS_FILL) / boxHeight,
					(size.width * FRAME_FOCUS_FILL) / boxWidth
				),
				HEX_FOCUS_SCALE
			),
			MAX_ZOOM
		);
		const centered = transformCenteredInFrame(
			size.width,
			focusFrame,
			center,
			frameScale
		);
		if (!focusFrame.alignBottom) return centered;
		// Low in the frame: its outline (as drawn, so outlying songs don't
		// lift it) ends where its title can start at the frame's bottom, but
		// never higher than centered.
		const ellipse = fitClusterEllipse2D(
			basePoints.map(({ x, y }) => ({ x: x * frameScale, y: y * frameScale })),
			CLUSTER_RADIUS_PADDING
		);
		if (!ellipse) return centered;
		const { centroid, semiAxisX, semiAxisY, rotationRadians } = ellipse;
		const halfHeight = Math.hypot(
			semiAxisX * Math.sin(rotationRadians),
			semiAxisY * Math.cos(rotationRadians)
		);
		const lowY =
			focusFrame.top +
			focusFrame.height -
			CLUSTER_LABEL_GAP -
			(centroid.y + halfHeight);
		return lowY > centered.y
			? zoomIdentity.translate(centered.x, lowY).scale(frameScale)
			: centered;
	}
	if (!hexMode && fitInFrame && focusFrame && focusFrame.height > 0) {
		// Out past MIN_ZOOM if that's what it takes (the camera lets
		// gestures reach as far out meanwhile).
		const { top, bottom, side } = GROUP_FIT_MARGIN;
		const inner = {
			top: focusFrame.top + top,
			height: Math.max(focusFrame.height - top - bottom, 1)
		};
		const scale = Math.min(
			Math.max(size.width - 2 * side, 1) / boxWidth,
			inner.height / boxHeight,
			MAX_CLUSTER_FOCUS_SCALE
		);
		return transformCenteredInFrame(size.width, inner, center, scale);
	}
	const fitScale = Math.min(
		(size.width * CLUSTER_FOCUS_PADDING) / boxWidth,
		(size.height * CLUSTER_FOCUS_PADDING) / boxHeight
	);
	const scale = hexMode
		? HEX_FOCUS_SCALE
		: Math.min(Math.max(fitScale, MIN_ZOOM), MAX_CLUSTER_FOCUS_SCALE);
	return transformCenteredOn(size, center, scale);
};
