// Loudness of the app's media, shared by clean-mp3 and its test. Everything
// is brought to one integrated loudness with plain gain (no compression),
// baked into the files because iPhones ignore a web page's volume.
import { execFile } from "child_process";

export const TARGET_LUFS = -20;
export const TOLERANCE_LU = 1;
// A miss small enough not to encode again for.
const RETRY_LU = 0.2;
// The highest true peak gain may take a file to; a little under full scale,
// since re-encoding can overshoot.
export const PEAK_CEILING_DBTP = -0.5;

export type Loudness = { lufs: number; truePeakDb: number };
export type Stretch = { startSeconds: number; endSeconds: number };

// Reads the summary ffmpeg's ebur128=peak=true filter prints.
export const parseEbur128 = (log: string): Loudness => {
	const summary = log.slice(log.lastIndexOf("Summary:"));
	const lufs = summary.match(/I:\s+(-?[\d.]+) LUFS/);
	const peak = summary.match(/Peak:\s+(-?[\d.]+|-inf) dBFS/);
	if (!lufs || !peak) throw new Error("ffmpeg reported no loudness");
	return {
		lufs: Number(lufs[1]),
		truePeakDb: peak[1] === "-inf" ? -Infinity : Number(peak[1])
	};
};

// The gain that brings audio to the target, held back if it would take the
// true peak past the ceiling.
export const gainFor = ({
	lufs,
	truePeakDb
}: Loudness): { gainDb: number; capped: boolean } => {
	const wanted = TARGET_LUFS - lufs;
	const limit = PEAK_CEILING_DBTP - truePeakDb;
	const capped = wanted > 0 && wanted > limit;
	return { gainDb: Math.round((capped ? limit : wanted) * 100) / 100, capped };
};

// Too loud, or too quiet with headroom left to fix it.
export const isOffTarget = ({ lufs, truePeakDb }: Loudness): boolean =>
	lufs > TARGET_LUFS + TOLERANCE_LU ||
	(lufs < TARGET_LUFS - TOLERANCE_LU &&
		truePeakDb < PEAK_CEILING_DBTP - TOLERANCE_LU);

// Measures a file's audio, or one stretch of it (trimmed in the filter: an
// output -ss would still feed the meter what comes before).
export const measureLoudness = (
	file: string,
	stretch?: Stretch
): Promise<Loudness> => {
	const trim = stretch
		? `atrim=start=${stretch.startSeconds}:end=${stretch.endSeconds},`
		: "";
	const args = [
		...["-nostats", "-hide_banner", "-i", file, "-map", "0:a"],
		...["-af", `${trim}ebur128=peak=true:framelog=quiet`, "-f", "null", "-"]
	];
	return new Promise((resolve, reject) => {
		execFile("ffmpeg", args, (error, _stdout, stderr) => {
			if (error) return reject(error);
			try {
				resolve(parseEbur128(stderr));
			} catch (parseError) {
				reject(parseError);
			}
		});
	});
};

// Encodes at the gain that should reach the target, then measures the result
// and encodes once more if it missed: MP3 encoding itself can lose half a LU.
// encode always starts from the untouched source, so nothing is lost twice.
export const encodeToTarget = async ({
	source,
	encode,
	output,
	stretch
}: {
	// the loudness of what's about to be encoded
	source: Loudness;
	encode: (gainDb: number) => void;
	output: string;
	// the stretch of output that plays
	stretch?: Stretch;
}): Promise<{ gainDb: number; capped: boolean }> => {
	const first = gainFor(source);
	encode(first.gainDb);
	const result = await measureLoudness(output, stretch);
	const miss = TARGET_LUFS - result.lufs;
	const headroom = PEAK_CEILING_DBTP - result.truePeakDb;
	const correction = miss > 0 ? Math.min(miss, Math.max(headroom, 0)) : miss;
	if (Math.abs(correction) <= RETRY_LU) return first;
	const gainDb = Math.round((first.gainDb + correction) * 100) / 100;
	encode(gainDb);
	return { gainDb, capped: first.capped };
};
