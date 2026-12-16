import { describe, expect, it } from "vitest";
import { buildSongTable } from "../songTable.js";
import { fixtureSnapshot } from "../testSnapshot.js";
import {
	GATHER_TWEEN_MS,
	gatherCenter,
	gatherSpots,
	makeRoom,
	skyLayout
} from "./sky.js";

const songs = buildSongTable(fixtureSnapshot());
const frame = { width: 1000, height: 600 };
const gather = songs.keys.slice(0, 21);

const px = (x: number, y: number, [cx, cy]: [number, number]) =>
	Math.hypot((x - cx) * frame.width, (y - cy) * frame.height);

describe("sky gather", () => {
	const plain = skyLayout.compute({ songs, frame }, {});
	const gathered = skyLayout.compute({ songs, frame }, { gather });
	const { spots, clearRadius } = gatherSpots(gather.length, frame);
	const center: [number, number] = [
		spots.reduce((sum, [x]) => sum + x, 0) / spots.length,
		spots.reduce((sum, [, y]) => sum + y, 0) / spots.length
	];

	it("puts the gathered songs in a tight clump", () => {
		for (const songKey of gather) {
			const index = songs.indexOf.get(songKey)!;
			const distance = px(gathered.x[index], gathered.y[index], center);
			expect(distance).toBeLessThan(clearRadius);
		}
	});

	it("keeps every other star out of the clump", () => {
		const gatheredSet = new Set(gather);
		for (let index = 0; index < songs.count; index++) {
			if (gatheredSet.has(songs.keys[index])) continue;
			expect(
				px(gathered.x[index], gathered.y[index], center)
			).toBeGreaterThanOrEqual(clearRadius - 6);
		}
	});

	it("moves the others first, then the gathered songs slightly staggered, over a couple of seconds", () => {
		const first = songs.indexOf.get(gather[0])!;
		const last = songs.indexOf.get(gather.at(-1)!)!;
		const other = songs.indexOf.get(songs.keys[songs.count - 1])!;
		expect(gathered.stagger![other]).toBe(0);
		expect(gathered.stagger![first]).toBeLessThan(gathered.stagger![last]);
		expect(gathered.tween).toEqual({
			key: gather.join(","),
			durationMs: GATHER_TWEEN_MS
		});
		expect(GATHER_TWEEN_MS).toBeLessThanOrEqual(2500);
		expect(plain.tween?.key).toBe("");
	});

	it("leaves stars far from the clump where they were", () => {
		expect(makeRoom([0.05, 0.95], clearRadius, frame)).toEqual([0.05, 0.95]);
	});

	it("is the plain sky without songs to gather", () => {
		const empty = skyLayout.compute({ songs, frame }, { gather: [] });
		expect([...empty.x]).toEqual([...plain.x]);
		expect([...empty.y]).toEqual([...plain.y]);
	});
});

describe("sky gather under the text", () => {
	const phone = { width: 390, height: 844 };
	const radius = gatherSpots(21, phone).clearRadius - 14;
	// px from the frame's top to the clump's top and bottom
	const edges = ([, y]: [number, number]) => {
		const center = (1 - y) * phone.height;
		return { top: center - radius, bottom: center + radius };
	};

	it("stays put when the text ends well above it", () => {
		expect(gatherCenter(21, phone, 200)).toEqual(gatherCenter(21, phone));
	});

	it("moves down to just under text that would cover it", () => {
		const { top } = edges(gatherCenter(21, phone, 640));
		expect(top).toBeGreaterThanOrEqual(640);
		expect(top).toBeLessThan(660);
	});

	it("never goes down off the bottom edge", () => {
		const { bottom } = edges(gatherCenter(21, phone, 820));
		expect(phone.height - bottom).toBeGreaterThanOrEqual(16);
	});

	it("clears the other stars around where it moved", () => {
		const center = gatherCenter(21, phone, 640);
		const moved = skyLayout.compute(
			{ songs, frame: phone },
			{ gather, textBottom: 640 }
		);
		const index = songs.indexOf.get(gather[0])!;
		const distance = Math.hypot(
			(moved.x[index] - center[0]) * phone.width,
			(moved.y[index] - center[1]) * phone.height
		);
		expect(distance).toBeLessThan(radius + 1);
	});
});
