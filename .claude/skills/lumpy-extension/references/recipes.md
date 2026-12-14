# Recipes

One pattern per kind of extension. Each one is the smallest version that follows the conventions in SKILL.md; grow it from there. Check names against `src/app/extensions/host-types.d.ts` if anything here looks off: that file wins.

- [Status item](#status-item): something small in the status bar
- [Command, shortcut and menu entry](#command-shortcut-and-menu-entry)
- [HTML block inside a note](#html-block-inside-a-note)
- [File view for a file type](#file-view-for-a-file-type)
- [Dialog](#dialog)
- [Look: tokens and styles](#look-tokens-and-styles)
- [Editor: keymap, input rules, plugins](#editor-keymap-input-rules-plugins)
- [Replacing or hiding a built-in part](#replacing-or-hiding-a-built-in-part)
- [Services between extensions](#services-between-extensions)
- [Data that persists](#data-that-persists)
- [Sandbox: talking between boxes](#sandbox-talking-between-boxes)

## Status item

Regions: `topbar`, `rail`, `note-header`, `editor-toolbar`, `status`.

**Know what the events tell you.** `note-opened`, `note-closed` and `note-saved` fire once each. `note-changed` fires when a note *becomes* unsaved (its first unsaved edit), not on every keystroke. So events alone can't follow typing. For anything that must follow the text as it's typed (word count, reading time, outline), watch the editor with a ProseMirror plugin. That needs normal mode:

```js
export const meta = { name: "Contador de palavras", description: "Palavras da nota aberta, na barra de status." };

export default function (host) {
  let words = null;                 // null = no markdown note open
  const listeners = new Set();
  const set = (n) => { if (n !== words) { words = n; listeners.forEach(fn => fn()); } };
  const count = (doc) => doc.textBetween(0, doc.content.size, "\n", " ").split(/\s+/).filter(Boolean).length;

  let active = null, timer = null;
  host.onUnload(() => clearTimeout(timer));
  // one plugin view per open note editor: it is born when the note opens and destroyed when it closes or switches
  host.editor.add(({ state }) => ({
    plugins: [new state.Plugin({
      view(view) {
        active = view; set(count(view.state.doc));
        return {
          update(view, prev) {
            if (view.state.doc === prev.doc) return; // only the selection moved
            clearTimeout(timer);
            timer = setTimeout(() => { if (active === view) set(count(view.state.doc)); }, 150);
          },
          destroy() { if (active === view) { active = null; set(null); } }, // the next note's view may be born first
        };
      },
    })],
  }));

  host.views.add("status", {
    id: "contador-de-palavras.status",
    mount(container) {
      const draw = () => { container.textContent = words == null ? "" : `${words} ${words == 1 ? "palavra" : "palavras"}`; };
      draw();
      listeners.add(draw);
      return () => listeners.delete(draw);
    },
  });
}
```

**In sandbox** there is no `editor.add`. The closest is reading `host.editor.getMarkdown()` (needs `permissions = { note: "read" }`) on `note-opened`/`note-saved`/`note-closed`, plus a slow timer if it must follow typing (return `() => clearInterval(timer)` from `mount`). Say so to the user when you pick this.

## Command, shortcut and menu entry

Menus: `projeto`, `arquivo`, `file-context` (right-click a file; `ctx.path`), `folder-context`.

```js
export default function (host) {
  host.commands.add({
    id: "copiar-caminho.run",
    name: "Copiar caminho da nota",
    keys: "Mod-Shift-c",
    async run(ctx) {
      const path = ctx?.path ?? await host.editor.getNotePath();
      if (path) await navigator.clipboard.writeText(path);
    },
  });
  host.menus.add("arquivo", { command: "copiar-caminho.run" });
  host.menus.add("file-context", { command: "copiar-caminho.run", when: (ctx) => ctx.kind == "file" });
}
```

## HTML block inside a note

The note holds the raw block; `init` draws it; `toMarkdown` (or `ctx.setMarkdown`) gives back what saving writes. The tag needs a hyphen and must not start with `lmp-`.

```js
export const meta = { name: "Lista de tarefas com progresso", description: "Bloco <tarefas-progresso>: uma barra com o progresso das tarefas." };

export default function (host) {
  host.blocks.add({
    tag: "tarefas-progresso",
    init(element, content, ctx) {
      const lines = content.split("\n").filter(l => l.trim());
      const done = lines.filter(l => /^\s*\[x\]/i.test(l)).length;
      element.replaceChildren(
        host.dom.el("progress", { attrs: { max: lines.length, value: done } }),
        host.dom.el("span", { text: ` ${done}/${lines.length}` }));
      element.style.color = "var(--ink)";
      // nothing editable here, so saving writes `content` back unchanged; with editable state, call ctx.setMarkdown(newContent)
    },
    toMarkdown: () => null, // null/undefined = keep the original text
    // optional: how the block shows in the editor's "/" menu (name; the tag when missing) and what a new one starts with
    name: "Progresso das tarefas",
    template: "[ ] primeira tarefa",
  });
}
```

Test note for `--file` (tags on their own lines, no blank line inside):

```markdown
# Teste

<tarefas-progresso>
[x] um
[ ] dois
</tarefas-progresso>
```

## File view for a file type

Opens files with that extension in your view instead of the code editor. `ctx.path` is the file.

```js
export const permissions = { workspace: "read" };

export default function (host) {
  host.fileViews.add("csv", async (container, ctx) => {
    const text = await host.workspace.read(ctx.path);
    const rows = text.trim().split(/\r?\n/).map(l => l.split(","));
    const { el } = host.dom;
    container.replaceChildren(el("table", { style: "border-collapse: collapse; font-family: var(--font-code)" },
      ...rows.map((cells, i) => el("tr", {}, ...cells.map(c => el(i ? "td" : "th", { style: "border: 1px solid var(--rule); padding: 2px 8px", text: c }))))));
  });
}
```

## Dialog

`host.modals.open(mount, { label })` resolves `{ close }`. In sandbox the dialog's `mount` runs in its own box: it can use `host`, `ctx` and the entry file's top-level names and imports, but **not** local variables of the function that opened it (they aren't there). So reach for data through `host` (or `ctx.channel`) inside the mount, not through a closure.

```js
export default function (host) {
  host.commands.add({
    id: "sobre.open",
    name: "Sobre este vault",
    run: () => host.modals.open(async (container, ctx) => {
      const { el } = host.dom;
      container.append(
        el("p", { text: `Workspace: ${host.workspace.name}` }),
        el("lmp-button", { attrs: { variant: "primary" }, on: { click: () => ctx.close() } }, "Fechar"));
    }, { label: "Sobre" }),
  });
  host.menus.add("projeto", { command: "sobre.open" });
}
```

## Look: tokens and styles

Tokens work in both modes; `styles.add` is normal mode only (it lands in the `extensions` cascade layer, so it wins without `!important`). Tokens: `--ink --paper --annex --field --label --rule --stamp --stamp-wash --red --red-wash --scrim --font-body --font-code --font-label --font-value --rail-width --topbar-height`. Values are type-checked and `url()` is refused.

```js
export default function (host) {
  host.tokens.set({ "--paper": "#1d1f21", "--ink": "#e6e6e6", "--rule": "#3a3d41" });
  host.styles.add(`.ProseMirror h1 { letter-spacing: -0.02em; }`); // normal mode only
}
```

## Editor: keymap, input rules, plugins

Normal mode only. `editor.add` rebuilds open notes from markdown (cursor kept, undo history lost). Pass a function to receive `lib`; each field can also be a function of the schema. `lib` holds `model`, `state`, `view` (the ProseMirror modules), `InputRule`, `inputRules`, `keymap`, and the markdown handler helpers `toPmNode`, `toPmMark`, `fromPmNode`, `fromPmMark`. There is no `prosemirror-commands`, so write commands as plain `(state, dispatch) => boolean` functions.

```js
export default function (host) {
  host.editor.add((lib) => ({
    keymap: (schema) => ({
      // Mod-Alt-2: the current block becomes a level-2 heading
      "Mod-Alt-2": (state, dispatch) => {
        const { from, to } = state.selection;
        if (dispatch) dispatch(state.tr.setBlockType(from, to, schema.nodes.heading, { level: 2 }));
        return true;
      },
    }),
    // typing "-> " turns into an arrow
    inputRules: () => [new lib.InputRule(/->\s$/, (state, _match, start, end) => state.tr.insertText("→ ", start, end))],
  }));
}
```

`host.editor.lib` is the source of truth for what's available; log `Object.keys(host.editor.lib)` once if something here looks missing.

## Replacing or hiding a built-in part

Reusing a built-in view id stacks yours on top; unloading yours brings the built-in back. `views.remove(id)` hides a part while the extension is on. Built-in ids include `file-tree`, `open-notes`, `formatting-toolbar`. The extensions manager can't be replaced from a sandbox.

```js
export default function (host) {
  host.views.remove("formatting-toolbar");
}
```

## Services between extensions

One extension provides an API, others wait for it in any load order. If the provider reloads, its users reload too.

```js
// .lumpy/relogio.js
export default function (host) { host.provide("relogio", { agora: () => new Date().toLocaleTimeString("pt-BR") }); }

// .lumpy/usa-relogio.js
export default async function (host) {
  const relogio = await host.use("relogio");
  host.views.add("status", { id: "usa-relogio.status", mount(c) {
    const t = setInterval(async () => { c.textContent = await relogio.agora(); }, 1000);
    return () => clearInterval(t);
  } });
}
```

## Data that persists

`host.data` is the extension's private folder `.lumpy/data/<id>/`, with no permission needed. Store JSON as text.

```js
const load = async (host) => JSON.parse(await host.data.read("estado.json").catch(() => "{}"));
const save = (host, state) => host.data.write("estado.json", JSON.stringify(state, null, 2));
```

## Sandbox: talking between boxes

In sandbox, the main function and each mounted view live in different boxes. The view sends with `ctx.channel.send`, and the main code listens with `host.channels.on`.

```js
export default function (host) {
  host.channels.on((channel, info) => {
    if (info.id != "ping.view") return;
    channel.on(async (msg) => { if (msg == "nota?") channel.send(await host.editor.getNotePath()); });
  });
  host.views.add("status", { id: "ping.view", mount(container, ctx) {
    ctx.channel.on((path) => { container.textContent = path ?? "sem nota"; });
    ctx.channel.send("nota?");
  } });
}
```
