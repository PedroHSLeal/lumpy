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

Lumpy's promise is a hackable notebook: notes in a plain folder, bent to your needs with your own JavaScript. Today extensions can only do one thing, which is render HTML blocks inside notes. Everything else is Vue components wired together in one root component: the file tree, the open-notes list, the topbar, the menus, the dialogs, the editors. An extension can't add a button, a panel, a command, a menu entry, a style or a file view, and it can't replace or hide a part it dislikes. It can only reach into Vue's DOM and hope the next render doesn't undo the change. The agent harness had to rebuild the app's modal by hand to look native.

Extensions are also static. They run once when the workspace opens, so trying a change means reopening the workspace. One extension that throws can break the page. A block whose extension is missing or broken is saved back as an empty tag, which erases the block's content (code review §1.9). And an extension is the body of a function with comments stripped by a regex, not a real module, so it can't import its own helper files.

### Solution

The interface is rebuilt in plain DOM (ADR 0001). The app gives every extension its own **host**, and the app is itself made of **built-in extensions** that use the same kind of host: the file tree, the open-notes list, the topbar items, the dialogs and the markdown and code **file views**. Anything the app does, a user's extension can also do, override or remove. Every **registration** is undone when its extension unloads.

Extensions become ES modules that can import their own sibling files. Saving one in the app reloads it in place: its views, commands, styles and blocks are swapped live, and blocks already on screen are re-rendered with their current content. A new **extensions manager** lists built-in and user extensions with an on/off toggle, a status and a reload button. A failing extension is unloaded alone, and its error shows in the manager. A block whose extension is missing or broken shows an error container and keeps its original text on save. Extensions can share **services** with each other, and a service's users are reloaded when it changes.

Any user extension can also run in a **sandbox**, if the user chooses (ADR 0002). A sandboxed extension can't reach the workspace, the user's secrets, the interface or the network except through **permissions** the user approved, and it is killed if it stops responding. It draws in **boxes**, isolated areas the app places in regions, file views, dialogs and blocks, and it can theme the app only through **design tokens**. An extension the user has never decided on stays off until the user turns it on, in normal mode or in the sandbox.

Apart from that, the app behaves exactly as before. The rewrite adds nothing a user would notice except the extension model, the sandbox, the status bar and the manager.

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
26. As a user, I want my on/off choices saved in the workspace's `.lumpy/extensions.json`, so that they travel with my folder and its git history.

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
38. As a user, I want the manager to remind me that extensions in normal mode run with full access to the page and my folder, so that I install extensions knowingly and know when to use the sandbox.

The extensions manager

39. As a user, I want the extensions dialog to list built-in and user extensions with their name, description, status ("carregada" or "erro" with the message), an on/off toggle and a reload button, so that I can manage them in one place.
40. As a user, I want built-in extensions listed but not editable, so that I can see and turn off what the app is made of.
41. As a user, I want to keep editing `.lumpy/` files in the dialog as before, so that writing extensions still happens in the app.

Extension format

42. As an extension author, I want an extension to be an ES module whose default export receives the host and may be async, so that I write normal modern JavaScript.
43. As an extension author, I want a `.js` file directly in `.lumpy/` to be one extension, and a folder directly in `.lumpy/` with an `index.js` to be one extension, so that I can split a large extension into files.
44. As an extension author, I want my extension's relative imports to load the matching files from `.lumpy/`, and absolute URL imports to load as usual, so that I can organise code and use libraries from a CDN.
45. As an extension author, I want files that are not extension entries (helpers, `.json`, `.md`) never to run on their own, so that helper files don't execute twice or by accident.
46. As an extension author, I want to give my extension a display name and description through an optional `meta` export, so that it reads well in the manager.
47. As a user creating `.lumpy/` for the first time, I want a starter extension in the new format, so that I have a working example to change.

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
57. As the author, I want the vault export script to export the new extension layout, with an `extensions.json` that keeps the ported extensions on in normal mode, so that my real vault gets the ported extensions without a first-sight prompt.

The sandbox (ADR 0002)

58. As a user, I want to run any of my extensions in a sandbox, so that an extension I don't fully trust can't reach my folder, my keys, the interface or the network unless I allow it.
59. As a user, I want a workspace default ("Rodar extensões em sandbox por padrão") plus a mode per extension (*Seguir o workspace*, *Normal*, *Sandbox*), so that I can sandbox everything or only the extensions I doubt.
60. As a user, I want an extension I have never decided on, for example one that arrived with a `git pull` or a shared vault, to stay off and show up in a status-bar item ("1 extensão nova") with the choices *Ligar*, *Ligar em sandbox* and *Deixar desligada*, so that nothing runs before I choose.
61. As a user, I want editing an extension's files to keep my decision about it, so that I'm not asked again every time I change my own code.
62. As an extension author, I want to declare what my extension needs with `export const permissions`, so that users see exactly what it asks for before it runs.
63. As a user, I want an approval dialog listing a sandboxed extension's permissions in plain Portuguese ("Ler o workspace", "Acessar api.anthropic.com"), with *Permitir* and *Recusar*, where refusing leaves it off, so that I grant access knowingly.
64. As a user, I want a sandboxed extension whose declared permissions change to stop and ask again, so that an update can't quietly widen its access.
65. As a user, I want a sandboxed extension never to see `.lumpy/`, even with permission to read the workspace, so that it can't read other extensions' code, keys or conversations.
66. As an extension author, I want a private data folder for my extension that needs no permission, so that I can keep settings and keys in the sandbox.
67. As a user, I want a sandboxed extension to reach only the hosts I granted, and every known way around that (fetch, images, WebSocket, WebRTC, navigating itself away, nested frames) to fail, so that "no network" means what it says.
68. As a user, I want a sandboxed extension that stops responding for 10 seconds to be killed, marked "não respondeu" in the manager with a reload button, with its boxes showing the error container and the rest of the app still running, so that a runaway loop can't freeze my notes.
69. As an extension author, I want the same `mount(container, ctx)` code to work in a box, with the app's component kit, fonts and design tokens available inside, so that a sandboxed view looks native and needs no rewrite.
70. As an extension author, I want commands, menu entries, topbar buttons and status items to stay declarative in the sandbox, drawn by the app, so that small additions cost no box.
71. As an extension author, I want `ctx.channel` between each view, file view, dialog or block and my extension's main code, in both modes, so that one extension works the same sandboxed or not.
72. As an extension author, I want services to work across the sandbox boundary, with functions I pass in becoming async callbacks that are revoked when either side unloads, so that a sandboxed extension can still register a tool with the agent harness.
73. As an extension author, I want my block to push its markdown with `ctx.setMarkdown` whenever it changes, in both modes, so that a killed or broken block loses only what it never pushed.
74. As a user, I want to theme the app from an extension through design tokens, in both modes, with invalid values and `url()` refused, so that a theme can't call out or break the interface.
75. As a user, I want a sandboxed extension that uses a normal-only call to turn off with the status "precisa do modo normal" naming the call, and a *Ligar em modo normal* button, so that it never keeps full access without my say.
76. As a user, I want a sandboxed extension's dialogs to carry its name in a header drawn by the app, and never to cover or replace the manager or a permission dialog, so that it can't pose as the app.
77. As an extension author, I want a sandboxed extension to override and hide views like a normal one, so that the sandbox doesn't cost me the power to reshape the interface.

### Implementation Decisions

**Architecture (ADR 0001).** No UI framework. Interface parts render into themselves (no shadow DOM). Styles are ordered with CSS cascade layers: the app's layer first, then the extensions' layer, so extension styles win without `!important`. TypeScript and Vite stay for the app. UI strings stay in Portuguese, code identifiers in English.

**Modules to build:**

- **Boot.** Replaces the Vue mount. It creates the stores, the extension runtime and the interface shell, defines the component kit, loads the built-in extensions, and loads the user extensions once a workspace opens.
- **Stores.** Plain objects that fire named events, replacing Pinia, the opened-files cache and the note-status state. There are three:
  - the workspace: root handle, tree, `.lumpy` tree;
  - notes: open notes, active note, unsaved edits, save time and errors;
  - extensions: the list, each one's status and error, and which are turned off.
  The events are: `workspace-opened`, `tree-changed`, `note-opened`, `note-changed`, `note-saved`, `note-closed`, `extension-loaded`, `extension-unloaded`.
- **Extension runtime.** Discovers, loads, unloads, reloads, enables and disables extensions. It creates one host per extension, keeps a ledger of everything each extension registered so that unloading undoes it, contains errors, resolves services, and reads and writes `extensions.json`.
- **ESM loader.** Turns an extension's entry file plus its sibling files into a module. Relative import specifiers are rewritten, recursively, to blob URLs of the matching `.lumpy` files. Absolute URLs are left alone. Each file is evaluated once per load, circular imports work, a reload creates fresh URLs so the new code always wins, and an unload revokes its URLs. It is proven first in a playground spike (see Further Notes).
- **Interface shell.** Lays out the fixed regions: `topbar`, `rail`, `note-header`, `editor-toolbar`, `status` (new), plus the editor area that shows the active file's file view, the modal layer and the Welcome screen. It keeps the redesign's look and the Welcome screen's `welcome` id.
- **Component kit.** A small set of `lmp-*` custom elements, defined once by the app and never redefined: icon (using the icon collections kept in the project), button, modal, menu, field, plus whatever parity needs. The `lmp-` prefix is reserved for the app.
- **`el()`.** The single DOM helper. It builds an element with classes, attributes, listeners, text and children. There is no templating, no reactivity and no keyed-list helper. Views redraw in full and keep their own view state.
- **Editor composition.** Assembles the ProseMirror schema, the markdown parse and serialize handlers, input rules, keymaps and plugins from the built-in editor registration plus every extension's. Any change to the set rebuilds the editor: the open note is serialized to markdown (unsaved edits included), the editor state is rebuilt, the note is parsed again, and the cursor is restored. Undo history is lost.
- **HTML blocks.** The block node keeps the block's raw markdown (tag, attributes, content) as parsed. Saving uses the extension's `toMarkdown` result only when it ran successfully, and otherwise writes the raw text byte for byte. Without a working extension, the node view draws an error container: the tag, the reason ("a extensão falhou — …" or "nenhuma extensão registra …") and the raw content collapsed underneath. This replaces the current placeholder-and-DOM-scrape save path, so the schema, both markdown converters, the save serializer and the node view all change together (see CLAUDE.md).
- **Host types.** One declaration file for the whole host, injected into Monaco as an extra library. It replaces the current one.
- **Starter extension.** Seeded into a new `.lumpy/` in the new format.

**Host contract.** The surface below is the API contract. Every member except `styles.add` and `editor.add` is the **core**, and behaves the same in both modes: anything that returns a value returns a promise, sandboxed or not (ADR 0002).

| member | contract | in a sandbox |
|---|---|---|
| `views.add(region, { id, mount })` | adds a view to a region. A taken `id` stacks on top, and unloading the top one restores the one below | the view is a box |
| `views.remove(id)` | hides a part while the calling extension stays loaded | same, except the extensions manager |
| `commands.add({ id, name, run, keys? })` | a named action with an optional shortcut | `run` runs in the extension's main box |
| `menus.add(menuId, { command, when? })` | an entry in a context or topbar menu that runs a command | `when` answers asynchronously; no answer in time hides the entry |
| `modals.open(mount)` | opens a dialog in the app's frame | the dialog is a box under a header the app draws with the extension's name |
| `styles.add(css)` | CSS in the extensions' cascade layer | **normal mode only** |
| `tokens.set({ name: value })` | sets design tokens (see Sandbox). Values are checked by type and `url()` is refused. Unloading restores the previous value | same |
| `editor.add({ nodes, marks, fromMarkdown, toMarkdown, inputRules, keymap, plugins })` | an editor registration. Changes rebuild the editor (above) | **normal mode only** |
| `fileViews.add(fileExtension, mount)` | the file view for a file type | the file view is a box |
| `blocks.add({ tag, init, toMarkdown, toHtml })` | an HTML block. `init(element, content, ctx)` may return a cleanup. `ctx.setMarkdown(md)` pushes the block's current markdown, which saving uses; `toMarkdown` is a final flush when it answers | each block is a box |
| `workspace` | the root handle, the tree, and create, read, write, rename and delete with workspace-relative paths. Changes fire `tree-changed` | needs `workspace: "read"` or `"write"`. Paths only, never the handle. `.lumpy/` is never visible |
| `editor` | the active note's path, get and set its markdown, save it | the path is free. Getting the markdown needs `note: "read"`; setting and saving need `note: "write"` |
| `data` | read, write, list and delete files in the extension's private folder `.lumpy/data/<id>/` | same, no permission needed |
| `channels.on(fn)` | receives the `channel` of each view, file view, dialog or block the extension mounts, with what it belongs to | same |
| `on(event, fn)` | subscribes to an event, and the subscription is removed on unload | payloads carry paths, never note content |
| `onUnload(fn)` | cleanup for things the host can't see | same |
| `dom.el` | the element helper | builds inside the box |
| `provide(name, api)` / `use(name)` | services. `use` waits for the provider | calls across the boundary are async; functions passed in become callbacks, revoked when either side unloads or is killed |

- Every registration that mounts interface takes `mount(container, ctx) => cleanup`. `ctx.channel` (`send`, `on`) connects it to its extension's main code in both modes. Normal mode also shares memory between them, so code that relies on that works only unsandboxed, and the docs say so. An extension may still define its own custom elements, but `customElements.define` can't be undone, so changing them needs a page reload. The docs say so.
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
- An extension is a `.js` file directly in `.lumpy/`, whose id is its file name, or a folder directly in `.lumpy/` with an `index.js`, whose id is the folder name. The id `data` is reserved: `.lumpy/data/` holds extensions' private folders and never runs. Nothing else runs on its own. The `.js`/`.mjs` split, `getModule`, the comment-stripping function-body format and the global `lumpyHost` are removed, with no backward compatibility.
- An extension module's default export receives its host and may be async. An optional `meta` export gives `{ name, description }`.
- Saving a file in the manager reloads the extension that owns it (the file itself if it's a top-level file, otherwise the folder it sits in). "Recarregar extensões" and "Recarregar Workspace" reload everything and discover extensions again. Folders are not watched.
- Unloading runs in reverse load order. Users of a service are unloaded before its provider.
- Reloading a block extension: each live block of its tags is captured with the old `toMarkdown` (or keeps its last raw text if that throws), then cleaned up, then initialised by the new code with the captured content.
- Errors thrown during activation, mounting, commands or event handlers are caught. The extension is unloaded and its status becomes "erro" with the message. Everything else keeps running.
- Services: a second provider of the same name stacks on top. When a provider unloads, its users are unloaded and queued until the provider is back. When every pending extension is waiting on a `use` that nothing will provide (a missing provider or a cycle), each one fails with "precisa de `nome`, que nenhuma extensão fornece".
- `extensions.json` holds each user extension's state, mode and granted permissions, plus the workspace's sandbox default (see Sandbox). The manager writes it.
- Below 560px, user extensions don't load and built-ins do.
- User extensions run in normal mode, with full page privileges, unless the user sandboxes them. The manager says so next to every normal-mode extension, as PRODUCT.md does.

**Sandbox (ADR 0002).**
- **Modes.** Each user extension's mode is `inherit` (follow the workspace), `normal` or `sandbox`. The workspace default is `normal` or `sandbox` and starts as `normal`. Built-ins always run in the page.
- **First sight.** A user extension with no entry in `extensions.json` is new: it isn't loaded, a built-in status item shows "N extensões novas", and the manager offers *Ligar* (`inherit`), *Ligar em sandbox* (`sandbox`) and *Deixar desligada*. Changing its files never asks again. The starter extension the app creates is recorded as `inherit`.
- **`extensions.json`** is `{ "sandboxByDefault": false, "extensions": { "<id>": { "enabled": true, "mode": "inherit", "granted": { … } } } }`. A missing file means no decisions yet, so every user extension is new. It replaces the `{ "disabled": [ids] }` shape.
- **Boxes.** A sandboxed extension gets one hidden main box for its module and one box per view, file view, dialog and block. A box is an iframe with `sandbox="allow-scripts"` and no `allow-same-origin`, so its origin is opaque. It is built from a `srcdoc` template that carries:
  - a CSP: `default-src 'none'`, scripts from `blob:` and the granted hosts, network, images, media and fonts only from the granted hosts (fonts also from the app), and `frame-src 'none'`;
  - a bootstrap that removes the WebRTC constructors before any extension code runs;
  - the component kit, the app's fonts and the current design tokens;
  - the box side of the messaging layer.
- **Loader in the box.** Blob URLs load only in the origin that created them, so the app sends the extension's source files and the ESM loader runs inside each box.
- **Self-navigation.** Stopping a box from navigating itself to another site needs `frame-src` on the app page, which would also stop normal-mode extensions from embedding frames from other sites. **Open:** the sandbox spike looks for another way. If there isn't one, ask the user before shipping it.
- **Messaging.** In-house, about 200 lines on `MessageChannel`, with no dependency: requests and replies, callbacks with ids that are revoked per extension, pending calls rejected when a box is killed or unloads, and timeouts. A box's origin is `"null"`, so its port is accepted at handshake by `event.source`.
- **Permissions.** Declared with `export const permissions = { workspace, note, network }`. The app loads the module in a box with nothing granted to read the list, and calls the default export only after the user approves. A list that differs from what was granted sets the status to "aguardando aprovação". The catalogue for v1: `workspace: "read" | "write"` (write includes create, rename and delete, never `.lumpy/`), `note: "read" | "write"` (the active note) and `network: [exact hosts]`. The private data folder, commands, menus, events, design tokens and boxes need no permission. Normal mode ignores the export.
- **Normal-only calls.** In a sandbox, `styles.add` and `editor.add` throw a typed error. The runtime turns the extension off with "precisa do modo normal" naming the call, and the manager offers *Ligar em modo normal*, which sets an explicit `normal`. The runtime remembers this until the extension's files change.
- **Liveness.** The app pings each sandboxed extension every second. After 10 s without an answer it removes all of the extension's boxes, marks it "não respondeu" with a reload button, and its blocks show the error container over their last pushed markdown.
- **Reload.** Reloading a sandboxed extension destroys and rebuilds its boxes. Its blocks start again from their last pushed markdown, or from a `toMarkdown` flush when the old box still answers.
- **Overrides and dialogs.** A sandboxed extension may override and hide views like a normal one, but never the extensions manager or a permission dialog.
- **Design tokens** are the custom properties on `:root` in the app's stylesheet (`--paper`, `--field`, `--annex`, `--ink`, `--rule`, `--label`, `--stamp`, `--stamp-wash`, `--red`, `--red-wash`, `--scrim`, the four `--font-*`, `--topbar-height`, `--rail-width`), each typed as a color, a font list or a length.
- **The manager** gains the workspace-default switch, a mode selector per user extension, the statuses "nova", "aguardando aprovação", "não respondeu" and "precisa do modo normal", the granted permissions in Portuguese for sandboxed extensions, and the approval dialog.

**Dependencies.**
- The app's runtime dependencies on Vue, Pinia, VueUse and Iconify's Vue component go away.
- Vue tooling stays only as dev dependencies, for as long as playground pages still use it.
- No new runtime dependency is added.
- The type-check script keeps covering `src/`. The three baseline type errors all live in `.vue` files and disappear with them, so the baseline shrinks, which counts as fixing errors.

**Build order** (interactive, in this idea's worktree):
1. the ESM loader spike in the playground;
2. the sandbox spike in the playground (see Testing Decisions);
3. the runtime, the host, the registries and boot, with an empty shell. The host core is async from the start;
4. the built-in extensions, one at a time, until idea 002's specs pass;
5. the new behaviour's browser specs;
6. the sandbox: boxes, messaging, permissions, liveness, the manager's additions, and their browser specs;
7. removing Vue from `src/` and the dependencies;
8. porting the agent harness and the infinite canvas;
9. updating the docs (CLAUDE.md's architecture sections, `docs/untrusted-code/`, the README roadmap).

### Seams

1. **The browser**, through `useApp()` and its helpers. This is the only seam.
   - **Inputs:** a seeded vault, including extension sources in `.lumpy/`, and a viewport.
   - **Outputs:** what is on screen (views in regions, the manager's statuses, errors and approval dialogs, block error containers, what a box shows), what was written to disk (notes, `extensions.json`), whether a request reached a local test server, and uncaught page errors.
   - **What it catches:** registrations, stacking and restoring, hiding, unloading, error containment, services and missing providers, hot reload through the manager, enable/disable and its persistence, multi-file extensions with relative imports (which exercises the loader for real), editor rebuilds, block preservation, mobile mode, and everything the sandbox promises: first sight, modes, permissions, isolation, leaks, liveness, channels and services across the boundary.

   A second seam, which boots the host in Vitest with extension modules passed in directly, is allowed later only if the browser suite becomes too slow. The loader can't use it anyway: Node's loader doesn't accept blob URLs.

### Testing Decisions

- A good test seeds a workspace, acts as a user or an extension would, and checks what is visible and what is on disk. It never inspects the runtime's ledger, the stores or the DOM's structure.
- **Idea 002's spec files must pass unchanged.** Only its shared extension-fixtures module may be rewritten into the new extension format. It also seeds `extensions.json`, so the seeded extensions count as already decided (on, normal mode) and the first-sight prompt doesn't block them.
- **New browser specs**, named with this idea's number, one file per group:
  - views and regions;
  - overriding, hiding and turning off built-ins;
  - error containment and the block error container (including byte-for-byte saving of a block with no extension);
  - hot reload and the manager (including blocks re-rendering with their current content, and the editor rebuild keeping unsaved edits);
  - services (including a missing provider and a cycle);
  - multi-file extensions;
  - `extensions.json` persistence;
  - mobile mode;
  - the sandbox, one file per group: first sight and modes; permissions and approval; isolation (a sandboxed extension can't reach `.lumpy/`, the workspace handle, the app's DOM or another extension's data); leaks (fetch, image, WebSocket, WebRTC, self-navigation and nested frames each try to reach a local test server and must fail); liveness (a looping extension is killed and the rest keeps running); channels, services and callbacks across the boundary; block push and preservation; design tokens; normal-only calls.
- **The ESM loader spike** has its own `node --test` + Playwright tests in the playground, covering sibling imports, nested imports, circular imports, one evaluation per load, reloading after an edit, and an absolute URL import served locally. Its multi-file cases carry over as browser specs here.
- **The sandbox spike** has its own `node --test` + Playwright tests in the playground. It proves the opaque-origin box, the ESM loader running inside a box, the CSP allowlist, every leak attempt failing, the kill on hang, fonts and the component kit inside a box, whether self-navigation can be stopped without `frame-src` on the app page, and the process and memory cost of about 50 boxes in one note. Its cases carry over as browser specs here.
- **The agent harness's 78 tests and the infinite canvas's tests pass after porting.** They change only where the loading format changes, and the Log says which.
- The filesystem conformance suite and unit tests stay untouched.
- Prior art: the smoke spec and `useApp()` harness, idea 002's specs, and the agent harness's Playwright tests (extensions loaded into a real ProseMirror view, OPFS vault).

### Out of Scope

- A command palette, split panes, new built-in features, and any visual change. They come later, as extensions on the new host. The command palette is the first candidate.
- Sandboxing built-in extensions, and a sandbox engine other than iframes (QuickJS, SES; see ADR 0002).
- Camera, microphone, clipboard and folder-scoped workspace permissions.
- Sanitizing HTML-block attributes in notes (code review §1.17). That is note content, not extensions, and deserves its own idea.
- Watching the folder for outside changes.
- Phase 2 of the agent harness (the `<agent-chat>` block).
- Fixing other entries in `docs/code-review.md`. The one fixed here is §1.9, block content loss.
- Saving non-markdown files from the main editor (parity: the app doesn't do this today).
- The interface language and support for browsers without the File System Access API.

### Further Notes

- **Decisions:** `docs/adr/0001-plain-dom-interface-built-from-extensions.md` and `docs/adr/0002-opt-in-sandbox-for-user-extensions.md`. **Terms:** `GLOSSARY.md` (Interface, Region, View, File view, Extension, Built-in extension, Host, Registration, Service, HTML block, Sandboxed extension, Permission, Box, Design token).
- **Order:**
  1. merge `design/redesign`;
  2. finish idea 002;
  3. build this one, with the user, in its own worktree.
  Its status is `human` so the unattended loop leaves it alone.
- **The ESM loader spike and the sandbox spike** live in new playground experiments. `playground/` is gitignored, so it isn't on this idea's branch. Its proven code moves into `src/`.
- **The agent harness and the infinite canvas** live in the gitignored playground too. Back them up before porting (the harness keeps backups next to its own files), and record the port in the Log, because it isn't visible on the branch.
- **Idea 001** (`configs.js`) is absorbed: a configuration file is just an extension that sets design tokens (in either mode) and, in normal mode, adds styles and editor registrations. Its status is the user's call.

## Log

- 2026-12-02: spec written from the `/grill-with-docs` session (45 decisions, ADR 0001). Status `human`: the rewrite is built interactively, not by `npm run ideas`.
- 2026-12-04: sandbox added from a second `/grill-with-docs` session (Q1–Q23, ADR 0002): user extensions can opt into a sandbox, per extension or as the workspace default. New stories 58–77, the Sandbox section, the sandbox spike in the build order, the sandbox browser specs. Open: whether self-navigation can be blocked without `frame-src` on the app page (the spike answers it, the user decides).