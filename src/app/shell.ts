// The interface shell (idea 003): the fixed regions — topbar, rail, note-header, editor-toolbar, status — plus
// the editor area (the active file's file view), the modal layer and the Welcome region. Everything inside the
// regions comes from extensions; the shell only lays them out and shows/hides them with the app's state.
import { el } from "./dom";
import { appEvents } from "./events";
import { bindModalLayer, bindRegion, fileViews, fileViewsChanged, mountGuarded, openChannel, type Region } from "./extensions/registry";
import { notes, notesChanged } from "./stores/notes";
import { ui, uiChanged } from "./stores/ui";
import { workspace } from "./stores/workspace";

export function createShell(root: HTMLElement) {
  const region = (name: Region, className: string, tag = "div") => {
    const element = el(tag, { class: ["region", className], dataset: { region: name } });
    bindRegion(name, element);
    return element;
  };

  const topbar = region("topbar", "app-topbar", "header");
  const rail = region("rail", "rail", "aside");
  const welcome = region("welcome", "welcome-area");
  const toolbar = region("editor-toolbar", "editor-toolbar-region");
  const header = region("note-header", "note-header-region");
  const fileHost = el("div", { class: "file-view-host" });
  const editor = el("div", { class: "editor-area fancy-scroll" }, el("div", { class: "editor-sheet" }, toolbar, header, fileHost));
  const empty = el("div", { class: "editor-area editor-empty" }, el("p", { text: "Nenhuma nota aberta. Escolha um arquivo no Workspace." }));
  const widgets = el("div", { attrs: { id: "widgets" } }, rail, welcome, editor, empty);
  const status = region("status", "status-bar", "footer");
  status.setAttribute("aria-label", "Barra de status");
  const modalLayer = el("div", { class: "modal-layer" });
  bindModalLayer(modalLayer);

  root.replaceChildren(el("div", { attrs: { id: "app-container" } }, topbar, widgets, status), modalLayer);

  // which parts show: the workspace appears when it is announced (after its extensions loaded)
  let announced = false;
  const layout = () => {
    const open = announced && !!workspace.root;
    const hasNote = !!notes.active;
    topbar.hidden = !open;
    welcome.hidden = open;
    rail.hidden = !open || !ui.railOpen;
    editor.hidden = !open || !hasNote;
    empty.hidden = !open || hasNote;
    status.hidden = !open;
    widgets.classList.toggle("rail-open", open && ui.railOpen);
  };

  // the active file's file view; remounted when the active file or the file views change
  let shown: { path: string, owner: string, mount: unknown, cleanup: () => void } | null = null;
  const showFile = () => {
    const path = notes.active;
    const view = path ? fileViews.resolve(path) : undefined;
    if (shown && shown.path == path && shown.owner == view?.owner && shown.mount == view?.mount) return;
    shown?.cleanup();
    shown = null;
    fileHost.replaceChildren();
    if (!path || !view) return;
    const container = el("div", { class: "file-view", dataset: { path } });
    fileHost.append(container);
    const cleanup = mountGuarded(view.owner, `file view ${path}`, view.mount, container, {
      channel: openChannel(view.owner, "file-view", path), extension: view.owner, path,
    });
    shown = { path, owner: view.owner, mount: view.mount, cleanup };
  };

  const update = () => { layout(); showFile(); };
  notesChanged.on("change", update);
  uiChanged.on("change", layout);
  fileViewsChanged.on("change", showFile);
  appEvents.on("workspace-opened", () => { announced = true; update(); });
  update();

  return { update, modalLayer };
}
