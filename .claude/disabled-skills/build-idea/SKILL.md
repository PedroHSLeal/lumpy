---
name: build-idea
description: Take one idea from ideas/ through spec → failing tests → implementation → `npm run verify`, in its own worktree branch. Use when the user says "/build-idea", "build idea 004", "work on the next idea", or when run by scripts/idea-loop.
---

# Build one idea

Argument: an idea file path or number (e.g. `004`). With no argument, take the next idea with `status: idea` (lowest `priority`, then lowest number).

## 0. Setup

- Resolve the **idea file in the main checkout's `ideas/`** (absolute path). That is the only copy you edit. Ignore any `ideas/` copy inside a worktree.
- If you are not already inside `.claude/worktrees/idea-*` (the unattended driver starts you there), run `node scripts/idea-loop/run.mjs --prepare <NNN>` from the main checkout and work in the directory it prints. Never build in the user's main working copy.
- Read: the idea file, `ideas/GOALS.md`, `CLAUDE.md`, and any `docs/code-review.md` entry about the code you will touch.
- Set the idea's frontmatter to `status: building` (the driver may already have done it).

## 1. Spec (write it under `<!-- claude -->` in the idea file)

```
## Spec
<2–5 sentences: what changes for the user, what is out of scope>

## Acceptance criteria
- [ ] AC1 … (each one observable and testable: name the test that will prove it)

## Plan
<files to touch, in order>
```

Use the user's **Done when** items as criteria, word for word where you can. Add the ones the idea implies, and the GOALS.md ones that apply.

**Ask, or decide?** If a reasonable person could build two clearly different things from the idea, and picking wrong would waste the work, write `## Questions` (numbered, with your recommended answer for each), set `status: needs-input` and stop. For anything smaller, pick the sensible option and note it under **Decisions**.

## 2. Tests first

- Logic (services, parsing, round trips): colocated `*.spec.ts` (vitest + happy-dom). Follow `src/services/file-system/**/*.spec.ts`.
- Anything visible in the browser: `e2e/<NNN>-<name>.e2e.mjs`, copied from `e2e/smoke.e2e.mjs`. `useApp()` gives you `open({ vault })`, `openWorkspace(page)` and `readVaultFile(page, path)`, which reads back what a save wrote to disk.
- Run them and confirm they **fail for the right reason** (not an import or typo error). Record that in the Log.

## 3. Implement

Smallest change that makes the tests pass and fits CLAUDE.md conventions. Commit at meaningful points on the idea branch (Conventional Commits in Portuguese, matching `git log`, e.g. `feat(editor): ...`).

## 4. Gate: loop until green

```
npm run verify
```

It must print `VERIFY: PASS`. On FAIL: read the output, fix the **code** (not the test, unless the test itself is wrong, and then say why in the Log), and run it again. After 5 runs without a pass, stop. Write what is failing and your best theory to the Log, set `status: blocked`, commit, and finish.

Never weaken a check to get green: no `test.skip`, no `test.fails` on new behaviour, no editing `scripts/verify/tsc-baseline.txt` unless you *fixed* errors.

## 5. Hand-off

- Tick the acceptance criteria that passed.
- Append to the idea file:

```
## Log
- <date> attempt N: <what you did, tests added, verify result, anything surprising>

## Review
Branch `idea/<slug>`, worktree `<path>`. How to try it: <1–3 steps>.
```

- `git add -A && git commit` on the idea branch. Set `status: review` in the idea file (main checkout).
- **Never** push, merge, or touch other branches or other ideas.

Keep your final message to 3 lines: status, branch, verify result.
