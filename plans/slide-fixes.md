# Slide fixes (round of 2026-12-30)

Status: **all phases built** (2026-12-30); what's left is David's checks at the end. This file is the progress record: tick items and add a line under "Decisions" as phases land, so a fresh session can start from here alone.

Slide numbers are the `?slide=N` param (0 is the title slide).

## Decisions

- **12, song order:** the songs swap, the sentences stay. Holy (95% axis of awesome) goes on top, Don't Stop Believin' (41%) below. Don't Stop Believin' still lands first, in the lower slot.
- **13, opening line:** "Now that we have a way to capture which progression a song uses and how much it uses that progression, we can put every song on the same map."
- **Nashville minor chords:** `6m`, so I-V-vi-IV is `1 5 6m 4`.
- **Added during the work:** a loudness guard in `npm run build`, so songs added later can't ship un-normalized.
- **33:** David picked **D**: short label ("Axis of Awesome video") plus a tighter header, shared by 33-35. The annotation itself took no height (A, B and C gained nothing); the header did. Plot height at 1280x640 goes from 38 to about 113px.

## Phase 1: Text and small layout fixes

Files: `src/data/copy.ts`, `Index.svelte` (styles), `EffectiveProgressions.svelte`.

- [x] **5:** cut the gap between the text and the big 3 list (`.text ol`, `margin-top: 3rem`, to about 1.25rem). Slides 28, 32 and 37 share the rule and tighten too.
- [x] **12:** remove the divider under Show/Hide chords (`.chords` has a `border-top`). Replace it with a light gray vertical line on the left of the opened chords, with the contents slightly indented. Slide 29 uses the same component and gets it too.
- [x] **12:** swap the songs (see Decisions).
- [x] **13:** new opening line (see Decisions).
- [x] **14:** "The Axis of Awesome comedy group was on to something: lots of songs rely heavily on this progression. That said, …" (rest unchanged)
- [x] **20:** keep "Here's **free fallin.**", then "Like all the big clusters on our tour so far, this one is defined using just the chords I, IV and V…" _Changed from "we've visited so far": readers have also visited axis of awesome (13-14), which has a vi. The tour starts at 18._
- [x] **28:** "Ok, but even if pop songs in aggregate use a variety of progressions, perhaps most individual pop songs just endlessly loop a single progression?"
- [x] **29:** two paragraphs:
  - "To answer this, though, we can't just count the number of progressions in each song: there are typically several inconsequential progressions sprinkled in once or twice, throwing off the count. To correct for that, we'll weight each progression by how much it's used." _(fixed "one or twice")_
  - "We'll call this the **effective progressions count**. With it, a song dominated by one progression, with a couple of others sprinkled in, scores close to 1. A song using many progressions more equally scores higher."
- [x] **29:** swap the songs to match, by the same rule as 12: Drop Dead (93% one progression) first, Drivers License second.
- [x] **37:** "The Axis of Awesome comedy trio was joking, but the joke works because it's kind of true. …" (rest unchanged)

## Phase 2: Loudness

Measured on the current files (integrated loudness, LUFS; higher is louder):

| File                          | LUFS            |
| ----------------------------- | --------------- |
| Slide 3 video (`dead-simple`) | -11.2           |
| Slide 4 video (`examples`)    | -12.4           |
| Slide 22 video (`shania`)     | -14.6           |
| Isolated chords (slide 8 on)  | -15.7 to -18.3  |
| Shivers                       | -6.3            |
| Imagine                       | -15.9           |
| La Bamba                      | -20.5           |
| Free Fallin'                  | -26.6           |
| All song clips                | about -29 to -5 |

David's two examples check out: slide 3 is the loudest video, and La Bamba is about 14 LU quieter than Shivers.

- [x] Normalize every file to **-20 LUFS**, using gain only (no compression). The quietest clips have enough headroom to get there without clipping.
- [x] Bake it into the files instead of setting a volume per file in the browser: iPhones ignore volume set by a web page, so today they play everything at full level.
- [x] Song clips: do it inside `tasks/clean-mp3.ts`, in the encode it already does, measuring the stretch that plays. New clips then come out right automatically, and `--check` reports any that are off.
- [x] Videos, isolated chords and the Don't Stop Believin' stems: a one-off pass from the committed originals; video picture copied untouched. The stems play together, so all three get the same gain.
- [x] Set `AUDIO_VOLUME` (now 0.3) so typical playback is a little quieter than today's median song. Starting point 0.45; David judges by ear.
- [x] Check: re-measure everything, all within 1 LU of the target, and clip lengths and start offsets unchanged so chords stay in sync.

_Done. The Don't Stop Believin' stems play one at a time, so their gain comes from the full mix. Most full songs aren't on David's machine, so those clips were re-encoded from the committed ones. `npm run build` fails on any off-level file (`tasks/check-loudness.ts`); `npm run clean-mp3` fixes them._

## Phase 3: Chord and dot legibility

- [x] **6-12:** song dots always show their play icon, not only on hover. On 12 the dot is small, and `idlePlayIconAlpha` (`songPinMath.ts`) hides the icon at that size on purpose; the dot may need to grow slightly for the icon to read. While playing, the progress ring behaves as now.
- [x] **10-11:** bigger numerals, in the circles and in the chords inside the text. Enlarge both the swatch and, more so, the lettering on it. Limit it to the story: `/demo` pages share the drawing component. Check that `vii°` still fits and that neighbors on the circle don't touch, including at 1.5x while playing.

_Done. The bigger text chords apply to every slide's text, not only 10-11, so they don't change size mid-story._

## Phase 4: Map position and pace

- [x] **15-17:** a new resting position for the map (a third `fit` value beside `edge` and `whole`): zoomed out slightly and moved down, clear of most of the text. It holds perfectly still across the three slides even though their texts differ in length. Other slides keep their framing.
- [x] **18-20, 24:** slower camera moves. All scripted moves to a cluster share `SCRIPTED_FOCUS_TRANSITION_MS` (now 2000); start at 3000 and tune by watching. This is the standard timing, so 13 and 36 slow down too.

_Done. The new value is `fit: "low"`, placed by screen size alone. Slide 17's long text still covers the top of the map._

## Phase 5: Transitions

- [x] **12:** arrival in steps, with both slots' space reserved from the start so nothing shifts:
  1. Don't Stop Believin' travels from the circles to its place.
  2. Its bar and button fade in.
  3. Holy's dot, title and bar fade in above.
  4. The text.
- [x] **23:** one thing at a time:
  1. Text and video fade out.
  2. The map brightens and moves to its new position.
  3. Everything but axis of awesome fades to gray, and its label appears.
  4. The text.
- [x] **25:** zoom out with the six clusters already highlighted, then fade in the names and chords on top.

23 and 25 are the same need, so they get one new map setting in the copy: `afterMove`, a list of what waits for the camera to rest (`colors`, `labels`). 23 uses both, 25 only `labels`. Going backward skips the staging, like the existing reveals; so does reduced motion.

_Done. Key press to text fully in: 12 takes 2.4s, 23 takes 2.2s (was 4.7s), 25 takes 4.1s._

## Phase 6: Slide 22 video on short screens

- [x] The video shrinks to the room left under the text, so its progress bar is always on screen.
- [x] The three chords on top keep a large fixed size instead of shrinking with it.
- [x] Check at 1280x600, 1366x768, 1440x900 and a phone. If the text alone nearly fills the shortest one, the video keeps a minimum height and the text's spacing tightens.

_Done. Video height at 1280x600: 243px (was 357, running off the screen); unchanged at 1440x900 and on a phone._

## Phase 7: Nashville Number System option

**What readers get:** on slide 10, a nerd note with a toggle. Turned on, every chord symbol from there on becomes a number, and the URL gains `?notation=nashville`. Off is the default and adds no param. Loading a link with the param starts with it on.

**Design:** roman numerals stay the only form in the data, copy, matching and lookups. Numbers exist only at the moment of display.

- `chord-processing/chordNotation.ts`: one pure function, `formatChord(roman, notation)`. Handles minor (`6m`), diminished (`7°`), flats (`♭7`), extensions and slash chords. Unit tested against every distinct chord in `songs.json`.
- `runes/chordNotation.svelte.ts`: the current setting and its URL param. Kept apart from `slideParam.js`, which is removed before publishing.
- The drawn chord (`WatercolorChord.svelte`) formats its own label, which covers the text, circles, map labels, players, Signatures and the song drawer without touching any of them. Color and shape still come from the roman numeral.

**Places that show numerals as plain text, and so need the function called:**

- [x] names of clusters and progressions that have no nickname (map labels painted on canvas, tooltips, share bars, cluster titles, search results). The roman name stays the lookup key.
- [x] the explore search's "Progression: …" line; the search box also accepts numbers (`1 5 6m 4`) while the option is on
- [x] hover titles in the song drawer, and screen reader labels on chords
- [x] slide 10's sentence about roman numerals, which gets a Nashville version so it matches what's drawn

**Nothing left behind:** a script loads every slide, the drawer, search and the methods with the option on, and fails on any roman numeral still in the page's text or labels. Canvas text can't be read that way, so those labels are checked in screenshots.

_Done. The check is `tasks/check-notation.ts` (see README, "Chord notation"). Minor-key chords convert literally (`i VI VII` is `1m 6 7`), without Nashville's flats, which would need the key._

## Phase 8: Slide 33 on small screens (David picks)

The annotation's two stacked lines (year, then note) sit above the plot, on top of the text and the progression header, so the line gets squashed.

- [x] Build three versions on a `/demo` page, each at phone, short laptop and desktop size:
  - **A.** One line, inside the empty upper left of the plot, taking no height of its own.
  - **B.** A shorter label ("Axis of Awesome video") beside the dashed rule; the year is already on the axis.
  - **C.** Only a marker on the line; the slide's text already says the sketch was performed in 2009.
- [x] Report the plot's height in pixels for each, against today's, and also try tightening the header above the chart, which may save more than the annotation does.
- [x] David picks (D); the demo page is deleted.
- [x] Build D. Phones also show "00s 10s 20s" on the axis, so the decades don't crowd. On 34 the "Click to go back" hint sits under its arrow.

## How it runs

- Phases go in order. Phases 1, 3, 4 and 5 overlap in `Index.svelte` and the map code, so they never run at the same time; 2 can run alongside any of them.
- Each phase goes to one Sonnet subagent with a self-contained brief (Opus for 5 and 7). The steering session reviews the diff and the screenshots.
- Every phase: tests and type check, then headless screenshots before and after at 1440x900, 1280x640 and 390x844. For transitions, a series of frames, in both directions.
- Fetch and fast-forward first (the repo is shared with Michelle), commit and push at the end of each phase, and update the GitHub Pages preview. No release to pudding.cool.

## For David to check at the end

- The Nashville note's wording on slide 10, and whether minor keys should use flats (phase 7)
- Volume by ear, on a laptop and an iPhone (phase 2)
- The pace of the tour (18-20, 24) and the 12, 23 and 25 transitions
