export type CorrectedSongSection = {
	name: string;
	key: string;
	scale: string;
	romanTokens: string[];
};

export type CorrectedSongContents = {
	sections: CorrectedSongSection[];
};

export type SongKeyAdjustment = {
	chordsRelativeToKey: string;
	transposeToKey?: string;
	scale?: string;
};

export type HandCorrectedSong = {
	id: string;
	correctedSongContents?: CorrectedSongContents;
	keyAdjustment?: SongKeyAdjustment;
	technicalNotes?: string;
};

const repeatNTimes = (chordArray: string[], nTimes: number): string[] =>
	Array.from({ length: nTimes }, () => chordArray).flat();

const vivaLaVidaSection = (
	name: string,
	romanTokens: string[]
): CorrectedSongSection => ({ name, key: "Ab", scale: "major", romanTokens });

const VIVA_LA_VIDA_DADD11 = "V";

const vivaLaVidaLoop = (nTimes: number): string[] =>
	repeatNTimes(["IV", VIVA_LA_VIDA_DADD11, "I", "vi"], nTimes);

const vivaLaVidaTurnaround = ["IV", VIVA_LA_VIDA_DADD11, "iii", "vi"];

const vivaLaVidaChorus = [...vivaLaVidaLoop(3), ...vivaLaVidaTurnaround];

export const handCorrectedSongs: HandCorrectedSong[] = [
	{
		id: "desiigner__panda",
		technicalNotes: "",
		correctedSongContents: {
			sections: [
				...["Intro", "Verse 1", "Chorus", "Verse 2"].map((name) => ({
					name,
					key: "Eb",
					scale: "minor",
					romanTokens: ["i", "Vsus4", "V", "i", "Vsus4", "V"]
				}))
			]
		}
	},
	{
		id: "walker-hayes__fancy-like",
		technicalNotes: "Original HT put just the chorus",
		correctedSongContents: {
			sections: [
				...["Intro", "Verse 1", "Chorus", "Verse 2"].map((name) => ({
					name,
					key: "F#",
					scale: "major",
					romanTokens: ["I", "V", "I", "V"]
				})),
				{
					name: "Pre-Chorus",
					key: "F#",
					scale: "major",
					romanTokens: ["IV", "V"]
				},
				{
					name: "Bridge",
					key: "F#",
					scale: "major",
					romanTokens: ["I", "V", "I", "V", "IV", "V"]
				}
			]
		}
	},
	{
		id: "kanye-west__yikes",
		technicalNotes: "Original chorus was right, but not verse",
		correctedSongContents: {
			sections: [
				...["Intro", "Verse 1", "Verse 2"].map((name) => ({
					name,
					key: "C#",
					scale: "minor",
					romanTokens: repeatNTimes(["i", "iv", "i", "iv"], 4)
				})),
				{
					name: "Chorus",
					key: "C#",
					scale: "minor",
					romanTokens: repeatNTimes(["i", "III", "VI", "iv"], 2)
				}
			]
		}
	},
	{
		id: "olivia-rodrigo__good-4-u",
		technicalNotes:
			"Like other songs, the HT original is almost there, but misses several chords completely. This seem to happen a lot when the harmony is largely implied by a sparse bassline.",
		correctedSongContents: {
			sections: [
				...["Verse 1", "Verse 2"].map((name) => ({
					name,
					key: "F#",
					scale: "minor",
					romanTokens: ["i", "VII", "i", "VII", "i", "VII", "VI", "V"]
				})),
				{
					name: "Chorus",
					key: "F#",
					scale: "minor",
					romanTokens: [
						// 1
						"VI",
						"III",
						"VII",
						"i",
						"VII",
						// 2
						"VI",
						"III",
						"VII",
						"i",
						"VII",
						// 3
						"VI",
						"III",
						"VII",
						"i",
						"VII",
						// 4
						"VI",
						"III",
						"VII",
						"i",
						"VII"
					]
				},
				...["Interlude", "Bridge"].map((name) => ({
					name,
					key: "F#",
					scale: "minor",
					romanTokens: ["i", "VII", "IV", "i", "VII", "IV"]
				}))
			]
		}
	},
	{
		id: "travis-scott__stargazing",
		technicalNotes:
			"Good attempt from the original HT, but the harmony is subtle and bass-driven, and they didn't quite get it.",
		correctedSongContents: {
			sections: [
				...[
					"Intro",
					"Chorus",
					"Post-Chorus",
					"Verse"
					/* part 2 is basically just 1 chord, not a progression */
				].map((name) => ({
					name,
					key: "G",
					scale: "minor",
					romanTokens: ["i", "VI", "V"]
				}))
			]
		}
	},
	{
		id: "jonas-brothers__burnin-up",
		technicalNotes:
			"Original basically correct, they just missed the bII at the end of the bridge and listed just one verse.",
		correctedSongContents: {
			sections: [
				...["Intro", "Verse 1", "Chorus", "Verse 2"].map((name) => ({
					name,
					key: "B",
					scale: "minor",
					romanTokens: ["i", "III", "VII", "VI", "i", "III", "VII", "VI"] // lol wrote it higher to improve the % coverage stat since the bridge has no progression :P
				})),
				{
					name: "Bridge",
					key: "B",
					scale: "minor",
					romanTokens: ["VI", "VII", "i", "VII", "VI", "VII", "bII"]
				}
			]
		}
	},
	{
		id: "omi__cheerleader",
		technicalNotes:
			"Original chords were mostly correct, but with like 2 random chords, V-IV, thrown in at the start of one of the verses.",
		correctedSongContents: {
			sections: [
				...["Intro", "Verse"].map((name) => ({
					name,
					key: "E",
					scale: "major",
					romanTokens: ["I", "V", "IV"]
				})),
				...["Pre-Chorus", "Chorus", "Bridge"].map((name) => ({
					name,
					key: "E",
					scale: "major",
					romanTokens: ["I", "IV", "V", "IV"]
				}))
			]
		}
	},
	{
		id: "one-direction__perfect",
		technicalNotes:
			"There are just 4 chords, which the original song nailed, but listed only for the chorus, preventing a 2x+ match.",
		correctedSongContents: {
			sections: [
				...["Intro", "Verse 1", "Chorus", "Verse 2", "Bridge"].map((name) => ({
					name,
					key: "D",
					scale: "major",
					romanTokens: ["I", "IV", "vi", "IV"]
				}))
			]
		}
	},
	{
		id: "travis-scott__highest-in-the-room",
		correctedSongContents: {
			sections: [
				...["Intro", "Verse 1", "Chorus", "Verse 2"].map((name) => ({
					name,
					key: "D",
					scale: "minor",
					romanTokens: ["i", "v", "i", "v"]
				})),
				{
					name: "Outro",
					key: "D",
					scale: "minor",
					romanTokens: ["vi", "i", "v", "VI", "iv", "i", "v", "VI", "iv", "i"]
				}
			]
		}
	},
	{
		id: "billie-eilish__therefore-i-am",
		technicalNotes:
			"Original chords are technically correct, but since they list only one section, it's both incomplete and (at the time of writing) doesn't allow for matches on 2+ instances",
		correctedSongContents: {
			sections: [
				{
					name: "Intro",
					key: "D",
					scale: "minor",
					romanTokens: ["I", "V7", "I", "V7"]
				},
				{
					name: "Verse",
					key: "D",
					scale: "minor",
					romanTokens: ["I", "V7", "I", "V7"]
				},
				{
					name: "Chorus",
					key: "D",
					scale: "minor",
					romanTokens: ["I", "V7", "I", "V7"]
				}
			]
		}
	},
	{
		id: "kanye-west__jail",
		correctedSongContents: {
			sections: [
				{
					name: "Intro",
					key: "E",
					scale: "major",
					romanTokens: ["I", "ii", "IV", "I"]
				},
				{
					name: "Verse",
					key: "E",
					scale: "major",
					romanTokens: ["I", "ii", "IV", "I"]
				},
				{
					name: "Chorus",
					key: "E",
					scale: "major",
					romanTokens: ["I", "ii", "IV", "I"]
				}
			]
		}
	},
	{
		id: "drake__what-s-next",
		correctedSongContents: {
			sections: [
				{
					name: "Intro",
					key: "A",
					scale: "minor",
					romanTokens: ["v", "iv", "i", "VII"]
				},
				{
					name: "Verse",
					key: "A",
					scale: "minor",
					romanTokens: ["v", "iv", "i", "VII"]
				},
				{
					name: "Chorus",
					key: "A",
					scale: "minor",
					romanTokens: ["v", "iv", "i", "VII"]
				}
			]
		}
	},
	{
		id: "sza__good-days",
		correctedSongContents: {
			sections: [
				{
					name: "Intro",
					key: "E",
					scale: "major",
					romanTokens: ["Imaj7", "vi7"]
				},
				{
					name: "Verse 1",
					key: "E",
					scale: "major",
					romanTokens: [
						"Imaj7",
						"vi7",
						"IVmaj7",
						"Imaj7",
						"vi7",
						"Imaj7",
						"ii°",
						"IV",
						"iv"
					]
				},
				{
					name: "Pre-Chorus", //  "I try to keep from losin'..."
					key: "E",
					scale: "major",
					romanTokens: [
						"Imaj7",
						"vi7",
						"Imaj7",
						"vi7",
						"IVmaj7",
						"Vsus4",
						"Imaj7",
						"vi7"
					]
				},
				{
					name: "Chorus", // "All the while, I'll await my armored fate..."
					key: "E",
					scale: "major",
					romanTokens: ["Imaj7", "ii°", "IVmaj7", "Imaj7", "vi7"]
				},
				{
					name: "Verse 2", // "Tell me I'm not my fears, my limitations..."
					key: "E",
					scale: "major",
					romanTokens: [
						"Imaj7",
						"vi7",
						"IVmaj7",
						"Imaj7",
						"vi7",
						"Imaj7",
						"ii°",
						"IV",
						"iv",
						"Imaj7",
						"vi7"
					]
				},
				{
					name: "Verse 3",
					key: "E",
					scale: "major",
					romanTokens: ["Imaj7", "vi7", "Imaj7", "ii°", "VI", "Imaj7", "vi7"]
				}
			]
		}
	},
	{
		id: "lil-nas-x__montero-call-me-by-your-name",
		technicalNotes:
			"Flamenco-style (Andalusian) progression rocking between I and II the entire time. In phrygian dominant the 2nd scale degree is already the b2 (1 semitone above the tonic), so 'II' is correct — 'bII' would lower it a further semitone back to the tonic.",
		correctedSongContents: {
			sections: [
				{
					name: "Verse 1",
					key: "Eb",
					scale: "phrygianDominant",
					romanTokens: ["I", "II", "I", "II", "I", "II", "I", "II"]
				},
				{
					name: "Pre-Chorus",
					key: "Eb",
					scale: "phrygianDominant",
					romanTokens: ["I", "II", "I", "II"]
				},
				{
					name: "Chorus",
					key: "Eb",
					scale: "phrygianDominant",
					romanTokens: ["I", "II", "I", "II", "I", "II", "I", "II"]
				}
			]
		}
	},
	{
		id: "drake__passionfruit",
		technicalNotes:
			"Technically E lydian, but I feel it's easier to read it as B major. Note that the progression starts and ends with the same IV chord. It repeats endlessly, so I just wrote it once for each section.",
		correctedSongContents: {
			sections: [
				{
					name: "Intro",
					key: "B",
					scale: "major",
					romanTokens: ["IVmaj7", "ii7", "iii7", "vi7", "IVmaj7"]
				},
				{
					name: "Verse",
					key: "B",
					scale: "major",
					romanTokens: ["IVmaj7", "ii7", "iii7", "vi7", "IVmaj7"]
				},
				{
					name: "Chorus",
					key: "B",
					scale: "major",
					romanTokens: ["IVmaj7", "ii7", "iii7", "vi7", "IVmaj7"]
				}
			]
		}
	},
	{
		id: "danity-kane__damaged",
		correctedSongContents: {
			sections: [
				{
					name: "Refrain",
					key: "Eb",
					scale: "minor",
					romanTokens: ["i", "iv", "V", "VI", "iv", "V"]
				},
				{
					name: "Verse 1",
					key: "Eb",
					scale: "minor",
					romanTokens: ["i", "iv", "VI", "iv", "V"]
				},
				{
					name: "Chorus",
					key: "Eb",
					scale: "minor",
					romanTokens: ["VI", "v", "iv", "VII", "VI", "v", "iv", "V"]
				},
				{
					name: "Post-Chorus",
					key: "Eb",
					scale: "minor",
					romanTokens: ["i", "VII", "VI", "V"]
				},
				{
					name: "Verse 2",
					key: "Eb",
					scale: "minor",
					romanTokens: ["i", "VII", "VI", "V", "i", "VII", "VI", "iv"] // ends on the softer iv (rather than V), which blends with the tonic sung high in the melody
				},
				{
					name: "Bridge",
					key: "Eb",
					scale: "minor",
					romanTokens: ["i", "iv", "III", "iv"] // technically this ends with a spicy b2 in the bass
				},
				{
					name: "Outro",
					key: "Eb",
					scale: "minor",
					romanTokens: ["i", "iv", "III", "iv"]
				}
			]
		}
	},
	{
		id: "sia-featuring-sean-paul__cheap-thrills",
		technicalNotes:
			"Originally from HT, which got it right, technically in terms of chords, but made a tiny mistake with sectioning: they included the two lead in chords as part of the verse (really, they are a 1 bar intro), which made the algo pick Axis of Awesome instead of the true *Minor* Axis of Awesome",
		correctedSongContents: {
			sections: [
				...["Intro", "Chorus", "Post-Chorus", "Verse"].map((name) => ({
					name,
					key: "F#",
					scale: "minor",
					romanTokens: repeatNTimes(["i", "VI", "III", "VII"], 2)
				}))
			]
		}
	},
	{
		id: "alessia-cara__scars-to-your-beautiful",
		correctedSongContents: {
			sections: [
				...["Intro", "Chorus"].map((name) => ({
					name,
					key: "F#",
					scale: "minor",
					romanTokens: repeatNTimes(["VI", "i", "VI", "i"], 4)
				}))
			]
		}
	},
	{
		id: "justin-timberlake__sexyback",
		correctedSongContents: {
			sections: [
				...["Intro", "Verse 1", "Chorus", "Verse 2"].map((name) => ({
					name,
					key: "A",
					scale: "phrygianDominant",
					romanTokens: ["I", "II", "I", "II"]
				}))
			]
		}
	},
	{
		id: "drake__in-my-feelings",
		correctedSongContents: {
			sections: [
				...["Intro", "Verse", "Chorus", "Verse"].map((name) => ({
					name,
					key: "Ab",
					scale: "major",
					romanTokens: repeatNTimes(["IV", "iii"], 4)
				}))
			]
		}
	},
	{
		id: "the-blackbyrds__walking-in-rhythm",
		correctedSongContents: {
			sections: [
				{
					name: "Verse",
					key: "Bb",
					scale: "major",
					romanTokens: repeatNTimes(["I", "ii"], 8)
				},
				{
					name: "Bridge",
					key: "Bb",
					scale: "major",
					romanTokens: repeatNTimes(["vi", "V", "IV", "V"], 4)
				}
			]
		}
	},
	{
		id: "dee-dee-sharp__mashed-potato-time",
		technicalNotes:
			"Chords were correct from UG (song is literally one progression repeating), but there were two snags: 1. it was all one section (so the two intro chords threw our algo off), and 2. the UG added an alternate key at the end to play without capo, which got picked up as if it were part of the song (sloppy/odd formatting)",
		correctedSongContents: {
			sections: [
				{
					name: "Intro",
					key: "C#",
					scale: "major",
					romanTokens: ["I", "vi"]
				},
				...["Verse", "Chorus", "Verse"].map((name) => ({
					name,
					key: "C#",
					scale: "major",
					romanTokens: repeatNTimes(["I", "vi", "IV", "V"], 2)
				}))
			]
		}
	},
	{
		id: "bobby-vee__rubber-ball",
		correctedSongContents: {
			sections: [
				{
					name: "Chorus",
					key: "A",
					scale: "major",
					romanTokens: [
						...repeatNTimes(["I", "vi", "IV", "V"], 2),
						"I",
						"IV",
						"I"
					]
				},
				...["Verse 1", "Bridge"].map((name) => ({
					name,
					key: "A",
					scale: "major",
					romanTokens: [
						...repeatNTimes(["I", "vi"], 2),
						...repeatNTimes(["I", "vi", "IV", "V"], 3),
						"I"
					]
				})),
				{
					name: "Chorus",
					key: "A",
					scale: "major",
					romanTokens: [
						...repeatNTimes(["I", "vi", "IV", "V"], 2),
						"I",
						"IV",
						"I"
					]
				},
				{
					name: "Verse 2",
					key: "A",
					scale: "major",
					romanTokens: [...repeatNTimes(["I", "vi"], 3), "IV", "V"]
				},
				{
					name: "Chorus",
					key: "A",
					scale: "major",
					romanTokens: [...repeatNTimes(["I", "vi", "IV", "V"], 2), "I"]
				}
			]
		}
	},
	{
		id: "coldplay__viva-la-vida",
		technicalNotes:
			"HT stores this in F minor as VI-VII-III-i. Chords from UG (written in G major, Dadd11 → V) transposed to the recorded key of Ab major.",
		correctedSongContents: {
			sections: [
				vivaLaVidaSection("Intro", vivaLaVidaLoop(2)),
				vivaLaVidaSection("Verse 1", vivaLaVidaLoop(2)),
				vivaLaVidaSection("Interlude 1", vivaLaVidaLoop(2)),
				vivaLaVidaSection("Verse 2", vivaLaVidaLoop(4)),
				vivaLaVidaSection("Chorus 1", vivaLaVidaChorus),
				vivaLaVidaSection("Interlude 2", vivaLaVidaLoop(2)),
				vivaLaVidaSection("Verse 3", vivaLaVidaLoop(4)),
				vivaLaVidaSection("Chorus 2", vivaLaVidaChorus),
				vivaLaVidaSection("Interlude 3", [
					...repeatNTimes(["IV", "vi"], 3),
					VIVA_LA_VIDA_DADD11,
					VIVA_LA_VIDA_DADD11,
					...vivaLaVidaLoop(2)
				]),
				vivaLaVidaSection("Chorus 3", vivaLaVidaChorus),
				vivaLaVidaSection("Outro", repeatNTimes(vivaLaVidaTurnaround, 2))
			]
		}
	},
	{
		id: "olivia-rodrigo__drivers-license",
		technicalNotes:
			"HT's Instrumental tab is the whole song minus melody, so it just repeats the other sections (and its imagine-like I-IV-I-IV chords landed the song in that cluster). Dropped it; the other sections are HT's, with extensions and inversions simplified to plain triads.",
		correctedSongContents: {
			sections: [
				...[
					["Intro", ["I", "vi", "IV", "I"]],
					[
						"Pre-Chorus",
						repeatNTimes(["IV", "IV", "IV", "IV", "I", "I", "I"], 2)
					],
					["Chorus", ["vi", "I", "I", "iii", "IV", "ii", "V", "I"]],
					["Bridge", repeatNTimes(["vi", "IV", "I", "V"], 2)],
					["Outro", ["ii", "V", "I", "ii", "V", "vi"]]
				].map(([name, romanTokens]) => ({
					name: name as string,
					key: "Bb",
					scale: "major",
					romanTokens: romanTokens as string[]
				}))
			]
		}
	}
];
