---
name: lumpy-extension
description: Build a new Lumpy vault extension (an ES module in a vault's .lumpy/ folder that receives the `host`) from a plain-language idea, write it into the vault, and prove it loads in the real app. Use this whenever the user wants to add something to Lumpy through an extension — a status-bar item, a command or menu entry, a custom HTML block inside notes, a viewer for a file type (.csv, .canvas…), a dialog, a theme or design-token change, a keymap or editor plugin, a service shared between extensions — or says "extensão", ".lumpy", "host.views", "registerHtmlBlock", or asks to port/fix/extend an existing vault extension. Not for changing the app's own built-ins in src/app/builtins/.
---

# Building a Lumpy vault extension

A Lumpy extension is an ES module in a vault's `.lumpy/` folder. Its `export default` receives the `host`, and everything it registers through the host is undone when it unloads. The user describes what they want; you turn it into a working extension, write it into their vault, and show it loading in the real app.

The host API changes as the app evolves, so treat these two files in this repo as the source of truth and read them at the start of every build, not just this skill:

- `docs/guia/06-extensoes.md`: the user-facing guide (file layout, hot reload, the host table, HTML blocks, the sandbox).
- `src/app/extensions/host-types.d.ts`: the exact host types (the same types the in-app editor autocompletes).

`references/recipes.md` has a worked pattern for each kind of extension (status item, command + menu, HTML block, file view, dialog, tokens/styles, editor plugin, services). Read the recipe for the kind you are building.

## 1. Pin down what to build

Ask only what you can't infer, in one round:

- **What it does**, concretely: where it shows up (status bar, rail, topbar, note header, inside a note, as a file viewer, a dialog) and what triggers it.
- **Which vault.** The extension goes in `<vault>/.lumpy/`. If the user doesn't say, ask; don't guess a path in someone's home folder.
- **Normal mode or sandbox.** Always ask, because it changes what code is allowed. A one-line explanation helps the user decide:
  - *Normal*: full access to the page and the folder. Needed for `styles.add`, `editor.add`, `editor.lib` and `workspace.handle`.
  - *Sandbox*: runs in an isolated box and only gets what it declares in `export const permissions` and the user approves. Better for code the user doesn't fully trust or will share.
  If the user is unsure, recommend normal mode for personal tweaks that restyle the app or change the editor, and sandbox for anything that reaches the network or only reads notes.

## 2. Design it

- **Id and shape.** The id is the file or folder name, so use kebab-case, and Portuguese names fit the app (`contador-de-palavras`). Use a single `.lumpy/<id>.js` file unless the code naturally splits; then use `.lumpy/<id>/index.js` plus relative imports (`./lib/x.js`). Only entry files run; helpers, `.json` and `.md` files never run on their own.
- **`export const meta = { name, description }`**, in Portuguese. The extensions manager shows these, so the user can recognize it.
- **Pick the host pieces** from the guide's table. Prefer the host over raw DOM. The host undoes its registrations on unload, so reloads stay clean, while hand-made DOM changes to the app's parts can be wiped by the next redraw.
- **Sandbox mode:** declare `export const permissions` with the least the code needs (`workspace`, `note`, `network: [exact hosts]`). Anything that reads the open note needs `note: "read"`, and `editor.setMarkdown` needs `note: "write"`. Every view, block, file view and dialog runs in its own box and re-runs the module only to find its `mount`, so there is no shared memory with the main function. Talk through `ctx.channel` and `host.channels.on`.

## 3. Write it

Conventions that keep extensions working across reloads and in both modes:

- **Every `mount` returns its cleanup** (clear intervals, remove listeners). `host.on(...)` subscriptions clean up on their own. Use `host.onUnload` for anything the host can't see (`window` listeners, global timers).
- **Following the note as it's typed needs the editor.** `note-changed` fires only when a note first becomes unsaved, not on every keystroke. A live count or outline needs a ProseMirror plugin through `host.editor.add`, which works in normal mode only (see the status-item recipe). In sandbox, say that the view refreshes on open and save.
- **`await` everything the host returns.** All host calls that return a value return a promise in both modes, so code written this way works unchanged in the sandbox.
- **Look like the app.** Build elements with `host.dom.el` and use the `lmp-*` kit (`lmp-button`, `lmp-icon`, `lmp-field`, `lmp-menu`). Color with design tokens through `var(--ink)`, `var(--paper)`, `var(--rule)`, `var(--stamp)`, `var(--red)`, `var(--font-body)`, `var(--font-code)` and the like, never hard-coded colors, so themes and token changes apply to it too.
- **UI text in Portuguese** (the whole app is), code identifiers in English or Portuguese, whichever reads better; match any existing extension in the vault.
- **HTML blocks:** the tag must contain a hyphen and avoid the reserved `lmp-` prefix. In the note, the opening and closing tags go on their own lines with no blank line inside. `toMarkdown` (or `ctx.setMarkdown`) decides what saving writes, and when the extension is missing or broken the block is saved byte for byte as it was.
- **Ids of views and commands:** reusing a built-in id (`file-tree`, `open-notes`, `formatting-toolbar`…) replaces that part on purpose. Use a prefix like `<extension-id>.` for anything new, so you don't override something by accident.
- Before overwriting an existing file in `.lumpy/`, read it and tell the user what changes. Don't edit `.lumpy/extensions.json`: it holds the user's on/off, mode and permission decisions, so the app asks the user about a new extension itself.

## 4. Prove it loads

Run the bundled check, which starts this repo's dev server and loads the extension in Chromium against a throwaway test vault (never the user's real vault):

```bash
node .claude/skills/lumpy-extension/scripts/check-extension.mjs <vault>/.lumpy/<id>.js --mode normal|sandbox [--file note.md] [--open note.md]
```

- Run it from the lumpy repo root. The extension can be a `.js` file or a folder with `index.js`.
- `--file` copies files into the test vault, and the first one is opened (otherwise `README.md` is). For a block, write a small note that uses the tag. For a file view, add a sample file of that type.
- In sandbox mode, the permission dialog is approved automatically.
- **When the feature reacts to something, exercise it** with `--do` (repeatable, run in order once the extension has loaded): `type:<text>` types at the cursor in the note, `press:Control+Shift+D` presses a shortcut, `click:<text>` clicks visible text (inside sandbox boxes too), `wait:<ms>` pauses, and `save` saves and reads the file back. The report's `after` then holds the status-bar text, the note's text and the saved file. "It loads" is not the same as "it works": a word count that never updates, or a checkbox whose change never reaches the file, still loads fine. For example:
  ```bash
  ... --do "type: mais palavras" --do wait:400               # a status item follows typing
  ... --do "type: hoje é " --do press:Control+Shift+D --do save   # a command inserts at the cursor and it is saved
  ... --file tarefas.md --do "click:publicar" --do save        # a block's interaction reaches the saved markdown
  ```
- It prints a JSON report (`status`, `pageErrors`, `consoleErrors`, screenshot paths) and exits 0 only when the status is `carregada` and nothing threw.

Read the report, then **look at `app.png`** to confirm the feature is actually visible and right, not just loaded. A runtime error inside a `mount` often still shows `carregada` but lands in `pageErrors` (for example `editor.getMarkdown precisa da permissão note: "read"`). Fix and re-run until it passes. If you can't make it pass, say exactly what fails and why rather than calling it done.

## 5. Hand it over

Tell the user, briefly:

- which files you wrote, and where;
- how to see it: in the app, **Projeto → Recarregar extensões** (or save the file in the extensions manager). A brand-new extension shows up as *nova*, and the user picks **Ligar** or **Ligar em sandbox** in the manager, matching the mode you built for;
- for sandbox, which permissions it will ask for and why;
- what the check showed (status, and what the screenshot shows), and anything you couldn't verify automatically (for example behavior after a click or across a save).
