# Standing goals

These rules apply to every idea. They are yours to edit, and Claude treats them as acceptance criteria on top of each idea's own.

## Always

- `npm run verify` passes: unit tests green, no new type errors in `src/`, browser specs green.
- Every acceptance criterion has at least one test that failed before the change and passes after it.
- Behaviour a user sees in the browser gets a browser spec in `e2e/`. A unit test alone is not enough.
- UI strings are in Portuguese and code identifiers in English (see CLAUDE.md).
- No new runtime dependency without stating why in the idea's **Log**.
- Don't touch existing tests to make them pass, unless the idea changes that behaviour on purpose, and say so in the Log.

## Never

- Push, merge, or delete branches.
- Edit another idea's file, or this file.
- Loosen a conformance check (`src/services/file-system/conformance/`).

## Product direction (edit freely)

- Obsidian-like: local markdown files first, extensions in JavaScript, no server.
- Keep it fast on large files (see `perf-results/`).
