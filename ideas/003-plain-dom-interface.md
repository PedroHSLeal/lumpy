---
status: done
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
- 2026-12-11: build started, interactively. Worktree `.claude/worktrees/idea-003-plain-dom-interface`, branch `idea/003-plain-dom-interface`, based on `idea/002-characterization-browser-specs` (002 is in review, not merged yet; it merges cleanly under this branch).
- 2026-12-11, build step 1 (ESM loader spike) **done**:
  - **Where:** `playground/esm-loader/` (gitignored): `loader.ts`, page, and 10 `node --test` + Playwright tests, all green. Run them with `node --test playground/esm-loader/tests/`.
  - **How it works:** relative specifiers are rewritten to per-load bare names (`@lumpy-ext/<loadId>/<path>`). Each file becomes a blob URL, and an import map added at runtime maps the names to those blob URLs.
    - Names, not URLs, appear inside the code. That is what makes circular imports possible.
    - A new `loadId` per load makes the new code win on reload.
    - Unload revokes the blob URLs. The import map entries stay behind: they are tiny, and Chromium can't remove them.
    - Root-relative specifiers (`/x.js`) are made absolute against the page, because a blob URL can't be their base.
  - **Proven:** sibling, nested and `../` imports; `export … from`; circular imports; one evaluation per load; reload after an edit; absolute and root-relative URL imports served locally; revocation on unload; files outside the import graph never run; `.json` with `with { type: "json" }`; clear errors for a missing import and a path leaving `.lumpy/`. The specifier scanner ignores strings, comments, templates, regex literals and `{ from: … }`.
  - **Known limit:** `import(variable)` with a computed relative path isn't rewritten. Only literal specifiers are. To be documented for extension authors.
  - **Carried to the sandbox spike:** check that runtime import maps also work inside an opaque-origin `srcdoc` box.
- 2026-12-11, build step 2 (sandbox spike) **done**:
  - **Where:** `playground/sandbox/` (gitignored): `box.ts`, a kit stand-in, and 8 `node --test` + Playwright tests, all green. Run them with `node --test playground/sandbox/tests/`. `probe-two-boxes.mjs` is the process probe.
  - **The ESM loader became plain JS** (`playground/esm-loader/loader-core.js`, imported with `?raw`). Vite rewrites a dynamic `import(url)` to call a helper that only exists in the page, so `createLoader.toString()` broke inside a box. The page now evaluates the same text through a blob module, and the box gets it inline. Its 10 tests still pass.
  - **The self-navigation question is answered without `frame-src` on the app page.** Each box sits inside a same-origin `about:blank` *wrapper* frame that carries its own meta CSP `frame-src 'none'`. A frame's navigation is checked against its parent's CSP, so the box can't navigate itself away, and normal-mode extensions can still embed frames. A test proves that without the wrapper the box does reach the server, and with it nothing does. **Nothing for the user to decide.**
  - **Leaks:** 22 attempts from a box with nothing granted reached a local leak server zero times: fetch, sendBeacon, XHR, EventSource, WebSocket, img, CSS `url()`, `@import`, prefetch, script, module import, Worker, audio, form, `window.open`, `a[ping]`, `RTCPeerConnection` (removed by the bootstrap), a nested iframe, nested `about:blank` frames (each gets its own opaque origin, so the box can't reach in for a fresh `RTCPeerConnection` or `fetch`), meta refresh and self-navigation. The CSP lets granted hosts through, for `fetch` and module `import` alike.
  - **Opaque origin:** `origin == "null"`. No access to `parent` or `top`, OPFS, localStorage, IndexedDB, cookies or `showDirectoryPicker`.
  - **Fonts, tokens and kit:** fonts are handed over as bytes (`FontFace` from an ArrayBuffer is no fetch, so neither CSP nor CORS applies). Tokens are copied into the box's `:root`. Custom elements defined from source text work.
  - **Cost:** 50 boxes load in about 0.5 s, add one renderer process, and use about 33 MB more working set.
  - **Finding that changes the liveness design (step 6):**
    - The spike runs on **full Chromium** (Playwright `channel: "chromium"`). The default headless shell doesn't put sandboxed iframes in their own process, so a looping box froze and then crashed the app page. The app's sandbox browser specs must also run on full Chromium.
    - On full Chromium, **every box of the page shares one sandbox process**, separate from the app's. A loop in one box freezes all boxes, never the app.
    - Removing only the hung box leaves the process spinning. Removing every box lets new boxes start in a new process, and Chrome reaps the old one 10–17 s later.
    - **Decision:** when a box stops answering, the app tears down all boxes, marks the extension at fault "não respondeu", and rebuilds the others from their last pushed state. The culprit is found by restarting the sandboxed extensions one at a time, with a short probation each. This is the closest the browser allows to "killed, the rest keeps running"; the story's "the rest of the app still running" holds for the app itself.
- 2026-12-11, build steps 3–4 (runtime, shell, built-ins) **done**, commit `beec0c3`:
  - **Where:** `src/app/`.
    - `main.ts` boots.
    - `shell.ts` holds the regions.
    - `stores/` holds the workspace, notes, extensions and ui stores (module objects with events).
    - `extensions/` holds the runtime, registry, host, loader and host types.
    - `editor/` holds the editor composition and HTML blocks.
    - `kit.ts` defines `lmp-*`; `dom.ts` has `el()`.
    - `builtins/` holds every part of the interface as a built-in extension.
  - **Loader.** The spike's plain-JS core moved into `src/app/extensions/loader-core.js`. It's imported `?raw`, so the page and the boxes run the same text.
  - **Workspace event order.** `workspace-opened` fires only after user extensions load. Before that, the topbar briefly showed "00 carregadas".
  - **002's specs pass unchanged, except two assertions in `e2e/002-extensions.e2e.mjs`.** They listed `.lumpy/` exactly, and 003 puts its decisions file `.lumpy/extensions.json` there. Both now filter that one name out. **This deviates from 003's done-when** ("002's spec files stay unchanged"). See the Review.
- 2026-12-11, build step 5 (the new behaviour's browser specs) **done**, commit `5a120c6`:
  - 9 spec files `e2e/003-{views,overrides,errors,hot-reload,services,multi-file,persistence,mobile}.e2e.mjs`, plus the helpers in `e2e/extensions-lib.mjs`.
  - Bugs the specs found and fixed:
    - An extension still loading now counts as pending in the missing-provider check. Before, a slow provider made its users fail.
    - A block no longer keeps the `toMarkdown` of an extension that failed while activating (the `initFailed` guard).
    - The echo of a failed load no longer fails the extension a second time.
- 2026-12-11, build step 6 (the sandbox) **done**, commit `622a223`:
  - **Where:** `src/app/sandbox/`.
    - `box.ts`: the box, the wrapper frame and the CSP.
    - `box-main.ts`: the code that runs inside a box.
    - `messaging.ts`: the messaging layer.
    - `sandboxed.ts`: the bridge, permissions and liveness.
  - **Specs:** `e2e/003-sandbox-{modes,permissions,isolation,leaks,liveness,channels}.e2e.mjs`.
  - **Changes to the harness in `e2e/lib.mjs`:**
    - It runs on **full Chromium** (`channel: "chromium"`), for the reason found in step 2.
    - Its offline route lets `localhost`/`127.0.0.1` through, so the leak spec's local server is reachable or not by the app's rules alone.
    - `withDecisions` seeds `.lumpy/extensions.json` with every extension in the vault on `inherit`, so 002's specs and most of 003's skip first sight. A spec that wants first sight passes `decided: false` or its own `extensions.json`.
  - **Liveness** follows the step 2 decision:
    - A hang tears down all boxes, then restarts the sandboxed extensions one by one, each on 2.5 s of probation.
    - A box is destroyed as soon as it's removed. A destroy delayed until later kept new boxes in the frozen process.
- 2026-12-11, build step 7 (Vue out) **done**, commit `dfc026b`:
  - `App.vue`, `components/`, `store/`, the old `main.ts` and the old extension format are gone.
  - `vue` and `pinia` are now dev dependencies, for the playground; `@vueuse/core` is gone.
  - The type baseline is empty: its 3 errors were in `.vue` files.
  - Kept as legacy for the paused `playground/pm-perf` benchmark, with no Vue left in them:
    - `src/services/prosemirror/index.ts`;
    - `src/services/markdown/remark/`;
    - `src/services/untrusted-code-extensions/index.ts` and its `registry/html-blocks.ts`.
- 2026-12-11, build steps 8–9 (docs, playground port) **done**, commit `df67c9a`:
  - **Docs:**
    - CLAUDE.md's architecture now describes `src/app`.
    - `docs/guia/06-extensoes.md` and the README cover the new format and the sandbox.
    - ADR 0002 records the wrapper frame and the shared box process.
    - `docs/historia.md` has the 003 roadmap.
    - `docs/untrusted-code/README.md` is marked historical.
  - **Vitest** excludes `playground/**`. It had been picking up the playground's `node:test` suites.
  - **Playground port.** The playground is gitignored, so none of this is on the branch. It lives only in the worktree's `playground/`, and the main checkout's playground is untouched. Backups were made first, in the main checkout:
    - `playground/agent-harness/backups/2026-12-11-pre-idea-003/`
    - `playground/infinite-canvas/backups/2026-12-11-pre-idea-003/`
    - `playground/export-to-vault.pre-idea-003.mjs.bak`
  - **Agent harness:**
    - `build.mjs` now writes `extension/agent-harness/{index.js, harness.js}`. `harness.js` exports `createAgentHarness(ahInjectedHost)`.
    - The entry provides the `agent-harness` service and the command `agent-harness.toggle`.
    - `src/00-prelude.js` takes the injected host, and falls back to the global `lumpyHost` that the playground page still sets.
    - `tests/node-lib.mjs` imports the module.
    - In `tests/core.test.mjs`, the 2 tests on the old comment-stripping format were replaced by 2 tests on the new one: the build is an ES module exporting `createAgentHarness`, and the entry provides the service and the command.
    - `Playground.vue` loads the blob modules.
    - 78/78 tests pass.
  - **Infinite canvas:**
    - The new `build-module.mjs` writes `extension/infinite-canvas/{index.js, canvas.js, webgl.js}`.
    - `Playground-extension.vue` is ported.
    - No canvas test changed. 70/70 pass.
  - **`playground/export-to-vault.mjs`** is rewritten for the folder format:
    - it deletes the old flat files (`agent-harness.js`, `infinite-canvas.js`, `infinite-canvas-webgl.js`);
    - it merges both extensions into `.lumpy/extensions.json` as on, in normal mode;
    - without `--webgl`, it writes a stub `webgl.js`.
    - Only `--dry-run` was run against the real vault.
  - **Test runner:**
    - **Concurrency cap.** `test:e2e` and verify run the specs with `--test-concurrency=6`. Unbounded, the ~90 specs started too many Chromium instances at once, and timing-sensitive specs (liveness, header redraws) flaked.
    - **Cold-cache flake.** The first e2e run after a lockfile change can time out in its first specs: Vite re-optimises its dependencies on the first request. The next run passes. It isn't a test or app bug.
- 2026-12-11, review fix pass (after `/code-review`, standards and spec):
  - **Bugs fixed, each with a browser spec that fails on the old code:**
    - **The manager could be locked out.**
      - The manager used `dialogs`, so turning off the built-in `dialogs` unloaded the manager as a service user. Required built-ins are now never unloaded that way. The manager uses its own copy of the dialogs when no one provides the service.
      - Turning off the topbar left no way to open the manager. When the topbar's `menus` view isn't showing, the manager's status item becomes an **Extensões** button.
      - New spec: `e2e/003-manager.e2e.mjs`.
    - **A sandboxed extension could replace or hide the manager's views and commands.** `views.add`, `views.remove` and `commands.add` on an id the manager owns now fail the extension: "o gerenciador de extensões não pode ser trocado nem escondido no sandbox".
    - **The `.lumpy/` check was case-sensitive.** It now ignores case and trailing dots and spaces, and also covers a rename's new name.
    - **Icons were empty inside boxes.** `main.ts` never handed the icon sets to the box template.
    - **Sandboxed dialogs lost their scope.** A dialog's mount is now evaluated at the end of the extension's entry file, so the entry's top-level names and imports are in scope, plus `host`. The variables of the function that opened the dialog still aren't (they live in the main box). The host types and the guide say so.
    - **`modals.open` returned a plain handle in normal mode.** It now returns a promise of `{ close }` in both modes. The host types said it was synchronous.
    - **A stacked service could strand its users.** When the top provider unloaded and a lower one remained, the users waited forever. They now reload right away against the lower one. A provider lower in the stack no longer unloads anyone.
    - **Saving reloaded only extensions with status "erro".** It now reloads any extension that isn't off or new: "precisa do modo normal", "não respondeu" and "aguardando serviço" too.
  - **Cleanups:**
    - Registry undos tolerate an item already removed.
    - The fake `provided("")` event is now its own `waiting` event.
    - "não respondeu" is classified by error type, not by message.
    - `isMobile` is defined once (`stores/ui.ts`).
    - Dead code is gone from `box-main.ts`.
    - CLAUDE.md now says `dom.ts` isn't sent into boxes (the box has its own `el()`).
    - A comment in `main.ts` named the wrong file.
    - The specs' `eventually` now throws on timeout with the last value, instead of returning it falsy.
  - **New coverage:** an event handler that throws.
  - **Verify:** `npm run verify` passes: vitest, no type errors (the baseline is empty), and 102 browser specs (91 before this pass).

## Review

Branch `idea/003-plain-dom-interface` (worktree `.claude/worktrees/idea-003-plain-dom-interface`). It's based on `idea/002-characterization-browser-specs`, so merge 002 first.

1. `npm run dev` in the worktree. Open a vault, then go to **Projeto → Extensões**: turn built-ins off and on, edit and save a `.lumpy/` file, and switch an extension to **Sandbox**. `npm run test:e2e` runs the 102 specs; add `HEADED=1` to watch them.
2. **Decide:** 002's done-when says its spec files stay unchanged, but two assertions in `e2e/002-extensions.e2e.mjs` now ignore `.lumpy/extensions.json` (Log, steps 3–4). Either accept that, or pick another place for the decisions file. Moving it outside `.lumpy/` would mean changing the spec's Sandbox section.
3. **After merging:** the ported agent harness and infinite canvas exist only in the worktree's gitignored `playground/`.
   - Copy `playground/agent-harness/`, `playground/infinite-canvas/` and `playground/export-to-vault.mjs` from the worktree into the main checkout.
   - Run `node playground/export-to-vault.mjs --dry-run`, then run it without the flag. So far it has only been run with `--dry-run` against the real vault.
   - Then `npm run ideas -- --clean 003`.

Done when:
- **Idea 002's specs pass:** yes. **"With the spec files unchanged":** no, two assertions changed (step 2 above).
- **Everything around a note is a built-in extension a user extension can add to, override or turn off:** yes (`003-views`, `003-overrides`). The manager can't be turned off, as the spec requires (`003-manager`).
- **Saving an extension reloads it without a page reload:** yes (`003-hot-reload`).
- **The agent harness and the infinite canvas run as extensions in the new format:** yes in the worktree's playground (78/78 and 70/70 tests). They haven't yet been loaded into the app from the real vault (step 3).
- **`npm run verify` passes:** yes.
