# Crochet directions

Follow crochet patterns one step at a time. Pick a project, tap **Done** after every round
and the app remembers where you are. Type in or paste your own patterns, and export them as
text, Markdown, a project file or PDF.

Hosted at `marcel-noehre.de/side-quests/crochet/`. Everything runs in the browser: no
account, no server. Progress and your own projects are saved in the browser's local storage,
so they stay on that device and in that browser.

## Following a pattern

- **Done →** (or Space / →) ticks off the current step and moves on. Steps like
  `Rnds 5-9` are ticked off once per round, with a counter.
- **← Back** (or ←) undoes the last tick.
- Tap any step to jump there; tap its circle to tick it on or off without moving.
- Tap a dotted abbreviation (`sc`, `inc`, …) to see what it means.
- **Change order** lets you drag the parts (body, head, …) into the order you want to make
  them, or move them with the arrow buttons. Your progress is kept, the order is saved per
  project in this browser, and **Original order** brings the pattern's own order back.
- **Keep screen on** stops the phone from locking while you crochet (where supported).

## Writing a pattern

**Tap stitches** (the default): tap the stitches of a round in order. Tapping the same
stitch again adds up (`SC` → `2 SC`, `INC` → `2 INC`). Use `*repeat*` … `close *` for
`6(SC INC)`, `around` to repeat the last stitch to the end of the round, `in MR` for a
magic ring, BLO/FLO for the last stitch, and the phrase buttons for things like "fasten
off". The label (`Rnd 4`, `Rnds 4-8` with the rounds stepper) and the stitch count are
filled in for you; the count warns when a round doesn't use exactly the stitches of the
one before (a single `SLST` at the end of a round counts as the join, not a stitch). Tap a
step in the list to change it.

Steps are written compactly: stitches in capitals, a repeat as `count(stitches)`, so round 3
of a ball reads `CH, 6(SC INC), SLST`. The usual written forms (`ch 1, *sc, inc* x6, sl st`,
`(sc, inc) x6`, `inc x6`) are understood too and shown in the compact form when following.

**Type / paste**: the same pattern as text, one step per line:

```
# Body                         ← new section
Rnd 1: 6 sc in MR (6)          ← label, instructions, stitch count
Rnd 2: inc x6 (12)
Rnds 3-5: sc around (12)       ← one step, ticked off 3 times
> stuff before closing         ← note for the step above
Rep x4: dc across              ← repeated step without a label
// comment                     ← ignored
Fasten off.                    ← any other line is a step as written
```

Labels are `Rnd`, `Round`, `Row` or `R` with a number or a range. The stitch count is a
`(n)` or `[n]` at the end. Each project is written in US or UK terms (the editor defaults
to US), because `dc` means a different stitch in each.

Editing a step keeps its progress: unchanged lines and lines with the same label keep
their place.

## Export and import

There is no common open file format for written crochet patterns, so the app exports:

| Format          | Use                                                                       | Import |
| --------------- | ------------------------------------------------------------------------- | ------ |
| `.txt`          | Readable anywhere: header, abbreviations, the steps in the notation above | yes    |
| `.md`           | Notes apps, GitHub; steps as a checklist                                  | no     |
| `.crochet.json` | The full project, lossless                                                | yes    |
| PDF             | Print / Save as PDF from the browser, with empty checkboxes               | no     |

## Adding projects to the library

1. Write the project in the editor.
2. Export it as **Project file** (`.crochet.json`).
3. Put the file in `src/data/projects/` and commit it.

Every file there is validated by the tests and built into the library. If you still have
the project in your browser, the library version replaces it and your progress carries
over (same id).

`npm run dev` also shows a small sample project, which is never part of the production
build.

## Development

```
npm install
npm run dev
npm run test
npm run lint
npm run build
```

Deployed by `.github/workflows/pages.yml` at the repo root, together with the other side
quests, on every push to `main` that touches `crochet/`.
