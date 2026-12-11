// Built-ins around the open note: the note header (path, last change, the "Salvo" stamp that is also the save
// button), the formatting toolbar, and the two file views — markdown (ProseMirror) and code (Monaco, the
// fallback for every other file type).
import { el } from "../dom";
import type { Builtin } from "../extensions/runtime";
import { commands } from "../extensions/registry";
import { editorStateChanged, activeEditor, mountEditor, runCommand } from "../editor/editor";
import { TOOLBAR_ACTIONS } from "../editor/commands";
import { formatStamp } from "../format";
import { notes, notesChanged } from "../stores/notes";
import { workspace } from "../stores/workspace";
import { createCodeEditor } from "../ui/code-editor";
import { COMMANDS } from "./workspace";

const isMarkdown = (path: string | null) => !!path && path.toLowerCase().endsWith(".md");

export const noteHeaderBuiltin: Builtin = {
  id: "note-header",
  name: "Cabeçalho da nota",
  description: "O caminho, a última mudança e o carimbo \"Salvo\", que é também o botão de salvar.",
  activate(host) {
    host.views.add("note-header", {
      id: "note-header",
      mount(container) {
        const draw = () => {
          const path = notes.active;
          container.replaceChildren();
          if (!path) return;
          const savedAt = notes.savedAt(path);
          const error = notes.error(path);
          const dirty = notes.isDirty(path);
          const stampable = isMarkdown(path);
          container.append(el("header", { class: "note-header" },
            el("div", { class: "field" }, el("span", { class: "label", text: "Arquivo" }), el("span", { class: "value path", attrs: { title: path }, text: path })),
            el("div", { class: "field" }, el("span", { class: "label", text: "Modificado" }), el("span", { class: "value", text: savedAt ? formatStamp(savedAt) : "—" })),
            stampable && el("div", { class: "stamp-cell" }, dirty
              ? el("button", {
                class: ["stamp-slot", !!error && "failed"],
                attrs: { type: "button", title: error ? `A gravação falhou: ${error}` : "Salvar a nota (carimbar)" },
                on: { click: () => void commands.run(COMMANDS.save) },
              }, el("span", { class: "label", text: error ? "Falha ao salvar" : "Não salvo" }), el("span", { class: "value", text: error ? "tentar de novo" : "carimbar" }))
              : el("div", { class: ["stamp", notes.isFreshSave(path) && "pressed"], attrs: { role: "status", "aria-label": "Nota salva" } },
                el("span", { class: "stamp-word", text: "Salvo" }),
                el("span", { class: "stamp-date", text: savedAt ? formatStamp(savedAt) : "" })))));
        };
        draw();
        return notesChanged.on("change", draw);
      },
    });
  },
};

export const toolbarBuiltin: Builtin = {
  id: "formatting-toolbar",
  name: "Barra de formatação",
  description: "Títulos e listas para a nota em markdown.",
  activate(host) {
    host.views.add("editor-toolbar", {
      id: "formatting-toolbar",
      mount(container) {
        const buttons = TOOLBAR_ACTIONS.map(action => el("button", {
          attrs: { type: "button", title: action.label, "aria-label": action.label },
          on: { mousedown: (event: Event) => event.preventDefault(), click: () => runCommand(action.command) },
        }, el("lmp-icon", { attrs: { name: action.icon, size: 24 } })));
        const toolbar = el("div", { attrs: { id: "container", role: "toolbar", "aria-label": "Formatação" } }, el("div", { attrs: { id: "group" } }, buttons));
        const sync = () => {
          const state = activeEditor()?.view.state;
          toolbar.hidden = !isMarkdown(notes.active) || !state;
          TOOLBAR_ACTIONS.forEach((action, i) => {
            const active = !!state && action.isActive(state);
            buttons[i].classList.toggle("active", active);
            buttons[i].setAttribute("aria-pressed", String(active));
            (buttons[i] as HTMLButtonElement).disabled = !state || !action.command(state);
          });
        };
        container.append(toolbar);
        sync();
        const offs = [editorStateChanged.on("change", sync), notesChanged.on("change", sync)];
        return () => offs.forEach(off => off());
      },
    });
  },
};

export const markdownViewBuiltin: Builtin = {
  id: "markdown-view",
  name: "Editor de markdown",
  description: "Abre as notas .md no editor de markdown.",
  activate(host) {
    host.fileViews.add("md", async (container, ctx) => {
      container.classList.add("note-body");
      return mountEditor(container, ctx.path!);
    });
  },
};

export const codeViewBuiltin: Builtin = {
  id: "code-view",
  name: "Editor de código",
  description: "Abre os outros tipos de arquivo no editor de código.",
  activate(host) {
    host.fileViews.add("*", async (container, ctx) => {
      container.classList.add("code-body");
      const path = ctx.path!;
      const value = await workspace.read(path);
      notes.setModifiedAt(path, await workspace.lastModified(path));
      if (!container.isConnected) return;
      const { dispose } = createCodeEditor(container, { value, path });
      return dispose;
    });
  },
};
