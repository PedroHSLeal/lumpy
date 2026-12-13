# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

**Lumpy** (package name `stack-and-ditto`) — a browser-only, Obsidian-inspired markdown editor in plain DOM + TypeScript + Vite (no UI framework; idea 003, ADR 0001). There is no backend: the user picks a local folder with the File System Access API and the app reads/writes it directly. Deployed to GitHub Pages under base `/lumpy/`.

`README.md` (Portuguese) is the roadmap/changelog of intent — it lists what is done and planned per version (v0.1, v0.2, study backlog). UI strings and many comments are Portuguese; code identifiers are English. Keep that split when adding features.

## Commands

```bash
npm install                 # node_modules is not committed
npm run dev                 # app dev server (index.html → src/main.ts)
npm run playground          # isolated experiment server (vite --mode playground, root ./playground)
npm run type-check          # vue-tsc --build (all three tsconfig project references)
npm run build               # type-check + build in parallel
npm run build-only          # vite build, no type-check (what CI deploys)
npm run test:unit           # vitest (watch mode)
npm run new-playground foo  # scaffold playground/foo + link it from playground/index.html
```

Single test runs (no wrapper script, call vitest directly):

```bash
npx vitest run src/services/file-system/in-memory/index.spec.ts
npx vitest run -t "should return a custom directory structure"
```

There is no lint script; `prettier` is installed but unconfigured. `.editorconfig` mandates 2-space indent, **CRLF**, and no final newline.

## Architecture

### The interface is made of extensions (idea 003, ADR 0001/0002)

Everything lives in `src/app/`. `main.ts` (the entry `index.html` loads) puts vendor CSS in the `vendor` cascade layer, defines the component kit, builds the shell and loads the **built-in extensions** (`builtins/index.ts`, in load order). User extensions load when a workspace opens. The cascade-layer order `vendor, app, extensions` is declared first in `index.html`; `src/main.scss` and `src/app/styles/*.scss` are in `@layer app`, so extension CSS wins without `!important`.

- **Shell** (`shell.ts`): fixed regions `topbar`, `rail`, `note-header`, `editor-toolbar`, `status`, `welcome`, plus the editor area (the active file's file view) and the modal layer. It only lays them out; everything inside comes from extensions. The workspace appears when `workspace-opened` fires (after its extensions loaded, capped at 3 s).
- **Stores** (`stores/`): plain module objects. `workspace` (root handle, tree, `.lumpy` tree, and every file operation with workspace-relative paths; each change rebuilds the tree and fires `tree-changed`), `notes` (open notes, active, dirty, save times/errors, and the bridge the active file view registers), `extensions` (records and statuses), `ui` (rail open). App events are in `events.ts` (`workspace-opened`, `tree-changed`, `note-*`, `extension-*`).
- **Runtime** (`extensions/runtime.ts`): discovers, loads, unloads, reloads, enables and disables extensions; contains failures (`fail` marks the status first, then unloads); resolves services (users unload before their provider and come back with it; a `use()` nothing will answer, missing provider or cycle, fails with "precisa de `nome`, que nenhuma extensão fornece"); reads/writes `.lumpy/extensions.json` (`{ sandboxByDefault, extensions: { id: { enabled, mode, granted } } }`). No entry = "nova": not loaded until the user decides. Below 560px user extensions don't load.
- **Registry** (`extensions/registry.ts`): views (same id stacks, `remove` hides), commands (+ shortcuts), menus (`projeto`, `arquivo`, `file-context`, `folder-context`), modals, styles, design tokens (typed, `url()` refused), file views (`"*"` is the code view), HTML blocks, editor registrations, services, channels. **Every registration is recorded in a ledger under its owner and undone on unload.**
- **Host** (`extensions/host.ts`): what an extension's default export receives; a thin layer over the registry with the owner bound. Its types for extension authors are `extensions/host-types.d.ts`, injected into Monaco. Built-ins use the same host (and may also import app modules).
- **ESM loader** (`extensions/loader-core.js`, plain JS imported `?raw` so the same text runs in the page and inside a sandbox box): relative specifiers are rewritten to per-load bare names, files become blob URLs, a runtime import map maps names → URLs. Names (not URLs) are what make circular imports work; a new load id per reload makes new code win.
- **Built-ins** (`builtins/`): `dialogs` (provided as the `dialogs` service; dialogs take an `apply` and close after it finishes), `workspace` (commands for every file/note action, menu entries), `topbar`, `open-notes`, `file-tree` (+ context menus), `formatting-toolbar`, `note-header`, `markdown-view`, `code-view`, `welcome` (keeps the `#welcome` id), `first-steps`, `tour` (OPFS sample workspace + driver.js), `extensions-manager` (required).
- **Editor** (`editor/`): `editor.ts` composes the schema, markdown handlers, input rules, keymaps and plugins from the base plus every `editor.add`, and rebuilds open notes (via markdown, cursor kept, undo lost) when that set changes. It keeps **one `EditorState` per open note**, so switching notes keeps unsaved edits. `markdown.ts` holds the parse/serialize handler factories (same output as before). `blocks.ts` is the HTML block: the node keeps the raw block text; saving uses the extension's `toMarkdown` / pushed markdown only when it ran fine, else writes the raw text byte for byte; without a working extension the node view shows an error container. `commands.ts` are the toolbar commands (schema looked up at run time).
- **Sandbox** (`sandbox/`): `box.ts` builds a box (iframe `sandbox="allow-scripts"`, opaque origin, `srcdoc` with CSP from granted hosts, WebRTC removed, tokens/fonts/kit) inside a same-origin wrapper frame with `frame-src 'none'` (that is what stops self-navigation). `messaging.ts` is the in-house `MessageChannel` layer (functions cross as revocable callbacks). `box-main.ts` runs inside every box: the `main` box runs the default export with a proxy host; view/file-view/block boxes re-run the module with a *capturing* host to find their `mount` (no shared memory with `main`: use `ctx.channel`). `sandboxed.ts` is the app side: permissions probe + approval dialog, the bridge that applies box calls through an ordinary host (same ledger), and liveness (all boxes share one process, so a hang tears all down and restarts them one at a time on probation).
- **Kit** (`kit.ts`, `lmp-*` custom elements): `defineKit` is self-contained so it can be sent into boxes as source (`fn.toString()`). Avoid class `static` fields there (a build could hoist a helper out of the function). **`dom.ts`** (`el()`) is an ordinary module; the box has its own copy of `el()` inside `sandbox/box-main.ts`, so a change to one needs the same change in the other.

The old Vue-era services that remain (`services/prosemirror/index.ts`, `services/markdown/remark/`, `services/untrusted-code-extensions/` with only the old HTML-block registry) are **legacy, kept only for the paused benchmark** (`playground/pm-perf`, `scripts/pm-perf`). The app doesn't use them.

### Filesystem abstraction

`src/services/file-system/` (`useFileSystem("physical" | "inMemory")`, `useFileSystemManipulation()`) predates the rewrite; the app now works on the directory handles directly through `stores/workspace.ts`. These services remain for the conformance suite and the legacy benchmark. The tour uses a real OPFS folder, not the in-memory fake.

### Playground harness

`npm run playground` serves `./playground` as the Vite root with `base: "/"`; each subdirectory is a standalone mini-app with its own `index.html` + `main.ts` mounting into `#stackedit`, reachable at `localhost:5173/<dir>/`. `vite.config.ts` injects `__PLAYGROUNDS__` from `readdirSync("./playground")`, excluding names containing `.` or `_` (so `_utils_` stays out of the index). `playground/_utils_/transform-glob-into-structure.ts` converts an `import.meta.glob` result into the in-memory FS `Structure`, which is how playgrounds boot a fake workspace (see `infinite-canvas/Playground-old.vue`).

### Path aliases

Declared **twice** and must stay in sync — `vite.config.ts` `resolve.alias` and `tsconfig.app.json` `compilerOptions.paths`:

| alias | target |
| --- | --- |
| `@` | `./src` |
| `~` | `./node_modules` (used for deep imports, e.g. `~/memfs/lib/fsa` types, `~/prosemirror-view/style/...`) |
| `<md>` | `./md` (markdown fixtures: `huge-file.md`, `markdown-it-test-file.md`) |
| `<p>` | `./playground` |

### Tests

Vitest with `happy-dom`, config merged from `vite.config.ts` so aliases work. Specs are colocated as `*.spec.ts` (currently only under `services/file-system/`). The pattern for FSA-dependent code is to stub the global picker with the in-memory backend:

```ts
vi.stubGlobal("showDirectoryPicker", async () => await openDirectory(jsonStructure));
```

**Filesystem backends are judged by the conformance matrix in `src/services/file-system/conformance/`**, not by per-backend tests. `fsa-conformance.ts` holds 54 File System Access checks (reads and iteration, the `create` matrix and error types, name validation, positional writes, `removeEntry`, `isSameEntry`/`resolve`, plus the `useFileSystemManipulation` flows) and is parameterised by subject:

```ts
runFsaConformance({ name, createRoot, knownGaps });
```

`knownGaps` lists the check ids a backend is known to fail; those run under `test.fails`, so the suite stays green while a gap is open and **goes red when the gap is fixed** — that is the signal to delete the id, not to re-green the test. Add a backend by adding a subject file, never by loosening a check. `memfs-reference.spec.ts` is a known-good reference subject (`memfs/node-to-fsa`) kept so that a failing check can be told apart from a wrong check; nothing in `src/` imports it. The hand-rolled in-memory fake currently declares 39 gaps — `docs/in-memory-fs-diagnosis.md` explains each one.


**Browser specs** (`e2e/*.e2e.mjs`, node:test + Playwright, run by `npm run verify` 6 files at a time): `e2e/lib.mjs` starts a Vite server and **full Chromium** (`channel: "chromium"`; the headless shell doesn't isolate sandboxed iframes) per file, stubs the folder picker with an OPFS vault, answers every non-loopback request with an empty body (specs run offline; `localhost`/`127.0.0.1` stay real for the sandbox leak servers), and seeds `.lumpy/extensions.json` so seeded extensions count as decided (`open({ decided: false })` turns that off). Shared locators live in `lib.mjs` and `extensions-lib.mjs` (manager rows are `role=group` named by the extension; boxes are found with `boxes()`/`boxShowing()`). `002-*` characterize the interface (only `fixtures/extensions.mjs` is tied to the extension format); `003-*` cover the extension model and the sandbox. Specs use roles, names and visible text only, except the `.ProseMirror` surface and Monaco.

### Deploy

`.github/workflows/deploy-gh-pages.yml` builds and publishes to GitHub Pages on pushes to **`master`** (the default branch; the git remote is also named `master`, so push with `git push master master`), using `npm run build-only` — type errors do not block a deploy.

## Idea loop (how features get built)

The user writes ideas; Claude builds them with Matt Pocock's skills (plugin `mattpocock-skills`, user scope). Read `ideas/README.md` for the full lifecycle.

- `ideas/NNN-name.md`: one idea per file. The user owns the frontmatter `status`/`priority` and everything above `<!-- claude -->`. Claude writes Spec / Log / Review below it. `ideas/GOALS.md` holds the standing rules for every idea.
- Shape a draft with `/grill-with-docs`, write its spec with `/to-spec`, build with `/implement` (which uses `/tdd` and `/code-review`). `npm run ideas` runs `/implement` over the whole queue unattended, each idea in its own worktree on branch `idea/NNN-name`, never pushed or merged. **`ideas/LOOP.md` overrides those skills wherever they would wait for the user.**
- The old project skills `/idea` and `/build-idea` are disabled (moved to `.claude/disabled-skills/`). Move them back into `.claude/skills/` to re-enable.
- **`npm run verify` is the definition of done**: vitest, *no new* `src/` type errors against `scripts/verify/tsc-baseline.txt` (the 3 existing ones and all of `playground/` are tolerated), and browser specs `e2e/*.e2e.mjs` (node:test + Playwright, OPFS-backed fake vault, see `e2e/lib.mjs`).
- Worktree `node_modules` is a junction to the main one. Remove worktrees with `npm run ideas -- --clean NNN`, never `git worktree remove` directly.

## Agent skills

### Issue tracker

Issues are the markdown files in `ideas/` (state in frontmatter `status:`, spec inside the idea file, optional tickets in `ideas/NNN-slug.tickets/`). See `docs/agents/issue-tracker.md`.

### Triage labels

The five triage roles map to `status:` values (`draft`, `needs-input`, `idea`, `human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root, created lazily. See `docs/agents/domain.md`.

## Things to know before changing code

- **`docs/code-review.md` is an audit of known bugs and smells (dated 2026-08-25) with file:line references to the Vue app, which idea 003 replaced.** Entries about `App.vue`, the components and the old extension loader no longer apply; the filesystem ones may. Read the relevant entry before "fixing" surprising behavior or writing a regression test. Still open: the in-memory `get*Handle` inverted `create` semantics (§1.1) and the missing `history()` plugin (§1.10). Fixed by the rewrite: unsaved edits lost on switching notes, nested-folder delete, block content loss (§1.9), the Tour button.
- Branding is inconsistent by accident, not by design: package `stack-and-ditto`, Vite base and extension folder `lumpy`/`.lumpy`, DOM mount id `#stackedit`, attribute namespace `stack-and-ditto`. Match whatever the surrounding code uses rather than normalizing.
- Styling is almost entirely inline `style` attributes with a few CSS variables (`--primary`, `--secondary`, `--terciary`) from `src/main.scss`; `docs/pallete.md` holds the palette in every format.
- App code is plain modules: stores are module objects that fire events, views redraw in full with `el()` and keep their own view state, and every mount returns a cleanup. Keep new parts in that shape, and make a new interface part a built-in extension (`src/app/builtins/`), not shell code.
