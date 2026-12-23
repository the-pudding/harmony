# Keep chords that differ only by extension

Status: **not decided**. David wants to try this but is not sure it is a good idea. Phase 1 (assess the impact) comes first and ends with a go/no-go from him. Do not change what the build writes before that.

## The problem

When a transcriber writes `C  C7  F  Fm`, the piece shows `I  IV  iv`. The `C7` is gone, and with it a cue a musician uses: `I → I7` is the turn into `IV`.

Example: Oliver, "Jean", Verse 1.

- Scraped (`harmony-data/songs/corrected/oliver__jean.json`): `C Em F G C Am F G C C7 F Fm Dm G C` (15 chords)
- In the piece: `I iii IV V I vi IV V I IV iv ii V I` (14 chords)
- David's hand label reads the third phrase as `I-I7-IV-iv`. He could only know that from the recording.

## Why it happens

Three separate steps collapse repeated chords. Only the second is the subject of this plan.

| #   | Where                                                                                                         | What it does                                                                                                                                                                       | Recoverable?                                                      |
| --- | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| 1   | `harmony-data/ug-scrape.js`, `parseTabContent` (the `deduped` filter)                                         | Drops a chord symbol identical to the one before it, within a section                                                                                                              | No. The repeat is not saved. Out of scope: we are not rescraping. |
| 2a  | `harmony-data/ug-scrape.js`, `chordToObject`                                                                  | Saves every chord with `extension: null`, `adds: []`, `suspensions: []`. The original symbol survives only in `name` (`"C7"`).                                                     | Yes, from `name`                                                  |
| 2b  | `harmony/tasks/build-songs.js`, where `normalizedPairs` is built in the section builder                       | Drops a chord equal to the one before it (`progressionChordInputsAreEqual`: same note, suffix and bass). Because of 2a, `C` and `C7` both have suffix `major`, so `C7` is dropped. | Yes                                                               |
| 3   | `harmony/src/routes/demo/match-algo-v2/match-algo-v2-logic/tileSection.ts` (`collapseAdjacentRepeatedChords`) | For matching only, treats neighbours with the same root and suffix as one chord. Both stay in the data and on screen.                                                              | Not a loss                                                        |

Step 3 is why slash-chord pairs (`C  C/B`) already survive: they differ in bass, so 2b keeps them, the page shows both, and the matcher boxes them as one chord.

## How big it is

Counted on 2026-12-17 over the 7,168 files in `harmony-data/songs/corrected` (all Ultimate Guitar sourced). These are adjacent chords in the same section with the same numeral:

| How the two symbols differ                           | Pairs  | Songs |
| ---------------------------------------------------- | ------ | ----- |
| Extension or suspension only (`E → E7`, `Csus4 → C`) | 22,508 | 2,197 |
| Bass note only (`C → C/B`)                           | 5,913  | 718   |
| Both (`C6 → C/D`)                                    | 1,616  | 272   |
| Identical symbol                                     | 10     | 4     |

In the built data (`static/data/songs.json`) the same check finds 7,394 slash pairs, 12 identical pairs and 0 extension pairs. So about 22,500 chords in about 2,200 songs (roughly 30% of the corpus) are dropped by step 2.

These counts came from throwaway scripts; Phase 1 redoes them properly.

## Two ways to bring them back

**Option A: keep the chord, not the extension (recommended first).**
Stop step 2b from dropping a chord whose `name` differs from the previous chord's. The kept chord still has suffix `major`, so:

- the section gains a chord (`I I IV iv`), shown like slash pairs are today;
- the matcher (step 3) still treats the pair as one chord, so box names should not change, only box lengths and chord positions;
- the page can show how the two differ from the chord's name.

**Option B: restore the extension itself.**
Fill `extension` (and suspensions) from `name` so the suffix becomes `7`, `sus4`, and so on. This is a much larger change: every `G7` in the corpus becomes a `V7`, not only the doubled ones, and the matcher matches a chord with an extension exactly, not liberally (see `isLiberalMatchingChord` in `collapsedProgression.ts`). Progression names, clusters and the map would all move. Do not do this as part of this plan; note what Phase 1 learns about it and leave it as a follow-up.

## Phase 1: assess the impact (no behaviour change)

Goal: give David what he needs to decide. Everything here is read-only apart from new scripts and the report.

1. **Add a switch, default off.** In `build-songs.js`, make the equality used for `normalizedPairs` optionally also compare `chord.name`, behind an environment variable (say `KEEP_EXTENSION_CHORDS=1`) and an output path override, so a second `songs.json` can be built beside the real one without touching it. Check how `build-songs.cli.js` picks its output path first.
2. **Build both ways** and diff them. Report:
   - songs, sections and chords that change, and the chord count before and after;
   - what kinds of pairs come back (7th, sus, add, 6, maj7, other), with counts;
   - how many are a real harmonic move (`I → I7` before `IV`, `V → V7` before `I`, `sus4 → major`) versus likely decoration. A simple rule is fine: does the kept chord's extension resolve to the next chord a fourth up, or back to its own triad?
   - sections where the kept chord is first or last (it changes where a section starts or ends).
3. **Matcher effect.** Run `tasks/snapshot-matching.ts` on both builds (read it first for how it is run) and diff:
   - songs whose set of progression names changes (expected: few or none under Option A; investigate every one);
   - songs where only box lengths or positions change;
   - any song that gains or loses a box.
4. **Map and charts effect.** If names do not change, the map should not either. Confirm by comparing the hex map inputs (cluster membership per song) between the two builds, without overwriting the real ones. If that needs `npm run hexmap` to write somewhere else, add an output override the same way.
5. **Labels and reviews that go stale.** A label or review is tied to its chords by `songChordsFingerprint` (`src/data/songReview.ts`). Count how many of `src/data/musicians-eye/*.json` and `src/data/reviews/*.json` would no longer match, and name them.
6. **Other readers of chord positions.** Grep for anything keyed on chord index within a section: `src/data/reviews/`, `src/data/hand-reviewed-songs.ts`, `src/data/videoCues`, `src/data/featuredClusters`, the copy's song references. List what would need re-keying.
7. **Eyeball sample.** Pick 20 changed songs (10 random, 10 with the most restored chords) and print before and after for one section each. Include Oliver's "Jean".
8. **Write `plans/keep-extension-chords-impact.md`** with the numbers, the sample, a recommendation, and the open questions below answered where the data answers them. Then stop and ask David.

## Phase 2: implement (only after a go)

1. Turn the switch into the default behaviour in `build-songs.js`; delete the switch. Update the build's tests (`tasks/build-songs.*.test.ts`) with a `C  C7  F` case and a `C  C  F` case (identical symbols still collapse: that is step 1's behaviour and stays).
2. Show the difference on the page. `src/data/doubledChords.ts` already spells out a doubled numeral's bass note (`I  I/7`). Extend it so a kept extension chord reads `I  I7`: the extension has to come from the chord's written name (`section.chords[i]`), since under Option A the suffix is still `major`. Add tests beside `doubledChords.test.ts`.
3. Rebuild: `npm run songs` (builds songs, hex map and charts), then `npm run reviews:summary`. Bump `COVERAGE_CACHE_SCHEMA_VERSION` in `coverageCacheKey.ts`.
4. Bring stale labels back. Where a label's boxes are the same sequence on the new chords (same units in the same order, lengths differing only by the restored chords), re-stamp it: new fingerprint, `auto` and `expected` recomputed. A "correct" label can be re-stamped whenever the matcher's box sequence is unchanged. A "corrected" label needs its `expected` boxes shifted by the restored chords before them in the section; if a restored chord falls on a box edge, leave it stale and list it for David. Do the same for `src/data/reviews/`.
5. Run `npm test` and `npm run eye:eval`. The pass counts should match the ones from before the change; explain any that do not.
6. Update `plans/musicians-eye.md` ("Doubled numerals" bullet) to say extension pairs now show.
7. Commit harmony and, if anything changed there, harmony-data. Do not push without David's say-so.

## Phase 3: use it in the matcher (separate decision)

Once the chords are back, `I → I7` and `V → V7` could become a boundary cue for the Musician's Eye work (see `plans/musicians-eye.md`). That is a matcher change and goes through that loop, not this plan.

## Risks

- **Decoration, not harmony.** Guitar tabs often write `D  Dsus4  D` for a strummed embellishment. Restoring those lengthens sections with chords no musician would count. Phase 1 step 2 measures this; if it is most of the 22,500, consider restoring only 7ths.
- **Chord counts move.** Any chart that counts chords per song, or shares of chords, shifts slightly.
- **Stale labels and reviews.** About 30% of songs change, so expect a similar share of the 14 labels to go stale before step 4 of Phase 2.
- **Section edges.** A restored chord at the start or end of a section can change `sectionStart` and `sectionEnd` scoring in the matcher.

## Open questions for David

- Restore every extension pair, or only the ones that look like a harmonic move (mainly 7ths)?
- Should `Csus4 → C` come back at all?
- Is a 30% rebuild acceptable now, or should it wait until a round of labelling is finished?

## Progress

- 2026-12-17: plan written. Nothing implemented. The counts above are from one-off scripts that were not kept.
