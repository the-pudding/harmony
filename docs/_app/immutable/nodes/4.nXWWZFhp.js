import"../chunks/DsnmJJEf.js";import{a1 as v,Y as g,_ as P,W as T,G as p,Z as m,a0 as R,V as F,ao as N,X as W,a8 as Z,J as L,a2 as se,$ as O,bk as oe,I as ae}from"../chunks/DHIziPMt.js";import{a as x,f as k,c as J,t as re}from"../chunks/Blf_g1sy.js";import{a as A,d as ie,e as K}from"../chunks/DXsBHv-Y.js";import{e as U,i as q,c as le,d as he}from"../chunks/D7i8G0Qs.js";import{e as ce}from"../chunks/CwqlwCvY.js";import{c as pe}from"../chunks/BUKgxuuG.js";import{s as ue,p as B}from"../chunks/WB6rlJt3.js";import{s as ee}from"../chunks/ZBsbAyTL.js";import{b as de}from"../chunks/CzEUYFDb.js";import{C as me,c as ge}from"../chunks/D6xw0pod.js";import{i as fe}from"../chunks/CDgARz5_.js";import{b as ve}from"../chunks/Cx9TH-Hj.js";import"../chunks/CuUaDOpB.js";var Q={},z={},H=34,M=10,Y=13;function ne(e){return new Function("d","return {"+e.map(function(n,s){return JSON.stringify(n)+": d["+s+'] || ""'}).join(",")+"}")}function ye(e,n){var s=ne(e);return function(o,a){return n(s(o),a,e)}}function X(e){var n=Object.create(null),s=[];return e.forEach(function(o){for(var a in o)a in n||s.push(n[a]=a)}),s}function _(e,n){var s=e+"",o=s.length;return o<n?new Array(n-o+1).join(0)+s:s}function be(e){return e<0?"-"+_(-e,6):e>9999?"+"+_(e,6):_(e,4)}function xe(e){var n=e.getUTCHours(),s=e.getUTCMinutes(),o=e.getUTCSeconds(),a=e.getUTCMilliseconds();return isNaN(e)?"Invalid Date":be(e.getUTCFullYear())+"-"+_(e.getUTCMonth()+1,2)+"-"+_(e.getUTCDate(),2)+(a?"T"+_(n,2)+":"+_(s,2)+":"+_(o,2)+"."+_(a,3)+"Z":o?"T"+_(n,2)+":"+_(s,2)+":"+_(o,2)+"Z":s||n?"T"+_(n,2)+":"+_(s,2)+"Z":"")}function we(e){var n=new RegExp('["'+e+`
\r]`),s=e.charCodeAt(0);function o(t,h){var w,b,u=a(t,function(I,f){if(w)return w(I,f-1);b=I,w=h?ye(I,h):ne(I)});return u.columns=b||[],u}function a(t,h){var w=[],b=t.length,u=0,I=0,f,C=b<=0,S=!1;t.charCodeAt(b-1)===M&&--b,t.charCodeAt(b-1)===Y&&--b;function D(){if(C)return z;if(S)return S=!1,Q;var j,V=u,E;if(t.charCodeAt(V)===H){for(;u++<b&&t.charCodeAt(u)!==H||t.charCodeAt(++u)===H;);return(j=u)>=b?C=!0:(E=t.charCodeAt(u++))===M?S=!0:E===Y&&(S=!0,t.charCodeAt(u)===M&&++u),t.slice(V+1,j-1).replace(/""/g,'"')}for(;u<b;){if((E=t.charCodeAt(j=u++))===M)S=!0;else if(E===Y)S=!0,t.charCodeAt(u)===M&&++u;else if(E!==s)continue;return t.slice(V,j)}return C=!0,t.slice(V,b)}for(;(f=D())!==z;){for(var $=[];f!==Q&&f!==z;)$.push(f),f=D();h&&($=h($,I++))==null||w.push($)}return w}function i(t,h){return t.map(function(w){return h.map(function(b){return l(w[b])}).join(e)})}function c(t,h){return h==null&&(h=X(t)),[h.map(l).join(e)].concat(i(t,h)).join(`
`)}function d(t,h){return h==null&&(h=X(t)),i(t,h).join(`
`)}function y(t){return t.map(r).join(`
`)}function r(t){return t.map(l).join(e)}function l(t){return t==null?"":t instanceof Date?xe(t):n.test(t+="")?'"'+t.replace(/"/g,'""')+'"':t}return{parse:o,parseRows:a,format:c,formatBody:d,formatRows:y,formatRow:r,formatValue:l}}var ke=we(","),Ce=ke.parse,Se=k('<section id="demo-link"><h2>Link</h2> <p><a href="elements" target="_blank" rel="noopener noreferrer">Default element styles demo</a></p> <p><a href="fonts" target="_blank" rel="noopener noreferrer">Pudding-hosted font previews</a></p> <p><a href="ui" target="_blank" rel="noopener noreferrer">BitsUI styled components</a></p></section>');function _e(e){var n=Se();x(e,n)}var Ae=k('<section id="demo-image"><h2>Image</h2> <p>img tag</p> <img src="../assets/demo/test.jpg" alt="cat" class="svelte-b56t42"/> <p>background image</p> <div class="svelte-b56t42"></div></section>');function Ie(e){var n=Ae();x(e,n)}var Te=k('<section id="demo-element"><h2>Dynamic Svelte Element</h2> <!></section>');function Le(e){const n=[{tag:"h3",text:"I am a h3 tag."},{tag:"p",text:"I am p tag."}];var s=Te(),o=v(g(s),2);U(o,17,()=>n,q,(a,i)=>{let c=()=>p(i).tag,d=()=>p(i).text;var y=J(),r=P(y);ce(r,c,!1,(l,t)=>{var h=re();T(()=>A(h,d())),x(t,h)}),x(a,y)}),m(s),x(e,s)}var Ee=k("<p> </p>");function Be(e,n){var s=Ee(),o=g(s);m(s),T(()=>A(o,`I am component A and my favorite number is ${n.number??""}.`)),x(e,s)}var Oe=k("<p> </p>");function De(e,n){var s=Oe(),o=g(s);m(s),T(()=>A(o,`I am component B and my name is ${n.name??""}.`)),x(e,s)}var $e=k('<section id="demo-component"><h2>Dynamic Svelte Component</h2> <!></section>');function je(e){const n={A:Be,B:De},s=[{component:"A",number:42},{component:"B",name:"Russell"}];var o=$e(),a=v(g(o),2);U(a,17,()=>s,q,(i,c)=>{const d=R(()=>n[p(c).component]);var y=J(),r=P(y);pe(r,()=>p(d),(l,t)=>{t(l,ue(()=>p(c)))}),x(i,y)}),m(o),x(e,o)}var Ve=k("<div><!></div>");function Pe(e,n){F(n,!0);let s=B(n,"root",3,null),o=B(n,"top",3,0),a=B(n,"bottom",3,0),i=B(n,"increments",3,100),c=B(n,"value",15,void 0),d=[],y=[],r=[],l=[],t;function h(){let f=0,C=0;for(let S=0;S<d.length;S++)d[S]>f&&(f=d[S],C=S);f>0?c(C):c(void 0)}function w(f,C){const S=G=>{G[0].isIntersecting;const te=G[0].intersectionRatio;d[C]=te,h()},D=o()?o()*-1:0,$=a()?a()*-1:0,j=`${D}px 0px ${$}px 0px`,V={root:s(),rootMargin:j,threshold:y};l[C]&&l[C].disconnect();const E=new IntersectionObserver(S,V);E.observe(f),l[C]=E}function b(){r.length&&r.forEach(w)}N(()=>{for(let f=0;f<i()+1;f++)y.push(f/i());r=t.querySelectorAll(":scope > *:not(iframe)"),b()}),N(()=>{o(),a(),b()});var u=Ve(),I=g(u);ee(I,()=>n.children??Z),m(u),de(u,f=>t=f,()=>t),x(e,u),W()}var Me=k('<div><p class="svelte-1sxgmm9"> </p></div>'),Ne=k('<section id="scrolly"><h2 class="svelte-1sxgmm9">Scrolly <span> </span></h2> <div class="spacer svelte-1sxgmm9"></div> <!> <div class="spacer svelte-1sxgmm9"></div></section>');function Re(e){let n=O(void 0);var s=Ne(),o=g(s),a=v(g(o)),i=g(a,!0);m(a),m(o);var c=v(o,4);Pe(c,{get value(){return p(n)},set value(d){L(n,d,!0)},children:(d,y)=>{var r=J(),l=P(r);U(l,16,()=>[0,1,2,3,4],q,(t,h,w)=>{const b=R(()=>p(n)===w);var u=Me();let I;var f=g(u),C=g(f,!0);m(f),m(u),T(()=>{I=le(u,1,"step svelte-1sxgmm9",null,I,{active:p(b)}),A(C,h)}),x(t,u)}),x(d,r)},$$slots:{default:!0}}),se(2),m(s),T(()=>A(i,p(n)||"-")),x(e,s)}const Fe=`// The story text, hand-edited: the source of truth. Map blocks' values are
// strings, lists and objects (booleans are the strings "true" / "false");
// storymap/mapScene.ts parses \`map\`. Numbers quoted in the text come from
// charts/story-stats.json, baked by \`npm run charts\`.
import { FOUR_CHORDS_FAMILY } from "./core-progressions.js";
import stats from "./charts/story-stats.json";

// A list, or one comma-separated string.
export type CopyList = string | readonly string[];

// A slide's \`{.map}\` block: what the map behind the text should be.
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

// A slide's \`{.stage}\` block: a component and its props, all text or
// lists of text (e.g. \`songs\`, \`keys\`).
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
const percent = (value: number) => \`\${Math.round(value)}%\`;
// A percentage rounded up to the next ten, for "less than 10%".
const upToTen = (value: number) => \`\${Math.ceil(value / 10) * 10}%\`;
// A ratio as the text quotes it: "3x", or with a decimal, "2.1x".
const times = (value: number, decimals = 0) => \`\${value.toFixed(decimals)}x\`;
// A count as the text quotes it: "7,179".
const count = (value: number) => value.toLocaleString("en-US");
// A percentage as odds: "1 in 10".
const oneIn = (sharePercent: number) =>
	\`1 in \${Math.round(100 / sharePercent)}\`;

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
							value: \`Here it is alongside \${count(stats.songCount - 1)} other Billboard top-20 hits from \${stats.firstYear} to \${stats.lastYear}.\`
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
									\`\${BELIEFS.oneProgression}\`,
									\`\${BELIEFS.looped}\`,
									\`\${BELIEFS.recycled}\`
								]
							}
						},
						{
							type: "text",
							value: \`Of the 38 songs in Axis of Awesome's medley, \${count(stats.axisExampleCount)} are in our galaxy of top-20 hits. What about the rest of the galaxy? Do these claims hold up?\`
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
							value: \`To find out, we gathered the chords for \${count(stats.songCount)} of the Billboard top-20 hits since \${stats.firstYear} from a popular online chord site.\`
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
								'"Let It Be", "Don\\'t Stop Believin\\'", and "Wagon Wheel" all have different chords on paper.'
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
							value: \`The Axis of Awesome comedy group was on to something: lots of songs rely heavily on this progression. That said, what you see here is just \${percent(stats.axisOfAwesomeClusterSharePercent)} of the songs on the map.\`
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
							value: \`Let's zoom out to the full map: \${count(stats.songCount)} top-20 hits going back to \${stats.firstYear}.\`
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
							value: \`<span class=chord>I</span>, <span class=chord>IV</span>, and <span class=chord>V</span> dominate the major clusters, and the dataset as whole.\`
						},
						{
							type: "text",
							value: \`Together, they make up \${percent(stats.primaryChordsSharePercent)} of all chords. If you're gonna learn 3 chords, learn those.\`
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
								'Like in "You\\'re Still The One" by Shania Twain, where it ends on the <span class=chord>V</span>. My ear, at least, is waiting for it to finally return home to the <span class=chord>I</span>.'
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
							value: \`On its own, <span class=chords>I-V-vi-IV</span> appears in only \${percent(stats.axisOfAwesomeSongSharePercent)} of songs, but if we count these recombinations, this family of progressions shows up in \${percent(stats.fourChordsFamilySongSharePercent)} of hits.\`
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
									\`<s><span class="sr-only">crossed out: </span>\${BELIEFS.oneProgression}</s>\`,
									\`\${BELIEFS.looped}\`,
									\`<span class=dim>\${BELIEFS.recycled}</span>\`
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
							value: \`From the 1960s through the 1980s, under \${upToTen(Math.max(oneProgression["1960s"], oneProgression["1970s"], oneProgression["1980s"]))} of songs were composed of effectively 1 progression. That shot up to \${Math.round(oneProgression["2010s"])}% of songs by the 2010s.\`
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
									\`<s><span class="sr-only">crossed out: </span>\${BELIEFS.oneProgression}</s>\`,
									\`<s><span class="sr-only">crossed out: </span>\${BELIEFS.looped}</s>\`,
									\`\${BELIEFS.recycled}\`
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
							value: \`This progression was \${times(stats.axisOfAwesomeIn2000s.timesOtherDecades)} more common in the 2000s compared to other decades. It's in \${percent(stats.axisOfAwesomeIn2000s.sharePercent)} of the decade's songs, and a full \${percent(stats.axisOfAwesomeIn2000s.peakYearSharePercent)} in its peak year, \${stats.axisOfAwesomeIn2000s.peakYear}.\`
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
							value: \`\${oneIn(stats.dooWopIn50sAnd60s.sharePercent)} songs during that period included a <strong class=progression>doo wop</strong> progression. It was \${times(stats.dooWopIn50sAnd60s.timesOverall, 1)} more common in the 50s and 60s than overall.\`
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
									\`<s><span class="sr-only">crossed out: </span>\${BELIEFS.oneProgression}</s>\`,
									\`<s><span class="sr-only">crossed out: </span>\${BELIEFS.looped}</s>\`,
									\`<s>\${BELIEFS.recycled}</s>\`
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
`;var We=k('<p> </p> <progress max="100"></progress>',1);function Ue(e,n){let s=B(n,"label",3,"A"),o=B(n,"value",3,0);var a=We(),i=P(a),c=g(i,!0);m(i);var d=v(i,2);T(()=>{A(c,s()),he(d,o())}),x(e,a)}var qe=k('<section id="cms"><h2>MicroCMS</h2> <code><pre> </pre></code> <!></section>');function ze(e,n){F(n,!0);const{body:s}=ge,o={Test:Ue};var a=qe(),i=v(g(a),2),c=g(i),d=g(c,!0);m(c),m(i);var y=v(i,2);me(y,{get components(){return o},get body(){return s}}),m(a),T(r=>A(d,r),[()=>Fe.replace(/\t/g," ")]),x(e,a),W()}const He=(e,n=Z)=>{var s=Ye(),o=g(s),a=g(o,!0);m(o);var i=v(o,2),c=g(i,!0);m(i),m(s),T(()=>{A(a,n().name),A(c,n().age)}),x(e,s)};var Ye=k('<div class="person svelte-q3gttf"><p class="svelte-q3gttf"> </p> <p class="svelte-q3gttf"> </p></div>'),Ze=k('<h2>Svelte5</h2> <h3>Reactive variables 3 ways:</h3> <button class="svelte-q3gttf">count++</button> <p class="svelte-q3gttf"> </p> <p class="svelte-q3gttf"> </p> <p class="svelte-q3gttf"> </p> <h3>Children (previously slots):</h3> <div class="children"><!></div> <h3>Dispatch Event</h3> <button class="svelte-q3gttf">Random</button>  <h3>Snippets</h3> <div class="people svelte-q3gttf"></div>',1);function Je(e,n){F(n,!0),B(n,"age",3,30);const s=[{name:"John",age:30},{name:"Jill",age:45}];let o=O(0),a=R(()=>p(o)*2),i=R(()=>p(o)*2),c=O(0);N(()=>{L(c,p(o)*2)});var d=Ze(),y=v(P(d),4),r=v(y,2),l=g(r);m(r);var t=v(r,2),h=g(t);m(t);var w=v(t,2),b=g(w);m(w);var u=v(w,4),I=g(u);ee(I,()=>n.children??Z),m(u);var f=v(u,4),C=v(f,4);U(C,21,()=>s,q,(S,D)=>{He(S,()=>p(D))}),m(C),T(()=>{A(l,`${p(o)??""} doubled is ${p(a)??""} (derived)`),A(h,`${p(o)??""} doubled is ${p(i)??""} (derived by)`),A(b,`${p(o)??""} doubled is ${p(c)??""} ($effect)`)}),K("click",y,()=>oe(o)),K("click",f,()=>n.random(Math.floor(Math.random()*10))),x(e,d),W()}ie(["click"]);const Ge=(e,n)=>{let s=O(ae(e)),o=O(null),a=O(!0),i=O(null);const c=(r=!0)=>{L(a,r,!0),r&&(L(i,null),L(o,null))},d=async()=>{if(!p(s))return[null,null];try{const r=await fetch(p(s),n);if(!r.ok)throw new Error(`Unexpected error occurred (status ${r.status})`);if(p(s).includes(".csv")){const l=await r.text();return[null,Ce(l)]}return[null,await r.json()]}catch(r){return[r instanceof Error?r.message:"Unexpected error occurred",null]}},y=async r=>{c(!0);const[l,t]=await d();if(r===p(s)){if(l){c(!1),L(i,l,!0);return}c(!1),L(o,t,!0)}};return N(()=>{y(p(s))}),{get data(){return p(o)},get loading(){return p(a)},get error(){return p(i)},get url(){return p(s)},set url(r){p(s)!==r&&L(s,r,!0)}}};var Ke=k("<p>loading data...</p>"),Qe=k("<p> </p>"),Xe=k("<p>data loaded</p> <pre> </pre>",1),en=k('<div class="c"><h2>Load Data</h2> <div class="response"><!></div></div>');function nn(e,n){F(n,!0);const s=`${ve}/assets/demo/test.csv`,o=Ge(s);N(()=>{});var a=en(),i=v(g(a),2),c=g(i);{var d=l=>{var t=Ke();x(l,t)},y=l=>{var t=Qe(),h=g(t);m(t),T(()=>A(h,`error: ${o.error??""}`)),x(l,t)},r=l=>{var t=Xe(),h=v(P(t),2),w=g(h,!0);m(h),T(b=>A(w,b),[()=>JSON.stringify(o.data,null,2)]),x(l,t)};fe(c,l=>{o.loading?l(d):o.error?l(y,1):l(r,-1)})}m(i),m(a),x(e,a),W()}var tn=k('<div id="demo" class="svelte-15aotx7"><h1>Demo</h1> <!> <!> <!> <!> <!> <!> <!> <!></div>');function sn(e){let n=O(0);function s(h){console.log(h)}var o=tn(),a=v(g(o),2);_e(a);var i=v(a,2);Ie(i);var c=v(i,2);Le(c);var d=v(c,2);je(d);var y=v(d,2);ze(y,{});var r=v(y,2);nn(r,{});var l=v(r,2);Re(l);var t=v(l,2);Je(t,{random:s,get value(){return p(n)},set value(h){L(n,h,!0)}}),m(o),x(e,o)}function bn(e){sn(e)}export{bn as component};
