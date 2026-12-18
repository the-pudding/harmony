# Musician's Eye

Goal: make the progression matcher (`matchSongV2`) box a song's chords the way a musician would, as far as chords alone allow. We get there by hand-labelling songs, measuring the matcher against the labels, changing the matcher, and repeating.

## Where things are

| What                        | Where                                                                     |
| --------------------------- | ------------------------------------------------------------------------- |
| Labelling page              | `/demo/musicians-eye` (dev server only)                                   |
| Labels, one per song        | `src/data/musicians-eye/<songKey>.json`                                   |
| Label format and comparison | `src/data/musiciansEye.ts`                                                |
| Eval logic and report       | `src/data/musiciansEyeEval.ts`                                            |
| Eval command                | `npm run eye:eval`, which writes `plans/musicians-eye-report.md`          |
| Passing list (the ratchet)  | `src/data/musicians-eye-passing.json`, rewritten by `npm run eye:ratchet` |
| Ratchet test                | `src/data/musiciansEye.test.ts`                                           |
| Matcher                     | `src/routes/demo/match-algo-v2/match-algo-v2-logic/`                      |

Labels never feed the map or the charts. They are separate from `src/data/reviews/`, which holds chord fixes and layout overrides.

## How a label works

- **Matcher is right**: the label records the matcher's layout as the expected one.
- **Corrected**: the label records the musician's boxes and a note on the song. Each correction can carry a comment and a kind:
  - Suggests generalizable fix
  - Hard to know without playing through the song
  - Understandable, but not quite right
  - The issue is really with the chords themselves
- Each correction can also record (all optional; section notes take the same fields):
  - **The matcher's version is also acceptable**: the musician's boxes are a preference, not a fix. The report's "Pass or acceptable" column counts a song whose only differences are marked this way, as long as the matcher still boxes them as it did when labelled.
  - **Listening changed my boxing**: the boxes come from hearing the song, so the matcher can't be expected to find them from the chords.
  - **What I went by**: repeats, boxes start on the same chord, starts on the tonic, ends on a cadence, bass line or slash chords. Each is a feature the matcher could use.
  - **Effect**: the matcher names a progression the song doesn't have, or has the right progression with the wrong edges.
  - **Why left unboxed**: passing chord, pickup, turnaround into the next section, or a shared chord written once.
  - **Variation of**: the progression this box varies (`I-ii-IV-V` for a box of `I-ii-IV-I-V`).
  - **Chord issue**: a repeated chord is missing, one giant section, or plain wrong. Also settable for the whole song.
- **Repeated sections are only annotated once.** To save time, David usually fills in the comment, kind and details on the first instance of a section (say Verse 1), then only fixes the boxes on later identical sections (Verse 2, Verse 3) without annotating them. So a correction with no comment or details on a later section is not a separate, unexplained issue: read it as the same issue as the first instance with the same chords. The "What the corrections say" counts are therefore per distinct issue, not per section.
- **Doubled numerals.** A numeral shown twice in a row (in amber, with its bass note: `I` then `I/7`) means the transcriber wrote two different chords there, almost always the same chord over a different bass note (`C` then `C/B`). Two identical chords in a row never reach the page: the scrape drops the repeat, and so does the build for chords that differ only by an extension (`C` then `C7`). So a missing repeat can't be seen from the page.
- One comment per issue. On a "matcher is right" song that was close, say in the song note what else would be acceptable.
- Fix a song's chords before labelling it, or relabel straight after: a chord change makes the label stale.
- **Skip**: the chords are wrong, or the boxing can't be judged. Skipped songs are left out of the eval.
- Two layouts match when their boxes cover the same chord ranges. A box's name comes from the chords inside it, so names are not compared.
- A label is tied to the chords it was made on. If the chords change, the eval reports it as stale until it is relabelled.

## The loop

1. **Label a round** (about 40 songs). Mix the four queues:
   - Flagged: the 12 songs in `trickySongsToMatchCorrectly`. Do these first (see "Retiring the tricky-songs list").
   - Random: the only one that says how often the matcher is right overall.
   - Popular: the songs readers will look up.
   - Likely wrong: finds problems fastest.
2. **Run `npm run eye:eval`** and commit the labels and the report.
3. **Analyse**. An agent reads the "Still wrong, dev set" part of the report and groups the failures into patterns. For each pattern it says how many songs it covers, what rule would fix it, and what that rule risks. It uses each correction's kind:
   - "Suggests generalizable fix" corrections are the candidates for rules.
   - "Hard to know without playing" and "understandable, but not quite right" corrections are set aside unless many share a pattern.
   - "The issue is really with the chords" corrections go to `/demo/review` for chord fixes, not to the matcher.
   - Patterns with one or two songs are set aside.
   - The report's "What the corrections say" table counts the cues, effects and other details across the dev labels: the most-ticked cues are the features to build first, and "listening changed the boxing" is the share out of reach.
4. **Change the matcher**, one pattern at a time. After each change run `npm run eye:eval`. It exits non-zero if a song on the passing list broke.
5. **Check the whole corpus**. Snapshot the corpus before and after with `tasks/snapshot-matching.ts`, then diff the two snapshots to see which unlabelled songs changed. Label a sample of those, since they show side effects the labels can't.
6. **Lock in**: `npm run eye:ratchet`, then `npm run rebuild`, bump `COVERAGE_CACHE_SCHEMA_VERSION`, and commit together.
7. Back to 1. Stop when the random-sample pass rate stops moving, or when what's left is one-offs.

## Guards against fooling ourselves

- **Holdout**: a fixed quarter of labelled songs (by hash of the song key) appears in the report as numbers only. Tune on the dev set, then check that the holdout pass rate moved the same way.
- **Ratchet**: once a song passes it must keep passing. `npm test` enforces this.
- **Unbiased rate**: only the random-sample row estimates overall accuracy. The other queues are picked to be hard or famous.

## Retiring the tricky-songs list

`trickySongsToMatchCorrectly` in `src/data/hand-reviewed-songs.ts` holds 12 songs flagged before this tool existed. Its notes were written against the v1 matcher, so some no longer hold.

1. Label all 12 from the Flagged queue. The page shows each old note and can copy it into the label's note. Where the old problem is gone, label the song "matcher is right".
2. Once the queue is empty, point the three places in `/demo/match-algo-v2` that read the list (`+page.svelte`, `OverviewPanel.svelte`, `createCorpusScoringState.svelte.ts`) at the corrected labels instead.
3. Delete the list, its type, the Flagged queue, and the two mentions under `tasks/key-review/`.

## One-offs

Corrections that no general rule should cover stay as labels and are expected to fail. If we later want the piece to show the hand layout for them, copy the label's `expected` into `src/data/reviews/` and turn on `APPLY_SONG_REVIEWS`. Not done yet.

## Progress

- 2026-12-13: built the labelling page, label format, eval, report, ratchet and tests. No songs labelled yet.
- 2026-12-17: 14 songs labelled (12 judged, 2 skipped). Added the per-correction details above to the label format, page and report, and filled them in on the existing labels from their written comments (David to check them when next opening each song).

## Next

- Label the 12 flagged songs, then retire `trickySongsToMatchCorrectly`.
- Label round 1.
- Decide whether to import the four layouts already in `src/data/reviews/` as labels.

## Open questions

- Should a label allow more than one acceptable boxing? Today an ambiguous song is skipped.
- Should box names count (the same eight chords as `I-V ×4` or `I-V-I-V ×2`)? Today only ranges do.
