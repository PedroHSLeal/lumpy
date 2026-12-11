// Built-in: the file tree in the rail, with its context menus ("folder-context", "file-context": any extension
// can add entries). It keeps its open folders, selected path and scroll position across a full redraw.
import { el } from "../dom";
import type { Builtin } from "../extensions/runtime";
import { commands, menus, type MenuContext } from "../extensions/registry";
import { formatShortDate } from "../format";
import { notes, notesChanged } from "../stores/notes";
import { workspace, type TreeFolder } from "../stores/workspace";
import { appEvents } from "../events";
import { COMMANDS } from "./workspace";

const MENU_ICONS: Record<string, string> = {
  [COMMANDS.entryNewFile]: "material-symbols:note-add-outline",
  [COMMANDS.entryNewFolder]: "material-symbols:create-new-folder-outline",
  [COMMANDS.renameFolder]: "material-symbols:edit-outline",
  [COMMANDS.deleteFolder]: "material-symbols:delete-outline",
  [COMMANDS.renameFile]: "material-symbols:edit-outline",
  [COMMANDS.deleteFile]: "material-symbols:delete-outline",
};
const DANGER = new Set<string>([COMMANDS.deleteFolder, COMMANDS.deleteFile]);

/** A context menu at the pointer with the entries of `menuId`; closes on any click, scroll or Escape. */
export async function showContextMenu(menuId: string, ctx: MenuContext, position: { x: number, y: number }) {
  document.querySelector(".context-menu")?.remove();
  const items = await menus.items(menuId, ctx);
  if (!items.length) return;
  const menu = el("div", { class: "context-menu", attrs: { role: "menu" }, style: { top: `${position.y}px`, left: `${position.x}px` } },
    items.map(item => el("button", {
      class: [DANGER.has(item.command) && "delete"],
      attrs: { role: "menuitem", type: "button", disabled: item.disabled },
      on: { click: () => { close(); void commands.run(item.command, ctx); } },
    }, MENU_ICONS[item.command] && el("lmp-icon", { attrs: { name: MENU_ICONS[item.command], size: 16 } }), " ", item.label)));
  const close = () => {
    menu.remove();
    for (const type of ["pointerdown", "contextmenu", "scroll"]) document.removeEventListener(type, outside, true);
    document.removeEventListener("keydown", escape, true);
  };
  const outside = (event: Event) => { if (!menu.contains(event.target as Node)) close(); };
  const escape = (event: KeyboardEvent) => { if (event.key == "Escape") close(); };
  document.body.append(menu);
  setTimeout(() => {
    for (const type of ["pointerdown", "contextmenu", "scroll"]) document.addEventListener(type, outside, true);
    document.addEventListener("keydown", escape, true);
  });
}

export const fileTreeBuiltin: Builtin = {
  id: "file-tree",
  name: "Árvore de arquivos",
  description: "A árvore do workspace na lateral, com os menus de contexto.",
  activate(host) {
    host.views.add("rail", {
      id: "file-tree",
      mount(container) {
        container.classList.add("tree-section");
        const open = new Set<string>();
        let selected: string | null = null;
        let scroller: HTMLElement | null = null;

        const rows = (folder: TreeFolder): HTMLElement[] => [
          ...folder.folders.flatMap(sub => {
            const isOpen = open.has(sub.path);
            const row = el("div", {
              class: "tree-row folder-row",
              attrs: { "aria-expanded": String(isOpen), title: sub.name },
              on: {
                click: () => { isOpen ? open.delete(sub.path) : open.add(sub.path); selected = sub.path; draw(); },
                contextmenu: (event: MouseEvent) => {
                  event.preventDefault();
                  void showContextMenu("folder-context", { path: sub.path, kind: "folder" }, { x: event.clientX, y: event.clientY });
                },
              },
            },
              el("lmp-icon", { class: "icon", attrs: { name: isOpen ? "material-symbols:folder-open-outline" : "material-symbols:folder-outline", size: 16 } }),
              el("span", { class: "name", text: sub.name }),
              el("span", { class: "value meta", text: String(sub.folders.length + sub.files.length).padStart(2, "0") }));
            return isOpen ? [row, el("div", { class: "tree-list nested" }, rows(sub))] : [row];
          }),
          ...folder.files.map(file => {
            const active = file.path == notes.active;
            const dirty = notes.isDirty(file.path);
            return el("div", {
              class: ["tree-row", "file-row", active && "active", active && dirty && "unsaved"],
              attrs: { "aria-current": active ? "true" : null, title: file.name },
              on: {
                click: () => { selected = file.path; void commands.run(COMMANDS.openNote, file.path); },
                contextmenu: (event: MouseEvent) => {
                  event.preventDefault();
                  void showContextMenu("file-context", { path: file.path, kind: "file" }, { x: event.clientX, y: event.clientY });
                },
              },
            },
              el("lmp-icon", { class: "icon", attrs: { name: "material-symbols:description-outline", size: 16 } }),
              el("span", { class: "name", text: file.name }),
              el("span", { class: "value meta", text: active && dirty ? "não salvo" : formatShortDate(file.lastModified) }));
          }),
        ];

        const draw = () => {
          const tree = workspace.tree;
          const scroll = scroller?.scrollTop ?? 0;
          container.replaceChildren();
          if (!tree) return;
          // folders that no longer exist are forgotten
          for (const path of [...open]) if (!workspace.find(path)) open.delete(path);
          scroller = el("div", { class: "tree tree-list fancy-scroll" }, rows(tree));
          container.append(
            el("h2", { class: "section-head label" },
              el("span", { text: `Workspace · ${tree.name}` }),
              el("span", { class: "value", text: String(tree.folders.length + tree.files.length).padStart(2, "0") })),
            scroller);
          scroller.scrollTop = scroll;
          void selected;
        };

        draw();
        const offs = [
          appEvents.on("tree-changed", draw),
          appEvents.on("workspace-opened", () => { open.clear(); draw(); }),
          notesChanged.on("change", draw),
        ];
        return () => offs.forEach(off => off());
      },
    });
  },
};
