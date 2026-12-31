# Harmony

## Off you go!

```bash
# for good measure
npm run songs

npm run dev
# open: http://localhost:5173/demo/chord-search/
```

## Generating the song dataset locally

Chord data lives in the sibling [`harmony-data`](../harmony-data) repo and is **not** committed to this project. The app reads `static/data/songs.json` (gitignored), which the build below writes along with `static/data/popular-ug.json` and `static/data/artists/` (both committed).

The Billboard Hot 100 that `harmony-data` holds (`data/hot100.csv`, `hot100-clean.csv`) is received from the `foundational-billboard-hits-data` repo, which procures, repairs and updates it. To take new chart weeks or report a chart error, see `harmony-data`'s README, "Data sources"; do not patch the chart here or there.

To build or refresh the dataset from `harmony-data`:

```bash
npm run songs
```

This runs [`tasks/build-songs.js`](tasks/build-songs.js), which:

- reads the Top 20 songs' chords from `../harmony-data/songs/corrected/` (all from Ultimate Guitar; HookTheory is no longer a chord source), plus `songs/artist/` and `songs/popular-ug/`
- joins Billboard tier flags and year from `../harmony-data/data/tracker.csv`, and popularity from `hot100-clean.csv` (the build fails if any is missing, or if any song ends up without a year or tier flags). A song's year is the year of its Hot 100 debut, its first chart week, not its peak (see "The year rule" in harmony-data's README); `year` in `songs.json` is a decimal year from tracker's `debut`. Songs without a tracker row use the same rule on `hot100-clean.csv` and `slug-year-aliases.csv`
- converts chord data into the format used by the chord-search matcher
- applies `../harmony-data/data/key-review.csv` and `key-review-sections.csv`. Since December 2026 these change nothing: harmony-data's `key-review/` picks each song's key and writes it into the song files, and the song ledger then holds one `confirmed` row per song (the section ledger is empty)
- writes `static/data/songs.json` (every Top 20 song with chords, used by the story's builds and all `/demo/` pages), `static/data/artists/` and `static/data/popular-ug.json`
- then runs `npm run hexmap` to rebuild the story map's data from it (see [Story map data](#story-map-data-npm-run-hexmap))
- then runs `npm run charts` to rebuild the story's chart data (see [Chart data](#chart-data-npm-run-charts))

Note: the dataset uses Ultimate Guitar's chords as scraped, with no overrides. `src/data/hand-corrected-songs.ts` holds `handCorrectedSongs`, hand-written chord charts for songs whose UG chords looked wrong; they are **not** applied, only shown as notes when inspecting a song (e.g. `/demo/musicians-eye`). `src/data/hand-reviewed-songs.ts` holds `problematicSongs` and `trickySongsToMatchCorrectly` for reviewing song data before use in the UI.

When `harmony-data` is updated (e.g. after pulling fresh scrapes):

```bash
cd ../harmony-data && git pull
cd ../harmony && npm run songs
npm run dev
```

The `/demo/chord-search` route fetches `/data/songs.json` at runtime. If the file is missing, run `npm run songs` first.

## Story map data (`npm run hexmap`)

The map on the story pages (`/`, via `HexMap.svelte`) doesn't compute anything from `songs.json` in the browser. Running coverage and UMAP over the whole corpus is slow and uses a lot of memory, so it's done once ahead of time by [`tasks/build-hexmap.ts`](tasks/build-hexmap.ts) (about a minute), which writes:

- `static/data/hexmap.json`: each song's map position and progression coverage, plus its title and artists (~1.3 MB)
- `static/data/song-shards/*.json`: the songs' chord data split into 256 small files, so a song's tooltip loads just the one it needs

`hexmap.json` is committed, so everyone sees the same map; the shards are gitignored, like `songs.json`. The `/demo/` pages still compute everything live and don't use them.

**Never edit `hexmap.json` by hand**, not even to rename a cluster. Cluster names come from `core-progressions.ts`, so change them there and rebuild. A hand-patched file looks fine until someone rebuilds; then it no longer matches the code, and the rebuilt map can come out completely different. This matters most when a "rename" actually adds a progression: that changes which songs match, and UMAP is sensitive enough that a handful of changed songs moves every point and reshapes the clusters. Commit the rebuilt `hexmap.json` in the same commit as the change that caused it.

**Rebuilds keep the current layout.** UMAP on its own is so sensitive that a handful of changed songs moves every point and reshapes the clusters. So the build reads the current `hexmap.json` and pins every song whose coverage hasn't changed to its position there. Only changed and new songs are laid out, starting next to their nearest neighbors. Run `npm run hexmap -- --fresh` to lay out every song from scratch: the slides' framing will need checking afterwards.

**Review edits are off.** Chord edits and match layouts saved by `/demo/review` (`src/data/reviews/`) don't feed songs, the map or the charts while `APPLY_SONG_REVIEWS` in [`songReviews.ts`](src/data/songReviews.ts) is `false`. The review tool still shows them. Turning it on changes the map's inputs, so rebuild afterwards.

`npm run songs` runs it for you. Run `npm run hexmap` on its own when the map's inputs change without the songs changing:

- core progressions (`src/data/core-progressions.ts`) or song corrections (review files in `src/data/reviews/`)
- the matching algorithm (e.g. `matchSongV2` or its weights)
- the map layout: the vector options and UMAP `minDist` in [`hexMapLayout.ts`](src/components/hexmap/embedding/hexMapLayout.ts), or the vector/UMAP code
- a fresh clone or new machine, since the files aren't committed
- before deploying, if any of the above changed since the last run, since the build ships whatever is in `static/data/`

You don't need to rerun it for HexMap props (focus, labels, interaction, clustering and layout settings), the theme, screen size, or drawing code; those all apply in the browser.

`npm run test` catches most stale data: [`hexMapSnapshot.test.ts`](src/data/hexMapSnapshot.test.ts) fails when the baked songs or coverage no longer match what the code computes, and when the core progressions, matching weights, song corrections or `songs.json` differ from what the snapshot was built from (the `inputsHash` written by the build; see [`hexMapInputsHash.ts`](src/data/hexMapInputsHash.ts)). Two people with the same commit, the same harmony-data commit **and the same Node major version** get a byte-identical `hexmap.json`. The layout depends on the Node version (when it was measured, identical inputs gave 76 clusters on Node 20, 79 on 22 and 80 on 26), so the build refuses to run on a major other than the one in `.node-version` (also in `.nvmrc`, for nvm: run `nvm use`). If the test fails on one machine and not the other, compare `git -C ../harmony-data rev-parse HEAD` and rebuild `songs.json`. It doesn't check map positions or matching code changes, so rerun `npm run hexmap` after those.

## Adding audio

Every audio and video file plays at one loudness. It's baked into the files, since iPhones ignore a web page's volume, and `npm run build` fails on any file that's off.

- **A synced song:** put the full MP3 in `full-synced-songs/` (gitignored) as `{artist}__{song}.mp3`, sync its chords in `/demo/record`, then run `npm run clean-mp3`. It cuts the clip the site plays, at the right level.
- **Anything else** (a video in `static/assets/video`, an isolated chord in `static/assets/audio/progression`, a stem): drop it in place and run `npm run clean-mp3`. It re-encodes what's off, keeping the original in `.audio-backups/`.

Commit the media along with `src/data/syncedSongClips.json` and `src/data/mediaLoudness.json`. `npm run clean-mp3 -- --check` lists what's out of date without changing anything. Needs ffmpeg (`brew install ffmpeg`); building doesn't, unless a file has changed since it was last measured.

## Song review (`/demo/review`)

`npm run dev`, then open `/demo/review`. It's for checking each song on two counts, its **chords** and its **matching** (which progressions cover which chords), fixing either, and checking off each one. A song counts as approved, in the progress bar and `review-summary.csv`, once both are checked. It works only in dev, since it saves files through a local API.

- **Getting songs:** pick **Next popular** (most popular first) or **Next problematic**. Problematic draws from known issues in `hand-reviewed-songs.ts` first, then songs whose automatic matching looks most likely to be wrong. Each pool is split between Michelle and David by a fixed hash, so you don't review the same song. Search opens any song.
- **Chords:** edit any section's chords, typed as roman numerals or chord names (`Am F C G` becomes numerals in the section's key). You can also change a section's key or scale, and add, remove or reorder sections. **Save chords** applies the edit to all the data. If the chords are too missing or wrong to fix by hand, tick **Needs a rescrape**: the flag is saved whether or not the song is approved, and keeps the song out of both queues.
- **Matching:** each section's chords are drawn with boxes over the matched progressions. Drag across chords to add a box, drag a box to shift it, drag its edges to lengthen or shorten it, and select it and press Delete to remove it. A box is always named from the chords inside it, so a box you move is renamed to whatever it now covers. Checking **Matching approved** saves the layout and pins it, so later matcher changes don't move a song a person approved. Changing a song's chords after its matching was saved clears the matching approval, and the old layout is ignored until the matching is saved again.
- **Notes:** a free-text note per song for what went wrong.
- **All changes** (`/demo/review/changes`) lists every edited or annotated song with its before and after.

Each song's review is one file, `src/data/reviews/<songKey>.json`. It holds the before/after chords and matching, both approvals, the notes, and a history log. `applyHandReviewedCorrections` applies the chord edits everywhere songs are loaded (only while `APPLY_SONG_REVIEWS` is on), and `matchSongV2` uses a saved layout in place of automatic matching. To keep the page from reloading on every save, the dev server doesn't watch `src/data/reviews/`. Other dev pages pick up review edits the next time `npm run dev` starts.

**Workflow:**

1. Review on your own machine.
2. Commit only `src/data/reviews/*`, and push.
3. Every so often, one person pulls and runs `npm run rebuild` (`hexmap`, `charts`, then `reviews:summary`) on the pinned Node version, then commits `hexmap.json`, the chart CSVs and `src/data/review-summary.csv` together.

`hexMapSnapshot.test.ts` failing after a pull is the reminder that a rebuild is due. `src/data/review-summary.csv` has one row per song, reviewed or not, with its approval status; it's the one file to open to see where every song stands.

## Chart data (`npm run charts`)

The story's charts read small CSVs from [`src/data/charts/`](src/data/charts) (import them via `$data/charts/...`). Unlike `hexmap.json`, these **are committed**, so after rebuilding them, commit the changed CSVs.

[`tasks/build-charts.ts`](tasks/build-charts.ts) rebuilds all of them in one go. It computes coverage for every song in `songs.json` once, then writes:

- `top-progressions.csv`: core progressions ranked by average coverage, with song counts and shares
- `story-stats.json`: the numbers quoted in the story's text (`src/data/copy.ts` reads them, so they update with it)

Section 3's effective-progression charts aren't among them: they're drawn by the map from `hexmap.json` (see [`effectiveProgressions.ts`](src/components/storymap/layouts/effectiveProgressions.ts)), so changing the bucket boundaries in [`progressionHomogeneity.ts`](src/routes/demo/shared/progressionHomogeneity.ts) shows up there without a rebuild.

`npm run songs` runs it for you. Run `npm run charts` on its own when the charts' inputs change without the songs changing:

- core progressions (`src/data/core-progressions.ts`) or song corrections (review files in `src/data/reviews/`)
- the matching algorithm (e.g. `matchSongV2` or its weights)

To add a chart, write a function in `tasks/build-charts.ts` that returns an array of rows, and add `{ file, build }` to its `charts` array.

## Chord notation (roman numerals or Nashville numbers)

Readers can switch the story to the Nashville Number System on slide 10, or open it with `?notation=nashville`. Roman numerals stay the only form in the data, the copy, matching and lookups; numbers are made only for display, by `shownChord` and `shownName` in [`chordNotation.svelte.ts`](src/runes/chordNotation.svelte.ts). Anything new that shows a chord or a progression's name as text should go through them (`<Chord>` already does).

[`tasks/check-notation.ts`](tasks/check-notation.ts) steps through the whole story in a headless Chrome and fails on any numeral left behind. With a dev server running: `npx vite-node tasks/check-notation.ts -- --port 5173` (add `--roman` to check the default instead).

## Coverage cache (IndexedDB)

All `/demo/` pages that run the core-progression coverage algorithm (`define-chord-progression`, `core-progressions`, `artists`) cache the result in the browser's IndexedDB so the worker-pool computation only runs once.

The cache key is a SHA-256 fingerprint of:

- **Core progression matching fields** — each progression's `name`, `chordProgression`, and `scale` (not group names, descriptions, or colors)
- **Song corpus** — sorted `songKey` + section count + roman-token count per song, so re-running `npm run songs` automatically invalidates the cache
- **Reviewed match layouts** — any saved matching in `src/data/reviews/`
- **Schema version** — `COVERAGE_CACHE_SCHEMA_VERSION` in `coverageCacheKey.ts`

**When to bump `COVERAGE_CACHE_SCHEMA_VERSION`:** if you change matching algorithm logic (files under `progression-matching-logic/`) in a way that would produce different `SongCoverageEntry` results for the same input data, increment the constant to force all browsers to recompute.

## Naming map clusters

Cluster names are not hand-curated. Each cluster is named after its songs' most common main progression, by [`src/data/hexMapClusters.ts`](src/data/hexMapClusters.ts) (rules in [`progressionClusterNames.ts`](src/components/hexmap/embedding/clustering/progressionClusterNames.ts)); a named progression's name comes from [`core-progressions.ts`](src/data/core-progressions.ts), an unnamed one is shown by its Roman numerals. To rename a cluster, rename its progression there and run `npm run hexmap`.

## MIDI input, classification, search

### Quick start to use your keyboard

Designed for Reface CP MIDI input set to the keyboard's second octave on the octave slider (next to volume).

You can do common actions directly from the keyboard:

- Clear search: hit lowest three notes
- Toggle search on/off (ie so you can play chords without them scrambling your current results): highest 3 notes

### Implementation details: `harmony/src/chord-processing/README.md`

---

# Svelte Starter [default info from the pudding starter repo]

This [starter template](https://github.com/the-pudding/svelte-starter) aims to quickly scaffold a [SvelteKit](https://kit.svelte.dev/) project, designed around data-driven, visual stories at [The Pudding](https://pudding.cool).

### Notes

- _Do not use or reproduce The Pudding logos or fonts without written permission._
- _Prettier Formatting: Disable any text editor Prettier extensions to take advantage of the built-in rules._

### Features

- [Lucide Icons](https://lucide.dev/) for simple/easy svg icons
- [Style Dictionary](https://amzn.github.io/style-dictionary/) for CSS/JS style parity
- [Runed](https://runed.dev/docs) for svelte5 rune utilities
- CSV, JSON, and SVG imports
- SSR static-hosted builds by default

## Quickstart

#### From Scratch

- Click the green `Use this template` button above.
- Alternatively: `npx degit the-pudding/svelte-starter my-project`

#### Pre-existing Project

- clone the repo

#### Installation

- In your local repo run `pnpm install` or `npm install`

## Development

```bash
npm run dev
```

Change the script in `package.json` to `"dev": "vite dev --host"` to test on your local network on a different device.

## Deploy

Check out the `Makefile` for specific tasks.

### Staging (on Github)

```bash
make staging
```

This builds, copies `build` to `docs` and commits and pushes it.

### Production (on AWS for pudding.cool)

```bash
make production
```

This builds and runs `make pudding`, whose target is commented out in the `Makefile`, so it needs filling in first.

### Manual

```bash
npm run build
```

This generates a directory called `build` with the statically rendered app.

### Password-Protected

To create a password-protected build:

Make sure you have a `.env` file in your root with a value of `PASSWORD=yourpassword`

```bash
make protect
```

Then run either `make github` or `make pudding`.

## Style

There are a few stylesheets included by default in `src/styles`. Refer to them in `app.css`, the place for applying global styles.

For variable parity in both CSS and JS, modify files in the `properties` folder using the [Style Dictionary](https://amzn.github.io/style-dictionary/) API.

Run `npm run style` to regenerate the style dictionary.

#### Some css utility classes in reset.css

- `.sr-only`: makes content invisible available for screen reader
- `.text-outline`: adds a psuedo stroke to text element

### Custom Fonts

For locally hosted fonts, simply add the font to the `static/assets` folder and include a reference in `src/styles/font.css`, making sure the url starts with `"assets/..."`.

## Copy

The story text lives in `src/data/copy.ts`, which is the source of truth. Edit it directly; numbers quoted in the text come from `src/data/charts/story-stats.json` (`npm run charts`).

## Structural Overview

### Pages

The `src/routes` directory contains pages for your app. For a single-page app (most cases) you don't have to modify anything in here. `+page.svelte` represents the root page, think of it as the `index.html` file. It is prepopulated with a few things like metadata and font preloading. It also includes a reference to a blank slate component `src/components/Index.svelte`. This is the file you want to really start in for your app.

### Embedding Data

For smaller datasets, it is often great to embed the data into the HTML file. If you want to use data as-is, you can use normal import syntax (e.g., `import data from "$data/file.csv"`). If you are working with data but you want to preserve the original or clean/parse just what you need to use in the browser to optimize the front-end payload, you can load it via `+page.server.js`, do some work on it, and return just what you need. This is passed automatically to `+page.svelte` and accessible in any component with `getContext("data")`.

## Pre-loaded helpers

### Components

Located in `src/components`.

```js
// Usage
import Example from "$components/Example.svelte";
```

- `Footer.svelte`: Pudding recirculation and social links.
- `Header.svelte`: Pudding masthead.

### Helper Components

Located in `src/components/helpers`.

```js
// Usage
import Example from "$components/helpers/Example.svelte";
```

_Available_

- `Scrolly.svelte`: Scrollytelling.
- `Slider.svelte (and Slider.Slide.svelte)`: A slider widget, especially useful for swipe/slide stories.
- `Tap.svelte`: Edge-of-screen tapping library, designed to integrate with slider.
- `Tip.svelte`: Button that links to Strip payment link.
- `CMS.svelte` (and `CMS.Details`, `CMS.Ol`, `CMS.Ul`): renders story text blocks.

_Need to migrate_ (in `helpers/migrate/`)

- `ShareLink.svelte`: Button to share link natively/copy to clipboard.
- `SortTable.svelte`: Sortable semantic table with customizable props.
- `Toggle.svelte`: Accessible toggle inputs.

### Headless Components

[bits UI](https://www.bits-ui.com/docs/introduction) comes pre-installed. It is recommended to use these for any UI components.

### Layercake Chart Components

Starter templates for various chart types to be used with [LayerCake](https://layercake.graphics/). Located in `src/components/layercake/future/` and `src/components/layercake/migrate/` (not yet migrated).

_Note:_ You must install the module `layercake` first.

```js
// Usage
import Example from "$components/layercake/Example.svelte";
```

### Actions

Located in `src/actions`.

```js
// Usage
import example from "$actions/action";
```

- `canTab.ts`: enable/disable tabbing on child elements.
- `checkOverlap.ts`: Label overlapping detection. Loops through selection of nodes and adds a class to the ones that are overlapping. Once one is hidden it ignores it.
- `focusTrap.ts`: Enable a keyboard focus trap for modals and menus.
- `keepWithinBox.ts`: Offsets and element left/right to stay within parent.
- `inView.ts`: detect when an element enters or exits the viewport.
- `resize.ts`: detect when an element is resized.

### Runes

These are located in `src/runes`. You can put custom ones in `src/runes/misc.svelte.ts` or create unique files for more complex ones (the story's own runes live here too).

```js
import { example } from "$runes/misc.svelte";
```

- `useWindowDimensions`: returns an object `{ width, height }` of the viewport dimensions. It is debounced for performance.
- `useClipboard`: copy content to clipboard.
- `useFetcher`: load async data from endpoints (local or external).
- `useWindowFocus`: determine if the window is in focus or not.

For more preset runes, use [runed](https://runed.dev/docs) which is preloaded.

### Utils

Located in `src/utils/`.

```js
// Usage
import example from "$utils/example";
```

- `checkScrollDir.ts`: Gets the user's scroll direction ("up" or "down")
- `csvDownload.ts`: Converts a flat array of data to CSV content ready to be used as an `href` value for download.
- `generateId.ts`: Generate an alphanumeric id.
- `loadCsv.ts`: Loads and parses a CSV file.
- `loadImage.ts`: Loads an image.
- `loadJson.ts`: Loads and parses a JSON file.
- `loadPixels.ts`: Loads the pixel data of an image via an offscreen canvas.
- `localStorage.ts`: Read and write to local storage.
- `mapToArray.ts`: Convenience function to convert a map to an array.
- `transformSvg.ts`: Custom transition lets you apply an svg transform property with the in/out svelte transition. Parameters (with defaults):
- `translate.ts`: Convenience function for transform translate css.
- `urlParams.ts`: Get and set url parameters.

## Tips

### Image asset paths

For `img` tags, use relative paths:

```html
<img src="assets/demo/test.jpg" />
```

or use `base` if on a sub route:

```html
<script>
	import { base } from "$app/paths";
</script>

<img src="{base}/assets/demo/test.jpg" />
```

For CSS background images, use absolute paths:

```css
background: url("/assets/demo/test.jpg");
```

View example code in the preloaded demo.
