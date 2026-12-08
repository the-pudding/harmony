// A group of songs (e.g. an artist's) joined like a constellation: the
// shortest set of lines that connects them all (a minimum spanning tree),
// so each song links to a near neighbor and none crosses the map twice.
import type { Point2D } from "../types.js";
import { screenOfIndex, type Scene } from "./scene.js";

const LINE_COLOR = "#ffffff";
const LINE_ALPHA = 0.35;
const LINE_WIDTH = 1;

// Pairs of indexes into points, n - 1 of them (Prim's algorithm; groups
// are small, so O(n²) is fine).
export const constellationEdges = (
	points: readonly Point2D[]
): [number, number][] => {
	const count = points.length;
	if (count < 2) return [];
	const inTree = new Array<boolean>(count).fill(false);
	const nearest = new Array<number>(count).fill(Infinity);
	const parent = new Array<number>(count).fill(-1);
	const edges: [number, number][] = [];
	nearest[0] = 0;
	for (let step = 0; step < count; step++) {
		let next = -1;
		for (let i = 0; i < count; i++) {
			if (!inTree[i] && (next === -1 || nearest[i] < nearest[next])) next = i;
		}
		inTree[next] = true;
		if (parent[next] !== -1) edges.push([parent[next], next]);
		for (let i = 0; i < count; i++) {
			if (inTree[i]) continue;
			const distance = Math.hypot(
				points[i].x - points[next].x,
				points[i].y - points[next].y
			);
			if (distance < nearest[i]) {
				nearest[i] = distance;
				parent[i] = next;
			}
		}
	}
	return edges;
};

// Draws the lines between the songs at these indexes, each as faint as its
// fainter end.
export const drawConstellation = (
	scene: Scene,
	indexes: readonly number[]
): void => {
	const shown = indexes.filter((index) => scene.alpha[index] > 0);
	const points = shown.map((index) => screenOfIndex(scene, index));
	const { context } = scene;
	const baseAlpha = context.globalAlpha;
	context.strokeStyle = LINE_COLOR;
	context.lineWidth = LINE_WIDTH;
	context.setLineDash([]);
	for (const [a, b] of constellationEdges(points)) {
		context.globalAlpha =
			baseAlpha *
			LINE_ALPHA *
			Math.min(scene.alpha[shown[a]], scene.alpha[shown[b]]);
		context.beginPath();
		context.moveTo(points[a].x, points[a].y);
		context.lineTo(points[b].x, points[b].y);
		context.stroke();
	}
	context.globalAlpha = baseAlpha;
};
