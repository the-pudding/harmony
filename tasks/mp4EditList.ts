// Keeps a video's picture timing when its audio is re-encoded. The picture is
// copied, but ffmpeg rounds where it starts (its edit list) to a whole frame,
// which moves it up to a frame against the sound.

const boxes = (data: Buffer, start: number, end: number) => {
	const found: { type: string; start: number; end: number }[] = [];
	for (let at = start; at + 8 <= end; ) {
		let size = data.readUInt32BE(at);
		let header = 8;
		if (size === 1) {
			size = Number(data.readBigUInt64BE(at + 8));
			header = 16;
		}
		if (size < header) break;
		const type = data.toString("latin1", at + 4, at + 8);
		found.push({ type, start: at + header, end: at + size });
		at += size;
	}
	return found;
};

const child = (
	data: Buffer,
	parent: { start: number; end: number },
	type: string
) => boxes(data, parent.start, parent.end).find((box) => box.type === type);

const movieBox = (data: Buffer) => {
	const moov = child(data, { start: 0, end: data.length }, "moov");
	if (!moov) throw new Error("not an MP4: no moov box");
	return moov;
};

// The movie's ticks per second, which edit list durations are counted in.
export const movieTimescale = (data: Buffer): number => {
	const mvhd = child(data, movieBox(data), "mvhd")!;
	// version 1 has 64-bit creation and modification times before it
	return data.readUInt32BE(mvhd.start + (data[mvhd.start] === 1 ? 20 : 12));
};

// The video track's edit list box, if it has one.
const videoEditList = (data: Buffer) => {
	for (const trak of boxes(data, movieBox(data).start, movieBox(data).end)) {
		if (trak.type !== "trak") continue;
		const mdia = child(data, trak, "mdia")!;
		const hdlr = child(data, mdia, "hdlr")!;
		if (data.toString("latin1", hdlr.start + 8, hdlr.start + 12) !== "vide") {
			continue;
		}
		const edts = child(data, trak, "edts");
		return edts && child(data, edts, "elst");
	}
};

// encoded with its video track's edit list put back to original's. Both must
// count in the same movie timescale.
export const keepVideoTiming = (original: Buffer, encoded: Buffer): Buffer => {
	const from = videoEditList(original);
	if (!from) return encoded;
	const to = videoEditList(encoded);
	if (!to || to.end - to.start !== from.end - from.start) {
		throw new Error("the video's edit list changed shape");
	}
	const result = Buffer.from(encoded);
	original.copy(result, to.start, from.start, from.end);
	return result;
};
