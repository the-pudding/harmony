# Story map

One set of song dots (about 7,300) that the story slides rearrange, highlight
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
dev. Song keys are the dataset's (e.g. `journey__dont-stop-believin`), and
`followVideo` / `litVideoSongs` take a video id from `src/data/videoCues.ts`.
Booleans are the strings `true` / `false`.
`revealClusters` stages the arrival from another layout: each listed cluster
flies in alone, then everyone else, then the hexes, then the slide's stage.
`revealSongs` puts its songs in a stage of their own before the clusters
(slide 29 lands the previous slide's two anchored songs first).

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
onlySongs: journey__dont-stop-believin
focusSong: journey__dont-stop-believin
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
until its dots arrive. When it's reached from the zoomed-out hex map (slide
28 to 29), its songs are introduced first: the hexes give way to dots, the
anchored songs are labeled in place while everyone else fades, and then they
travel (`introduceAnchoredSongs`; timings are `INTRODUCE_*` in
`scatter/constants.ts`).

## When text appears

A slide's text waits until the map, song marks and stage stop moving
(`src/runes/textGate.svelte.ts`). The map reports through `onMovingChange`, CSS
and Svelte animations in the stage are found on their own, and anything else
(e.g. a `Tween`) calls `holdTextFor`. A slide with `textFirst: "true"` shows its
first block before the map moves, and the rest after; `"all"` doesn't wait at
all, and `textAfterVideo` also waits for the stage's video to end or be paused.
