// Built-in: the open-notes list ("Abertos") in the rail — vertical tabs, numbered, with the size or "não salvo".
// Keyboard: one Tab stop; ↑/↓/Home/End move, Enter/Space open, Delete closes. Middle click or × closes.
import { el } from "../dom";
import type { Builtin } from "../extensions/runtime";
import { commands } from "../extensions/registry";
import { formatSize } from "../format";
import { notes, notesChanged } from "../stores/notes";
import { workspace } from "../stores/workspace";
import { appEvents } from "../events";
import { COMMANDS } from "./workspace";

/** Repeated names get the shortest folder suffix that tells them apart ("index.md notas/"). */
function labels(files: readonly string[]) {
  const paths = files.map(file => file.split("/"));
  return paths.map((segments, index) => {
    const name = segments.at(-1)!;
    const clashes = paths.filter((other, j) => j != index && other.at(-1) == name);
    if (!clashes.length) return { name, folder: "" };
    for (let depth = 1; depth < segments.length; depth++) {
      const folder = segments.slice(-1 - depth, -1).join("/");
      if (clashes.every(other => other.slice(-1 - depth, -1).join("/") != folder)) return { name, folder: `${folder}/` };
    }
    return { name, folder: `${segments.slice(0, -1).join("/")}/` };
  });
}

export const openNotesBuiltin: Builtin = {
  id: "open-notes",
  name: "Notas abertas",
  description: "A lista \"Abertos\" na lateral.",
  activate(host) {
    host.views.add("rail", {
      id: "open-notes",
      mount(container) {
        let expanded = true;
        let focusIndex = 0;

        const draw = () => {
          const files = notes.open;
          const hadFocus = container.contains(document.activeElement);
          container.replaceChildren();
          if (!files.length) return;
          const active = notes.active;
          const index = files.indexOf(active ?? "");
          focusIndex = index >= 0 ? index : Math.min(focusIndex, files.length - 1);
          const names = labels(files);

          const close = (file: string) => void commands.run(COMMANDS.closeNote, file);
          const select = (file: string) => { if (file != notes.active) void commands.run(COMMANDS.openNote, file); };
          const focusRow = (i: number) => { focusIndex = i; (list.children[i] as HTMLElement | undefined)?.focus(); };

          const list = el("div", {
            class: "panel fancy-scroll",
            attrs: { id: "opened-files-list", role: "tablist", "aria-orientation": "vertical", "aria-label": "Arquivos abertos" },
          }, files.map((file, i) => {
            const dirty = notes.isDirty(file);
            const size = workspace.find(file);
            return el("div", {
              class: ["tab", file == active && "active", dirty && "unsaved"],
              attrs: { role: "tab", "aria-selected": String(file == active), tabindex: i == focusIndex ? 0 : -1, title: file },
              on: {
                click: () => select(file),
                auxclick: (event: MouseEvent) => { if (event.button == 1) { event.preventDefault(); close(file); } },
                focus: () => { focusIndex = i; },
                keydown: (event: KeyboardEvent) => {
                  const last = files.length - 1;
                  const keys: Record<string, () => void> = {
                    ArrowDown: () => focusRow(Math.min(i + 1, last)), ArrowUp: () => focusRow(Math.max(i - 1, 0)),
                    Home: () => focusRow(0), End: () => focusRow(last),
                    Enter: () => select(file), " ": () => select(file), Delete: () => close(file),
                  };
                  if (!keys[event.key]) return;
                  event.preventDefault();
                  keys[event.key]();
                },
              },
            },
              el("span", { class: "value number", text: String(i + 1).padStart(2, "0") }),
              el("span", { class: "name", text: names[i].name }),
              names[i].folder && el("span", { class: "folder", text: names[i].folder }),
              dirty ? el("span", { class: "value size", text: "não salvo" })
                : size?.kind == "file" ? el("span", { class: "value size", text: formatSize(size.size) }) : null,
              el("button", {
                class: "close", attrs: { type: "button", tabindex: -1, title: "Fechar aba", "aria-label": "Fechar aba" },
                on: { click: (event: Event) => { event.stopPropagation(); close(file); } },
              }, el("lmp-icon", { attrs: { name: "material-symbols:close-rounded", size: 14 } })),
            );
          }));
          list.hidden = !expanded;

          const header = el("button", {
            class: "header", attrs: { type: "button", "aria-expanded": String(expanded), "aria-controls": "opened-files-list" },
            on: { click: () => { expanded = !expanded; draw(); } },
          },
            el("lmp-icon", { class: ["arrow", !expanded && "collapsed"], attrs: { name: "material-symbols:arrow-drop-down-rounded", size: 18 } }),
            el("span", { class: "label", text: "Abertos" }),
            el("span", { class: "value count", text: String(files.length).padStart(2, "0") }));

          container.append(el("section", { attrs: { id: "opened-files" } }, header, list));
          // keep keyboard focus in the list across a redraw (e.g. after closing with Delete)
          if (hadFocus) (list.children[focusIndex] as HTMLElement | undefined)?.focus();
        };

        draw();
        const offNotes = notesChanged.on("change", draw);
        const offTree = appEvents.on("tree-changed", draw);
        return () => { offNotes(); offTree(); };
      },
    });
  },
};
