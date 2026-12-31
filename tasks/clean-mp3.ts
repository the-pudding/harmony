// Cuts each synced song's full MP3 down to the stretch the app plays, and
// brings every audio and video file the app ships to one loudness.
//
//   npm run clean-mp3             re-save VBR songs as CBR, cut new or changed
//                                 clips, fix anything off the loudness target
//   npm run clean-mp3 -- --check  list what's out of date or off the target and
//                                 exit 1 if anything is (changes nothing)
//
// Full songs live in full-synced-songs (gitignored, kept on your machine):
// the Record tab of /demo/record plays them, and every chord and region time
// is in their seconds. This writes a clip of each song that has synced chords
// to static/assets/audio/synced-songs, from CLIP_PADDING_SECONDS before the
// earliest time the app can play it to that long after the latest (see
// neededClipRanges), and lists where each clip starts in
// src/data/syncedSongClips.json so the app can play it in song time.
//
// A clip is cut again when its full song changes or its region outgrows it,
// so run this after adding songs or saving new regions. Clips of songs that
// no longer have synced chords are removed. Without its full song here, a
// clip is kept as it is, and only reported if it needs cutting again.
//
// Loudness: everything is gained to TARGET_LUFS (loudness.ts), measured over
// the stretch that plays. A clip is gained in the encode that cuts it. Any
// other file that's off (an isolated chord, the stems, a video's sound, a clip
// with no full song here) is re-encoded in place, its original kept in
// .audio-backups/<time>/; a video's picture is copied untouched. `npm run
// build` fails on any file that's off (check-loudness.ts). Measurements are
// kept in src/data/mediaLoudness.json: commit it with the files.
//
// Clips and full songs are constant bitrate (CBR): browsers can't seek
// accurately in a variable-bitrate MP3 (it only carries a rough 100-point
// index), so a jump can land a second or more away while currentTime still
// reports the asked-for time, and synced chords drift. VBR full songs are
// re-saved as CBR, originals kept in .audio-backups/<time>/; re-check the
// chord times of any that already had synced chords, in /demo/record, since
// they may have been tapped against the drift.
//
// Needs ffmpeg (brew install ffmpeg).
import { execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import { type SyncedSongClip } from "../src/data/syncedSongClips.js";
import { parseSyncedSongAudioFile } from "../src/data/syncedSongs.js";
import {
	encodeToTarget,
	measureLoudness,
	TARGET_LUFS,
	type Stretch
} from "./loudness.js";
import {
	ASSET_DIR,
	checkMedia,
	CLIP_DIR,
	hasFfmpeg,
	listMedia,
	loadClipManifest,
	loadSyncedSongs,
	round3,
	sha1Of,
	writeClipManifest,
	type MediaFile,
	type OffTarget
} from "./media.js";
import { keepVideoTiming, movieTimescale } from "./mp4EditList.js";

const FULL_SONG_DIR = "full-synced-songs";
const BACKUP_ROOT = ".audio-backups";
const BITRATE = "160k";
// The least a video's sound is re-encoded at.
const VIDEO_AUDIO_BITRATE = 192_000;
// Slack around each clip, so a small region edit doesn't need a re-cut.
const CLIP_PADDING_SECONDS = 1;
// Bytes searched for a VBR tag after any ID3v2 tag (it's in the first frame).
const HEADER_SEARCH_BYTES = 8192;

// Size of a leading ID3v2 tag (cover art can make it large), or 0.
const id3v2Size = (buffer: Buffer): number => {
	if (buffer.toString("latin1", 0, 3) !== "ID3") return 0;
	const size =
		((buffer[6] & 0x7f) << 21) |
		((buffer[7] & 0x7f) << 14) |
		((buffer[8] & 0x7f) << 7) |
		(buffer[9] & 0x7f);
	const hasFooter = (buffer[5] & 0x10) !== 0;
	return 10 + size + (hasFooter ? 10 : 0);
};

// A Xing or VBRI tag marks a VBR file; LAME's Info tag or no tag, CBR.
const isVbr = (file: string): boolean => {
	const fd = fs.openSync(file, "r");
	try {
		const head = Buffer.alloc(10);
		fs.readSync(fd, head, 0, 10, 0);
		const frame = Buffer.alloc(HEADER_SEARCH_BYTES);
		const read = fs.readSync(fd, frame, 0, frame.length, id3v2Size(head));
		const text = frame.toString("latin1", 0, read);
		return text.includes("Xing") || text.includes("VBRI");
	} finally {
		fs.closeSync(fd);
	}
};

const durationOf = (file: string): number =>
	Number(
		execFileSync(
			"ffprobe",
			[
				"-v",
				"error",
				"-show_entries",
				"format=duration",
				"-of",
				"default=nw=1:nk=1",
				file
			],
			{ encoding: "utf8" }
		).trim()
	);

// Encodes file (from startSeconds for durationSeconds, at gainDb, if given) to
// a CBR MP3 at output, via a temp file so a failure leaves output as it was.
const encode = (
	file: string,
	output: string,
	{
		cut,
		gainDb,
		bitrate = BITRATE
	}: {
		cut?: { startSeconds: number; durationSeconds: number };
		gainDb?: number;
		bitrate?: string;
	} = {}
) => {
	// a leading dot keeps the temp file out of the folder's song list
	const temp = path.join(
		path.dirname(output),
		`.clean-${process.pid}-${path.basename(output)}`
	);
	try {
		execFileSync(
			"ffmpeg",
			[
				"-y",
				"-v",
				"error",
				"-i",
				file,
				// after -i, so the cut is sample-accurate rather than snapped to
				// the nearest frame
				...(cut
					? ["-ss", `${cut.startSeconds}`, "-t", `${cut.durationSeconds}`]
					: []),
				...(gainDb === undefined ? [] : ["-af", `volume=${gainDb}dB`]),
				// audio only: drops cover art, which isn't needed. The other tags go
				// too: an iTunes encoder delay (iTunSMPB) copied onto a new
				// encode makes Apple players start it early
				"-map",
				"0:a",
				"-map_metadata",
				"-1",
				"-codec:a",
				"libmp3lame",
				"-b:a",
				bitrate,
				temp
			],
			{ stdio: ["ignore", "ignore", "inherit"] }
		);
		if (isVbr(temp)) throw new Error("ffmpeg's output is still VBR");
		fs.renameSync(temp, output);
	} finally {
		fs.rmSync(temp, { force: true });
	}
};

const audioBitrateOf = (file: string): number =>
	Number(
		execFileSync(
			"ffprobe",
			[
				...["-v", "error", "-select_streams", "a:0"],
				...["-show_entries", "stream=bit_rate", "-of", "default=nw=1:nk=1"],
				file
			],
			{ encoding: "utf8" }
		).trim()
	);

// Re-encodes a video's sound at gainDb, copying its picture.
const encodeVideo = (file: string, output: string, gainDb: number) => {
	const original = fs.readFileSync(file);
	const temp = path.join(
		path.dirname(output),
		`.clean-${process.pid}-${path.basename(output)}`
	);
	const bitrate = Math.max(audioBitrateOf(file), VIDEO_AUDIO_BITRATE);
	const faststart = original.indexOf("moov") < original.indexOf("mdat");
	try {
		execFileSync(
			"ffmpeg",
			[
				...["-y", "-v", "error", "-i", file, "-map", "0", "-c:v", "copy"],
				...["-c:a", "aac", "-b:a", `${bitrate}`, "-af", `volume=${gainDb}dB`],
				...["-movie_timescale", `${movieTimescale(original)}`],
				...(faststart ? ["-movflags", "+faststart"] : []),
				temp
			],
			{ stdio: ["ignore", "ignore", "inherit"] }
		);
		fs.writeFileSync(temp, keepVideoTiming(original, fs.readFileSync(temp)));
		fs.renameSync(temp, output);
	} finally {
		fs.rmSync(temp, { force: true });
	}
};

// Encodes source over a shipped file, at gainDb, keeping its format.
const reencode = (source: string, output: string, gainDb: number) => {
	if (/\.mp4$/i.test(output)) return encodeVideo(source, output, gainDb);
	if (!/\.mp3$/i.test(output)) {
		throw new Error("only MP3 and MP4 can be fixed: convert it to one");
	}
	const bitrate = `${audioBitrateOf(source)}`;
	encode(source, output, { gainDb, bitrate });
};

// Brings files that aren't cut from a full song to the target, re-encoding
// each from a copy of itself kept in backupDir. Returns those that failed.
const normalizeInPlace = async (
	offTarget: OffTarget[],
	backupDir: string
): Promise<string[]> => {
	const failed: string[] = [];
	const backUp = (media: MediaFile) => {
		const source = path.join(backupDir, media.path);
		fs.mkdirSync(path.dirname(source), { recursive: true });
		fs.copyFileSync(path.join(ASSET_DIR, media.path), source);
		return source;
	};
	const normalize = async (media: MediaFile): Promise<number | null> => {
		try {
			const source = backUp(media);
			const output = path.join(ASSET_DIR, media.path);
			const { gainDb, capped } = await encodeToTarget({
				source: await measureLoudness(source, media.stretch),
				encode: (gainDb) => reencode(source, output, gainDb),
				output,
				stretch: media.stretch
			});
			console.log(
				`normalized ${media.path} (${gainDb} dB` +
					`${capped ? ", held so it doesn't clip" : ""})`
			);
			return gainDb;
		} catch (error) {
			failed.push(media.path);
			console.error(`failed ${media.path}: ${(error as Error).message}`);
			return null;
		}
	};

	for (const media of offTarget) {
		if (media.kind === "clip" || media.kind === "other") {
			await normalize(media);
		}
	}
	// The stems share one gain, set by their mix. With the mix already on
	// target, new parts are taken to be in balance with it.
	const mix = offTarget.find((media) => media.kind === "stemMix");
	if (mix) {
		const gainDb = await normalize(mix);
		if (gainDb === null) return failed;
		for (const media of listMedia()) {
			if (media.kind !== "stemPart") continue;
			const source = backUp(media);
			reencode(source, path.join(ASSET_DIR, media.path), gainDb);
			console.log(`normalized ${media.path} (${gainDb} dB, the mix's)`);
		}
	}
	return failed;
};

const listMp3s = (dir: string): string[] =>
	fs.existsSync(dir)
		? fs
				.readdirSync(dir)
				.filter((name) => !name.startsWith(".") && /\.mp3$/i.test(name))
				.sort()
		: [];

const main = async () => {
	const checkOnly = process.argv.includes("--check");
	if (!hasFfmpeg()) {
		console.error("ffmpeg isn't installed: brew install ffmpeg");
		process.exitCode = 1;
		return;
	}

	const { files, ranges } = loadSyncedSongs();
	const fileBySongKey = new Map(files.map((file) => [file.songKey, file]));
	const fullSongs = listMp3s(FULL_SONG_DIR);
	const fullSongBySongKey = new Map(
		fullSongs.flatMap((name) => {
			const audio = parseSyncedSongAudioFile(name);
			return audio ? [[audio.songKey, name] as const] : [];
		})
	);

	const vbrFullSongs = fullSongs.filter((name) =>
		isVbr(path.join(FULL_SONG_DIR, name))
	);
	const manifest = loadClipManifest();
	const nextManifest: Record<string, SyncedSongClip> = {};
	const toCut: { songKey: string; reason: string }[] = [];
	const missingFullSongs: string[] = [];
	let keptWithoutFullSong = 0;
	for (const [songKey, range] of ranges) {
		const audioFile = fileBySongKey.get(songKey)!.audioFile;
		const fullSong = fullSongBySongKey.get(songKey);
		const entry = manifest[songKey];
		if (!fullSong) {
			// keep what's here: dropping the entry would break its playback
			if (entry) nextManifest[songKey] = entry;
			if (
				entry &&
				fs.existsSync(path.join(CLIP_DIR, audioFile)) &&
				range.startSeconds >= entry.offsetSeconds &&
				range.endSeconds <= entry.endSeconds
			) {
				keptWithoutFullSong++;
			} else missingFullSongs.push(audioFile);
			continue;
		}
		const reason = !entry
			? "new"
			: !fs.existsSync(path.join(CLIP_DIR, audioFile))
				? "clip file missing"
				: vbrFullSongs.includes(fullSong) ||
					  entry.fullSongSha1 !== sha1Of(path.join(FULL_SONG_DIR, fullSong))
					? "full song changed"
					: entry.bitrate !== BITRATE
						? "bitrate changed"
						: range.startSeconds < entry.offsetSeconds ||
							  range.endSeconds > entry.endSeconds
							? "region outgrew the clip"
							: null;
		if (reason) toCut.push({ songKey, reason });
		else nextManifest[songKey] = entry;
	}

	const wanted = new Set(
		[...ranges.keys()].map((songKey) => fileBySongKey.get(songKey)!.audioFile)
	);
	const strayClips = listMp3s(CLIP_DIR).filter((name) => !wanted.has(name));
	const unsynced = [...fullSongBySongKey.keys()].filter(
		(songKey) => !ranges.has(songKey)
	);

	console.log(
		`${fullSongs.length} full songs, ${ranges.size} with synced chords, ` +
			`${ranges.size - toCut.length - missingFullSongs.length} clips up to date.`
	);
	if (keptWithoutFullSong > 0) {
		console.log(
			`${keptWithoutFullSong} of them have no full song in ${FULL_SONG_DIR}, ` +
				"so their full song can't be checked for changes."
		);
	}
	if (unsynced.length > 0) {
		console.log(`${unsynced.length} without synced chords yet (no clip):`);
		for (const songKey of unsynced) console.log(`  ${songKey}`);
	}
	if (missingFullSongs.length > 0) {
		console.error(
			`${missingFullSongs.length} to cut with no full song in ${FULL_SONG_DIR}:`
		);
		for (const name of missingFullSongs) console.error(`  ${name}`);
	}
	const report = (label: string, items: string[]) => {
		if (items.length === 0) return;
		console.log(`${label}:`);
		for (const item of items) console.log(`  ${item}`);
	};
	report("variable-bitrate full songs", vbrFullSongs);
	report(
		"clips to cut",
		toCut.map(({ songKey, reason }) => `${songKey} (${reason})`)
	);
	report("clips to remove", strayClips);

	if (checkOnly) {
		const { offTarget } = await checkMedia({ record: false });
		report(
			`off the ${TARGET_LUFS} LUFS target`,
			offTarget.map(({ path, level }) => `${path} (${level})`)
		);
		const outOfDate =
			vbrFullSongs.length + toCut.length + strayClips.length > 0 ||
			missingFullSongs.length + offTarget.length > 0;
		if (outOfDate) console.log("\nRun npm run clean-mp3 to fix.");
		process.exitCode = outOfDate ? 1 : 0;
		return;
	}

	const failed: string[] = [];
	const stamp = new Date().toISOString().replace(/[:.]/g, "-");
	const backupDir = path.join(BACKUP_ROOT, stamp);
	if (vbrFullSongs.length > 0) {
		fs.mkdirSync(backupDir, { recursive: true });
		for (const name of vbrFullSongs) {
			const file = path.join(FULL_SONG_DIR, name);
			try {
				fs.copyFileSync(file, path.join(backupDir, name));
				encode(file, file);
				console.log(`re-saved ${name} as CBR`);
			} catch (error) {
				failed.push(name);
				console.error(`failed ${name}: ${(error as Error).message}`);
			}
		}
		console.log(
			`Originals in ${backupDir}/. Re-check the chord times of any of these ` +
				"that already have synced chords, in /demo/record."
		);
	}

	// Cuts a song's clip from its full song, at the target loudness.
	const cut = async (songKey: string) => {
		const fullSong = path.join(FULL_SONG_DIR, fullSongBySongKey.get(songKey)!);
		const { audioFile } = fileBySongKey.get(songKey)!;
		const output = path.join(CLIP_DIR, audioFile);
		const range = ranges.get(songKey)!;
		// a clip that only needs its level changed keeps its cut
		const entry = nextManifest[songKey];
		const offsetSeconds =
			entry?.offsetSeconds ??
			round3(Math.max(0, range.startSeconds - CLIP_PADDING_SECONDS));
		const endSeconds =
			entry?.endSeconds ??
			round3(
				Math.min(durationOf(fullSong), range.endSeconds + CLIP_PADDING_SECONDS)
			);
		const clipStretch: Stretch = {
			startSeconds: round3(range.startSeconds - offsetSeconds),
			endSeconds: round3(range.endSeconds - offsetSeconds)
		};
		// loudness of what plays; peak of everything the file will hold
		const { lufs } = await measureLoudness(fullSong, range);
		const { truePeakDb } = await measureLoudness(fullSong, {
			startSeconds: offsetSeconds,
			endSeconds
		});
		const { gainDb, capped } = await encodeToTarget({
			source: { lufs, truePeakDb },
			encode: (gainDb) =>
				encode(fullSong, output, {
					cut: {
						startSeconds: offsetSeconds,
						durationSeconds: round3(endSeconds - offsetSeconds)
					},
					gainDb
				}),
			output,
			stretch: clipStretch
		});
		nextManifest[songKey] = {
			offsetSeconds,
			endSeconds,
			fullSongSha1: sha1Of(fullSong),
			bitrate: BITRATE
		};
		console.log(
			`cut ${audioFile} (${offsetSeconds}s to ${endSeconds}s, ${gainDb} dB` +
				`${capped ? ", held so it doesn't clip" : ""})`
		);
	};
	const tryCut = async (songKey: string) => {
		try {
			await cut(songKey);
		} catch (error) {
			const { audioFile } = fileBySongKey.get(songKey)!;
			failed.push(audioFile);
			// keep the old clip's entry, if it still has one
			if (manifest[songKey]) nextManifest[songKey] = manifest[songKey];
			console.error(`failed ${audioFile}: ${(error as Error).message}`);
		}
	};

	fs.mkdirSync(CLIP_DIR, { recursive: true });
	for (const { songKey } of toCut) await tryCut(songKey);

	for (const name of strayClips) {
		fs.rmSync(path.join(CLIP_DIR, name));
		console.log(`removed ${name}`);
	}

	writeClipManifest(nextManifest);

	// Then anything off the loudness target: re-cut where the full song is
	// here, otherwise fixed where it is.
	const { offTarget } = await checkMedia({ record: false });
	const inPlace: OffTarget[] = [];
	for (const media of offTarget) {
		if (media.songKey && fullSongBySongKey.has(media.songKey)) {
			await tryCut(media.songKey);
		} else inPlace.push(media);
	}
	writeClipManifest(nextManifest);
	failed.push(...(await normalizeInPlace(inPlace, backupDir)));
	if (fs.existsSync(backupDir)) {
		console.log(`Originals of what was re-encoded are in ${backupDir}/.`);
	}
	const after = await checkMedia({
		record: true,
		recordStemParts: failed.length === 0
	});
	report(
		`still off the ${TARGET_LUFS} LUFS target`,
		after.offTarget.map(({ path, level }) => `${path} (${level})`)
	);
	if (failed.length + missingFullSongs.length + after.offTarget.length > 0) {
		process.exitCode = 1;
	}
};

main();
