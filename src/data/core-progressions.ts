import type { ScaleName } from "../chord-processing/scales.js";

export type ProgressionGroup = {
	name: string;
	description: string;
	progressions: CoreProgression[];
	// When set, this is still its own group for matching/coloring/embedding
	// purposes (it has its own entry in allProgressionGroups), but is
	// displayed nested under the named parent group rather than as a peer.
	parentGroupName?: string;
};

const happyMajoryProgressions: ProgressionGroup = {
	name: "Happy, major-y progressions",
	description: "Progressions that are happy and major-y",
	progressions: [
		{
			name: "imagine",
			// either chord can start the back-and-forth
			chordProgression: ["I-IV-I-IV", "IV-I-IV-I"],
			scale: "major",
			description: ""
		},
		// Disabled: a shape that starts and ends on the same chord collapses poorly
		// when repeated — I-V-I-I-V-I rewrites to I-V-I-V-I via adjacent-duplicate
		// collapse. Coverage moved to "I-V vamp" / "imagine" instead.
		{
			name: "I-V vamp",
			// either chord can start the back-and-forth
			chordProgression: ["I-V-I-V", "V-I-V-I"],
			scale: "major",
			description: ""
		},
		{
			// @michelle: this feels darker, more minor-y to me
			name: "hey there delilah (chorus)",
			// either chord can start the back-and-forth
			chordProgression: ["I-vi-I-vi", "vi-I-vi-I"],
			scale: "major",
			description: ""
		},
		{
			name: "drops of jupiter",
			chordProgression: "I-V-IV",
			scale: "major",
			description: ""
		},
		{
			name: "Cheerleader (chorus)",
			chordProgression: "I-IV-V-IV",
			scale: "major",
			description: ""
		},
		{
			name: "silly love songs",
			chordProgression: "I-iii-IV",
			scale: "major",
			description: ""
		},
		{
			name: "la bamba", // found as a "potential core progression" cuz it gets matched a lot by our algorithm
			chordProgression: "I-IV-V",
			scale: "major",
			description: ""
		},
		{
			name: "happy walk down", // found as a "potential core progression" cuz it gets matched a lot by our algorithm
			chordProgression: "IV-V-I",
			scale: "major",
			description: ""
		},
		{
			name: "mmmbop",
			chordProgression: "I-V-IV-V",
			scale: "major",
			description: ""
		},
		{
			name: "free fallin",
			chordProgression: "I-IV-I-V",
			scale: "major",
			description: ""
		},
		{
			name: "doo wop",
			chordProgression: "I-vi-IV-V",
			scale: "major",
			description: ""
		},
		{
			name: "sweet home alabama",
			chordProgression: "V-IV-I",
			scale: "major",
			description:
				"Sweet Home Alabama... can also be thought of as a mixolydian I-bVII-IV"
		},
		{
			name: "addicted to love",
			chordProgression: "I-bVII-IV-V",
			scale: "major",
			description:
				"the mixolydian walk down, but resolved by a V that pulls it back home"
		},
		{
			name: "IV-V vamp",
			// either chord can start the back-and-forth (V-IV-V-IV was its own
			// "V-IV vamp" until 2026-12-09)
			chordProgression: ["IV-V-IV-V", "V-IV-V-IV"],
			scale: "major",
			description: "",
			technicalNotes:
				"a hungry energy that never settles back to the I. Starting on the V (once its own V-IV vamp) feels to me even fresher and edgier"
		},

		{
			// @michelle: this feels darker, more minor-y to me
			name: "axis of angsty",
			chordProgression: "I-iii-vi-IV",
			scale: "major",
			description: "swaps out the V for an angsty iii"
		},
		{
			name: "shivers",
			chordProgression: "vi-IV-I-V",
			scale: "major",
			description: "repeats starting on vi instead of I"
		},
		{
			name: "mr. brightside",
			chordProgression: "I-IV-vi-V",
			scale: "major",
			description: "reverse-direction axis of awesome cycle"
		},
		{
			name: "whatcha say",
			chordProgression: "IV-I-vi-V",
			scale: "major",
			description:
				"Similar strengths to other four chord classics, but starting on the IV makes it feel fresh/yearn-y. Peaked in mid 2010s"
		},
		{
			name: "emo walk down",
			chordProgression: [
				"I-Imaj7-vi-V-IV",
				"I-Imaj7-vi-V-IV-V",
				"I-Imaj7-vi-IV",
				// Less stringent versions:
				"I-vi-V-IV",
				"I-vi-V-IV-V"
				// "I-vi-IV",
			],
			scale: "major",
			description:
				"The I→Imaj7 step is the signature — bare I then maj7 before the walk down"
		},
		{
			name: "viva la vida",
			chordProgression: "IV-V-I-vi",
			scale: "major",
			description:
				"starts with an optimistic IV-V lift, then sort of has this melancholy I-vi dip"
		},
		{
			name: "halo",
			chordProgression: "I-ii-vi-IV",
			scale: "major",
			description:
				"wonderfully complex, you can sort of think of I-ii and vi-IV as two inverted flavors of the same movement"
		},
		{
			// @michelle: more minor-y to me. Sort of epitamizes "Oh this is major key but... oh, wow, there's a lot of darkness and complexity there" which I feel is big in the modern era.
			name: "save your tears",
			chordProgression: "I-vi-iii-V",
			scale: "major",
			description: ""
		},
		{
			name: "build me up buttercup",
			chordProgression: "I-III-IV-V",
			scale: "major",
			description:
				"gotta love that I-III-IV crunchiness, same one used by Radiohead's 'Creep' (but they finish off iv instead of V)"
		},
		{
			name: "IV-iv-I turnaround",
			chordProgression: "IV-iv-I",
			scale: "major",
			description:
				"TODO: try to match just IV-iv? (often I only arrives in a subsequent section)"
		},
		{
			name: "if i aint got you",
			chordProgression: "IV-iii-ii-I",
			scale: "major",
			description: ""
		},
		// ROCK-ISH (introduced Sep 5, 2026)
		// @michelle: not sure if this deserves a category of its own?
		{
			name: "tell me what you want",
			chordProgression: "I-bIII-IV-bVII",
			scale: "major",
			description:
				"this I-vIII sound is classic rock vibes, it has that dual feel (Are we in E mixolydian (A major) or D major?). Iconically used in the song 'Wannabe' by the Spice Girls."
		},
		{
			name: "blues rock",
			chordProgression: "I-bIII-IV",
			scale: "major",
			description:
				"the bIII lift out of the I before landing on the IV — a blues-rock staple"
		},
		{
			name: "paradise",
			chordProgression: "ii-IV-I-V",
			scale: "major",
			description: ""
		}
	]
};

// A sub-family of happyMajoryProgressions: still its own group for
// matching/coloring/embedding, but nested under major-y for display since
// it's a well-known, distinct pop cycle worth calling out on its own.
const axisOfAwesomeProgressions: ProgressionGroup = {
	name: "Axis of awesome",
	description:
		"The four-chord pop cycle immortalized by the Axis of Awesome medley — a sub-family of the major-y progressions",
	parentGroupName: happyMajoryProgressions.name,
	progressions: [
		{
			name: "axis of awesome",
			chordProgression: "I-V-vi-IV",
			scale: "major",
			description: ""
		},
		{
			name: "(mini)axis of awesome",
			chordProgression: "I-V-vi",
			scale: "major",
			description: ""
		},
		{
			name: "never getting back together",
			chordProgression: "IV-I-V-vi",
			scale: "major",
			description: ""
		}
	]
};

// "The four chords": axis of awesome (I-V-vi-IV) and the named progressions
// that recombine the same four chords in another order. The story groups
// them as one family (slides 23–26), wherever they sit in the groups above.
export const FOUR_CHORDS_FAMILY = [
	"axis of awesome", // I-V-vi-IV
	"shivers", // vi-IV-I-V
	"whatcha say", // IV-I-vi-V
	"viva la vida", // IV-V-I-vi
	"mr. brightside", // I-IV-vi-V
	"never getting back together", // IV-I-V-vi
	"doo wop" // I-vi-IV-V
] as const;

const minoryProgressions: ProgressionGroup = {
	name: "Minor-y progressions",
	description: "Progressions that are minor-y",
	progressions: [
		{
			name: "attention",
			chordProgression: "i-VII-v-VI",
			scale: "minor",
			description: ""
		},
		{
			name: "party rock",
			chordProgression: "i-VII-VI",
			scale: "minor",
			description: ""
		},
		{
			name: "come & get it",
			chordProgression: "i-III-VI-iv",
			scale: "minor",
			description: ""
		},
		{
			name: "classic i-iv-V", // TODO: better name
			chordProgression: "i-iv-V",
			scale: "minor",
			description: ""
		},
		{
			name: "gangnam verse i-iv-v",
			chordProgression: "i-iv-v",
			scale: "minor",
			description: ""
		},
		{
			name: "i VI vamp",
			// either chord can start the back-and-forth (VI-i-VI-i was its own
			// "scars to your beautiful (vamp)" until 2026-12-09)
			chordProgression: ["i-VI-i-VI", "VI-i-VI-i"],
			scale: "minor",
			description: ""
		},
		{
			name: "V i vamp",
			// either chord can start the back-and-forth
			chordProgression: ["V-i-V-i", "i-V-i-V"],
			scale: "minor",
			// this can also be in a major key: 'III-vi-III-vi'
			description: ""
		},
		{
			name: "dangerous",
			chordProgression: "i-III-VI",
			scale: "minor",
			description: ""
		},
		{
			name: "i VI VII",
			chordProgression: "i-VI-VII",
			scale: "minor",
			description: ""
		},
		{
			name: "rockabye",
			chordProgression: "i-VI-VII-v",
			scale: "minor",
			description:
				"[in a major key reference point] starts on a darker minor six, and the V doesn't take us home but to the melancholy iii"
		},
		{
			name: "hey there delilah (verse)",
			// Only this way round: iii-I-iii-I is the same two chords as the
			// i VI vamp (i-VI-i-VI) heard from the relative major.
			chordProgression: "I-iii-I-iii",
			scale: "major",
			description: ""
		},
		{
			name: "tainted love",
			chordProgression: "i-III-VI-IV",
			scale: "minor",
			description: "lifts out of the i, then brightens onto a major IV"
		},
		{
			name: "adore you",
			chordProgression: "i-III-VI-VII",
			scale: "minor",
			description: "a full lift out of the i, rising all the way to the VII"
		},
		{
			name: "lean on",
			chordProgression: "VI-VII-i-III",
			scale: "minor",
			description: "the adore you cycle, rotated to start on the VI"
		},
		{
			name: "come undone",
			chordProgression: "III-VI-VII-i",
			scale: "minor",
			description: "the adore you cycle, rotated to land on the i"
		},
		{
			name: "timber",
			chordProgression: "i-III-VII-VI",
			scale: "minor",
			description: ""
		},
		{
			name: "dorian build up",
			chordProgression: "ii-I-V",
			scale: "major",
			description:
				"experimental: game up in Good 4 U prominently, it's sort of a spin on ii-V-I, but doesn't require the jazzy extensions to sound fresh..."
		},
		{
			name: "hit the road jack",
			chordProgression: "i-VII-VI-V",
			scale: "minor",
			description: ""
		},
		{
			name: "call me by your (flamenco) name",
			chordProgression: "I-bII-I-bII",
			scale: "major", // we could re-write as phrygian dominant, but is that actually clearer?
			description: ""
		},
		{
			name: "beat it",
			chordProgression: "i-VII-i-VII",
			scale: "minor",
			description: ""
		},
		{
			name: "my boo",
			chordProgression: "i-VII-VI-VII",
			scale: "minor",
			description: ""
		},

		{
			name: "sweet dreams",
			chordProgression: "i-VI-V",
			scale: "minor",
			description: "Similar to i-VII-VI-V, but jumps to the VI"
		},
		{
			name: "plagal cascade",
			chordProgression: "i-III-VII-IV",
			scale: "minor",
			description: ""
		},
		{
			name: "we found love",
			chordProgression: "i-VI-III-VII",
			scale: "minor",
			description: ""
		},
		{
			name: "royal road",
			chordProgression: "IV-V-iii-vi",
			scale: "major",
			description: ""
		},
		{
			name: "boyband",
			chordProgression: "VI-V-i",
			scale: "minor",
			description: ""
		},
		{
			name: "go your own way",
			chordProgression: "vi-IV-V",
			scale: "major",
			description: ""
		},
		{
			name: "rising sun",
			chordProgression: "i-III-IV-VI",
			scale: "minor",
			description: ""
		},
		{
			name: "kissed a girl",
			chordProgression: "i-III-iv-VI",
			scale: "minor",
			description: ""
		},
		{
			name: "the boy is mine",
			chordProgression: "i-v-i-v",
			scale: "minor",
			description: ""
		},
		{
			name: "i iv vamp",
			// either chord can start the back-and-forth
			chordProgression: ["i-iv-i-iv", "iv-i-iv-i"],
			scale: "minor",
			description: ""
		},
		{
			name: "stay with me",
			chordProgression: "i-VI-III",
			scale: "minor",
			description: "a pop-y, emo minor progression"
		},
		{
			name: "just like fire",
			chordProgression: "i-VI-III-iv",
			scale: "minor",
			description: "stay with me, but sinking into a iv rather than resolving"
		},
		// These probably appear like once, but it helps with matching iconic songs:
		{
			name: "hit me baby one more time",
			chordProgression: "i-V-III-iv-V",
			scale: "minor",
			description:
				"really just used in Britney Spears' 'Hit Me Baby One More Time', but a cool example of really playing with V dominance as well as the release of III in a minor key"
		}
	]
};

const jazzyProgressions: ProgressionGroup = {
	name: "Jazzy progressions",
	description: "Progressions that are jazzy",
	progressions: [
		{
			name: "neo-soul",
			chordProgression: "IV-iii-vi-ii",
			scale: "major",
			description: ""
		},
		{
			name: "jazz ii-V-I",
			chordProgression: ["ii-bii-I", "ii-bII-I", "ii-V-I"],
			scale: "major",
			description: ""
		},
		{
			name: "roxanne",
			chordProgression: "ii-V-I-IV",
			scale: "major",
			description: "resolves the ii-V-I, then keeps moving with a plagal IV"
		},
		{
			name: "jazz doo wop",
			chordProgression: "I-vi-ii-V",
			scale: "major",
			description: ""
		},
		{
			name: "jazz changes (diatonic)",
			chordProgression: "vi-ii-V-I",
			scale: "major",
			description: ""
		},
		{
			name: "jazz changes (dominant-y)",
			chordProgression: [
				// with the III
				"III-VI-II-V",
				"III-VI-II-V-I",
				// without the III
				"VI-II-V-I",
				// with the 1 as the starting chord:
				"I-III-VI-II-V",
				"I-VI-II-V"
			],
			scale: "major",
			matchRomanNumeralsExactly: false,
			description: ""
		},
		{
			name: "ii-V vamp",
			// either chord can start the back-and-forth
			chordProgression: ["ii-V-ii-V", "V-ii-V-ii"],
			scale: "major",
			description: ""
		}
	]
};

export type CoreProgression = {
	name: string;
	chordProgression: string | string[];
	scale: ScaleName;
	description: string;
	technicalNotes?: string;
	matchRomanNumeralsExactly?: boolean;
};

export const matchesRomanNumeralsExactly = (
	progression: Pick<CoreProgression, "matchRomanNumeralsExactly">
): boolean => progression.matchRomanNumeralsExactly ?? true;

export const allProgressionGroups: ProgressionGroup[] = [
	happyMajoryProgressions,
	minoryProgressions,
	jazzyProgressions,
	axisOfAwesomeProgressions
];

// Explicit per-group colors rather than a cycling palette.
const CORE_PROGRESSION_GROUP_COLORS: Record<string, string> = {
	[happyMajoryProgressions.name]: "#4e79a7", // blue
	[minoryProgressions.name]: "#f28e2c", // orange
	[jazzyProgressions.name]: "#59a14f", // green
	[axisOfAwesomeProgressions.name]: "#b07aa1" // purple
};

export const UNGROUPED_PROGRESSION_GROUP_COLOR = "#52525b";
export const UNGROUPED_PROGRESSION_GROUP_LABEL = "no core match";

export const progressionGroupColorByName = new Map(
	allProgressionGroups.map((group) => [
		group.name,
		CORE_PROGRESSION_GROUP_COLORS[group.name] ??
			UNGROUPED_PROGRESSION_GROUP_COLOR
	])
);

export const colorForProgressionGroupName = (
	groupName: string | null
): string =>
	groupName === null
		? UNGROUPED_PROGRESSION_GROUP_COLOR
		: (progressionGroupColorByName.get(groupName) ??
			UNGROUPED_PROGRESSION_GROUP_COLOR);

export type ProgressionGroupLegendItem = {
	label: string;
	color: string;
	// The parent group's name if this is a nested sub-family (e.g. "Axis of
	// awesome" under "Happy, major-y progressions"), else null.
	parentGroupName: string | null;
};

export const progressionGroupLegendItems: ProgressionGroupLegendItem[] = [
	...allProgressionGroups.map((group) => ({
		label: group.name,
		color: colorForProgressionGroupName(group.name),
		parentGroupName: group.parentGroupName ?? null
	})),
	{
		label: UNGROUPED_PROGRESSION_GROUP_LABEL,
		color: UNGROUPED_PROGRESSION_GROUP_COLOR,
		parentGroupName: null
	}
];

const coreProgressions: CoreProgression[] = allProgressionGroups.flatMap(
	(group) => group.progressions
);

export const progressionsThatDidntMatchAnything: CoreProgression[] = [];

export default coreProgressions;
