// What each video shows when, so the docked card and the map can follow it.

export type VideoCue = {
	artist: string;
	song: string;
	// Null for songs not in the dataset.
	songKey: string | null;
	// Release year, for songs not in the dataset (ours come from the data).
	year?: number;
	startSeconds: number;
};

// The songs Axis of Awesome's four-chord medley names, in order (artist,
// title, and its key in our data, or null when it isn't in it).
export const AXIS_MEDLEY = (
	[
		["Journey", "Don't Stop Believing", "journey__don-t-stop-believin"],
		["James Blunt", "You're Beautiful", "james-blunt__you-re-beautiful"],
		["Alphaville", "Forever Young", null],
		["Jason Mraz", "I'm Yours", "jason-mraz__i-m-yours"],
		["Mika", "Happy Ending", null],
		["Alex Lloyd", "Amazing", null],
		[
			"The Calling",
			"Wherever You Will Go",
			"the-calling__wherever-you-will-go"
		],
		[
			"Elton John",
			"Can You Feel The Love Tonight",
			"elton-john__can-you-feel-the-love-tonight-from-the-lion-king"
		],
		["Maroon 5", "She Will Be Loved", "maroon-5__she-will-be-loved"],
		["The Last Goodnight", "Pictures Of You", null],
		["U2", "With Or Without You", "u2__with-or-without-you"],
		["Crowded House", "Fall At Your Feet", null],
		["Kasey Chambers", "Not Pretty Enough", null],
		["The Beatles", "Let It Be", "the-beatles__let-it-be"],
		[
			"Red Hot Chili Peppers",
			"Under The Bridge",
			"red-hot-chili-peppers__under-the-bridge"
		],
		["Daryl Braithwaite", "The Horses", null],
		["Bob Marley", "No Woman No Cry", null],
		["Marcy Playground", "Sex And Candy", "marcy-playground__sex-and-candy"],
		["Men At Work", "Land Down Under", "men-at-work__down-under"],
		["Banjo Paterson", "Waltzing Matilda", null],
		["A-ha", "Take On Me", "a-ha__take-on-me"],
		["Green Day", "When I Come Around", null],
		["Eagle Eye Cherry", "Save Tonight", "eagle-eye-cherry__save-tonight"],
		["Toto", "Africa", "toto__africa"],
		["Beyoncé", "If I Were A Boy", "beyonce__if-i-were-a-boy"],
		["The Offspring", "Self Esteem", null],
		["The Offspring", "You're Gonna Go Far, Kid", null],
		["Pink", "You And Your Hand", "p-nk__u-ur-hand"],
		["Lady Gaga", "Poker Face", "lady-gaga__poker-face"],
		["Aqua", "Barbie Girl", "aqua__barbie-girl"],
		["The Fray", "You Found Me", "the-fray__you-found-me"],
		["3OH!3", "Don't Trust Me", "3oh-3__don-t-trust-me"],
		["MGMT", "Kids", null],
		["Tim Minchin", "Canvas Bags", null],
		["Natalie Imbruglia", "Torn", null],
		[
			"Five For Fighting",
			"Superman",
			"five-for-fighting__superman-it-s-not-easy"
		],
		["Axis Of Awesome", "Birdplane", null],
		["Missy Higgins", "Scar", null]
	] as const
).map(([artist, song, songKey]) => ({ artist, song, songKey }));

// Release years of the songs the clip plays that aren't in our data, for
// their labels on the map.
const OUTSIDE_DATA_YEARS: Record<string, number> = {
	"Forever Young": 1984
};

// The medley's songs that are in our data: Axis of Awesome's "examples".
export const AXIS_EXAMPLE_SONG_KEYS: readonly string[] = AXIS_MEDLEY.flatMap(
	({ songKey }) => (songKey === null ? [] : [songKey])
);

// A medley song by its key, or by title when it isn't in our data.
const medleySong = (keyOrTitle: string) => {
	const song = AXIS_MEDLEY.find(
		({ songKey, song }) => songKey === keyOrTitle || song === keyOrTitle
	);
	if (!song) throw new Error(`not in the medley: ${keyOrTitle}`);
	return { ...song, ...yearOf(song) };
};

// A year only for songs outside our data (ours come from the data).
const yearOf = ({ song, songKey }: { song: string; songKey: string | null }) =>
	songKey === null && OUTSIDE_DATA_YEARS[song]
		? { year: OUTSIDE_DATA_YEARS[song] }
		: {};

// The "examples" clip plays four of the medley's songs; each starts where its
// first caption does (static/assets/video/examples.vtt).
const examplesPlayed: VideoCue[] = [
	{ ...medleySong("journey__don-t-stop-believin"), startSeconds: 0.298 },
	{ ...medleySong("james-blunt__you-re-beautiful"), startSeconds: 8.529 },
	// Alphaville's, not in our data: a dotted ring in the sky instead.
	{ ...medleySong("Forever Young"), startSeconds: 16.675 },
	{ ...medleySong("jason-mraz__i-m-yours"), startSeconds: 24.513 }
];

const examples: VideoCue[] = examplesPlayed;

// A video's other songs in our data, brought onto the map one after another
// (not played) once one of its cues starts: from delayMs after it, one every
// intervalMs. Timed by the clock, not the video, so they can run past its
// end.
export type VideoStagger = {
	afterCue: number;
	delayMs: number;
	intervalMs: number;
	songKeys: readonly string[];
};

// From a moment into "Forever Young", the rest of the medley's songs in our
// data come in, the last just before the clip ends on "I'm Yours" (at 33.2s).
const examplesStagger: VideoStagger = {
	afterCue: examplesPlayed.findIndex((cue) => cue.song === "Forever Young"),
	delayMs: 1500,
	intervalMs: 850,
	songKeys: AXIS_EXAMPLE_SONG_KEYS.filter(
		(songKey) => !examplesPlayed.some((cue) => cue.songKey === songKey)
	)
};

export const videoStaggers: Record<string, VideoStagger> = {
	examples: examplesStagger
};

// Keyed by the stage's `videoId`.
export const videoCues: Record<string, VideoCue[]> = {
	examples
};

// Every song a video stands for, by its `videoId`, which a later slide can
// light (litVideoSongs): the examples clip shows all of Axis of Awesome's
// examples, in the medley's order.
export const videoSongKeys: Record<string, readonly string[]> = {
	examples: [
		...new Set([
			...examples.flatMap(({ songKey }) => (songKey === null ? [] : [songKey])),
			...examplesStagger.songKeys
		])
	]
};

// Index of the last cue started at `seconds` (the first before any starts),
// or -1. `cues` must be sorted by `startSeconds`.
export const cueAt = (
	cues: readonly Pick<VideoCue, "startSeconds">[],
	seconds: number
): number => {
	if (cues.length === 0) return -1;
	let low = 0;
	let high = cues.length - 1;
	while (low < high) {
		const mid = (low + high + 1) >> 1;
		if (cues[mid].startSeconds <= seconds) low = mid;
		else high = mid - 1;
	}
	return low;
};
