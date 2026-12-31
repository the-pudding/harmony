// Every audio and video file the app ships, and whether each is at the
// loudness target. Shared by clean-mp3, which fixes them, and check-loudness,
// which stops a build that has one off. Works from committed files alone.
import { execFileSync } from "child_process";
import { createHash } from "crypto";
import { csvParse } from "d3";
import fs from "fs";
import os from "os";
import path from "path";
import { STEM_CLIP_START } from "../src/data/dontStopBelievinStems.js";
import { signatureSongs } from "../src/data/signatureSongs.js";
import {
	neededClipRanges,
	type SyncedSongClip
} from "../src/data/syncedSongClips.js";
import {
	isSyncedSongFile,
	type SyncedSongFile
} from "../src/data/syncedSongs.js";
import { parseReferenceRows } from "../src/data/syncedSongReference.js";
import {
	isOffTarget,
	measureLoudness,
	type Loudness,
	type Stretch
} from "./loudness.js";

export const ASSET_DIR = "static/assets";
export const CLIP_DIR = `${ASSET_DIR}/audio/synced-songs`;
export const CLIP_MANIFEST_FILE = "src/data/syncedSongClips.json";
const DATA_DIR = "src/data/synced-songs";
// What each file measured, by its hash, so only new ones are measured again.
const LOUDNESS_FILE = "src/data/mediaLoudness.json";
const MEDIA_FILE = /\.(mp3|mp4|m4a|aac|wav|ogg|webm)$/i;
const STEM_DIR = "audio/dont-stop-believin";
const STEM_SONG_KEY = "journey__don-t-stop-believin";

// The three stems are the mix and its two parts, played one at a time. The
// mix is brought to the target and the parts take the same gain, so switching
// between them keeps their balance; a part's own loudness doesn't matter.
export type MediaKind = "clip" | "stemMix" | "stemPart" | "other";

export type MediaFile = {
	// relative to ASSET_DIR
	path: string;
	kind: MediaKind;
	songKey?: string;
	// the part that plays, in the file's own seconds (all of it if absent)
	stretch?: Stretch;
};

type Entry = { sha1: string } & Partial<Stretch> & Partial<Loudness>;

export type OffTarget = MediaFile & { level: string };

export const round3 = (seconds: number): number =>
	Math.round(seconds * 1000) / 1000;

export const hasFfmpeg = (): boolean => {
	try {
		execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
		return true;
	} catch {
		return false;
	}
};

export const sha1Of = (file: string): string =>
	createHash("sha1").update(fs.readFileSync(file)).digest("hex");

// Runs task over items, a few at a time (each may start an ffmpeg).
export const forEachInParallel = async <T>(
	items: T[],
	task: (item: T) => Promise<void>
): Promise<void> => {
	const queue = [...items];
	await Promise.all(
		Array.from({ length: os.availableParallelism() }, async () => {
			for (let item = queue.shift(); item; item = queue.shift()) {
				await task(item);
			}
		})
	);
};

const readJson = <T>(file: string): Record<string, T> =>
	fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : {};

const writeJson = (file: string, value: Record<string, unknown>): void => {
	const sorted = Object.fromEntries(
		Object.entries(value).sort(([a], [b]) => a.localeCompare(b))
	);
	fs.writeFileSync(file, `${JSON.stringify(sorted, null, "\t")}\n`);
};

export const loadClipManifest = (): Record<string, SyncedSongClip> =>
	readJson<SyncedSongClip>(CLIP_MANIFEST_FILE);

export const writeClipManifest = (
	manifest: Record<string, SyncedSongClip>
): void => writeJson(CLIP_MANIFEST_FILE, manifest);

// The synced songs' data, and the stretch of each that the app can play.
export const loadSyncedSongs = () => {
	const files: SyncedSongFile[] = fs
		.readdirSync(DATA_DIR)
		.filter((name) => name.endsWith(".json"))
		.map((name) =>
			JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), "utf8"))
		)
		.filter(isSyncedSongFile);
	const ranges = neededClipRanges({
		files,
		rows: parseReferenceRows(
			csvParse(fs.readFileSync(path.join(DATA_DIR, "reference.csv"), "utf8"))
		),
		signatures: signatureSongs
	});
	return { files, ranges };
};

// Anything media-like under ASSET_DIR, so a new folder is covered too.
export const listMedia = (): MediaFile[] => {
	const { files, ranges } = loadSyncedSongs();
	const manifest = loadClipManifest();
	const clipSongKey = new Map(
		files.map((file) => [
			path.join(path.relative(ASSET_DIR, CLIP_DIR), file.audioFile),
			file.songKey
		])
	);
	const stemSong = files.find((file) => file.songKey === STEM_SONG_KEY)!;
	const stemStretch = {
		startSeconds: 0,
		endSeconds: round3(stemSong.region.endSeconds - STEM_CLIP_START)
	};
	const describe = (file: string): MediaFile => {
		if (path.dirname(file) === STEM_DIR) {
			const kind = path.basename(file) === "all.mp3" ? "stemMix" : "stemPart";
			return { path: file, kind, stretch: stemStretch };
		}
		const songKey = clipSongKey.get(file);
		if (!songKey) return { path: file, kind: "other" };
		const range = ranges.get(songKey);
		const offset = manifest[songKey]?.offsetSeconds;
		const stretch =
			range && offset !== undefined
				? {
						startSeconds: round3(range.startSeconds - offset),
						endSeconds: round3(range.endSeconds - offset)
					}
				: undefined;
		return { path: file, kind: "clip", songKey, stretch };
	};
	return (fs.readdirSync(ASSET_DIR, { recursive: true }) as string[])
		.filter(
			(file) => MEDIA_FILE.test(file) && !path.basename(file).startsWith(".")
		)
		.sort()
		.map(describe);
};

// Which of media is off the target, measuring only what has changed since it
// was last measured. record saves the measurements; recordStemParts takes the
// stem parts as they are, which only clean-mp3 may do, having just gained them.
export const checkMedia = async ({
	record,
	recordStemParts = false
}: {
	record: boolean;
	recordStemParts?: boolean;
}): Promise<{ offTarget: OffTarget[]; unmeasured: string[] }> => {
	const cache = readJson<Entry>(LOUDNESS_FILE);
	const next: Record<string, Entry> = {};
	const offTarget: OffTarget[] = [];
	const unmeasured: string[] = [];
	const ffmpeg = hasFfmpeg();
	await forEachInParallel(listMedia(), async (media) => {
		const file = path.join(ASSET_DIR, media.path);
		const sha1 = sha1Of(file);
		const cached = cache[media.path];
		if (media.kind === "stemPart") {
			if (cached?.sha1 === sha1 || recordStemParts) {
				next[media.path] = { sha1 };
			} else offTarget.push({ ...media, level: "new stem" });
			return;
		}
		let entry =
			cached?.sha1 === sha1 &&
			cached.startSeconds === media.stretch?.startSeconds &&
			cached.endSeconds === media.stretch?.endSeconds
				? cached
				: null;
		if (!entry) {
			if (!ffmpeg) {
				unmeasured.push(media.path);
				return;
			}
			entry = {
				sha1,
				...media.stretch,
				...(await measureLoudness(file, media.stretch))
			};
		}
		next[media.path] = entry;
		if (isOffTarget(entry as Loudness)) {
			offTarget.push({ ...media, level: `${entry.lufs} LUFS` });
		}
	});
	if (record && unmeasured.length === 0) writeJson(LOUDNESS_FILE, next);
	offTarget.sort((a, b) => a.path.localeCompare(b.path));
	return { offTarget, unmeasured: unmeasured.sort() };
};
