# Section-level key review — summary

High-level record of work completed after **song-level** key review (`key-review.csv`). Song-level review assigns one key per song; many tabs modulate or use different tonal centers per section. This pass detects those cases, records per-section decisions, and applies them at build time.

## What we built

| Area            | What                                                                                                                                                                                       |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Detection**   | Viterbi over ordered sections (switch penalties for modulation / relative / mode) plus independent per-section flags when one section clearly fits another key better than the song label. |
| **Calibration** | Grid search against HookTheory songs with known multi-section keys (`keys:calibrate-sections`).                                                                                            |
| **Queue**       | `keys:flag-sections` → batch JSON under `harmony-data/data/key-review-section-queue/` (~913 songs, 37 batches; high-margin filter).                                                        |
| **Review**      | Agent prompt (`section-review-prompt.md`), auto-reviewer (`auto-review-sections.ts`), merge via `keys:apply-sections`.                                                                     |
| **Ledger**      | `harmony-data/data/key-review-sections.csv` — one row per **section id** (verdict, key, scale, transpose, flag kind, method).                                                              |
| **Build**       | `applySectionKeyLedger()` in `runKeyReview()` after song-level ledger; `rekeySectionTo()` transposes section chords and respells Roman numerals under the section’s key.                   |

npm scripts: `keys:flag-sections`, `keys:apply-sections`, `keys:calibrate-sections`.

## What changed (impact)

**Data & output**

- **3,507** section decisions in `key-review-sections.csv` (**563** corrected, **2,944** confirmed as “keep song key for this section”).
- **`npm run songs`** now applies section ledger rows when building `songs.json`: affected sections get updated `key` / `scale`, transposed chord roots where needed, and Romans analyzed from the **section** tonality instead of only the song-level label.
- Modulating or mis-labeled sections that were previously forced through a single song key are corrected at section granularity where the ledger says so (see **Example fixes** below).

### Example fixes (spot-check in the app)

Open the define-chord-progression demo with `?song=<songKey>` (local dev: `npm run dev`, then links like below).

| Song                                                | What changed                                                                                                                | Demo link                                                                                                                                          |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| **We Five** — _You Were on My Mind_                 | Song labeled Ab major; later verses re-keyed to **E major** (modulation mid-tab).                                           | [we-five\_\_you-were-on-my-mind](http://localhost:5173/demo/define-chord-progression/?song=we-five__you-were-on-my-mind)                           |
| **Jan & Dean** — _Ride the Wild Surf_               | A major song label; **Bb major** sections (`in Bb`, key-change markers).                                                    | [jan-dean\_\_ride-the-wild-surf](http://localhost:5173/demo/define-chord-progression/?song=jan-dean__ride-the-wild-surf)                           |
| **The Diamonds** — _She Say (Oom Dooby Doom)_       | Song labeled C# major; early verses **D major**, later verses **E major**.                                                  | [the-diamonds\_\_she-say-oom-dooby-doom](http://localhost:5173/demo/define-chord-progression/?song=the-diamonds__she-say-oom-dooby-doom)           |
| **The Honeydrippers** — _Sea of Love_               | Wrong song-level F# mixolydian; **break** and one **chorus** corrected to **G major** (other sections still on song label). | [the-honeydrippers\_\_sea-of-love](http://localhost:5173/demo/define-chord-progression/?song=the-honeydrippers__sea-of-love)                       |
| **Sergio Mendes & Brasil ’66** — _Scarborough Fair_ | Choruses corrected from C minor to **B minor**.                                                                             | [sergio-mendes-brasil-66\_\_scarborough-fair](http://localhost:5173/demo/define-chord-progression/?song=sergio-mendes-brasil-66__scarborough-fair) |

**Not fixed yet** (still worth comparing): [el-debarge\_\_who-s-johnny-short-circuit-theme](http://localhost:5173/demo/define-chord-progression/?song=el-debarge__who-s-johnny-short-circuit-theme) — G major chorus still under Eb song/section label.

**Process & docs**

- **`hand-reviewed-songs.ts`**: `keyTonalityIssues` trimmed for cases fixed by the section ledger (e.g. Jan & Dean _Ride the Wild Surf_, Diamonds _Oom Dooby Doom_); a few songs remain flagged where song-level or auto-review still disagrees with the tab (El DeBarge chorus, Honeydrippers song-level F# mixolydian label).

**What did not change**

- Song-level ledger (`key-review.csv`) and its apply path are unchanged; section review **adds** on top.
- Songs with no section flags or only “confirmed” rows behave as before.
- Scrape/chord-matching issues in `problematicSongs` / `trickySongsToMatchCorrectly` are out of scope for this pass.

## Known follow-ups

- **El DeBarge** (_Who’s Johnny_): chorus in G major; auto-review kept Eb (borderline out-of-key share on shared pitch classes).
- **Honeydrippers** (_Sea of Love_): some sections corrected to G major; song-level row may still need a deliberate correction in `key-review.csv`.
- Regenerate **`KEY_REVIEW_REPORT.md`** (`npm run keys:report`) if you want headline stats to include section-ledger counts; the report today is centered on song-level CSV.

## Tests

- `harmony/tasks/key-review/segmentSectionKeys.test.ts` (detector + golden-style cases).
- Full suites: `npm test` in `harmony/` and `harmony-data/` (run after further ledger or detector changes).
