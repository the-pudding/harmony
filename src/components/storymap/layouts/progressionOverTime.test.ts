import { describe, expect, it } from "vitest";
import { buildSongTable } from "../songTable.js";
import { fixtureSnapshot } from "../testSnapshot.js";
import type { Guide } from "./types.js";
import {
	containsProgression,
	progressionOverTimeLayout,
	yAxisFor,
	type ProgressionOverTimeParams
} from "./progressionOverTime.js";

const frame = { width: 1000, height: 600 };
const COLOR = "#ff8800";
// In the fixture, songs with index % 3 === 0 have only "I V vi IV"; the
// others also have "vi IV I V". Nobody has "I IV V".
const EVERYONE = "I V vi IV";
const PROGRESSION = "vi IV I V";

// Several songs share each year: 1970 x 14, 1980 x 14, 1990 x 12, the rest
// of the 40 (index 5 included) without a year.
const crowdedSnapshot = () => {
	const snapshot = fixtureSnapshot();
	return {
		...snapshot,
		years: snapshot.songKeys.map((_, i) =>
			i === 5 ? 0 : i < 14 ? 1970 : i < 28 ? 1980 : i < 38 ? 1990 : 0
		)
	};
};

const params = (
	overrides: Partial<ProgressionOverTimeParams> = {}
): ProgressionOverTimeParams => ({
	progression: PROGRESSION,
	color: COLOR,
	highlight: null,
	axisProgressions: [],
	featured: [],
	annotations: [],
	...overrides
});

const run = (
	snapshot: ReturnType<typeof fixtureSnapshot>,
	overrides: Partial<ProgressionOverTimeParams> = {}
) => {
	const songs = buildSongTable(snapshot);
	const layout = progressionOverTimeLayout.compute(
		{ songs, frame },
		params(overrides)
	);
	return { songs, layout };
};

describe("progressionOverTime layout", () => {
	it("places only dated songs with the progression, inside the frame", () => {
		for (const snapshot of [fixtureSnapshot(), crowdedSnapshot()]) {
			const { songs, layout } = run(snapshot);
			let placed = 0;
			for (let index = 0; index < songs.count; index++) {
				if (
					songs.year[index] > 0 &&
					containsProgression(songs, index, PROGRESSION)
				) {
					placed++;
					for (const value of [layout.x[index], layout.y[index]]) {
						expect(value).toBeGreaterThanOrEqual(0);
						expect(value).toBeLessThanOrEqual(1);
					}
					expect(layout.fill![index]).toMatch(/^rgb\(/);
				} else {
					expect(layout.x[index]).toBeNaN();
					expect(layout.y[index]).toBeNaN();
				}
			}
			expect(placed).toBeGreaterThan(0);
		}
	});

	it.each([
		["there is no progression", null],
		["nobody has the progression", "I IV V"]
	])("places no one when %s", (_, progression) => {
		const { layout } = run(crowdedSnapshot(), { progression });
		expect(Array.from(layout.x).every(Number.isNaN)).toBe(true);
	});

	it("stacks each year's songs as high as their share, on an axis topped by the highest share", () => {
		const { songs, layout } = run(crowdedSnapshot());
		const top = Math.max(
			...[1970, 1980, 1990].map((year) => {
				const members = Array.from(songs.year.keys()).filter(
					(i) => songs.year[i] === year
				);
				return (
					members.filter((i) => containsProgression(songs, i, PROGRESSION))
						.length / members.length
				);
			})
		);
		const ticks = layout.guides.flatMap((g) =>
			g.kind === "label" && g.id?.startsWith("progressionOverTime:y:")
				? [g.text]
				: []
		);
		expect(ticks[0]).toBe("0%");
		const { step } = yAxisFor(top);
		expect(ticks).toHaveLength(Math.floor(top / step + 1e-9) + 1);
	});

	it("keeps the axis when the progression changes, given the same axis progressions", () => {
		const axisProgressions = [PROGRESSION, EVERYONE];
		const ticksOf = (progression: string) =>
			run(crowdedSnapshot(), { progression, axisProgressions })
				.layout.guides.filter((g) => g.kind === "label")
				.filter((g) => "id" in g && g.id?.startsWith("progressionOverTime:y:"));
		expect(ticksOf(PROGRESSION)).toEqual(ticksOf(EVERYONE));
	});

	it("ticks the axis at a round step up to exactly the highest share", () => {
		expect(yAxisFor(0.23)).toEqual({ top: 0.23, step: 0.05 });
		expect(yAxisFor(0.08)).toEqual({ top: 0.08, step: 0.02 });
		expect(yAxisFor(1)).toEqual({ top: 1, step: 0.2 });
	});

	it("puts later years further right", () => {
		const { songs, layout } = run(fixtureSnapshot(), {
			progression: EVERYONE
		});
		const placed = Array.from({ length: songs.count }, (_, i) => i)
			.filter((i) => songs.year[i] > 0)
			.sort((a, b) => songs.year[a] - songs.year[b]);
		for (let i = 1; i < placed.length; i++) {
			expect(layout.x[placed[i]]).toBeGreaterThan(layout.x[placed[i - 1]]);
		}
	});

	it("is deterministic", () => {
		const first = run(crowdedSnapshot(), {
			highlight: { start: 1980, end: 1990 }
		}).layout;
		const second = run(crowdedSnapshot(), {
			highlight: { start: 1980, end: 1990 }
		}).layout;
		expect(second).toEqual(first);
	});

	it("keeps each song in its year's column when the progression changes", () => {
		const snapshot = crowdedSnapshot();
		const songs = buildSongTable(snapshot);
		const a = run(snapshot, { progression: PROGRESSION }).layout;
		const b = run(snapshot, { progression: EVERYONE }).layout;
		const years = [1970, 1980, 1990];
		const xRange = (layout: typeof a, year: number) => {
			const xs = Array.from({ length: songs.count }, (_, i) => i)
				.filter((i) => songs.year[i] === year && !Number.isNaN(layout.x[i]))
				.map((i) => layout.x[i]);
			return [Math.min(...xs), Math.max(...xs)];
		};
		for (const layout of [a, b]) {
			for (let i = 1; i < years.length; i++) {
				expect(xRange(layout, years[i])[0]).toBeGreaterThan(
					xRange(layout, years[i - 1])[1]
				);
			}
		}
		for (const year of years) {
			const [aLeft, aRight] = xRange(a, year);
			const [bLeft, bRight] = xRange(b, year);
			expect(aLeft).toBeGreaterThanOrEqual(bLeft - 1e-6);
			expect(aRight).toBeLessThanOrEqual(bRight + 1e-6);
		}
	});

	it("draws a trend line of each year's share, and none without a progression", () => {
		const { songs, layout } = run(crowdedSnapshot());
		const trend = layout.guides.find((g) => g.kind === "line");
		expect(trend).toMatchObject({ id: "progressionOverTime:trend" });
		if (trend?.kind !== "line") throw new Error("no trend line");
		const years = [...new Set(songs.year)].filter((year) => year > 0).sort();
		expect(trend.points).toHaveLength(years.length);
		const shares = years.map((year) => {
			const inYear = Array.from(songs.year.keys()).filter(
				(i) => songs.year[i] === year
			);
			return (
				inYear.filter((i) => containsProgression(songs, i, PROGRESSION))
					.length / inYear.length
			);
		});
		// Higher share, higher point; x runs with the years.
		for (let i = 1; i < years.length; i++) {
			expect(trend.points[i].x).toBeGreaterThan(trend.points[i - 1].x);
			expect(Math.sign(trend.points[i].y - trend.points[i - 1].y)).toBe(
				Math.sign(shares[i] - shares[i - 1])
			);
		}
		const none = run(crowdedSnapshot(), { progression: null }).layout;
		expect(none.guides.some((g) => g.kind === "line")).toBe(false);
	});

	describe("highlight", () => {
		const highlight = { start: 1980, end: 1990 };
		const idOf = (guide: Guide) => ("id" in guide ? guide.id : undefined);
		const idsOf = (guides: readonly Guide[]) => guides.map(idOf);

		const textOf = (guides: readonly Guide[], id: string) =>
			(
				guides.find((g) => idOf(g) === `progressionOverTime:peak:${id}`) as
					| { text: string }
					| undefined
			)?.text;

		it("notes the peak year's share of matching songs", () => {
			const { songs, layout } = run(crowdedSnapshot(), { highlight });
			const inYear = Array.from({ length: songs.count }, (_, i) => i).filter(
				(i) => songs.year[i] === 1980
			);
			const matching = inYear.filter((i) =>
				containsProgression(songs, i, PROGRESSION)
			);
			expect(matching.length).toBeGreaterThan(0);
			expect(matching.length).toBeLessThan(inYear.length);
			const share = Math.round((matching.length / inYear.length) * 100);
			expect(textOf(layout.guides, "share")).toBe(`${share}%`);
			expect(
				(
					layout.guides.find(
						(g) => idOf(g) === "progressionOverTime:peak:share"
					) as { suffix?: { text: string } }
				).suffix?.text
			).toBe("of songs");
			expect(textOf(layout.guides, "peak")).toBe("At its 1980 peak,");
			expect(textOf(layout.guides, "used")).toBe("used");
			expect(
				(
					layout.guides.find(
						(g) => idOf(g) === "progressionOverTime:peak:used"
					) as { suffix?: { text: string } }
				).suffix?.text
			).toBe(PROGRESSION);
			expect(textOf(layout.guides, "once")).toBe("at least once");
		});

		it("thickens the trend line over the highlighted years", () => {
			const { layout } = run(crowdedSnapshot(), { highlight });
			const trend = layout.guides.find((g) => g.kind === "line") as {
				emphasis: { start: number; end: number };
			};
			expect(trend.emphasis.start).toBeGreaterThan(0);
			expect(trend.emphasis.end).toBeGreaterThan(trend.emphasis.start);
			expect(trend.emphasis.end).toBeLessThanOrEqual(1);
		});

		it("has no highlight guides when highlight is null", () => {
			const { layout } = run(crowdedSnapshot(), { highlight: null });
			const ids = idsOf(layout.guides!);
			expect(ids).not.toContain("progressionOverTime:peak:share");
			expect(ids.some((id) => id?.startsWith("progressionOverTime:y:"))).toBe(
				true
			);
		});
	});

	it("sits every year's bottom row on the same line", () => {
		const { songs, layout } = run(crowdedSnapshot());
		const lowest = new Map<number, number>();
		for (let index = 0; index < songs.count; index++) {
			if (Number.isNaN(layout.y[index])) continue;
			const year = songs.year[index];
			lowest.set(year, Math.min(lowest.get(year) ?? 1, layout.y[index]));
		}
		expect(lowest.size).toBeGreaterThan(1);
		expect(new Set([...lowest.values()].map((y) => y.toFixed(5))).size).toBe(1);
	});

	it("puts a featured song atop its year's stack", () => {
		const songs = buildSongTable(crowdedSnapshot());
		const year = 1980;
		const column = [...Array(songs.count).keys()].filter(
			(index) =>
				songs.year[index] === year &&
				containsProgression(songs, index, PROGRESSION)
		);
		expect(column.length).toBeGreaterThan(1);
		for (const featuredIndex of [column[0], column[column.length - 1]]) {
			const { layout } = run(crowdedSnapshot(), {
				featured: [songs.keys[featuredIndex]]
			});
			const top = Math.max(...column.map((index) => layout.y[index]));
			expect(layout.y[featuredIndex]).toBe(top);
		}
	});

	it("marks an annotation's year with guides that enter last", () => {
		const { layout } = run(crowdedSnapshot(), {
			annotations: [{ year: 1985, text: "a note" }]
		});
		const notes = layout.guides!.filter((g) =>
			("id" in g ? g.id : undefined)?.startsWith(
				"progressionOverTime:annotation:1985"
			)
		);
		expect(notes).toHaveLength(3);
		for (const note of notes)
			expect((note as { enter?: number }).enter).toBe(2);
	});
});
