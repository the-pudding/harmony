// Where each song starts in a full source video (kept local, in
// full-videos/), marked by hand on /demo/record's Mark songs tab and saved
// to src/data/video-marks/{video}.json. Clips the story plays are cut from
// those videos, so cues for them are worked out from these marks.

export const VIDEO_MARKS_DIRECTORY = "src/data/video-marks";

export type VideoSongMark = {
	artist: string;
	song: string;
	// Null for songs not in the dataset.
	songKey: string | null;
	// Seconds into the full video; null if it wasn't marked (not heard).
	startSeconds: number | null;
};

export type VideoSongMarks = {
	video: string;
	songs: VideoSongMark[];
	// Where the last song ends; null if not marked.
	endSeconds: number | null;
};

const isSecondsOrNull = (value: unknown) =>
	value === null || (typeof value === "number" && Number.isFinite(value));

export const isVideoSongMarks = (value: unknown): value is VideoSongMarks => {
	const marks = value as VideoSongMarks | null;
	return (
		typeof marks?.video === "string" &&
		/^[a-z0-9-]+$/.test(marks.video) &&
		Array.isArray(marks.songs) &&
		marks.songs.every(
			(song) =>
				typeof song?.artist === "string" &&
				typeof song?.song === "string" &&
				(song.songKey === null || typeof song.songKey === "string") &&
				isSecondsOrNull(song.startSeconds)
		) &&
		isSecondsOrNull(marks.endSeconds)
	);
};

// Saved marks, by video name.
export const savedVideoSongMarks: Record<string, VideoSongMarks> =
	Object.fromEntries(
		Object.entries(
			import.meta.glob<VideoSongMarks>("./video-marks/*.json", {
				eager: true,
				import: "default"
			})
		).map(([file, marks]) => [marks.video ?? file, marks])
	);
