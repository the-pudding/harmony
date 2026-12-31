# Story map

One set of song dots (about 7,200) that the story slides rearrange, highlight
and zoom. Slides declare what the map should look like; the code animates there.

| Concept    | What it is                                                                   | Where                                                                 |
| ---------- | ---------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Song table | Every song once, as parallel arrays by index (keys only appear at the edges) | `storymap/songTable.ts`                                               |
| Layouts    | Pure functions that place each song (x, y in 0-1), plus hex/color settings   | `storymap/layouts/` (`index.ts` is the registry; add new ones there)  |
| Map scene  | A slide's `{.map}` copy block parsed into one typed object                   | `storymap/mapScene.ts` (`parseMapScene`)                              |
| Transition | Typed-array engine that animates positions and alpha toward a layout         | `hexmap/components/scatter/transition.svelte.ts`, `transitionMath.ts` |
| Map frame  | The rect framed layouts fill, clear of the text and video above              | `hexmap/components/scatter/viewport.ts` (`frameRect`)                 |

`Index.svelte` turns each slide's copy into a scene and passes it to
`HexMap.svelte`, which drives `EmbeddingScatter.svelte`.

## Writing a `{.map}` block

The keys, their values and their defaults are documented in
`src/data/copy.ts` (`CopyMap`); unknown keys and layouts log a warning in
dev. Song keys are the dataset's (e.g. `journey__don-t-stop-believin`), and
`followVideo` / `litVideoSongs` take a video id from `src/data/videoCues.ts`.
Booleans are the strings `true` / `false`.
`revealClusters` stages the arrival from another layout: each listed cluster
flies in alone, then everyone else, then the hexes, then the slide's stage.
`revealSongs` puts its songs in a stage of their own before the clusters
(slide 29 lands the previous slide's two anchored songs first).
`afterMove` lists what waits for the camera to rest: `colors` (the last
slide's stay through the move, then crossfade to `colorClusters`; see
`scatter/recolor.svelte.ts`) and `labels`. Slide 23 uses both, so the map moves,
then the rest goes gray as its label comes in, then the text shows; 25 uses
`labels`, zooming out with its clusters already colored. A dimmed map
(`backdrop`) on the slide before fades up during the move. Going back skips
all of this staging (`withoutStaging`).

Section 3's charts are layouts too (`layouts/effectiveProgressions.ts`): the
songs stack into bars by effective-progression band, and the labels and the
≈1 boxes are the layout's guides (`label`, `box`).

Section 4's chart is `layouts/progressionOverTime.ts`: a column per year of
the featured progression's songs in its color, each column as tall as their
share of that year's songs. The y axis tops out at the highest share any
decade signature reaches (`src/data/signatureProgressions.ts`), so it holds
still from chart to chart. The slide's stage picks the progression through
`src/runes/stageMap.svelte.ts`, which is how a stage component talks to the
map beyond its `{.map}` block: the chart it features (`scene.chart`, merged
by `withStageMap`), its own songs (playable on the map, played by the stage)
and where the map's frame starts below it. Signatures (slides 32–34) stays
mounted across the three slides, so the chart only ever updates in place.

```
{.map}
visible: true
layout: timeline
onlySongs: journey__don-t-stop-believin
focusSong: journey__don-t-stop-believin
{}
```

## Song anchors and the stage

A stage component renders `<SongAnchor songKey … />` where a song's dot should
stand; the map draws the dot, label and play ring there via the pin canvas.
The `songDots` registry is `src/runes/songDots.svelte.ts`; pins are in
`hexmap/components/scatter/songPins.svelte.ts`.
A slide with no `{.map}` block uses `STAGE_SCENE`: other stars go offstage and
only anchored songs stay.
Stage components get `arrivingForward`; a forward-arriving new stage waits
until its dots arrive. An anchor's `opacity` fades its song's mark with the part
of the stage it's in: on slide 12 the song carried over lands first, its bar
fades in with the stage, and then the other song does, mark and all. When it's reached from the zoomed-out hex map (slide
28 to 29), its songs are introduced first: the hexes give way to dots, the
anchored songs are labeled in place while everyone else fades, and then they
travel (`introduceAnchoredSongs`; the schedule is
`scatter/introduction.ts`).

## When text appears

By default a slide's text waits until the map, song marks and stage stop moving
(`src/runes/textGate.svelte.ts`). The map reports through `onMovingChange`, CSS
and Svelte animations in the stage are found on their own, and anything else
(e.g. a `Tween`) calls `holdTextFor`. A slide's `textArrives` (documented in
`src/data/copy.ts`) changes when; `src/runes/slideText.svelte.ts` carries it out,
including holding the previous slide's map while a first block is read.
