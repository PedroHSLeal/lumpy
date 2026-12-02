---
status: human
priority: 5
attempts: 0
---

# Plain-DOM interface, built from its own extensions

## Idea

Change the interface's source from Vue to plain HTML/CSS/JS, so that users can really extend and customize the whole interface to their will, in real time, through extensions.

## Done when

- Idea 002's browser specs pass, with the spec files unchanged.
- Everything the app shows around a note is a built-in extension that a user extension can add to, override or turn off.
- Saving an extension in the app reloads it without a page reload.
- The agent harness and the infinite canvas run as extensions in the new format.
- `npm run verify` passes.

<!-- claude -->

## Spec

### Problem Statement

Stackeditto's promise is a hackable notebook: notes in a plain folder, bent to your needs with your own JavaScript. Today extensions can only do one thing, which is render HTML blocks inside notes. Everything else is Vue components wired together in one root component: the file tree, the open-notes list, the topbar, the menus, the dialogs, the editors. An extension can't add a button, a panel, a command, a menu entry, a style or a file view, and it can't replace or hide a part it dislikes. It can only reach into Vue's DOM and hope the next render doesn't undo the change. The agent harness had to rebuild the app's modal by hand to look native.

Extensions are also static. They run once when the workspace opens, so trying a change means reopening the workspace. One extension that throws can break the page. A block whose extension is missing or broken is saved back as an empty tag, which erases the block's content (code review §1.9). And an extension is the body of a function with comments stripped by a regex, not a real module, so it can't import its own helper files.

### Solution

The interface is rebuilt in plain DOM (ADR 0001). The app gives every extension its own **host**, and the app is itself made of **built-in extensions** that use the same kind of host: the file tree, the open-notes list, the topbar items, the dialogs and the markdown and code **file views**. Anything the app does, a user's extension can also do, override or remove. Every **registration** is undone when its extension unloads.

Extensions become ES modules that can import their own sibling files. Saving one in the app reloads it in place: its views, commands, styles and blocks are swapped live, and blocks already on screen are re-rendered with their current content. A new **extensions manager** lists built-in and user extensions with an on/off toggle, a status and a reload button. A failing extension is unloaded alone, and its error shows in the manager. A block whose extension is missing or broken shows an error container and keeps its original text on save. Extensions can share **services** with each other, and a service's users are reloaded when it changes.

Apart from that, the app behaves exactly as before. The rewrite adds nothing a user would notice except the extension model, the status bar and the manager.

### User Stories

Building the interface from extensions

1. As an extension author, I want to add a view to a region (the topbar, the rail, the note header, the editor toolbar or the status bar), so that my tools appear where I want them.
2. As an extension author, I want to add a rail section next to the file tree and the open-notes list, so that I can build sidebar tools such as a backlinks or outline panel.
3. As an extension author, I want to add an item to the status bar, so that I can show small live information such as a word count.
4. As an extension author, I want to add a button to the editor toolbar, so that I can offer my own formatting actions.
5. As an extension author, I want to add an item to the note header, so that I can show metadata about the active note.
6. As an extension author, I want to register a named command with an optional shortcut, so that buttons, menu items and keys can all trigger the same action.
7. As an extension author, I want to add entries to the file and folder context menus and to the topbar menus, each running a command and optionally shown only when a condition holds, so that my actions sit next to the built-in ones.
8. As an extension author, I want to open a dialog with my own content, so that I can ask for input or show results in the app's own dialog frame.
9. As an extension author, I want to add CSS that wins over the app's styles without `!important`, so that I can theme any part of the interface.
10. As an extension author, I want to add nodes, marks, markdown handlers, input rules, keymaps and plugins to the markdown editor, so that I can change how notes are edited.
11. As an extension author, I want to register a file view for a file type such as `.canvas` or `.csv`, so that those files open in my editor instead of the code editor.
12. As an extension author, I want to register an HTML block with `init`, `toMarkdown` and `toHtml`, where `init` may return a cleanup, so that blocks clean up after themselves when they go away.
13. As an extension author, I want to create, read, write, rename and delete files in the workspace through the host, with paths relative to the workspace, so that I use the same file operations the app uses and the tree updates.
14. As an extension author, I want to read the workspace tree and the active note, and get and set the active note's markdown and save it, so that I can build tools that act on notes.
15. As an extension author, I want to subscribe to events (workspace opened, tree changed, note opened, note changed, note saved, note closed, extension loaded, extension unloaded) and have the subscription removed when my extension unloads, so that I never leak listeners.
16. As an extension author, I want to register my own cleanup for things the host can't see, such as timers or `window` listeners, so that unloading leaves nothing behind.
17. As an extension author, I want the app's `el()` element helper, so that I can build interface quickly with no library and no build step.
18. As an extension author, I want to use the app's own components (`lmp-icon`, `lmp-button`, `lmp-modal`, `lmp-menu`, `lmp-field` and the rest of the kit), so that what I build looks native without copying the app's styles.
19. As an extension author, I want mounting to be a function that receives a container and returns a cleanup, so that I can use plain DOM or any library I like inside it.
20. As an extension author, I want autocomplete for the whole host in the app's code editor, so that I can write extensions without looking up the API.

Overriding and removing built-in parts

21. As a user, I want to replace the built-in file tree with my own by registering a view with the same id, so that I can change how my workspace is browsed.
22. As a user, I want the built-in part to come back when my replacement is unloaded or turned off, so that experiments are safe.
23. As a user, I want to hide a built-in part from my extension, and have it reappear when my extension unloads, so that I can declutter the interface without permanent changes.
24. As a user, I want to turn off a built-in extension in the manager, so that I can remove parts of the interface I don't use.
25. As a user, I want the extensions manager itself to stay on, so that I can always undo what I turned off.
26. As a user, I want my on/off choices saved in the workspace's `.stackeditto/extensions.json`, so that they travel with my folder and its git history.

Real time

27. As an extension author, I want saving an extension in the app's editor to reload just that extension without a page reload, so that I see my change immediately.
28. As an extension author, I want saving a helper file that my extension imports to reload my extension, so that multi-file extensions reload too.
29. As an extension author, I want a "Recarregar extensões" command that reloads every extension and picks up files added, changed or removed outside the app (in VS Code or after a git pull), so that outside edits can be applied without reopening the workspace.
30. As a user, I want blocks of a reloading extension that are on screen to re-render with their current content, so that a reload never loses what I typed into a block.
31. As a user, I want the open note to keep its content, including unsaved edits, and its cursor when an editor extension changes, so that a reload doesn't disturb my writing (undo history may be lost).
32. As a user, I want to turn an extension on or off in the manager without reloading the page, so that I can try things quickly.

Errors and safety

33. As a user, I want an extension that throws while loading, mounting, running a command or handling an event to be unloaded on its own, with everything else still running, so that one bad extension doesn't break the app.
34. As a user, I want that extension's error message shown next to it in the manager, so that I know what broke.
35. As a user, I want a broken replacement for a built-in part to give way to the built-in, so that a bad override can't leave me without a file tree.
36. As a user, I want a block whose extension is missing, broken or unloaded to show an error container naming the tag and the reason, with the block's raw content available underneath, so that I can see what's wrong.
37. As a user, I want such a block saved back exactly as it was in the file, so that a missing or broken extension never erases my content.
38. As a user, I want the manager to remind me that extensions run with full access to the page and my folder, so that I install extensions knowingly.

The extensions manager

39. As a user, I want the extensions dialog to list built-in and user extensions with their name, description, status ("carregada" or "erro" with the message), an on/off toggle and a reload button, so that I can manage them in one place.
40. As a user, I want built-in extensions listed but not editable, so that I can see and turn off what the app is made of.
41. As a user, I want to keep editing `.stackeditto/` files in the dialog as before, so that writing extensions still happens in the app.

Extension format

42. As an extension author, I want an extension to be an ES module whose default export receives the host and may be async, so that I write normal modern JavaScript.
43. As an extension author, I want a `.js` file directly in `.stackeditto/` to be one extension, and a folder directly in `.stackeditto/` with an `index.js` to be one extension, so that I can split a large extension into files.
44. As an extension author, I want my extension's relative imports to load the matching files from `.stackeditto/`, and absolute URL imports to load as usual, so that I can organise code and use libraries from a CDN.
45. As an extension author, I want files that are not extension entries (helpers, `.json`, `.md`) never to run on their own, so that helper files don't execute twice or by accident.
46. As an extension author, I want to give my extension a display name and description through an optional `meta` export, so that it reads well in the manager.
47. As a user creating `.stackeditto/` for the first time, I want a starter extension in the new format, so that I have a working example to change.

Services

48. As an extension author, I want to provide a named service, for example the agent harness's tool registry, so that other extensions can build on mine.
49. As an extension author, I want to wait for a service by name without caring about load order, so that my extension works whatever order extensions load in.
50. As an extension author, I want my extension to be reloaded when a service it uses is reloaded, so that what I registered into that service comes back by itself.
51. As an extension author, I want a clear error ("precisa de `nome`, que nenhuma extensão fornece") when a service I wait for is never provided, or when extensions wait on each other in a cycle, so that I'm not left with a silent hang.

Mobile and parity

52. As a user on a narrow screen (560px and below), I want built-in extensions to keep working while user extensions stay off, as they are today, so that the app stays usable on mobile.
53. As a user, I want everything I could do before the rewrite to still work the same way, so that the rewrite costs me nothing.
54. As a user, I want the interface to look the same as after the redesign, so that the rewrite is invisible except for the new extension features.

The existing extensions

55. As the author, I want the agent harness to run as a multi-file ES-module extension that provides its tool registry as a service, so that it reloads cleanly and other extensions can add tools.
56. As the author, I want the infinite canvas to run as an ES-module extension that registers its block through the host, so that it works on the new interface.
57. As the author, I want the vault export script to export the new extension layout, so that my real vault gets the ported extensions.

### Implementation Decisions

**Architecture (ADR 0001).** No UI framework. Interface parts render into themselves (no shadow DOM). Styles are ordered with CSS cascade layers: the app's layer first, then the extensions' layer, so extension styles win without `!important`. TypeScript and Vite stay for the app. UI strings stay in Portuguese, code identifiers in English.

**Modules to build:**

- **Boot.** Replaces the Vue mount. It creates the stores, the extension runtime and the interface shell, defines the component kit, loads the built-in extensions, and loads the user extensions once a workspace opens.
- **Stores.** Plain objects that fire named events, replacing Pinia, the opened-files cache and the note-status state. There are three:
  - the workspace: root handle, tree, `.stackeditto` tree;
  - notes: open notes, active note, unsaved edits, save time and errors;
  - extensions: the list, each one's status and error, and which are turned off.
  The events are: `workspace-opened`, `tree-changed`, `note-opened`, `note-changed`, `note-saved`, `note-closed`, `extension-loaded`, `extension-unloaded`.
- **Extension runtime.** Discovers, loads, unloads, reloads, enables and disables extensions. It creates one host per extension, keeps a ledger of everything each extension registered so that unloading undoes it, contains errors, resolves services, and reads and writes `extensions.json`.
- **ESM loader.** Turns an extension's entry file plus its sibling files into a module. Relative import specifiers are rewritten, recursively, to blob URLs of the matching `.stackeditto` files. Absolute URLs are left alone. Each file is evaluated once per load, circular imports work, a reload creates fresh URLs so the new code always wins, and an unload revokes its URLs. It is proven first in a playground spike (see Further Notes).
- **Interface shell.** Lays out the fixed regions: `topbar`, `rail`, `note-header`, `editor-toolbar`, `status` (new), plus the editor area that shows the active file's file view, the modal layer and the Welcome screen. It keeps the redesign's look and the Welcome screen's `welcome` id.
- **Component kit.** A small set of `lmp-*` custom elements, defined once by the app and never redefined: icon (using the icon collections kept in the project), button, modal, menu, field, plus whatever parity needs. The `lmp-` prefix is reserved for the app.
- **`el()`.** The single DOM helper. It builds an element with classes, attributes, listeners, text and children. There is no templating, no reactivity and no keyed-list helper. Views redraw in full and keep their own view state.
- **Editor composition.** Assembles the ProseMirror schema, the markdown parse and serialize handlers, input rules, keymaps and plugins from the built-in editor registration plus every extension's. Any change to the set rebuilds the editor: the open note is serialized to markdown (unsaved edits included), the editor state is rebuilt, the note is parsed again, and the cursor is restored. Undo history is lost.
- **HTML blocks.** The block node keeps the block's raw markdown (tag, attributes, content) as parsed. Saving uses the extension's `toMarkdown` result only when it ran successfully, and otherwise writes the raw text byte for byte. Without a working extension, the node view draws an error container: the tag, the reason ("a extensão falhou — …" or "nenhuma extensão registra …") and the raw content collapsed underneath. This replaces the current placeholder-and-DOM-scrape save path, so the schema, both markdown converters, the save serializer and the node view all change together (see CLAUDE.md).
- **Host types.** One declaration file for the whole host, injected into Monaco as an extra library. It replaces the current one.
- **Starter extension.** Seeded into a new `.stackeditto/` in the new format.

**Host contract.** The surface below is the API contract.

| member | contract |
|---|---|
| `views.add(region, { id, mount })` | adds a view to a region. A taken `id` stacks on top, and unloading the top one restores the one below |
| `views.remove(id)` | hides a part while the calling extension stays loaded |
| `commands.add({ id, name, run, keys? })` | a named action with an optional shortcut |
| `menus.add(menuId, { command, when? })` | an entry in a context or topbar menu that runs a command |
| `modals.open(mount)` | opens a dialog in the app's frame |
| `styles.add(css)` | CSS in the extensions' cascade layer |
| `editor.add({ nodes, marks, fromMarkdown, toMarkdown, inputRules, keymap, plugins })` | an editor registration. Changes rebuild the editor (above) |
| `fileViews.add(fileExtension, mount)` | the file view for a file type |
| `blocks.add({ tag, init, toMarkdown, toHtml })` | an HTML block. `init(element, content)` may return a cleanup |
| `workspace` | the root handle, the tree, and create, read, write, rename and delete with workspace-relative paths. Changes fire `tree-changed` |
| `editor` | the active note's path, get and set its markdown, save it |
| `on(event, fn)` | subscribes to an event, and the subscription is removed on unload |
| `onUnload(fn)` | cleanup for things the host can't see |
| `dom.el` | the element helper |
| `provide(name, api)` / `use(name)` | services. `use` waits for the provider |

- Every registration that mounts interface takes `mount(container, ctx) => cleanup`. An extension may still define its own custom elements, but `customElements.define` can't be undone, so changing them needs a page reload. The docs say so.
- Editing built-in DOM directly works but is unsupported, and the docs say so: a part's next redraw may undo it.

**Built-in extensions.** Each has a stable id that user extensions can target:
- the topbar brand and its fields, the "Projeto" and "Arquivo" menus, the rail toggle;
- the open-notes list;
- the file tree, with its context menus. It keeps its open folders, selected path and scroll position across a full redraw;
- the note header, the formatting toolbar;
- the markdown file view, the code file view (Monaco, the fallback for every other type);
- the Welcome screen, the tour, the first-steps dialog;
- the new, rename, delete and discard-changes dialogs, the loading screen;
- the extensions manager.

Built-ins load before user extensions, so a user's registration with the same id stacks on top. Every built-in can be turned off except the extensions manager.

**Discovery and lifecycle.**
- An extension is a `.js` file directly in `.stackeditto/`, whose id is its file name, or a folder directly in `.stackeditto/` with an `index.js`, whose id is the folder name. Nothing else runs on its own. The `.js`/`.mjs` split, `getModule`, the comment-stripping function-body format and the global `stackedittoHost` are removed, with no backward compatibility.
- An extension module's default export receives its host and may be async. An optional `meta` export gives `{ name, description }`.
- Saving a file in the manager reloads the extension that owns it (the file itself if it's a top-level file, otherwise the folder it sits in). "Recarregar extensões" and "Recarregar Workspace" reload everything and discover extensions again. Folders are not watched.
- Unloading runs in reverse load order. Users of a service are unloaded before its provider.
- Reloading a block extension: each live block of its tags is captured with the old `toMarkdown` (or keeps its last raw text if that throws), then cleaned up, then initialised by the new code with the captured content.
- Errors thrown during activation, mounting, commands or event handlers are caught. The extension is unloaded and its status becomes "erro" with the message. Everything else keeps running.
- Services: a second provider of the same name stacks on top. When a provider unloads, its users are unloaded and queued until the provider is back. When every pending extension is waiting on a `use` that nothing will provide (a missing provider or a cycle), each one fails with "precisa de `nome`, que nenhuma extensão fornece".
- `extensions.json` holds `{ "disabled": [ids] }`. A missing file means everything is on. The manager writes it.
- Below 560px, user extensions don't load and built-ins do.
- Extensions are not sandboxed. The manager carries the same warning as PRODUCT.md.

**Dependencies.**
- The app's runtime dependencies on Vue, Pinia, VueUse and Iconify's Vue component go away.
- Vue tooling stays only as dev dependencies, for as long as playground pages still use it.
- No new runtime dependency is added.
- The type-check script keeps covering `src/`. The three baseline type errors all live in `.vue` files and disappear with them, so the baseline shrinks, which counts as fixing errors.

**Build order** (interactive, in this idea's worktree):
1. the ESM loader spike in the playground;
2. the runtime, the host, the registries and boot, with an empty shell;
3. the built-in extensions, one at a time, until idea 002's specs pass;
4. the new behaviour's browser specs;
5. removing Vue from `src/` and the dependencies;
6. porting the agent harness and the infinite canvas;
7. updating the docs (CLAUDE.md's architecture sections, `docs/untrusted-code/`, the README roadmap).

### Seams

1. **The browser**, through `useApp()` and its helpers. This is the only seam.
   - **Inputs:** a seeded vault, including extension sources in `.stackeditto/`, and a viewport.
   - **Outputs:** what is on screen (views in regions, the manager's statuses and errors, block error containers), what was written to disk (notes, `extensions.json`), and uncaught page errors.
   - **What it catches:** registrations, stacking and restoring, hiding, unloading, error containment, services and missing providers, hot reload through the manager, enable/disable and its persistence, multi-file extensions with relative imports (which exercises the loader for real), editor rebuilds, block preservation, and mobile mode.

   A second seam, which boots the host in Vitest with extension modules passed in directly, is allowed later only if the browser suite becomes too slow. The loader can't use it anyway: Node's loader doesn't accept blob URLs.

### Testing Decisions

- A good test seeds a workspace, acts as a user or an extension would, and checks what is visible and what is on disk. It never inspects the runtime's ledger, the stores or the DOM's structure.
- **Idea 002's spec files must pass unchanged.** Only its shared extension-fixtures module may be rewritten into the new extension format.
- **New browser specs**, named with this idea's number, one file per group:
  - views and regions;
  - overriding, hiding and turning off built-ins;
  - error containment and the block error container (including byte-for-byte saving of a block with no extension);
  - hot reload and the manager (including blocks re-rendering with their current content, and the editor rebuild keeping unsaved edits);
  - services (including a missing provider and a cycle);
  - multi-file extensions;
  - `extensions.json` persistence;
  - mobile mode.
- **The ESM loader spike** has its own `node --test` + Playwright tests in the playground, covering sibling imports, nested imports, circular imports, one evaluation per load, reloading after an edit, and an absolute URL import served locally. Its multi-file cases carry over as browser specs here.
- **The agent harness's 78 tests and the infinite canvas's tests pass after porting.** They change only where the loading format changes, and the Log says which.
- The filesystem conformance suite and unit tests stay untouched.
- Prior art: the smoke spec and `useApp()` harness, idea 002's specs, and the agent harness's Playwright tests (extensions loaded into a real ProseMirror view, OPFS vault).

### Out of Scope

- A command palette, split panes, new built-in features, and any visual change. They come later, as extensions on the new host. The command palette is the first candidate.
- Sandboxing extensions.
- Watching the folder for outside changes.
- Phase 2 of the agent harness (the `<agent-chat>` block).
- Fixing other entries in `docs/code-review.md`. The one fixed here is §1.9, block content loss.
- Saving non-markdown files from the main editor (parity: the app doesn't do this today).
- The interface language and support for browsers without the File System Access API.

### Further Notes

- **Decisions:** `docs/adr/0001-plain-dom-interface-built-from-extensions.md`. **Terms:** `GLOSSARY.md` (Interface, Region, View, File view, Extension, Built-in extension, Host, Registration, Service, HTML block).
- **Order:**
  1. merge `design/redesign`;
  2. finish idea 002;
  3. build this one, with the user, in its own worktree.
  Its status is `human` so the unattended loop leaves it alone.
- **The ESM loader spike** lives in a new playground experiment. `playground/` is gitignored, so it isn't on this idea's branch. Its proven code moves into `src/`.
- **The agent harness and the infinite canvas** live in the gitignored playground too. Back them up before porting (the harness keeps backups next to its own files), and record the port in the Log, because it isn't visible on the branch.
- **Idea 001** (`configs.js`) is absorbed: a configuration file is just an extension that adds styles and editor registrations. Its status is the user's call.

## Log

- 2026-12-02: spec written from the `/grill-with-docs` session (45 decisions, ADR 0001). Status `human`: the rewrite is built interactively, not by `npm run ideas`.