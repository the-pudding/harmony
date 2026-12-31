// The story text, hand-edited: the source of truth. Map blocks' values are
// strings, lists and objects (booleans are the strings "true" / "false");
// storymap/mapScene.ts parses `map`. Numbers quoted in the text come from
// charts/story-stats.json, baked by `npm run charts`.
import { FOUR_CHORDS_FAMILY } from "./core-progressions.js";
import stats from "./charts/story-stats.json";

// A list, or one comma-separated string.
export type CopyList = string | readonly string[];

// A slide's `{.map}` block: what the map behind the text should be.
// Booleans are the strings "true" / "false".
export type CopyMap = {
	// "true" shows the map on the slide.
	visible?: string;
	// The arrangement: "umap" (the default), "timeline", "sky" (the
	// drifting night sky; fills the screen by default), or section 3's
	// charts of songs by effective progressions, "effectiveProgressions"
	// (one bar) and "effectiveProgressionsByDecade" (a bar per decade),
	// or section 4's "progressionOverTime" (a column per year of the
	// featured progression's songs, as tall as their share of the year's
	// songs; the Signatures stage picks the progression and the decade it
	// highlights).
	layout?: string;
	// progressionOverTime: years marked with a rule and a one-line label,
	// faded in once the chart settles, each "YYYY: label". The year places
	// the rule; only the label is written.
	chartAnnotations?: CopyList;
	// "text" (default) sits below the story text; "full" fills the screen.
	frame?: string;
	// Zoom in on this cluster (by name), or on this one song (by key).
	focusCluster?: string;
	focusSong?: string;
	// How the map rests zoomed out (no focusCluster or focusSong): "edge"
	// (the default) fills out to near the screen's edges and never gets
	// narrower than a small tablet, so a phone crops its sides; "whole"
	// keeps all of it in view below the text with a wide margin, even on a
	// phone, for slides where every cluster and label has to be seen; "low"
	// is "edge" zoomed out slightly and moved down, clear of most of the text,
	// and depends only on the screen, so it holds still across slides however
	// long their texts are. Whichever it is, it's never wider than a small
	// laptop's screen.
	fit?: string;
	// "true" keeps the previous slide's zoomed-out view exactly, whatever
	// this slide's text (e.g. a long text over a map that's just background).
	// Consecutive "whole" slides otherwise keep the text box at their
	// tallest text's height, so the map doesn't move between them.
	holdView?: string;
	// "true" when the map is just a backdrop to a lot of text: the whole map
	// fades to 20% before the text shows, and back up before the slide is
	// left. "withText": the map first comes to rest (e.g. zooms out), then
	// fades, more slowly, to 30% as the text shows.
	backdrop?: string;
	// Everyone else fades out.
	onlySongs?: CopyList;
	// Drawn enlarged and labeled, but not playable.
	highlightSongs?: CopyList;
	// Enlarged, labeled, with a play icon, and clickable to play.
	playableSongs?: CopyList;
	// Everything not highlighted is drawn faint.
	dimmed?: string;
	// Emphasize these songs, and every song with any of these
	// progressions (by name, e.g. "axis of awesome, shivers"): the rest
	// go faint and can't be hovered, and the map shows dots.
	emphasizeSongs?: CopyList;
	emphasizeProgressions?: CopyList;
	// A CSS color the emphasized songs' dots are filled with (e.g. "#ffffff").
	emphasizeColor?: string;
	// Color every hex by the share of its songs that use any of these
	// progressions (by name): gray at 0, hexDensityColor at 1. Nothing is
	// dimmed and the hexes stay on.
	hexDensityProgressions?: CopyList;
	// A CSS color for full density; omitted: the first progression's cluster
	// color.
	hexDensityColor?: string;
	// "true" keeps the map as dots when zoomed out, instead of hexes.
	dots?: string;
	// "true": zooming out to hexes, they fade in during the zoom (once it
	// reaches hex range) instead of after it.
	hexesDuringZoom?: string;
	// Only these clusters (comma-separated names) keep their color; the
	// rest of the map goes grayscale.
	colorClusters?: CopyList;
	// "true" on the sky: spotlights its big hits and the piece's example
	// songs, one after another (see skySongs.ts).
	cycleSongs?: string;
	// A song (by key) to pulse until it's played, asking for a click.
	beckonSong?: string;
	// A video's id (see videoCues.ts): the map follows it as it plays.
	followVideo?: string;
	// A video's id whose songs start out already lit.
	litVideoSongs?: string;
	// A video's id whose songs gather in a clump below the text, the sky's
	// other stars making room (sky layout only).
	gatherVideoSongs?: string;
	hideLabels?: string;
	// Only label these clusters (comma-separated names).
	showLabels?: CopyList;
	rotateLabels?: string;
	// "true" shows each labeled cluster's chords (e.g. I-V-vi-IV) under its
	// name on the zoomed-out map.
	labelChords?: string;
	// With labelChords: these clusters' chords go in one column beside them,
	// each with a dashed line to its cluster (for clusters too close
	// together to label one by one).
	stackLabels?: string;
	// With labelChords: "true" always shows each label's name above its
	// chords, even where names would otherwise only show on hover
	// (pickClusters).
	labelChordNames?: string;
	movable?: string;
	hoverable?: string;
	// "true" on a map that isn't explorable: clicking a cluster (one of
	// colorClusters, when set) focuses the map on it, its player open, as
	// the text's cluster buttons do; clicking anything else goes back.
	pickClusters?: string;
	// "full" (default), "basic" (title, year, artist, the bar of
	// progressions and the song's effective progressions, without the rest
	// of the summary or the click hint), or "label"
	// (title, year and artist only).
	tooltip?: string;
	hidePlayer?: string;
	// Song keys: arriving from another layout, these move first,
	// together, before revealClusters (e.g. songs the previous slide's
	// stage anchored, so they land before everyone else fills in).
	revealSongs?: CopyList;
	// Cluster names (exact): arriving from another layout (or from a
	// slide without a map), each one's songs move in turn, in this
	// order, then everyone else; the slide's stage waits until they're in.
	// Not when going back.
	revealClusters?: CopyList;
	// What waits for the map to come to rest, one step at a time: "colors"
	// (the last slide's stay through the move, then crossfade to this one's
	// colorClusters) and "labels" (they fade in once it stops, even with
	// hexesDuringZoom). Not when going back.
	afterMove?: CopyList;
	// "true" arriving from another layout: the map first moves the songs to
	// their places zoomed out, then zooms in on focusCluster / focusSong.
	zoomAfterMove?: string;
};

// A slide's `{.stage}` block: a component and its props, all text or
// lists of text (e.g. `songs`, `keys`).
export type CopyStage = {
	component?: string;
	hed?: string;
	byline?: string;
	videoId?: string;
	// Video: HTML faded in under the video once it has played to the end.
	afterEnd?: string;
	[prop: string]: string | string[] | undefined;
};

// A block of slide text: a paragraph of HTML ("text"), or a component's
// props, e.g. { type: "NerdNote", value: { summary, content } } for a
// "🤓 {summary}" aside that opens to show content (HTML, small), with a switch
// to Nashville numbers under it when it has a notationToggle (its label); or
// { type: "NotationText", value: { roman, nashville } } for a paragraph worded
// differently for each notation. Chords are always written as roman numerals
// here, and drawn as numbers for readers who chose those.
export type CopyTextBlock =
	| { type: "text"; value: string }
	| { type: string; value: Record<string, unknown> };

export type CopySlide = {
	text: CopyTextBlock[];
	// When the text comes in. By default, once the slide's map and stage have
	// stopped moving.
	textArrives?: // All of it right away.
		| "atOnce"
		// The first block before the map moves, and the rest after (stepping
		// forward from the slide before; otherwise as by default).
		| "firstBlockFirst"
		// The first block now, with the map already moving, and the rest once
		// the map has come to rest.
		| "firstBlockNow"
		// Also once the stage's autoplaying video ends or is paused, or should
		// have ended (see slideText.svelte.ts).
		| "afterVideo";
	// Without one, the map keeps only the songs its stage anchors.
	map?: CopyMap;
	stage?: CopyStage;
	overlay?: CopyStage;
};

export type CopySection = { title?: string; slides: CopySlide[] };

// A percentage as the text quotes it: "3%".
const percent = (value: number) => `${Math.round(value)}%`;
// A percentage rounded up to the next ten, for "less than 10%".
const upToTen = (value: number) => `${Math.ceil(value / 10) * 10}%`;
// A ratio as the text quotes it: "3x", or with a decimal, "2.1x".
const times = (value: number, decimals = 0) => `${value.toFixed(decimals)}x`;
// A count as the text quotes it: "7,179".
const count = (value: number) => value.toLocaleString("en-US");
// A percentage as odds: "1 in 10".
const oneIn = (sharePercent: number) =>
	`1 in ${Math.round(100 / sharePercent)}`;

const oneProgression = stats.oneProgressionSharePercentByDecade;

// The three beliefs about pop that the story tests, one per chapter.
const BELIEFS = {
	oneProgression: "built on a single four-chord progression",
	looped: "looped for the entire song",
	recycled: "recycled decade after decade"
};

export type Copy = {
	meta: { title: string; description: string };
	sections: CopySection[];
};

const copy: Copy = {
	meta: {
		title: "Mapping every pop hit's chords",
		description: "Tk"
	},
	sections: [
		{
			title: '"The four chords"',
			slides: [
				{
					text: [],
					map: {
						visible: "true",
						layout: "sky",
						movable: "false",
						hoverable: "false",
						tooltip: "label",
						cycleSongs: "true"
					},
					stage: {
						component: "Landing",
						hed: "Mapping every pop hit's chords",
						byline:
							"By <a href=https://pudding.cool/author/michelle-pera-mcghee/ target=_blank>Michelle Pera-McGhee</a> and <a href=https://pudding.cool/author/david-mora/ target=_blank>David Mora</a>"
					}
				},
				{
					text: [
						{
							type: "text",
							value: "This is one pop hit, represented with a dot."
						}
					],
					map: {
						visible: "true",
						layout: "sky",
						focusSong: "journey__don-t-stop-believin",
						onlySongs: ["journey__don-t-stop-believin"],
						playableSongs: ["journey__don-t-stop-believin"],
						beckonSong: "journey__don-t-stop-believin",
						movable: "false",
						hoverable: "false",
						tooltip: "label"
					}
				},
				{
					text: [
						{
							type: "text",
							value: `Here it is alongside ${count(stats.songCount - 1)} other Billboard top-20 hits from ${stats.firstYear} to ${stats.lastYear}.`
						}
					],
					map: {
						visible: "true",
						layout: "sky",
						playableSongs: ["journey__don-t-stop-believin"],
						movable: "false",
						tooltip: "label"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								'In 2009, the Australian comedy group "Axis of Awesome" performed a viral sketch showing that a surprising number of pop songs are built off of the same four chords.'
						}
					],
					map: {
						visible: "true",
						layout: "sky",
						dimmed: "true",
						movable: "false",
						hoverable: "false",
						tooltip: "label"
					},
					stage: {
						component: "Video",
						videoId: "dead-simple",
						autoplay: "true"
					},
					textArrives: "afterVideo"
				},
				{
					text: [
						{
							type: "text",
							value:
								"People cite this video as proof that all pop music is formulaic and sounds the same. The sheer volume of songs built on this foundation makes a compelling case."
						}
					],
					map: {
						visible: "true",
						layout: "sky",
						followVideo: "examples",
						dimmed: "true",
						movable: "false",
						tooltip: "label"
					},
					stage: {
						component: "Video",
						videoId: "examples",
						autoplay: "true",
						afterEnd:
							"<span class=small>Watch the rest of the medley <a href=https://youtu.be/5pidokakU4I?si=T-SO4b4jSc0JWtl_ target=_blank>here.</a></span>"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"Axis of Awesome helped cement 3 big beliefs about pop. That songs are:"
						},
						{
							type: "ol",
							value: {
								li: [
									`${BELIEFS.oneProgression}`,
									`${BELIEFS.looped}`,
									`${BELIEFS.recycled}`
								]
							}
						},
						{
							type: "text",
							value: `Of the 38 songs in Axis of Awesome's medley, ${count(stats.axisExampleCount)} are in our galaxy of top-20 hits. What about the rest of the galaxy? Do these claims hold up?`
						}
					],
					map: {
						visible: "true",
						layout: "sky",
						litVideoSongs: "examples",
						gatherVideoSongs: "examples",
						dimmed: "true",
						movable: "false",
						tooltip: "label"
					},
					textArrives: "atOnce"
				}
			]
		},
		{
			title: "The data",
			slides: [
				{
					text: [
						{
							type: "text",
							value: `To find out, we gathered the chords for ${count(stats.songCount)} of the Billboard top-20 hits since ${stats.firstYear} from a popular online chord site.`
						},
						{
							type: "text",
							value:
								"But to compare thousands of songs, we first need a way to tell when two of them are doing the same thing."
						}
					],
					stage: {
						component: "UltimateGuitar",
						songs: "3"
					},
					textArrives: "atOnce"
				},
				{
					text: [
						{
							type: "text",
							value:
								'"Let It Be", "Don\'t Stop Believin\'", and "Wagon Wheel" all have different chords on paper.'
						},
						{
							type: "text",
							value:
								"But these literal chord names - like <span class=chord>C</span>, <span class=chord>D</span>, or <span class=chord>E</span> - miss something important."
						}
					],
					stage: {
						component: "UltimateGuitar",
						songs: "3",
						highlightChords: "true"
					},
					textArrives: "atOnce"
				},
				{
					text: [
						{
							type: "text",
							value:
								"These journeys are different, but to your ear they move in the same way."
						},
						{
							type: "text",
							value: "Can you spot the similarity?"
						},
						{
							type: "text",
							value:
								"<span class=small>Click the dots to hear a snippet of each song.</span>"
						}
					],
					stage: {
						component: "RomanNumerals",
						keys: ["C", "E", "A"],
						symbols: "chords",
						labelHome: "false",
						beckonKey: "C",
						beckonNote: "Click to hear the chords in isolation.",
						sameRotation: "true"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"Rotate these circles, and you can see that these sets of chords all take the same shape, just from different starting points."
						}
					],
					stage: {
						component: "RomanNumerals",
						keys: ["C", "E", "A"],
						symbols: "chords",
						labelHome: "false",
						highlightShape: "true"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"Every song has a home base chord, also known as its key, that it keeps returning to."
						},
						{
							type: "NotationText",
							value: {
								roman:
									"Musicians will sometimes use roman numerals instead of chord names, describing each chord by its distance from home. The <span class=chord>I</span> is the home base chord, the <span class=chord>ii</span> is a step away along the circle, the <span class=chord>iii</span> is another step away, so on and so forth.",
								nashville:
									"Musicians will sometimes use numbers instead of chord names, describing each chord by its distance from home. The <span class=chord>I</span> is the home base chord, the <span class=chord>ii</span> is a step away along the circle, the <span class=chord>iii</span> is another step away, so on and so forth."
							}
						},
						{
							type: "NerdNote",
							value: {
								summary: "Prefer the Nashville Number System?",
								content:
									"Some musicians, especially in Nashville, write plain numbers instead of roman numerals: <span class=chords data-notation=nashville>I-V-vi-IV</span>. The m marks a minor chord. Switch it on and we'll use them for the rest of the story.",
								notationToggle: "Use numbers"
							}
						}
					],
					stage: {
						component: "RomanNumerals",
						keys: ["C", "E", "A"],
						symbols: "chords",
						flippable: "false"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"Using this notation helps us see the similarity of these chord progressions. They all start at home on <span class=chord>I</span>, then go 5 steps away to <span class=chord>V</span>, up to <span class=chord>vi</span>, then over to <span class=chord>IV</span>."
						},
						{
							type: "text",
							value:
								"Because they share this shape, you could sing any one of these songs over another's chords, the trick Axis of Awesome built their <a href=https://www.youtube.com/watch?v=5pidokakU4I target=_blank>sketch</a> around."
						},
						{
							type: "text",
							value:
								"We'll call this the <strong class=progression>axis of awesome</strong> progression."
						}
					],
					stage: {
						component: "RomanNumerals",
						keys: ["C", "E", "A"],
						symbols: "numerals"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"Songs differ in how much they lean on a progression. Some are 100% one progression on repeat. Others use it as one ingredient in a more varied harmonic recipe."
						}
					],
					stage: {
						component: "EffectiveProgressions",
						songs: [
							"justin-bieber-featuring-chance-the-rapper__holy",
							"journey__don-t-stop-believin"
						],
						showEffective: "false"
					}
				}
			]
		},
		{
			title: "One four-chord progression? <span class=motif>progression</span>",
			slides: [
				{
					text: [
						{
							type: "text",
							value:
								"Now that we have a way to capture which progression a song uses and how much it uses that progression, we can put every song on the same map."
						},
						{
							type: "text",
							value:
								"Each dot is a song, placed near songs that use a similar mix of chord progressions. When enough similar songs gather in one area, they form a cluster. This is the <strong class=progression>axis of awesome</strong> cluster."
						}
					],
					map: {
						visible: "true",
						focusCluster: "axis of awesome",
						hidePlayer: "true",
						highlightSongs: [
							"journey__don-t-stop-believin",
							"justin-bieber-featuring-chance-the-rapper__holy"
						],
						revealClusters: ["axis of awesome"]
					}
				},
				{
					text: [
						{
							type: "text",
							value: `The Axis of Awesome comedy group was on to something: lots of songs rely heavily on this progression. That said, what you see here is just ${percent(stats.axisOfAwesomeClusterSharePercent)} of the songs on the map.`
						},
						{
							type: "text",
							value:
								'<span class=small>Hear some below by clicking on the dots. Only select songs labeled with <span class=play-icon role=img aria-label="a play button"></span> are playable.'
						}
					],
					map: {
						visible: "true",
						focusCluster: "axis of awesome"
					}
				},
				{
					text: [
						{
							type: "text",
							value: `Let's zoom out to the full map: ${count(stats.songCount)} top-20 hits going back to ${stats.firstYear}.`
						},
						{
							type: "text",
							value:
								"Similar songs gather into clusters, each colored by the chord progression most of its songs lean on. Songs in grey don't belong to any cluster; there aren't enough songs like them nearby."
						}
					],
					textArrives: "firstBlockFirst",
					map: {
						visible: "true",
						fit: "low",
						dots: "true",
						hideLabels: "true",
						hidePlayer: "true",
						hoverable: "false",
						movable: "false"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"To make the clusters easier to see, we'll merge nearby songs into larger hexagons and label each one with that cluster's main progression."
						}
					],
					map: {
						visible: "true",
						fit: "low",
						hoverable: "false",
						movable: "false"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"The map has no axes, so top, bottom, left and right don't mean anything. What matters is what's nearby: songs with similar progressions sit close together. The map doesn't have a concept of which progressions are musically similar, so two clusters on opposite sides of the map aren't necessarily more different than two that are close together."
						},
						{
							type: "text",
							value:
								"Our data comes from crowdsourced chord charts, so it isn't perfect. But the big trends still come through clearly in form of these clusters."
						},
						{
							type: "text",
							value:
								"<span class=small>Read more about the data and how we made the map in the <a href=#methods>methods</a>.</span>"
						}
					],
					map: {
						visible: "true",
						fit: "low",
						hoverable: "false",
						movable: "false"
					}
				},
				{
					text: [
						{
							type: "text",
							value: "Let's take a tour."
						},
						{
							type: "text",
							value:
								'[Down here], we find the <strong class=progression>imagine</strong> cluster, with lots of songs that use <span class=chords>I-IV-I-IV</span>, like "Imagine" or "Walk On The Wild Side."'
						}
					],
					textArrives: "atOnce",
					map: {
						visible: "true",
						focusCluster: "imagine"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"Over here is another large cluster: <strong class=progression>la bamba</strong>."
						}
					],
					textArrives: "atOnce",
					map: {
						visible: "true",
						focusCluster: "la bamba"
					}
				},
				{
					text: [
						{
							type: "text",
							value: "Here's <strong class=progression>free fallin.</strong>"
						},
						{
							type: "text",
							value:
								"Like all the big clusters on our tour so far, this one is defined using just the chords <span class=chord>I</span>, <span class=chord>IV</span> and <span class=chord>V</span>."
						}
					],
					textArrives: "atOnce",
					map: {
						visible: "true",
						focusCluster: "free fallin"
					}
				},
				{
					text: [
						{
							type: "text",
							value: `<span class=chord>I</span>, <span class=chord>IV</span>, and <span class=chord>V</span> dominate the major clusters, and the dataset as whole.`
						},
						{
							type: "text",
							value: `Together, they make up ${percent(stats.primaryChordsSharePercent)} of all chords. If you're gonna learn 3 chords, learn those.`
						},
						{
							type: "ChordShares",
							value: {}
						}
					],
					map: {
						visible: "true",
						fit: "edge",
						movable: "false",
						hoverable: "false",
						hideLabels: "true",
						hexesDuringZoom: "true",
						backdrop: "withText"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"There's a reason. These are the 3 core building blocks of Western harmony that create a journey of tension and release. This goes way back, like Bach back."
						},
						{
							type: "text",
							value:
								"The <span class=chord>I</span> is home base. It feels stable and resolved."
						},
						{
							type: "text",
							value:
								"The <span class=chord>IV</span> creates gentle movement away from home."
						},
						{
							type: "text",
							value:
								"The <span class=chord>V</span> creates tension and expectation. It really wants to go back to the <span class=chord>I</span>."
						},
						{
							type: "text",
							value:
								'Like in "You\'re Still The One" by Shania Twain, where it ends on the <span class=chord>V</span>. My ear, at least, is waiting for it to finally return home to the <span class=chord>I</span>.'
						},
						{
							type: "Video",
							value: {
								videoId: "shania"
							}
						}
					],
					map: {
						visible: "true",
						fit: "edge",
						movable: "false",
						hoverable: "false",
						hideLabels: "true",
						backdrop: "withText"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"<strong class=progression>axis of awesome</strong> uses these 3 most common chords, and throws the <span class=chord>vi</span> in there too, which has a very similar sound to the <span class=chord>I</span>."
						},
						{
							type: "NerdNote",
							value: {
								summary: "Why are they similar?",
								content:
									"They have 2/3 notes in common, and serve a similar harmonic function. When the <span class=chord>V</span> sets us up to go home, we land somewhere that feels <i>almost</i> like home, and that near miss propels us forward as the loop continues."
							}
						},
						{
							type: "text",
							value:
								'These four chords (the "four chords") show up again and again on this map, just sometimes in a different order.'
						}
					],
					map: {
						visible: "true",
						fit: "whole",
						movable: "false",
						hoverable: "false",
						hexesDuringZoom: "true",
						afterMove: "colors, labels",
						colorClusters: "axis of awesome",
						showLabels: "axis of awesome",
						labelChords: "true"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"For example, <strong class=progression>shivers</strong> uses the same <strong class=progression>axis of awesome</strong> <span class=chords>I-V-vi-IV</span> 4-chord loop, but just starts the loop on <span class=chord>vi</span>."
						},
						{
							type: "NerdNote",
							value: {
								summary:
									"Some of these songs are in the Axis of Awesome medley. How?",
								content: [
									{
										value:
											"This progression is essentially <span class=chords>I-V-vi-IV</span>, but starting halfway through and looping back around, so <span class=chords>vi-IV-I-V</span>."
									},
									{
										value:
											'Now that you know this, go back and <a href=https://youtu.be/5pidokakU4I?si=Ok_bLed7HrtG7njH&t=200 target=_blank>listen</a> for when "If I Were A Boy" or "Africa" come in. They start slightly staggered from the other songs so that the loops line up.'
									}
								]
							}
						}
					],
					textArrives: "atOnce",
					map: {
						visible: "true",
						focusCluster: "shivers"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"A full six clusters simply rearrange the four chords from <strong class=progression>axis of awesome</strong>."
						}
					],
					map: {
						visible: "true",
						fit: "whole",
						movable: "false",
						hexesDuringZoom: "true",
						afterMove: "labels",
						colorClusters:
							"whatcha say, viva la vida, mr. brightside, never getting back together, doo wop, shivers, axis of awesome",
						showLabels:
							"whatcha say, viva la vida, mr. brightside, never getting back together, doo wop, shivers, axis of awesome",
						labelChords: "true",
						stackLabels: "whatcha say, mr. brightside, shivers",
						labelChordNames: "true",
						pickClusters: "true"
					}
				},
				{
					text: [
						{
							type: "text",
							value: `On its own, <span class=chords>I-V-vi-IV</span> appears in only ${percent(stats.axisOfAwesomeSongSharePercent)} of songs, but if we count these recombinations, this family of progressions shows up in ${percent(stats.fourChordsFamilySongSharePercent)} of hits.`
						}
					],
					map: {
						visible: "true",
						fit: "whole",
						movable: "false",
						hoverable: "false",
						hidePlayer: "true",
						hideLabels: "true",
						hexDensityProgressions: FOUR_CHORDS_FAMILY
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"So, no, pop isn't all <strong class=progression>axis of awesome</strong>. But it is mostly the same handful of chords, rearranged slightly."
						}
					],
					textArrives: "atOnce",
					map: {
						visible: "true",
						fit: "whole",
						movable: "false",
						hoverable: "false"
					}
				}
			]
		},
		{
			title: "Looped the whole song? <span class=motif>loop</span>",
			slides: [
				{
					text: [
						{
							type: "text",
							value:
								"Ok, but even if pop songs in aggregate use a variety of progressions, perhaps most individual pop songs just endlessly loop a single progression?"
						},
						{
							type: "ol",
							value: {
								li: [
									`<s><span class="sr-only">crossed out: </span>${BELIEFS.oneProgression}</s>`,
									`${BELIEFS.looped}`,
									`<span class=dim>${BELIEFS.recycled}</span>`
								]
							}
						}
					],
					map: {
						visible: "true",
						fit: "whole",
						holdView: "true",
						backdrop: "true",
						movable: "false",
						hoverable: "false"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"To answer this, though, we can't just count the number of progressions in each song: there are typically several inconsequential progressions sprinkled in once or twice, throwing off the count. To correct for that, we'll weight each progression by how much it's used."
						},
						{
							type: "text",
							value:
								"We'll call this the <strong>effective progressions count</strong>. With it, a song dominated by one progression, with a couple of others sprinkled in, scores close to 1. A song using many progressions more equally scores higher."
						}
					],
					stage: {
						component: "EffectiveProgressions",
						songs: [
							"olivia-rodrigo__drop-dead",
							"olivia-rodrigo__drivers-license"
						]
					}
				},
				{
					textArrives: "firstBlockNow",
					text: [
						{
							type: "text",
							value:
								"Let's sort all songs by how many effective progressions they contain."
						},
						{
							type: "text",
							value:
								"There's a pretty even split between songs with few progressions and songs with a lot of progressions."
						}
					],
					map: {
						visible: "true",
						layout: "effectiveProgressions",
						highlightSongs:
							"olivia-rodrigo__drop-dead, olivia-rodrigo__drivers-license",
						revealSongs:
							"olivia-rodrigo__drop-dead, olivia-rodrigo__drivers-license",
						movable: "false",
						tooltip: "basic"
					}
				},
				{
					textArrives: "firstBlockNow",
					text: [
						{
							type: "text",
							value: "But that has changed over time."
						},
						{
							type: "text",
							value: `From the 1960s through the 1980s, under ${upToTen(Math.max(oneProgression["1960s"], oneProgression["1970s"], oneProgression["1980s"]))} of songs were composed of effectively 1 progression. That shot up to ${Math.round(oneProgression["2010s"])}% of songs by the 2010s.`
						},
						{
							type: "text",
							value:
								"So, while most songs are not a single loop, songs are getting loopier over time. The Axis of Awesome boys had their finger on something real."
						}
					],
					map: {
						visible: "true",
						layout: "effectiveProgressionsByDecade",
						movable: "false",
						tooltip: "basic"
					}
				}
			]
		},
		{
			title: "Recycled across decades? <span class=motif>timeline</span>",
			slides: [
				{
					text: [
						{
							type: "text",
							value:
								"What about the final idea, that progressions are deployed ubiquitously across time?"
						},
						{
							type: "ol",
							value: {
								li: [
									`<s><span class="sr-only">crossed out: </span>${BELIEFS.oneProgression}</s>`,
									`<s><span class="sr-only">crossed out: </span>${BELIEFS.looped}</s>`,
									`${BELIEFS.recycled}`
								]
							}
						}
					],
					map: {
						visible: "true",
						frame: "full",
						backdrop: "true",
						dots: "true",
						hideLabels: "true",
						hidePlayer: "true",
						movable: "false",
						hoverable: "false"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"The <strong class=progression>axis of awesome</strong> progression hasn't always been a thing, it surged in the late 2000s."
						},
						{
							type: "text",
							value: `This progression was ${times(stats.axisOfAwesomeIn2000s.timesOtherDecades)} more common in the 2000s compared to other decades. It's in ${percent(stats.axisOfAwesomeIn2000s.sharePercent)} of the decade's songs, and a full ${percent(stats.axisOfAwesomeIn2000s.peakYearSharePercent)} in its peak year, ${stats.axisOfAwesomeIn2000s.peakYear}.`
						},
						{
							type: "text",
							value:
								"The Axis of Awesome sketch, performed in 2009, is a product of its time period."
						}
					],
					stage: {
						component: "Signatures",
						focus: "2000s",
						navigable: "false"
					},
					map: {
						visible: "true",
						layout: "progressionOverTime",
						chartAnnotations: "2009: Axis of Awesome video",
						movable: "false",
						tooltip: "basic"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"It begs the question: Did every decade have its own version of the <strong class=progression>axis of awesome</strong> chord progression?"
						},
						{
							type: "text",
							value:
								"Here is every decade's <strong>signature progression</strong>, which we chose based on a combination of its prevalence and uniqueness to that decade."
						},
						{
							type: "text",
							value: "The lines are all pretty flat..."
						}
					],
					stage: {
						component: "Signatures"
					},
					map: {
						visible: "true",
						layout: "progressionOverTime",
						movable: "false",
						tooltip: "basic"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"...with one huge exception: the 50s and 60s was dominated by <strong class=progression>doo wop</strong>."
						},
						{
							type: "text",
							value: `${oneIn(stats.dooWopIn50sAnd60s.sharePercent)} songs during that period included a <strong class=progression>doo wop</strong> progression. It was ${times(stats.dooWopIn50sAnd60s.timesOverall, 1)} more common in the 50s and 60s than overall.`
						}
					],
					stage: {
						component: "Signatures",
						focus: "1950s-60s"
					},
					map: {
						visible: "true",
						layout: "progressionOverTime",
						movable: "false",
						tooltip: "basic"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"It's the predecessor to <strong class=progression>axis of awesome</strong> <span class=chords>I-V-vi-IV</span>, using the same chords in a slightly different order for a slightly different sound."
						},
						{
							type: "text",
							value:
								"These two bangers dominated and defined their respective eras."
						}
					],
					map: {
						visible: "true",
						focusCluster: "doo wop",
						hideLabels: "true",
						zoomAfterMove: "true"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"The Axis of Awesome comedy trio was joking, but the joke works because it's kind of true. Pop does lean on the same few chords, it is getting loopier, and it often recycles the same progressions over time."
						},
						{
							type: "text",
							value:
								"But pop is also more varied than the joke lets on. Beyond the big clusters is a whole galaxy of smaller ones, and many songs that don't belong to one."
						},
						{
							type: "text",
							value:
								"So what will the next generation's Axis of Awesome be singing about? Right now, it might be a tiny dot on our map, or not even a cluster yet..."
						},
						{
							type: "ol",
							value: {
								li: [
									`<s><span class="sr-only">crossed out: </span>${BELIEFS.oneProgression}</s>`,
									`<s><span class="sr-only">crossed out: </span>${BELIEFS.looped}</s>`,
									`<s>${BELIEFS.recycled}</s>`
								]
							}
						}
					],
					map: {
						visible: "true",
						fit: "edge",
						hideLabels: "true"
					}
				}
			]
		},
		{
			title: "Explore",
			slides: [
				{
					text: [
						{
							type: "ExploreControls",
							value: {}
						}
					],
					map: {
						visible: "true",
						fit: "whole"
					}
				}
			]
		}
	]
};

export default copy;
