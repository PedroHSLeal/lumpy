// Built-in: the app's dialogs (new file/folder, rename, delete, discard changes, loading), provided as the
// service `dialogs`. A user extension can provide its own `dialogs` on top to replace them.
import { el } from "../dom";
import type { Builtin } from "../extensions/runtime";
import type { Host } from "../extensions/host";
import type { TreeFolder } from "../stores/workspace";

/** Names the file system accepts here (same rule as before the rewrite). */
const NAME = /^(?:[a-zA-Z0-9._\-~()[\]{};,!\s]+)$/;

export type Dialogs = {
  /**
   * Ask for a new file or folder name, with a destination picker. `apply` does the work; the dialog stays open
   * until it finishes. Resolves { folder, name } or null when cancelled.
   */
  newEntry(options: { kind: "file" | "folder", folder: TreeFolder, apply?: (folder: TreeFolder, name: string) => Promise<unknown> }): Promise<{ folder: TreeFolder, name: string } | null>,
  /** Ask for a new name; `apply` runs before the dialog closes. Resolves the name or null. */
  rename(options: { kind: "file" | "folder", name: string, apply?: (name: string) => Promise<unknown> }): Promise<string | null>,
  /** Ask to confirm; `apply` runs before the dialog closes. */
  confirmDelete(options: { kind: "file" | "folder", apply?: () => Promise<unknown> }): Promise<boolean>,
  /** The note has unsaved edits: "cancel", "discard" or "save". */
  discard(options: { path: string }): Promise<"cancel" | "discard" | "save">,
  /** Show the loading screen while `work` runs. */
  loading<T>(work: Promise<T>): Promise<T>,
};

function nameField(host: Host, label: string, initial: string, placeholder: string, onValid: (valid: boolean) => void) {
  const input = el("input", { attrs: { type: "text", name: "entry", id: "entry", placeholder } }) as HTMLInputElement;
  input.value = initial;
  const hint = el("p", { class: "dialog-hint error" }, "Nome inválido: use só letras sem acento, números, espaço e ",
    el("span", { class: "value", text: ". _ - ~ ( ) [ ] { } ; , !" }));
  const check = () => {
    const valid = NAME.test(input.value);
    hint.hidden = !input.value || valid;
    onValid(valid);
  };
  input.addEventListener("input", check);
  queueMicrotask(check);
  const field = el("div", { class: "dialog-field", attrs: { id: "entry-text" } }, el("label", { class: "label", attrs: { for: "entry" }, text: label }), input);
  return { field, hint, input };
}

/** The folder picker of the new-entry dialog: the workspace's folders (and, for files, its files). */
function folderPicker(root: TreeFolder, showFiles: boolean, onPick: (folder: TreeFolder) => void) {
  const open = new Set<string>();
  const list = el("div", { class: "picker tree-list fancy-scroll" });
  const draw = () => {
    const rows = (folder: TreeFolder): HTMLElement[] => [
      ...folder.folders.flatMap(sub => {
        const row = el("div", { class: "tree-row folder-row", attrs: { "aria-expanded": open.has(sub.path) },
          on: { click: () => { open.has(sub.path) ? open.delete(sub.path) : open.add(sub.path); onPick(sub); draw(); } } },
          el("lmp-icon", { class: "icon", attrs: { name: open.has(sub.path) ? "material-symbols:folder-open-outline" : "material-symbols:folder-outline", size: 16 } }),
          el("span", { class: "name", text: sub.name }));
        return open.has(sub.path) ? [row, el("div", { class: "tree-list nested" }, rows(sub))] : [row];
      }),
      ...(showFiles ? folder.files.map(file => el("div", { class: "tree-row file-row" },
        el("lmp-icon", { class: "icon", attrs: { name: "material-symbols:description-outline", size: 16 } }),
        el("span", { class: "name", text: file.name }))) : []),
    ];
    list.replaceChildren(...rows(root));
  };
  draw();
  return list;
}

/** Run the dialog's work with its buttons disabled, then close it. */
async function finish(container: HTMLElement, work: (() => Promise<unknown>) | undefined, close: () => void) {
  container.querySelectorAll("button, input").forEach(e => ((e as HTMLButtonElement).disabled = true));
  try { await work?.(); } finally { close(); }
}

function actions(...buttons: HTMLElement[]) {
  return el("div", { class: "dialog-actions", attrs: { id: "operations" } }, ...buttons);
}

export function createDialogs(host: Host): Dialogs {
  return {
    newEntry({ kind, folder, apply }) {
      return new Promise(resolve => {
        const isFile = kind == "file";
        let target = folder;
        host.modals.open((container, ctx) => {
          const destination = el("span", { class: "value", text: `${folder.name}/` });
          const save = el("button", { class: "primary", text: "Salvar", attrs: { disabled: true } }) as HTMLButtonElement;
          const { field, hint, input } = nameField(host, isFile ? "Novo Arquivo:" : "Nova Pasta:", "", isFile ? "example.txt" : "example-folder", valid => { save.disabled = !valid; });
          const done = (value: { folder: TreeFolder, name: string } | null) => {
            resolve(value);
            void finish(container, value && apply ? () => apply(value.folder, value.name) : undefined, () => ctx.close?.());
          };
          save.addEventListener("click", () => done({ folder: target, name: input.value }));
          input.addEventListener("keydown", (event: KeyboardEvent) => { if (event.key == "Enter" && !save.disabled) save.click(); });
          container.append(
            el("div", { class: "dialog-head" }, el("h2", { text: isFile ? "Novo Arquivo:" : "Nova Pasta:" })),
            el("div", { class: "dialog-body" },
              el("div", { class: "dialog-field" }, el("span", { class: "label", text: "Pasta de destino" }), destination),
              folderPicker(folder, isFile, picked => { target = picked; destination.textContent = `${picked.name}/`; }),
              field, hint),
            actions(el("button", { text: "Cancelar", on: { click: () => done(null) } }), save),
          );
          input.focus();
          return () => resolve(null);
        }, { label: isFile ? "Novo arquivo" : "Nova pasta" });
      });
    },

    rename({ kind, name, apply }) {
      return new Promise(resolve => {
        const isFile = kind == "file";
        host.modals.open((container, ctx) => {
          const save = el("button", { class: "primary", text: "Salvar" }) as HTMLButtonElement;
          const { field, hint, input } = nameField(host, isFile ? "Novo Arquivo:" : "Nova Pasta:", name, isFile ? "example.txt" : "example-folder", valid => { save.disabled = !valid; });
          const done = (value: string | null) => {
            resolve(value);
            void finish(container, value != null && value != name && apply ? () => apply(value) : undefined, () => ctx.close?.());
          };
          save.addEventListener("click", () => done(input.value));
          input.addEventListener("keydown", (event: KeyboardEvent) => { if (event.key == "Enter" && !save.disabled) save.click(); });
          container.append(
            el("div", { class: "dialog-head" }, el("h2", { text: isFile ? "Renomear Arquivo:" : "Renomear Pasta:" })),
            el("div", { class: "dialog-body" },
              el("div", { class: "dialog-field" }, el("span", { class: "label", text: "Nome atual" }), el("span", { class: "value", text: name })),
              field, hint),
            actions(el("button", { text: "Cancelar", on: { click: () => done(null) } }), save),
          );
          input.focus();
          return () => resolve(null);
        }, { label: isFile ? "Renomear arquivo" : "Renomear pasta" });
      });
    },

    confirmDelete({ kind, apply }) {
      return new Promise(resolve => {
        const isFile = kind == "file";
        host.modals.open((container, ctx) => {
          const done = (value: boolean) => {
            resolve(value);
            void finish(container, value ? apply : undefined, () => ctx.close?.());
          };
          container.append(
            el("div", { class: "dialog-head" }, el("h2", { text: isFile ? "Excluir Arquivo:" : "Excluir Pasta:" })),
            el("div", { class: "dialog-body confirm", attrs: { id: "entry-text" } },
              el("span", { class: "void-stamp", attrs: { "aria-hidden": "true" }, text: "Excluir" }),
              el("p", { text: `Tem certeza que gostaria de excluir ${isFile ? "esse arquivo" : "essa pasta e seus conteúdos"}?` })),
            actions(
              el("button", { text: "Cancelar", on: { click: () => done(false) } }),
              el("button", { class: "danger", text: "Excluir", on: { click: () => done(true) } })),
          );
          return () => resolve(false);
        }, { label: isFile ? "Excluir arquivo" : "Excluir pasta", role: "alertdialog" });
      });
    },

    discard({ path }) {
      return new Promise(resolve => {
        host.modals.open((container, ctx) => {
          const done = (value: "cancel" | "discard" | "save") => { resolve(value); ctx.close?.(); };
          container.append(
            el("div", { class: "dialog-head" }, el("h2", { text: "Fechar Nota:" })),
            el("div", { class: "dialog-body confirm" },
              el("span", { class: "void-stamp", attrs: { "aria-hidden": "true" }, text: "Descartar" }),
              el("p", {}, el("span", { class: "value", text: path.split("/").at(-1) ?? path }), " tem alterações que ainda não foram salvas. Salvar antes de fechar?")),
            actions(
              el("button", { text: "Cancelar", on: { click: () => done("cancel") } }),
              el("button", { class: "danger", text: "Descartar", on: { click: () => done("discard") } }),
              el("button", { class: "primary", text: "Salvar e fechar", on: { click: () => done("save") } })),
          );
          return () => resolve("cancel");
        }, { label: "Fechar nota não salva", role: "alertdialog" });
      });
    },

    async loading(work) {
      const handle = await host.modals.open((container) => {
        container.classList.add("loading");
        container.setAttribute("role", "status");
        container.setAttribute("aria-live", "polite");
        container.append(el("lmp-icon", { attrs: { name: "svg-spinners:90-ring", size: 40 } }), el("span", { class: "value", text: "Espere um momento..." }));
      }, { label: "Carregando" });
      try { return await work; } finally { handle.close(); }
    },
  };
}

export const dialogsBuiltin: Builtin = {
  id: "dialogs",
  name: "Diálogos",
  description: "Novo arquivo ou pasta, renomear, excluir, descartar alterações e a tela de espera.",
  activate(host) {
    host.provide("dialogs", createDialogs(host));
  },
};

