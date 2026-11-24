# Unattended run contract

`npm run ideas` starts each run as `/mattpocock-skills:implement <idea file> …follow ideas/LOOP.md`. Follow `/implement` (and through it `/tdd` and `/code-review`), with these rules on top. They also apply when the user runs `/implement` on an idea by hand.

## Where you are

- You are in a worktree `.claude/worktrees/idea-NNN-slug` on branch `idea/NNN-slug`. Code changes go here.
- The idea file is the **absolute path** you were given, in the main checkout. Edit only that copy, never the one inside the worktree.
- Interactive use: if you are not in such a worktree, run `node scripts/idea-loop/run.mjs --prepare NNN` from the main checkout and work in the directory it prints. Never build in the user's working copy.

## No one is watching

- **Nobody can answer you.** Wherever a skill says "confirm with the user" or "ask", decide instead and record it under `## Decisions` in the idea file. The one exception: if a reasonable person could build two clearly different things from the idea, and picking wrong would waste the work, write `## Questions` (numbered, each with a recommended answer), set `status: needs-input` and stop.
- **Seams** (`/tdd`): the seams listed in the idea's `## Spec` are the pre-agreed ones. If there is no Spec yet, write one first (`/to-spec` headings, below `<!-- claude -->`), with a `## Seams` list of 1–3 public interfaces and what each catches. That list counts as agreed.
- Browser-visible behaviour is tested at the browser seam: `e2e/NNN-slug.e2e.mjs`, starting from `e2e/smoke.e2e.mjs` and the `useApp()` helpers in `e2e/lib.mjs`.

## Done means `npm run verify`

- While coding, run single spec files and `npx vue-tsc --build` as `/implement` says. Before hand-off, `npm run verify` must print `VERIFY: PASS` (unit tests, no new `src/` type errors against `scripts/verify/tsc-baseline.txt`, browser specs).
- On FAIL, fix the code and run it again. Never weaken a check: no skips, no `test.fails` on new behaviour, no baseline edits unless you *fixed* errors. After 5 failing runs, stop: write what fails and your best theory to `## Log`, set `status: blocked`, commit.
- **`/code-review`**: the fixed point is the base commit given in the prompt; the spec is the idea file. Fix what it finds in the same run, then run `verify` again.

## Hand-off

Append to the idea file:

```
## Log
- <date> attempt N: what you did, tests added, verify result, review findings fixed

## Review
Branch `idea/NNN-slug`. How to try it: 1–3 steps.
```

Tick the acceptance criteria that passed. Commit on the idea branch (Conventional Commits in Portuguese, like `git log`). Then set `status: review` in the idea file. Never push, merge, or touch other branches or other ideas. End with 3 lines: status, branch, verify result.
