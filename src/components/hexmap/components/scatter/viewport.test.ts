import { zoomIdentity } from "d3";
import { describe, expect, it } from "vitest";
import {
	HEX_FOCUS_SCALE,
	MAP_ASPECT,
	MAP_EDGE_MARGIN,
	MAP_EDGE_MIN_WIDTH,
	MAP_LOW,
	MAP_MAX_WIDTH,
	MAP_WHOLE_MARGIN,
	MAP_WHOLE_TEXT_GAP,
	MIN_ZOOM,
	PAN_EDGE_PADDING,
	PLOT_MARGIN
} from "./constants.js";
import {
	clusterFocusTransform,
	constrainTransform,
	frameRect,
	framedToPlot,
	fromBasePixel,
	NO_MAP_FRAME,
	isOnScreen,
	edgeTopInset,
	mapBox,
	mapFitTransform,
	type MapFit,
	plotSize,
	screenProjection,
	screenX,
	screenY,
	toBasePixel,
	toScreen,
	transformCenteredInFrame,
	transformCenteredOn
} from "./viewport.js";

const size = { width: 800, height: 600, offsetY: 0 };

describe("screenProjection", () => {
	it("projects exactly like toScreen", () => {
		const viewport = {
			...size,
			transform: zoomIdentity.translate(-123.4, 56.7).scale(4.04)
		};
		const projection = screenProjection(viewport);
		for (const position of [
			{ nx: 0, ny: 0 },
			{ nx: 0.3141, ny: 0.2718 },
			{ nx: 1, ny: 1 }
		]) {
			expect({
				x: screenX(projection, position.nx),
				y: screenY(projection, position.ny)
			}).toEqual(toScreen(viewport, position));
		}
	});
});

describe("plot coordinates", () => {
	it("maps the plot corners inside the margins, y up", () => {
		expect(toBasePixel(size, { nx: 0, ny: 0 })).toEqual({
			x: PLOT_MARGIN,
			y: size.height - PLOT_MARGIN
		});
		expect(toBasePixel(size, { nx: 1, ny: 1 })).toEqual({
			x: size.width - PLOT_MARGIN,
			y: PLOT_MARGIN
		});
	});

	it("never reports a negative plot size", () => {
		expect(plotSize({ width: 10, height: 10 })).toEqual({
			width: 0,
			height: 0
		});
	});

	it("round-trips through fromBasePixel", () => {
		const position = { nx: 0.3, ny: 0.8 };
		const back = fromBasePixel(size, toBasePixel(size, position));
		expect(back.nx).toBeCloseTo(position.nx);
		expect(back.ny).toBeCloseTo(position.ny);
	});

	it("applies the zoom transform for screen pixels", () => {
		const transform = zoomIdentity.translate(10, 20).scale(2);
		const base = toBasePixel(size, { nx: 0.5, ny: 0.5 });
		expect(toScreen({ ...size, transform }, { nx: 0.5, ny: 0.5 })).toEqual({
			x: base.x * 2 + 10,
			y: base.y * 2 + 20
		});
	});

	it("counts points within the margin as on screen", () => {
		expect(isOnScreen(size, { x: -5, y: 10 })).toBe(false);
		expect(isOnScreen(size, { x: -5, y: 10 }, 5)).toBe(true);
		expect(isOnScreen(size, { x: 800, y: 600 })).toBe(true);
	});
});

describe("frames", () => {
	const frame = { top: 200, right: 40, bottom: 60, left: 10 };

	it("insets the canvas by the frame, even closer than the plot margin", () => {
		expect(frameRect(size, frame)).toEqual({
			x: 10,
			y: 200,
			width: 800 - 10 - 40,
			height: 600 - 200 - 60
		});
		expect(frameRect(size, NO_MAP_FRAME)).toEqual({
			x: PLOT_MARGIN,
			y: PLOT_MARGIN,
			...plotSize(size)
		});
	});

	it("never reports a negative frame size", () => {
		expect(
			frameRect(size, { top: 500, right: 0, bottom: 500, left: 0 }).height
		).toBe(0);
	});

	it("maps the frame's corners onto the frame rect, y up", () => {
		const bottomLeft = toBasePixel(
			size,
			framedToPlot(size, frame, { nx: 0, ny: 0 })
		);
		const topRight = toBasePixel(
			size,
			framedToPlot(size, frame, { nx: 1, ny: 1 })
		);
		expect(bottomLeft.x).toBeCloseTo(10);
		expect(bottomLeft.y).toBeCloseTo(600 - 60);
		expect(topRight.x).toBeCloseTo(800 - 40);
		expect(topRight.y).toBeCloseTo(200);
	});

	it("leaves positions alone without insets", () => {
		const position = framedToPlot(size, NO_MAP_FRAME, { nx: 0.3, ny: 0.8 });
		expect(position.nx).toBeCloseTo(0.3);
		expect(position.ny).toBeCloseTo(0.8);
	});

	it("keeps NaN (unplaced) positions NaN", () => {
		const position = framedToPlot(size, frame, { nx: NaN, ny: NaN });
		expect(position.nx).toBeNaN();
		expect(position.ny).toBeNaN();
	});
});

describe("centering", () => {
	it("puts the base point at the canvas center, below offsetY", () => {
		const offset = { ...size, offsetY: 40 };
		const t = transformCenteredOn(offset, { x: 100, y: 50 }, 4);
		expect(t.k).toBe(4);
		expect(t.applyX(100)).toBeCloseTo(400);
		expect(t.applyY(50)).toBeCloseTo(300 + 40);
	});

	it("centers in a frame vertically", () => {
		const t = transformCenteredInFrame(
			800,
			{ top: 100, height: 200 },
			{
				x: 10,
				y: 20
			},
			3
		);
		expect(t.applyX(10)).toBeCloseTo(400);
		expect(t.applyY(20)).toBeCloseTo(200);
	});
});

describe("constrainTransform", () => {
	it("leaves an in-bounds transform alone", () => {
		const t = zoomIdentity.translate(0, 0).scale(2);
		expect(constrainTransform(size, t)).toBe(t);
	});

	it("stops the plot from being panned past the padding", () => {
		const t = constrainTransform(size, zoomIdentity.translate(5000, 5000));
		expect(t.x).toBe(PAN_EDGE_PADDING);
		expect(t.y).toBe(PAN_EDGE_PADDING);
	});

	it("measures the top edge from offsetY", () => {
		const t = constrainTransform(
			{ ...size, offsetY: 50 },
			zoomIdentity.translate(0, 5000)
		);
		expect(t.y).toBe(50 + PAN_EDGE_PADDING);
	});
});

describe("clusterFocusTransform", () => {
	const points = [
		{ x: 100, y: 100 },
		{ x: 200, y: 160 }
	];

	it("is null for an empty cluster", () => {
		expect(
			clusterFocusTransform(size, [], { hexMode: false, focusFrame: null })
		).toBeNull();
	});

	it("centers the cluster's box", () => {
		const t = clusterFocusTransform(size, points, {
			hexMode: false,
			focusFrame: null
		})!;
		expect(t.applyX(150)).toBeCloseTo(400);
		expect(t.applyY(130)).toBeCloseTo(300);
		expect(t.k).toBeGreaterThanOrEqual(MIN_ZOOM);
	});

	it("zooms to dot zoom in hex mode without a frame", () => {
		const t = clusterFocusTransform(size, points, {
			hexMode: true,
			focusFrame: null
		})!;
		expect(t.k).toBe(HEX_FOCUS_SCALE);
	});

	it("centers in the frame in hex mode, at least at dot zoom", () => {
		const frame = { top: 300, height: 200 };
		const t = clusterFocusTransform(size, points, {
			hexMode: true,
			focusFrame: frame
		})!;
		expect(t.k).toBeGreaterThanOrEqual(HEX_FOCUS_SCALE);
		expect(t.applyY(130)).toBeCloseTo(400);
	});
});

describe("mapBox and mapFitTransform", () => {
	const scaledWidth = (size: { width: number; height: number }, fit: MapFit) =>
		mapBox(size).width * mapFitTransform(size, fit).k;

	it("never draws the map wider than MAP_MAX_WIDTH", () => {
		const huge = { width: 3000, height: 1600 };
		expect(mapBox(huge).width).toBe(MAP_MAX_WIDTH);
		expect(scaledWidth(huge, "edge")).toBeCloseTo(MAP_MAX_WIDTH);
		// Centered, with blank space either side.
		expect(mapBox(huge).x).toBeCloseTo((3000 - MAP_MAX_WIDTH) / 2);
	});

	it("keeps the whole map in view, below the text, on a phone", () => {
		const phone = { width: 390, height: 800 };
		const box = mapBox(phone);
		const t = mapFitTransform(phone, "whole", 400);
		expect(box.width / box.height).toBeGreaterThanOrEqual(MAP_ASPECT.min);
		expect(t.applyX(box.x)).toBeGreaterThanOrEqual(MAP_WHOLE_MARGIN.min - 1e-9);
		expect(t.applyY(box.y)).toBeGreaterThanOrEqual(
			400 + MAP_WHOLE_TEXT_GAP - 1e-9
		);
		expect(t.applyY(box.y + box.height)).toBeLessThanOrEqual(
			800 - MAP_WHOLE_MARGIN.min + 1e-9
		);
	});

	it("starts the edge map lower on a tall screen, but not on a phone", () => {
		const tall = { width: 1440, height: 1000 };
		const box = mapBox(tall);
		const t = mapFitTransform(tall, "edge");
		expect(t.applyY(box.y)).toBeGreaterThan(MAP_EDGE_MARGIN + 100);
		expect(t.applyY(box.y + box.height)).toBeLessThanOrEqual(1000);
		expect(edgeTopInset({ width: 390, height: 900 })).toBe(0);
	});

	it("never zooms the whole map in past 1x", () => {
		expect(mapFitTransform({ width: 3000, height: 1600 }, "whole").k).toBe(1);
	});

	it("crops a phone's sides at the edge fit, but keeps it in view vertically", () => {
		const phone = { width: 390, height: 800 };
		expect(scaledWidth(phone, "edge")).toBeCloseTo(MAP_EDGE_MIN_WIDTH);
		const t = mapFitTransform(phone, "edge");
		const box = mapBox(phone);
		expect(t.applyY(box.y)).toBeGreaterThanOrEqual(0);
		expect(t.applyY(box.y + box.height)).toBeLessThanOrEqual(800);
	});

	it("fits the edge view inside the screen on a short laptop", () => {
		const laptop = { width: 1280, height: 600 };
		const t = mapFitTransform(laptop, "edge");
		const box = mapBox(laptop);
		expect(t.applyY(box.y)).toBeCloseTo(MAP_EDGE_MARGIN);
		expect(t.applyY(box.y + box.height)).toBeCloseTo(600 - MAP_EDGE_MARGIN);
	});

	it("rests the low view smaller and lower than the edge one", () => {
		for (const screen of [
			{ width: 1440, height: 900 },
			{ width: 1280, height: 640 },
			{ width: 390, height: 844 },
			{ width: 2560, height: 1440 }
		]) {
			const box = mapBox(screen);
			const edge = mapFitTransform(screen, "edge");
			const low = mapFitTransform(screen, "low");
			const centerY = (t: typeof low) => t.applyY(box.y + box.height / 2);
			expect(low.k).toBeLessThan(edge.k);
			expect(centerY(low)).toBeGreaterThanOrEqual(centerY(edge) - 1e-9);
			expect(low.applyY(box.y)).toBeGreaterThanOrEqual(
				screen.height * MAP_LOW.top - 1e-9
			);
			// runs off the bottom a little at most
			expect(low.applyY(box.y + box.height)).toBeLessThanOrEqual(
				screen.height * (1 + MAP_LOW.overflow) + 1e-9
			);
		}
	});

	it("places the low view by the screen alone, whatever the text", () => {
		const screen = { width: 1440, height: 900 };
		expect(mapFitTransform(screen, "low", 400)).toEqual(
			mapFitTransform(screen, "low", 150)
		);
	});
});
