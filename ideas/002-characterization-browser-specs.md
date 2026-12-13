---
status: done
priority: 5
attempts: 1
---

# Characterization browser specs for the current interface

## Idea

Before the interface is rewritten (idea 003), pin down what the current Vue app does with browser specs, one per user flow, written so that the same spec files can judge the rewrite.

## Done when

- Every flow under **User Stories** has a browser spec that passes on the current Vue app.
- The specs use only roles, accessible names and visible text, so they survive a rewrite of the DOM.
- `npm run verify` passes.

<!-- claude -->

## Spec

### Problem Statement

The interface is going to be rewritten from Vue to plain DOM in one go (idea 003, ADR 0001). Today the only browser spec is a smoke test that opens a workspace and shows one note. The unit tests cover only the filesystem layer. Nothing records what the interface actually does: the context menu, the open-notes list, saving, the discard-changes dialog, the extensions dialog, HTML blocks, the Welcome screen, the tour, mobile mode. Without that record, nobody can say whether the rewrite still does what the old app did, and regressions would only show up in daily use.

### Solution

A set of browser specs, written and run against the current Vue app after the `design/redesign` branch is merged. Each spec seeds a workspace, acts through the interface the way a person would, and checks what is on screen and what was written to disk. They describe behaviour, not structure: they find elements by role, accessible name and visible text, never by class name or DOM shape. Idea 003 is done only when these spec files pass, unchanged, on the rewritten interface.

### User Stories

Welcome and opening a workspace

1. As the author rewriting the interface, I want a spec that the Welcome screen offers "Workspace", "Tour" and "Primeiros Passos", so that the rewrite keeps the three ways in.
2. As the author, I want a spec that "Workspace" opens the folder picker and then shows the workspace tree, so that opening a workspace keeps working.
3. As the author, I want a spec that the topbar shows the opened workspace's name and the extension count, so that the topbar fields survive.
4. As the author, I want a spec that "Primeiros Passos" opens the first-steps dialog and that it can be closed, so that onboarding keeps working.
5. As the author, I want a spec that "Tour" opens the sample workspace and shows the first tour step, which can be advanced and closed, so that the guided tour survives.
6. As the author, I want a spec that "Nenhuma nota aberta" shows when a workspace is open and no note is, so that the empty state survives.

Topbar and rail

7. As the author, I want a spec that the rail toggle hides and shows the rail and reports its state (pressed or not), so that the rail toggle survives.
8. As the author, I want a spec that "Projeto → Recarregar Workspace" picks up a file added to the folder from outside the app, so that reloading survives.
9. As the author, I want a spec that "Projeto → Novo Arquivo" and "Projeto → Nova Pasta" create entries at the workspace root, on disk and in the tree, so that root creation survives.
10. As the author, I want a spec that "Arquivo → Salvar Arquivo" is disabled with no note open and saves the active note otherwise, so that the file menu survives.

The file tree

11. As the author, I want a spec that folders in the tree open and close, and that their files are listed, so that browsing survives.
12. As the author, I want a spec that a folder's context menu offers "Novo arquivo", "Nova pasta", "Renomear pasta" and "Excluir pasta", so that the folder menu survives.
13. As the author, I want a spec that a file's context menu offers "Renomear arquivo" and "Excluir arquivo", so that the file menu survives.
14. As the author, I want a spec for each context-menu action that checks the result on disk and in the tree, including the confirmation dialog before deleting, so that file operations survive.
15. As the author, I want a spec that renaming or creating an entry inside an open folder leaves that folder open, so that the tree keeps its state across a rebuild (or, if the Vue app does not do this today, a recorded gap that idea 003 must close).

Notes and the open-notes list

16. As the author, I want a spec that opening a `.md` file shows it in the markdown editor, with its path under "Arquivo" in the note header, so that opening notes survives.
17. As the author, I want a spec that opening a file of another type shows its content in the code editor, so that the code file view survives.
18. As the author, I want a spec that each opened note appears in the "Abertos" list, that clicking an entry switches to that note, and that the active entry is marked, so that the open-notes list survives.
19. As the author, I want a spec that typing in a note marks it "não salvo" in the open-notes list and "Não salvo" in the note header, so that unsaved state is visible.
20. As the author, I want a spec that switching away from a note with unsaved edits and back again keeps those edits, so that unsaved work is not lost on switching.
21. As the author, I want a spec that closing a note with no unsaved edits through "Fechar aba" removes it from the list, so that closing survives.

Saving and discarding

22. As the author, I want a spec that the note header's save button writes the note to disk and then shows the "Salvo" stamp, so that saving survives.
23. As the author, I want a spec that after editing one paragraph and saving, the rest of the file is written back unchanged (for headings, lists, emphasis, links and code blocks), so that the markdown round trip is pinned.
24. As the author, I want a spec that closing a note with unsaved edits opens the "Fechar Nota" dialog, so that the guard survives.
25. As the author, I want a spec that "Cancelar" in that dialog keeps the note open with its edits, so that cancelling survives.
26. As the author, I want a spec that "Descartar" closes the note and leaves the file on disk untouched, so that discarding survives.
27. As the author, I want a spec that "Salvar e fechar" writes the edits to disk and closes the note, so that save-and-close survives.

The editor toolbar

28. As the author, I want a spec that the "Formatação" toolbar's heading and list buttons change the note, and that the saved markdown reflects the change, so that the toolbar survives.

Extensions

29. As the author, I want a spec that "Projeto → Extensões" opens the extensions dialog listing the files of `.lumpy/`, and creates the folder with a starter extension when the workspace has none, so that the extensions entry point survives.
30. As the author, I want a spec that a file picked in the extensions dialog opens in its code editor, and that "Salvar" writes the edit to disk, so that editing extensions in the app survives.
31. As the author, I want a spec that "Novo Arquivo" and "Nova Pasta" inside the extensions dialog create entries in `.lumpy/`, so that extension files can be created in the app.
32. As the author, I want a spec that a workspace whose `.lumpy/` holds an extension that registers an HTML block shows that block rendered by the extension inside a note, so that HTML blocks survive.
33. As the author, I want a spec that a change made inside a rendered HTML block is written to disk, through the extension's `toMarkdown`, when the note is saved, so that block saving survives.

Mobile mode

34. As the author, I want a spec that at 560px wide and below, "Extensões" is not offered, so that mobile mode keeps user extensions off.
35. As the author, I want a spec that in mobile mode the open rail hides the editor until a note is picked, so that the mobile layout's behaviour survives.

Every flow

36. As the author, I want every spec to fail on any uncaught page error, so that the rewrite can't pass while throwing.

### Implementation Decisions

- **Only test files change.** No production code changes, except adding a missing accessible name to a control a spec has to reach. Each such addition is listed in the Log, and idea 003 must keep it.
- **One browser spec file per flow group**, named with this idea's number: Welcome and opening, topbar and rail, file tree, notes and the open-notes list, saving and discarding, the toolbar, extensions, mobile mode.
- **Finding elements.** Specs use roles, accessible names and visible text (Portuguese, as the interface shows them). They never use class names, ids or DOM shape. The exceptions are surfaces owned by libraries the rewrite keeps: the ProseMirror editable surface (as the smoke spec already does) and Monaco's text input.
- **Harness additions:** `open()` accepts a viewport, for mobile mode. A helper writes a file into the vault after the page has opened, for "Recarregar Workspace". The harness keeps waiting on the Welcome screen's `welcome` id as its "app has booted" signal, and idea 003 keeps that id.
- **Extension fixtures live in one shared test module**, apart from the spec files: the source of the extensions the specs seed into `.lumpy/`. Idea 003 removes the current extension format with no backward compatibility, so 003 may rewrite this one module into the new format while every spec file stays unchanged.
- **Gaps instead of known bugs.** Where a flow is broken today (`docs/code-review.md` lists several), the spec does not pin the broken behaviour. The gap is recorded in the Log with its code-review reference, and the flow is left out or pinned only up to the point where it breaks. Story 15 follows the same rule.
- **These specs pass from the start.** They characterize existing behaviour, so GOALS' "fails before the change" rule cannot apply. That is intended, and it is recorded in the Log.

### Seams

1. **The browser**, through `useApp()` and its helpers. Inputs: a seeded vault (notes, other files, `.lumpy/` extension sources) and a viewport. Outputs: what is on screen (roles, names, text), what was written to disk (`readVaultFile`), and uncaught page errors. This is the only seam. It catches every user-visible flow, and it is the seam idea 003 is judged by.

### Testing Decisions

- A good spec here describes what a person does and sees, and what ends up on disk. It never asserts on component names, DOM structure, classes or internal state. A spec that would break because the DOM was restructured, while behaviour stayed the same, is a bad spec.
- Every spec asserts that no uncaught page error occurred, as the smoke spec does.
- Prior art: the existing smoke spec and the `useApp()` harness (OPFS-backed vault, stubbed folder picker, `readVaultFile`). The agent harness's Playwright tests in the playground show the same style at a larger scale.
- The filesystem conformance suite and the unit tests are untouched.

### Out of Scope

- Fixing any bug the specs run into. Gaps are recorded, not fixed.
- Visual comparison (screenshots, layout, colours) and the visual details of mobile mode.
- Saving non-markdown files from the main editor. The app doesn't do this today.
- Performance.
- Anything about idea 003's new behaviour (the Host, hot reload, the extensions manager).

### Further Notes

- Run this only after `design/redesign` is merged. Otherwise the specs pin the old interface. That's why the status stays `draft`: set it to `idea` once the redesign is on the branch the loop builds from.
- Design context: `docs/adr/0001-plain-dom-interface-built-from-extensions.md` and the Interface, Region, View and File view entries in `GLOSSARY.md`.

## Log

- 2026-12-02: spec written from the `/grill-with-docs` session on the plain-DOM rewrite. Status left `draft` until `design/redesign` is merged.
- 2026-12-11 attempt 1 (interactive, the user asked to start; `design/redesign` is on `master` as `7b23d30`):
  - **Added** 40 browser specs in 8 files, one per flow group: `e2e/002-{welcome,topbar,file-tree,notes,saving,toolbar,extensions,mobile}.e2e.mjs`. The extension source lives in `e2e/fixtures/extensions.mjs`, a `<lumpy-contador>` HTML block rendered as a "Contador: N" button. `verify`: **PASS** (41/41 browser specs, stable over 3 runs).
  - **Characterization, not TDD.** These specs passed from the start by design. GOALS' "fails before the change" rule cannot apply to them.
  - **No production code changed.** Every control a spec reaches already had a role and accessible name, so idea 003 inherits no added names.
  - **Harness additions in `e2e/lib.mjs`:**
    - `open({ viewport })`.
    - `writeVaultFile` (for "Recarregar Workspace").
    - `listVault` and `waitForVaultFile`, to read what was written to disk.
    - Shared locators: `editor`, `entry`, `openedTab`, `menu`, `openMenu`, `menuItem`, `submitName`, `typeAtEndOf`. They live in the harness on purpose: if the rewrite changes a role (topbar items are `button`s today and could become `menuitem`s), idea 003 edits `lib.mjs` and the spec files stay unchanged.
  - **The harness now runs offline.** Every request not served by the dev server gets an empty 200. Without this, the starter extension downloaded `@strudel/repl` from unpkg. Idea 003 inherits this.
  - **Gaps.** These flows are broken today. They are not pinned, or are pinned only up to where they break. Idea 003 must close them:
    1. **Story 5, Tour:** the button does nothing and the Welcome screen stays (code-review 1.12). No spec.
    2. **Story 20, unsaved edits lost on switching notes:** even switching through "Abertos" loses them. `Editor.vue`'s `updateFile` reloads the note from the file handle on every switch and ignores the opened-files cache. This is new, beyond code-review 1.4. No spec.
    3. **Story 30, "Salvar" in the Extensões dialog throws** `Cannot read properties of undefined (reading 'saveFile')`: `ExtensionModal.vue` calls `useFileSystem()` with no backend. Pinned only up to "the file opens in the code editor".
    4. **Story 14, deleting a nested folder** silently does nothing: the folder stays and no error is shown (code-review 1.7). Only top-level folder delete is pinned.
    5. **Story 23, tight lists:** `* um\n* dois` is written back as a loose list (`* um\n\n* dois`). The round-trip spec uses loose lists, which come back unchanged. Headings, emphasis, links, code blocks and HTML blocks round-trip exactly.
  - **Story 15 passes today.** An open folder stays open after a create or rename inside it. Code-review 1.14 (the open state is kept by position) does not show with these vaults.
  - **`/code-review`.**
    - Standards had no hard violations. I fixed the duplicated locators by moving them into the harness, and fixed the `openedTab` matching, which escaped only the first dot and matched substrings.
    - Spec: I fixed story 35's weak assertion. The empty state is now shown to exist and to be covered by the rail.
    - Left as is: story 16 checks the path is visible, not that it sits next to "Arquivo", because tying the two together would mean relying on DOM shape. Story 4 also pins closing with Escape. Monaco content is found by its rendered text.
  - **Done when:**
    - Every story has a passing spec, except the 5 gaps above.
    - The specs use only roles, names and text, apart from the allowed ProseMirror/Monaco exceptions.
    - `npm run verify` passes.

## Review

Branch `idea/002-characterization-browser-specs` (worktree `.claude/worktrees/idea-002-characterization-browser-specs`).

1. `npm run test:e2e` in the worktree runs 41 specs, all green. Add `HEADED=1` to watch them.
2. Read the **Gaps** in the Log above: they are idea 003's extra to-do list.
3. After merging: `npm run ideas -- --clean 002`.