import"../chunks/DsnmJJEf.js";import{a1 as f,Y as m,_ as R,W as T,G as c,Z as g,a0 as P,V as U,am as F,X as N,a8 as G,J as A,a2 as se,$ as j,bj as oe,I as ae}from"../chunks/CinoMcuR.js";import{a as x,f as _,c as J,t as re}from"../chunks/BxFM4ScY.js";import{a as I,d as ie,e as K}from"../chunks/C_wBcFd6.js";import{e as W,i as q,c as le,d as pe}from"../chunks/0Qx2BB4k.js";import{e as he}from"../chunks/pi5WxvzP.js";import{c as ce}from"../chunks/Bz4j4CNr.js";import{s as ue,p as B}from"../chunks/FLYVmRY4.js";import{s as ee}from"../chunks/DooF_vPB.js";import{b as de}from"../chunks/CV4fLJMz.js";import{C as ge,c as me}from"../chunks/BYBCPD1N.js";import{i as ve}from"../chunks/BURg-UUO.js";import{b as fe}from"../chunks/DHUnr2MC.js";import"../chunks/CuUaDOpB.js";var Q={},H={},z=34,M=10,Y=13;function ne(e){return new Function("d","return {"+e.map(function(n,s){return JSON.stringify(n)+": d["+s+'] || ""'}).join(",")+"}")}function ye(e,n){var s=ne(e);return function(o,a){return n(s(o),a,e)}}function X(e){var n=Object.create(null),s=[];return e.forEach(function(o){for(var a in o)a in n||s.push(n[a]=a)}),s}function C(e,n){var s=e+"",o=s.length;return o<n?new Array(n-o+1).join(0)+s:s}function be(e){return e<0?"-"+C(-e,6):e>9999?"+"+C(e,6):C(e,4)}function xe(e){var n=e.getUTCHours(),s=e.getUTCMinutes(),o=e.getUTCSeconds(),a=e.getUTCMilliseconds();return isNaN(e)?"Invalid Date":be(e.getUTCFullYear())+"-"+C(e.getUTCMonth()+1,2)+"-"+C(e.getUTCDate(),2)+(a?"T"+C(n,2)+":"+C(s,2)+":"+C(o,2)+"."+C(a,3)+"Z":o?"T"+C(n,2)+":"+C(s,2)+":"+C(o,2)+"Z":s||n?"T"+C(n,2)+":"+C(s,2)+"Z":"")}function we(e){var n=new RegExp('["'+e+`
\r]`),s=e.charCodeAt(0);function o(t,p){var w,b,u=a(t,function(E,v){if(w)return w(E,v-1);b=E,w=p?ye(E,p):ne(E)});return u.columns=b||[],u}function a(t,p){var w=[],b=t.length,u=0,E=0,v,k=b<=0,S=!1;t.charCodeAt(b-1)===M&&--b,t.charCodeAt(b-1)===Y&&--b;function D(){if(k)return H;if(S)return S=!1,Q;var $,V=u,L;if(t.charCodeAt(V)===z){for(;u++<b&&t.charCodeAt(u)!==z||t.charCodeAt(++u)===z;);return($=u)>=b?k=!0:(L=t.charCodeAt(u++))===M?S=!0:L===Y&&(S=!0,t.charCodeAt(u)===M&&++u),t.slice(V+1,$-1).replace(/""/g,'"')}for(;u<b;){if((L=t.charCodeAt($=u++))===M)S=!0;else if(L===Y)S=!0,t.charCodeAt(u)===M&&++u;else if(L!==s)continue;return t.slice(V,$)}return k=!0,t.slice(V,b)}for(;(v=D())!==H;){for(var O=[];v!==Q&&v!==H;)O.push(v),v=D();p&&(O=p(O,E++))==null||w.push(O)}return w}function i(t,p){return t.map(function(w){return p.map(function(b){return l(w[b])}).join(e)})}function h(t,p){return p==null&&(p=X(t)),[p.map(l).join(e)].concat(i(t,p)).join(`
`)}function d(t,p){return p==null&&(p=X(t)),i(t,p).join(`
`)}function y(t){return t.map(r).join(`
`)}function r(t){return t.map(l).join(e)}function l(t){return t==null?"":t instanceof Date?xe(t):n.test(t+="")?'"'+t.replace(/"/g,'""')+'"':t}return{parse:o,parseRows:a,format:h,formatBody:d,formatRows:y,formatRow:r,formatValue:l}}var _e=we(","),ke=_e.parse,Se=_('<section id="demo-link"><h2>Link</h2> <p><a href="elements" target="_blank" rel="noopener noreferrer">Default element styles demo</a></p> <p><a href="fonts" target="_blank" rel="noopener noreferrer">Pudding-hosted font previews</a></p> <p><a href="ui" target="_blank" rel="noopener noreferrer">BitsUI styled components</a></p></section>');function Ce(e){var n=Se();x(e,n)}var Ie=_('<section id="demo-image"><h2>Image</h2> <p>img tag</p> <img src="../assets/demo/test.jpg" alt="cat" class="svelte-b56t42"/> <p>background image</p> <div class="svelte-b56t42"></div></section>');function Ee(e){var n=Ie();x(e,n)}var Te=_('<section id="demo-element"><h2>Dynamic Svelte Element</h2> <!></section>');function Ae(e){const n=[{tag:"h3",text:"I am a h3 tag."},{tag:"p",text:"I am p tag."}];var s=Te(),o=f(m(s),2);W(o,17,()=>n,q,(a,i)=>{let h=()=>c(i).tag,d=()=>c(i).text;var y=J(),r=R(y);he(r,h,!1,(l,t)=>{var p=re();T(()=>I(p,d())),x(t,p)}),x(a,y)}),g(s),x(e,s)}var Le=_("<p> </p>");function Be(e,n){var s=Le(),o=m(s);g(s),T(()=>I(o,`I am component A and my favorite number is ${n.number??""}.`)),x(e,s)}var je=_("<p> </p>");function De(e,n){var s=je(),o=m(s);g(s),T(()=>I(o,`I am component B and my name is ${n.name??""}.`)),x(e,s)}var Oe=_('<section id="demo-component"><h2>Dynamic Svelte Component</h2> <!></section>');function $e(e){const n={A:Be,B:De},s=[{component:"A",number:42},{component:"B",name:"Russell"}];var o=Oe(),a=f(m(o),2);W(a,17,()=>s,q,(i,h)=>{const d=P(()=>n[c(h).component]);var y=J(),r=R(y);ce(r,()=>c(d),(l,t)=>{t(l,ue(()=>c(h)))}),x(i,y)}),g(o),x(e,o)}var Ve=_("<div><!></div>");function Re(e,n){U(n,!0);let s=B(n,"root",3,null),o=B(n,"top",3,0),a=B(n,"bottom",3,0),i=B(n,"increments",3,100),h=B(n,"value",15,void 0),d=[],y=[],r=[],l=[],t;function p(){let v=0,k=0;for(let S=0;S<d.length;S++)d[S]>v&&(v=d[S],k=S);v>0?h(k):h(void 0)}function w(v,k){const S=Z=>{Z[0].isIntersecting;const te=Z[0].intersectionRatio;d[k]=te,p()},D=o()?o()*-1:0,O=a()?a()*-1:0,$=`${D}px 0px ${O}px 0px`,V={root:s(),rootMargin:$,threshold:y};l[k]&&l[k].disconnect();const L=new IntersectionObserver(S,V);L.observe(v),l[k]=L}function b(){r.length&&r.forEach(w)}F(()=>{for(let v=0;v<i()+1;v++)y.push(v/i());r=t.querySelectorAll(":scope > *:not(iframe)"),b()}),F(()=>{o(),a(),b()});var u=Ve(),E=m(u);ee(E,()=>n.children??G),g(u),de(u,v=>t=v,()=>t),x(e,u),N()}var Me=_('<div><p class="svelte-1sxgmm9"> </p></div>'),Fe=_('<section id="scrolly"><h2 class="svelte-1sxgmm9">Scrolly <span> </span></h2> <div class="spacer svelte-1sxgmm9"></div> <!> <div class="spacer svelte-1sxgmm9"></div></section>');function Pe(e){let n=j(void 0);var s=Fe(),o=m(s),a=f(m(o)),i=m(a,!0);g(a),g(o);var h=f(o,4);Re(h,{get value(){return c(n)},set value(d){A(n,d,!0)},children:(d,y)=>{var r=J(),l=R(r);W(l,16,()=>[0,1,2,3,4],q,(t,p,w)=>{const b=P(()=>c(n)===w);var u=Me();let E;var v=m(u),k=m(v,!0);g(v),g(u),T(()=>{E=le(u,1,"step svelte-1sxgmm9",null,E,{active:c(b)}),I(k,p)}),x(t,u)}),x(d,r)},$$slots:{default:!0}}),se(2),g(s),T(()=>I(i,c(n)||"-")),x(e,s)}const Ue=`// The story text, hand-edited: the source of truth. Map blocks' values are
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
	// "text" (default) sits below the story text; "full" fills the screen.
	frame?: string;
	// Zoom in on this cluster (by name), or on this one song (by key).
	focusCluster?: string;
	focusSong?: string;
	// How the map rests zoomed out (no focusCluster or focusSong): "edge"
	// (the default) fills out to near the screen's edges and never gets
	// narrower than a small tablet, so a phone crops its sides; "whole"
	// keeps all of it in view below the text with a wide margin, even on a
	// phone, for slides where every cluster and label has to be seen. Either way it's never
	// wider than a small laptop's screen.
	fit?: string;
	// "true" keeps the previous slide's zoomed-out view exactly, whatever
	// this slide's text (e.g. a long text over a map that's just background).
	// Consecutive "whole" slides otherwise keep the text box at their
	// tallest text's height, so the map doesn't move between them.
	holdView?: string;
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
	// A CSS color for just the emphasized dots that would otherwise be gray.
	emphasizeGrayColor?: string;
	// "true" keeps the map as dots when zoomed out, instead of hexes.
	dots?: string;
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
	hideLabels?: string;
	// Only label these clusters (comma-separated names).
	showLabels?: CopyList;
	rotateLabels?: string;
	movable?: string;
	hoverable?: string;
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
};

// A slide's \`{.stage}\` block: a component and its props, all text or
// lists of text (e.g. \`songs\`, \`keys\`).
export type CopyStage = {
	component?: string;
	hed?: string;
	byline?: string;
	videoId?: string;
	[prop: string]: string | string[] | undefined;
};

export type CopyTextBlock =
	| { type: "text"; value: string }
	| { type: string; value: Record<string, unknown> };

export type CopySlide = {
	text: CopyTextBlock[];
	// Without one, the map keeps only the songs its stage anchors.
	map?: CopyMap;
	stage?: CopyStage;
	overlay?: CopyStage;
};

export type CopySection = { title?: string; slides: CopySlide[] };

// A percentage as the text quotes it: "3%".
const percent = (value: number) => \`\${Math.round(value)}%\`;
// A ratio as the text quotes it: "3x".
const times = (value: number) => \`\${Math.round(value)}x\`;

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

// A keyboard arrow key, for text that says the arrow keys step through.
const arrowKey = (direction: "left" | "right") =>
	\`<span class=key role=img aria-label="\${direction} arrow key"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="\${direction === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"}"/></svg></span>\`;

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
						},
						{
							type: "text",
							value: \`<span class=small>Click the arrows to advance, or use the keyboard \${arrowKey("left")} \${arrowKey("right")}</span>\`
						}
					],
					map: {
						visible: "true",
						layout: "sky",
						focusSong: "journey__dont-stop-believin",
						onlySongs: ["journey__dont-stop-believin"],
						playableSongs: ["journey__dont-stop-believin"],
						beckonSong: "journey__dont-stop-believin",
						movable: "false",
						hoverable: "false",
						tooltip: "label"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"Here it is alongside all [7,260] Billboard top-20 hits from 1958 to 2026."
						}
					],
					map: {
						visible: "true",
						layout: "sky",
						playableSongs: ["journey__dont-stop-believin"],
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
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"People cite this video as proof that all pop music is formulaic and sounds the same. The sheer volume of songs built on this foundation makes a compelling case."
						},
						{
							type: "text",
							value:
								"<span class=small>Note: Not every song in their medley reached the top 20 on the Billboard charts, which is what these dots represent.</span>"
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
						autoplay: "true"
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
									\`\${BELIEFS.oneProgression} <span class=motif>progression-names</span>\`,
									\`\${BELIEFS.looped} <span class=motif>loop</span>\`,
									\`\${BELIEFS.recycled} <span class=motif>timeline</span>\`
								]
							}
						},
						{
							type: "text",
							value:
								"Axis of Awesome cited [21] examples. What about the other [7,239]? Do these claims hold up?"
						}
					],
					map: {
						visible: "true",
						layout: "sky",
						litVideoSongs: "examples",
						dimmed: "true",
						movable: "false",
						tooltip: "label"
					}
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
							value:
								"To find out, we gathered every Billboard top-20 hit since 1958, [7,300] songs, and found their chords on popular online chord sites."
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
					}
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
					}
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
						}
					],
					stage: {
						component: "RomanNumerals",
						keys: ["C", "E", "A"],
						symbols: "chords",
						labelHome: "false",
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
							type: "text",
							value:
								"Musicians will sometimes use roman numerals instead of chord names, describing each chord by its distance from home. The <span class=chord>I</span> is the home base chord, the <span class=chord>ii</span> is a step away along the circle, the <span class=chord>iii</span> is another step away, so on and so forth."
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
								"Because they share this shape, you could sing any one of these songs over another's chords, and it would sound right."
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
								"Songs also differ in how much they lean on a progression. Some are 100% one progression on repeat. Others use it as one ingredient in a more varied harmonic recipe."
						}
					],
					stage: {
						component: "EffectiveProgressions",
						songs: [
							"journey__dont-stop-believin",
							"justin-bieber-featuring-chance-the-rapper__holy"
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
								"With those two ideas, which progressions a song uses and how much, we can put every song on the same map."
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
							"journey__dont-stop-believin",
							"justin-bieber-featuring-chance-the-rapper__holy"
						],
						revealClusters: ["axis of awesome"]
					}
				},
				{
					text: [
						{
							type: "text",
							value: \`They were onto something, lots of songs rely heavily on this progression, but this only makes up about \${percent(stats.axisOfAwesomeSongSharePercent)} of songs in the dataset.\`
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
							value:
								"Let's zoom out. Here are all [7,000] Billboard top-20 hits going back to 1958."
						},
						{
							type: "text",
							value:
								"Each color is a cluster, a concentration of similar songs. Songs in grey don't have enough close neighbors to belong to any cluster; their mix of progressions is too unusual."
						}
					],
					map: {
						visible: "true",
						fit: "edge",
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
								"To make the clusters easier to see, we'll draw the map as hexagons, each colored by the songs inside it."
						},
						{
							type: "text",
							value:
								"Each cluster is labeled by its main chord progression, the one most of its songs lean on."
						}
					],
					map: {
						visible: "true",
						fit: "edge",
						hoverable: "false",
						movable: "false"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"The map has no axes, so being at the top or on the left doesn't mean anything. What matters is what's nearby: songs that sit close together use similar progressions. Two clusters on opposite sides of the map aren't necessarily more different than two that are a little apart."
						},
						{
							type: "text",
							value:
								"<span class=small>Learn more about how we matched chord progressions and made the map in the <a href=#methods>methods</a>.</span>"
						}
					],
					map: {
						visible: "true",
						fit: "edge",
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
								"Over here is another large cluster, <strong class=progression>la bamba</strong>."
						}
					],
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
								"So far, visiting the biggest clusters, we've only seen the chords <span class=chord>I</span>, <span class=chord>IV</span>, and <span class=chord>V</span>."
						}
					],
					map: {
						visible: "true",
						focusCluster: "free fallin"
					}
				},
				{
					text: [
						{
							type: "text",
							value: \`<span class=chord>I</span>, <span class=chord>IV</span>, and <span class=chord>V</span> are the most common in these hits, making up \${percent(stats.primaryChordsSharePercent)} of all chords across all songs.\`
						},
						{
							type: "text",
							value: "If you're gonna learn 3 chords, learn those."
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
						hideLabels: "true"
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
						hideLabels: "true"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"<strong class=progression>axis of awesome</strong> throws the <span class=chord>vi</span> in there too, which shares two of its three notes with the <span class=chord>I</span>. So when the <span class=chord>V</span> sets you up to go home, you land somewhere that almost feels like home, and the loop continues."
						},
						{
							type: "text",
							value:
								'These four chords (<i>the</i> "four chords") show up again and again on this map, just sometimes in a different order.'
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
							value:
								"For example, <strong class=progression>shivers</strong> takes the four chords (<span class=chords>I-V-vi-IV</span>) and starts halfway through."
						},
						{
							type: "text",
							value:
								'Notice when "Africa" and "If I Were A Boy" enter in the <a href=https://youtu.be/5pidokakU4I?si=Ok_bLed7HrtG7njH&t=200 target=_blank>Axis of Awesome medley.</a> They start staggered from the other songs so that they line up properly.'
						}
					],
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
								"<button><strong class=progression>whatcha say</strong></button>, <button><strong class=progression>viva la vida</strong></button>, <button><strong class=progression>mr. brightside</strong></button>, <button><strong class=progression>never getting back together</strong></button>, and <button><strong class=progression>doo wop</strong></button> all use the same four chords (<span class=chords>I-V-vi-IV</span>), just rearranged."
						}
					],
					map: {
						visible: "true",
						focusCluster: "whatcha say"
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
						dots: "true",
						emphasizeProgressions: FOUR_CHORDS_FAMILY,
						emphasizeGrayColor: "#c4c4c8",
						hidePlayer: "true"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"So, no, pop isn't all <strong class=progression>axis of awesome</strong>. But there are some dominant patterns that operate in the same way."
						}
					],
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
								"Ok, but even if pop songs pull from a variety of progressions, perhaps each song just endlessly loops that single progression, without creativity or nuance?"
						},
						{
							type: "ol",
							value: {
								li: [
									\`<s><span class="sr-only">crossed out: </span>\${BELIEFS.oneProgression} <span class=motif>progression</span></s>\`,
									\`\${BELIEFS.looped} <span class=motif>loop</span>\`,
									\`\${BELIEFS.recycled} <span class=motif>timeline</span>\`
								]
							}
						}
					],
					map: {
						visible: "true",
						fit: "whole",
						holdView: "true",
						movable: "false",
						hoverable: "false",
						colorClusters: FOUR_CHORDS_FAMILY,
						showLabels: FOUR_CHORDS_FAMILY
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"If we want to count the number of progressions in a song, we should weight them by how often they appear."
						},
						{
							type: "text",
							value:
								"We'll call that a song's number of <strong>effective progressions</strong>. That way, a song dominated by one progression, with a couple of others sprinkled in, scores close to 1, while a song that spreads its time across many progressions scores higher."
						}
					],
					stage: {
						component: "EffectiveProgressions",
						songs: [
							"olivia-rodrigo__drivers-license",
							"olivia-rodrigo__drop-dead"
						]
					}
				},
				{
					text: [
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
					text: [
						{
							type: "text",
							value: "But that has changed over time."
						},
						{
							type: "text",
							value:
								"The median song went from 4.4 effective progressions in the 1970s (the most diverse decade) to 1.9 in the 2010s (the most homogenous)."
						},
						{
							type: "text",
							value:
								"So even though it's not the case that most songs are just 1 loop, songs are getting loopier. The Axis of Awesome boys had their finger on something real."
						}
					],
					map: {
						visible: "true",
						layout: "effectiveProgressionsByDecade",
						highlightSongs:
							"olivia-rodrigo__drop-dead, olivia-rodrigo__drivers-license",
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
								"What about the final claim, that progressions are deployed ubiquitously across time?"
						},
						{
							type: "ol",
							value: {
								li: [
									\`<s><span class="sr-only">crossed out: </span>\${BELIEFS.oneProgression} <span class=motif>progression</span></s>\`,
									\`<s><span class="sr-only">crossed out: </span>\${BELIEFS.looped} <span class=motif>loop</span></s>\`,
									\`\${BELIEFS.recycled} <span class=motif>timeline</span>\`
								]
							}
						}
					]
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
							value: \`This progression is \${times(stats.axisOfAwesomeIn2000s.timesOtherDecades)} more common in the 2000s compared to other decades. It's in \${percent(stats.axisOfAwesomeIn2000s.sharePercent)} of the decade's songs, and a full \${percent(stats.axisOfAwesomeIn2000s.peakYearSharePercent)} in its peak year, \${stats.axisOfAwesomeIn2000s.peakYear}.\`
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
								"The lines are all pretty flat... with one huge exception: the 50s and 60s was dominated by <strong class=progression>doo wop</strong>."
						},
						{
							type: "text",
							value:
								"[1 in 9] songs during that period included a <strong class=progression>doo wop</strong> progression. It was [2.6x] more common then than overall in the dataset."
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
								"It's the predecessor to <strong class=progression>axis of awesome</strong> (<span class=chords>I-V-vi-IV</span>), using the same chords in a slightly different order for a slightly different sound."
						},
						{
							type: "text",
							value:
								"These two bangers dominated and defined their respective eras."
						}
					],
					map: {
						visible: "true",
						focusCluster: "doo wop"
					}
				},
				{
					text: [
						{
							type: "text",
							value:
								"\\"The four chords\\" joke works because it's not true, but it's also not <i>not</i> true."
						},
						{
							type: "text",
							value:
								"<span class=chords>I-V-vi-IV</span> on repeat works for a reason, and you can hear it and similar sounds across pop music going way back."
						},
						{
							type: "text",
							value: "*WIP*"
						},
						{
							type: "text",
							value:
								"Curious what the next generation's <strong class=progression>axis of awesome</strong> progression will be? It's probably a tiny dot on our map right now, or maybe not even a cluster yet..."
						},
						{
							type: "ol",
							value: {
								li: [
									\`<s><span class="sr-only">crossed out: </span>\${BELIEFS.oneProgression} <span class=motif>progression</span></s>\`,
									\`<s><span class="sr-only">crossed out: </span>\${BELIEFS.looped} <span class=motif>loop</span></s>\`,
									\`<s>\${BELIEFS.recycled} <span class=motif>timeline</span></s>\`
								]
							}
						}
					],
					map: {
						visible: "true",
						focusCluster: "doo wop"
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
				},
				{
					text: [],
					stage: {
						component: "Footer"
					}
				}
			]
		}
	]
};

export default copy;
`;var Ne=_('<p> </p> <progress max="100"></progress>',1);function We(e,n){let s=B(n,"label",3,"A"),o=B(n,"value",3,0);var a=Ne(),i=R(a),h=m(i,!0);g(i);var d=f(i,2);T(()=>{I(h,s()),pe(d,o())}),x(e,a)}var qe=_('<section id="cms"><h2>MicroCMS</h2> <code><pre> </pre></code> <!></section>');function He(e,n){U(n,!0);const{body:s}=me,o={Test:We};var a=qe(),i=f(m(a),2),h=m(i),d=m(h,!0);g(h),g(i);var y=f(i,2);ge(y,{get components(){return o},get body(){return s}}),g(a),T(r=>I(d,r),[()=>Ue.replace(/\t/g," ")]),x(e,a),N()}const ze=(e,n=G)=>{var s=Ye(),o=m(s),a=m(o,!0);g(o);var i=f(o,2),h=m(i,!0);g(i),g(s),T(()=>{I(a,n().name),I(h,n().age)}),x(e,s)};var Ye=_('<div class="person svelte-q3gttf"><p class="svelte-q3gttf"> </p> <p class="svelte-q3gttf"> </p></div>'),Ge=_('<h2>Svelte5</h2> <h3>Reactive variables 3 ways:</h3> <button class="svelte-q3gttf">count++</button> <p class="svelte-q3gttf"> </p> <p class="svelte-q3gttf"> </p> <p class="svelte-q3gttf"> </p> <h3>Children (previously slots):</h3> <div class="children"><!></div> <h3>Dispatch Event</h3> <button class="svelte-q3gttf">Random</button>  <h3>Snippets</h3> <div class="people svelte-q3gttf"></div>',1);function Je(e,n){U(n,!0),B(n,"age",3,30);const s=[{name:"John",age:30},{name:"Jill",age:45}];let o=j(0),a=P(()=>c(o)*2),i=P(()=>c(o)*2),h=j(0);F(()=>{A(h,c(o)*2)});var d=Ge(),y=f(R(d),4),r=f(y,2),l=m(r);g(r);var t=f(r,2),p=m(t);g(t);var w=f(t,2),b=m(w);g(w);var u=f(w,4),E=m(u);ee(E,()=>n.children??G),g(u);var v=f(u,4),k=f(v,4);W(k,21,()=>s,q,(S,D)=>{ze(S,()=>c(D))}),g(k),T(()=>{I(l,`${c(o)??""} doubled is ${c(a)??""} (derived)`),I(p,`${c(o)??""} doubled is ${c(i)??""} (derived by)`),I(b,`${c(o)??""} doubled is ${c(h)??""} ($effect)`)}),K("click",y,()=>oe(o)),K("click",v,()=>n.random(Math.floor(Math.random()*10))),x(e,d),N()}ie(["click"]);const Ze=(e,n)=>{let s=j(ae(e)),o=j(null),a=j(!0),i=j(null);const h=(r=!0)=>{A(a,r,!0),r&&(A(i,null),A(o,null))},d=async()=>{if(!c(s))return[null,null];try{const r=await fetch(c(s),n);if(!r.ok)throw new Error(`Unexpected error occurred (status ${r.status})`);if(c(s).includes(".csv")){const l=await r.text();return[null,ke(l)]}return[null,await r.json()]}catch(r){return[r instanceof Error?r.message:"Unexpected error occurred",null]}},y=async r=>{h(!0);const[l,t]=await d();if(r===c(s)){if(l){h(!1),A(i,l,!0);return}h(!1),A(o,t,!0)}};return F(()=>{y(c(s))}),{get data(){return c(o)},get loading(){return c(a)},get error(){return c(i)},get url(){return c(s)},set url(r){c(s)!==r&&A(s,r,!0)}}};var Ke=_("<p>loading data...</p>"),Qe=_("<p> </p>"),Xe=_("<p>data loaded</p> <pre> </pre>",1),en=_('<div class="c"><h2>Load Data</h2> <div class="response"><!></div></div>');function nn(e,n){U(n,!0);const s=`${fe}/assets/demo/test.csv`,o=Ze(s);F(()=>{});var a=en(),i=f(m(a),2),h=m(i);{var d=l=>{var t=Ke();x(l,t)},y=l=>{var t=Qe(),p=m(t);g(t),T(()=>I(p,`error: ${o.error??""}`)),x(l,t)},r=l=>{var t=Xe(),p=f(R(t),2),w=m(p,!0);g(p),T(b=>I(w,b),[()=>JSON.stringify(o.data,null,2)]),x(l,t)};ve(h,l=>{o.loading?l(d):o.error?l(y,1):l(r,-1)})}g(i),g(a),x(e,a),N()}var tn=_('<div id="demo" class="svelte-15aotx7"><h1>Demo</h1> <!> <!> <!> <!> <!> <!> <!> <!></div>');function sn(e){let n=j(0);function s(p){console.log(p)}var o=tn(),a=f(m(o),2);Ce(a);var i=f(a,2);Ee(i);var h=f(i,2);Ae(h);var d=f(h,2);$e(d);var y=f(d,2);He(y,{});var r=f(y,2);nn(r,{});var l=f(r,2);Pe(l);var t=f(l,2);Je(t,{random:s,get value(){return c(n)},set value(p){A(n,p,!0)}}),g(o),x(e,o)}function bn(e){sn(e)}export{bn as component};
