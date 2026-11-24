---
name: idea
description: Capture a raw idea as a new file in ideas/ without building it. Use when the user says "/idea ...", "new idea: ...", "add an idea", "anota essa ideia".
---

# Capture an idea

1. Next number: the highest `NNN` among `ideas/NNN-*.md` + 1, zero-padded to 3 digits.
2. Slug: 2–5 kebab-case words from the idea, in the language the user wrote it in.
3. Create `ideas/NNN-slug.md` from `ideas/_template.md`:
   - `status: idea` (or `draft` if the user says it's not ready, "pensando", "later")
   - `priority:` 1–9 only if the user implies urgency, otherwise 5
   - **Idea**: the user's words, lightly cleaned up. Don't add requirements they didn't state.
   - **Done when**: only what the user said. Leave it empty otherwise.
4. Don't build anything. Reply with the file path and one line: "queued, run `/build-idea NNN` or `npm run ideas`".

If the message holds several ideas, create one file each.
