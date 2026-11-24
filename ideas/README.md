# ideas/

You write ideas here. Claude builds them with Matt Pocock's skills (plugin `mattpocock-skills`) and keeps going until `npm run verify` passes.

## Your part

1. **Write an idea:** copy `_template.md` to `NNN-short-name.md` (next free number). One line under **Idea** is enough. Fill in **Done when** if you already know how you'll judge it. Leave `status: draft` while you're still thinking, or set `status: idea` when it's ready.
2. **(Optional) Sharpen it:** `/grill-with-docs 001` interviews you in rounds of questions with recommended answers ("yes" accepts). Then `/to-spec` writes the spec into the idea file and sets it to `idea`. For efforts too big for one idea, use `/wayfinder`.
3. **Review** the branches Claude leaves you (status `review`) and merge the ones you like.

Everything below the `<!-- claude -->` line belongs to Claude.

## Claude's part

`npm run ideas` (whole queue, unattended) or `/implement 001` (one idea, with you watching) runs:

1. **Spec**: if there isn't one yet, write it below the marker, including the **seams** (the 1–3 public interfaces the tests go through).
2. **`/tdd`**: one failing test, then just enough code to pass it, then the next. Browser-visible behaviour gets a spec in `e2e/`.
3. **Gate**: `npm run verify` (unit tests + no new type errors in `src/` + browser specs). After 5 failing runs Claude stops and marks the idea `blocked`.
4. **`/code-review`** of the branch against the spec and the repo's standards, fix what it finds, `verify` again.
5. **Hand-off**: commit on `idea/NNN-short-name` in its own git worktree. Your working copy is never touched. Nothing is pushed or merged.

`LOOP.md` holds the rules for unattended runs, mainly "decide instead of asking". `docs/agents/` tells his skills that this folder is the issue tracker.

## Status (frontmatter `status:`)

| status | who sets it | meaning |
| --- | --- | --- |
| `draft` | you | still thinking; Claude leaves it alone |
| `idea` | you / `/to-spec` | ready to be picked up |
| `building` | Claude | in progress (a crash leaves it here; set it back to `idea` to retry) |
| `needs-input` | Claude | a question for you is under **Questions**. Answer inline and set it back to `idea` |
| `human` | you / `/triage` | needs your own hands; the loop skips it |
| `blocked` | Claude | gave up after 3 attempts. **Log** says why |
| `review` | Claude | branch ready for you to look at |
| `done` | you | merged |
| `wontfix` | you / `/triage` | dropped |

Order: lowest `priority` first (default 5), then lowest number. Standing rules for every idea are in `GOALS.md`.

## Commands

```
npm run ideas -- --list        the queue
npm run ideas -- --once        build only the next idea
npm run ideas -- --only 004    build only idea 004
npm run ideas -- --clean 004   remove 004's worktree after merging (keeps the branch)
```
