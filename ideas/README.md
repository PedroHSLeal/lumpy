# ideas/

You write ideas here. Claude turns each one into a spec, tests and code, and keeps going until `npm run verify` passes.

## Your part

1. Add an idea: copy `_template.md` to `NNN-short-name.md` (next free number), or type `/idea <whatever you're thinking>` in Claude Code.
2. Write the **Idea** section however you like: one line is fine. Fill in **Done when** if you already know how you'll judge it. If you leave it empty, Claude writes the criteria.
3. Review the branches Claude leaves you (status `review`) and merge the ones you like.

Everything below the `<!-- claude -->` line belongs to Claude.

## Claude's part

`/build-idea` (one idea) or `npm run ideas` (all ready ideas, unattended) runs one cycle per idea:

1. **Spec**: rewrite the idea as acceptance criteria, each one checkable by a test.
2. **Tests first**: unit specs (`*.spec.ts`) and/or browser specs (`e2e/*.e2e.mjs`) that fail now.
3. **Implement** until they pass.
4. **Gate**: `npm run verify` (unit tests + no new type errors in `src/` + browser specs). If it fails, fix it and run it again. Claude stops after 5 runs without a pass.
5. **Hand-off**: commit on branch `idea/NNN-short-name` in its own git worktree. Your working copy is never touched. Nothing is pushed or merged.

## Status (frontmatter `status:`)

| status | who sets it | meaning |
| --- | --- | --- |
| `idea` | you | ready to be picked up |
| `draft` | you | still thinking, Claude leaves it alone |
| `building` | Claude | in progress (a crash leaves it here; set it back to `idea` to retry) |
| `needs-input` | Claude | a question for you is under **Questions**. Answer it inline and set the status back to `idea` |
| `blocked` | Claude | gave up after 3 attempts. **Log** says why |
| `review` | Claude | branch ready for you to look at |
| `done` | you / Claude | merged |

Order: lowest `priority` first (default 5), then lowest number.

The standing rules for every idea are in `GOALS.md`. Edit that file to raise or lower the bar.
