# Issue tracker: `ideas/` files

This repo has no GitHub/GitLab tracker. Issues, specs and tickets are markdown files in `ideas/`, the same files `npm run ideas` reads (see `ideas/README.md`).

## Conventions

- **One issue = one idea file**: `ideas/NNN-slug.md` (3-digit number, next free one).
- **Frontmatter** holds the state: `status:` (see `triage-labels.md`), `priority:` (1–9, default 5), `attempts:` (only the loop driver changes it).
- **The user owns everything above the `<!-- claude -->` line**: title, **Idea**, **Done when**. Never rewrite it. Agents write only below the line.
- **The spec lives in the idea file**, below the marker, under `## Spec` (use the `/to-spec` template headings). There is no separate spec file.
- **Tickets** (from `/to-tickets`): one file each at `ideas/NNN-slug.tickets/NN-slug.md`, numbered from `01`, with a `Status:` line and a `Blocked by: NN, NN` line near the top. Tickets are optional; most ideas are small enough to build straight from the spec.
- **Comments and history** go at the bottom of the idea file under `## Log`, one dated bullet per entry. Questions for the user go under `## Questions` (numbered, each with a recommended answer).
- `ideas/GOALS.md` holds acceptance criteria that apply to every issue. Treat them as part of every spec.

## When a skill says "publish to the issue tracker"

- A new issue: create `ideas/NNN-slug.md` from `ideas/_template.md`.
- A spec for an existing issue: write it below `<!-- claude -->` in that idea file, then apply the `ready-for-agent` state.
- Tickets: create the `ideas/NNN-slug.tickets/` files.

## When a skill says "fetch the relevant ticket"

The user passes a number (`004`) or a path. Read `ideas/<number>-*.md` (and its `.tickets/` folder if it exists). Commit messages on an idea branch don't carry `#123` refs. The branch name `idea/NNN-slug` identifies the issue.

## Closing work

Nothing is closed by a PR. An implemented issue goes to `status: review` on its branch `idea/NNN-slug`; the user merges and sets `done`.

## Wayfinding operations

Used by `/wayfinder` for efforts too big for one idea:

- **Map**: `ideas/NNN-slug.map/map.md`, with the idea file itself as the destination's source.
- **Child ticket**: `ideas/NNN-slug.map/NN-slug.md`, with a `Type:` line (`research`/`prototype`/`grilling`/`task`) and `Status:` (`open`/`claimed`/`resolved`).
- **Blocking**: a `Blocked by: NN, NN` line. **Frontier**: open, unblocked, unclaimed files, lowest number first.
- **Claim**: set `Status: claimed` before any work. **Resolve**: append `## Answer`, set `Status: resolved`, add a gist + link to the map's Decisions-so-far.
