import { describe, expect, it } from "vitest";
import { keepVideoTiming, movieTimescale } from "./mp4EditList.js";

const box = (type: string, ...parts: Buffer[]): Buffer => {
	const body = Buffer.concat(parts);
	const header = Buffer.alloc(8);
	header.writeUInt32BE(body.length + 8, 0);
	header.write(type, 4, "latin1");
	return Buffer.concat([header, body]);
};

const words = (...values: number[]): Buffer => {
	const buffer = Buffer.alloc(values.length * 4);
	values.forEach((value, i) => buffer.writeUInt32BE(value, i * 4));
	return buffer;
};

// a movie with one track of the given kind, whose one edit starts at mediaTime
const movie = (kind: string, mediaTime: number): Buffer =>
	box(
		"moov",
		box("mvhd", words(0, 0, 0, 1000, 5700)),
		box(
			"trak",
			box("edts", box("elst", words(0, 1, 5700, mediaTime, 0x10000))),
			box(
				"mdia",
				box("hdlr", words(0, 0), Buffer.from(kind, "latin1"), words(0))
			)
		)
	);

describe("keepVideoTiming", () => {
	it("puts the original video edit list back", () => {
		const original = movie("vide", 217775);
		const result = keepVideoTiming(original, movie("vide", 219600));
		expect(result.equals(original)).toBe(true);
	});

	it("leaves an audio track's edit list alone", () => {
		const encoded = movie("soun", 1024);
		expect(keepVideoTiming(movie("soun", 2046), encoded)).toBe(encoded);
	});
});

describe("movieTimescale", () => {
	it("reads the movie header", () => {
		expect(movieTimescale(movie("vide", 0))).toBe(1000);
	});
});
