# Triage Labels

The skills speak in terms of five canonical triage roles. In this repo a "label" is the `status:` value in an idea file's frontmatter (see `issue-tracker.md`).

| Label in mattpocock/skills | `status:` in this repo | Meaning |
| --- | --- | --- |
| `needs-triage` | `draft` | The user is still thinking about it; the loop skips it |
| `needs-info` | `needs-input` | Questions for the user are under `## Questions` |
| `ready-for-agent` | `idea` | Ready; `npm run ideas` picks it up |
| `ready-for-human` | `human` | Needs the user's own hands (design calls, manual testing); the loop skips it |
| `wontfix` | `wontfix` | Will not be actioned; reason in `## Log` |

Statuses only the loop uses: `building` (in progress), `blocked` (gave up after 3 attempts), `review` (branch ready), `done` (merged).

When a skill says "apply the AFK-ready triage label", set `status: idea`.
