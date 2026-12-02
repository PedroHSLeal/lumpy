# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **The author, at work.** A developer whose company's security rules ended their use of Obsidian. They need a daily notes tool that runs in a browser tab on a locked-down machine: no install, no server, no account, and files that stay in a local folder they choose.
- **People in the same spot.** Developers and note-takers on locked-down machines who miss Obsidian's two strengths: free-form markdown writing, and JavaScript extensions they can write themselves.

## Product Purpose

Stackeditto is a markdown editor that opens a real local folder (the **workspace**) straight from the browser, with the File System Access API. It edits **notes** (markdown files) in place and runs the user's own **extensions** (scripts kept in the workspace's `.stackeditto` folder). Success means a user can keep their daily notes in it at work, as they would in Obsidian, and bend it to their needs with their own code.

## Positioning

A **hackable notebook**. The extension system is the point: notes can hold live **HTML blocks** that extensions render and turn back into markdown on save (for example, an infinite canvas or a conversation with an agent), and users script these themselves. It all runs in a browser tab, on a folder of plain markdown files.

## Operating Context

- Runs in Chromium-based browsers (File System Access API). It is deployed to GitHub Pages under `/stackeditto/`.
- The user picks a workspace folder, browses it in a file tree, opens notes into a list of open files, and edits markdown in a rich (ProseMirror) editor. Other file types open in a code editor (Monaco).
- Extensions are edited inside the app, in an editor dialog for the `.stackeditto` folder.
- A Welcome screen offers opening a workspace, a guided tour (on a built-in sample workspace), and a "first steps" document.
- Below 560px wide the app is in "mobile" mode, where extensions are unavailable.

## Capabilities and Constraints

- Browser-only. There is no backend; all reads and writes go to the user's chosen folder.
- Extensions are **not sandboxed**: they run with full page privileges in a page that can write the workspace.
- Notes are plain markdown, so they stay readable outside the app. Extension blocks are custom HTML tags in the markdown.
- The UI copy is currently in Portuguese and the code identifiers are in English. Interface language is not a binding brand commitment.
- Open: the interface language for people beyond the author; support for browsers without the File System Access API.

## Brand Commitments

- **Name:** Stackeditto.
- **Mascot:** Lumpy, the ghost (`src/assets/Phantom.svg`, a black line drawing with one red mark), shown with the name "Lumpy" on the Welcome screen. Lumpy must survive any redesign.
- Not binding (free to change): the rotating jokes, the pastel palette, the Portuguese UI copy.

## Evidence on Hand

- The mascot drawing: `src/assets/Phantom.svg`.
- The project story and roadmap: `README.md` (Portuguese).
- The first-steps guide: `src/templates/primeiros-passos.md`, plus screenshots and GIFs under `docs/guia/`.
- Extension examples: the infinite canvas (`playground/infinite-canvas`) and the agent harness (`playground/agent-harness`).
- There are no users, testimonials, metrics or press beyond the author. Don't invent any.

## Product Principles

1. **The folder is the truth.** Notes are plain markdown in a folder the user owns; the app never holds data hostage.
2. **Hackable by its users.** Anything the app does in a note, an extension should be able to do too.
3. **Works where tools are locked down.** A browser tab, nothing to install, no account.
4. **Writing first.** The editor gets the room; everything else stays out of the way.

## Accessibility & Inclusion

No product-specific standard was set. The existing code already avoids color-only state for active tabs and toolbar buttons, and supports keyboard navigation of the open files list.