// Built-in (required, can't be turned off): the extensions manager. Lists built-in and user extensions with
// their status, an on/off switch and a reload button; lets you decide on new ones; edits `.lumpy/` files in the
// code editor, where saving reloads the extension that owns the file (no page reload).
import starterExtension from "@/templates/starter-extension.js?raw";
import { el } from "../dom";
import { runtime, sandboxByDefault, type Builtin } from "../extensions/runtime";
import { commands, services, views, viewsChanged } from "../extensions/registry";
import { appEvents } from "../events";
import { extensionsStore, extensionsChanged, type ExtensionRecord } from "../stores/extensions";
import { isMobile } from "../stores/ui";
import { workspace, EXTENSION_FOLDER, type TreeFolder } from "../stores/workspace";
import { createCodeEditor } from "../ui/code-editor";
import { createDialogs, type Dialogs } from "./dialogs";

export const STARTER = { id: "minha-extensao", file: `${EXTENSION_FOLDER}/minha-extensao.js`, source: starterExtension };

const NORMAL_MODE_NOTE = "Extensões no modo normal rodam com acesso total à página e à sua pasta. Use só as que você confia.";

function statusText(record: ExtensionRecord) {
  if (record.status == "erro" || record.status == "precisa do modo normal" || record.status == "aguardando serviço") {
    return record.error ? `${record.status}: ${record.error}` : record.status;
  }
  return record.status;
}

export const managerBuiltin: Builtin = {
  id: "extensions-manager",
  name: "Gerenciador de extensões",
  description: "Liga, desliga, recarrega e edita as extensões.",
  required: true,
  activate(host) {
    // the `dialogs` service when someone provides it; the manager's own copy when the built-in is turned off
    // (the manager never depends on another extension to stay usable)
    const dialogs = async () => services.isProvided("dialogs") ? await host.use("dialogs") as Dialogs : createDialogs(host);

    /** Create `.lumpy/` with the starter extension when the workspace has none. */
    async function ensureFolder() {
      if (workspace.config) return;
      await workspace.write(STARTER.file, STARTER.source);
      await runtime.decide(STARTER.id, { enabled: true, mode: "inherit" });
      await runtime.reloadAll();
    }

    function open() {
      host.modals.open((container, ctx) => {
        container.classList.add("extension-dialog");
        let selected: string | null = null;
        let changed: string | null = null;
        let editor: ReturnType<typeof createCodeEditor> | null = null;
        const openFolders = new Set<string>();
        let builtinsOpen = false;

        const save = el("button", { class: "primary", text: "Salvar", on: { click: () => void saveFile() } });
        save.hidden = true;
        const list = el("section", { class: "extension-list", attrs: { "aria-label": "Extensões instaladas" } });
        const tree = el("div", { class: "extension-tree tree-list fancy-scroll" });
        const editorHost = el("div", { class: "extension-editor" });

        async function saveFile() {
          if (!selected || changed == null) return;
          await workspace.write(selected, changed);
          changed = null;
          save.hidden = true;
          await runtime.reloadOwnerOf(selected);
          drawTree();
        }

        function pick(path: string) {
          editor?.dispose();
          editor = null;
          selected = path;
          changed = null;
          save.hidden = true;
          editorHost.replaceChildren();
          void workspace.read(path).then(value => {
            if (selected != path) return;
            const box = el("div", { class: "code-body" });
            editorHost.append(box);
            editor = createCodeEditor(box, {
              value, path, fontFamily: "'JetBrains Mono', ui-monospace, monospace",
              onChange: (text) => { changed = text; save.hidden = false; },
              onSave: () => void saveFile(),
            });
          });
          drawTree();
        }

        function drawTree() {
          const rows = (folder: TreeFolder): HTMLElement[] => [
            ...folder.folders.flatMap(sub => {
              const isOpen = openFolders.has(sub.path);
              const row = el("div", {
                class: "tree-row folder-row", attrs: { "aria-expanded": String(isOpen) },
                on: { click: () => { isOpen ? openFolders.delete(sub.path) : openFolders.add(sub.path); drawTree(); } },
              },
                el("lmp-icon", { class: "icon", attrs: { name: isOpen ? "material-symbols:folder-open-outline" : "material-symbols:folder-outline", size: 16 } }),
                el("span", { class: "name", text: sub.name }));
              return isOpen ? [row, el("div", { class: "tree-list nested" }, rows(sub))] : [row];
            }),
            ...folder.files.map(file => el("div", {
              class: ["tree-row", "file-row", file.path == selected && "active"],
              attrs: { "aria-current": file.path == selected ? "true" : null },
              on: { click: () => pick(file.path) },
            },
              el("lmp-icon", { class: "icon", attrs: { name: "material-symbols:description-outline", size: 16 } }),
              el("span", { class: "name", text: file.name }))),
          ];
          tree.replaceChildren(...(workspace.config ? rows(workspace.config) : []));
        }

        function drawList() {
          const records = extensionsStore.all();
          const row = (record: ExtensionRecord) => {
            const builtin = runtime.builtins().find(b => b.id == record.id);
            const on = record.status != "desligada" && record.status != "nova";
            const actions: (HTMLElement | false)[] = [];
            if (!record.builtin && record.status != "nova") {
              const mode = el("select", {
                attrs: { "aria-label": `Modo de ${record.name}` },
                on: { change: (event: Event) => void runtime.setMode(record.id, (event.target as HTMLSelectElement).value as any) },
              }, [["inherit", "Seguir o workspace"], ["normal", "Normal"], ["sandbox", "Sandbox"]].map(([value, label]) =>
                el("option", { attrs: { value, selected: (record.mode ?? "inherit") == value }, text: label }))) as HTMLSelectElement;
              actions.push(mode);
            }
            if (record.status == "aguardando aprovação") {
              actions.push(el("button", { text: "Revisar permissões", on: { click: () => void runtime.reload(record.id, { interactive: true }) } }));
            }
            if (record.status == "precisa do modo normal") {
              actions.push(el("button", { text: "Ligar em modo normal", on: { click: () => void runtime.setEnabled(record.id, true, "normal") } }));
            }
            if (record.status == "nova") {
              actions.push(
                el("button", { text: "Ligar", on: { click: () => void runtime.setEnabled(record.id, true, "inherit") } }),
                el("button", { text: "Ligar em sandbox", on: { click: () => void runtime.setEnabled(record.id, true, "sandbox") } }),
                el("button", { class: "quiet", text: "Deixar desligada", on: { click: () => void runtime.setEnabled(record.id, false, "inherit") } }));
            } else {
              const toggle = el("input", {
                attrs: { type: "checkbox", role: "switch", "aria-label": `Ligar ${record.name}`, disabled: !!builtin?.required },
                on: { change: (event: Event) => void runtime.setEnabled(record.id, (event.target as HTMLInputElement).checked) },
              }) as HTMLInputElement;
              toggle.checked = on;
              actions.push(el("label", { class: "switch" }, toggle),
                el("button", { class: "quiet", attrs: { "aria-label": `Recarregar ${record.name}`, title: "Recarregar" },
                  on: { click: () => void runtime.reload(record.id) } }, el("lmp-icon", { attrs: { name: "material-symbols:refresh-rounded", size: 16 } })));
            }
            return el("div", { class: ["extension-row", `status-${record.status.replace(/ /g, "-")}`], attrs: { role: "group", "aria-label": record.name }, dataset: { extension: record.id } },
              el("div", { class: "extension-info" },
                el("span", { class: "extension-name", text: record.name }),
                record.description && el("span", { class: "extension-description", text: record.description }),
                el("span", { class: "value extension-status", text: statusText(record) + (record.sandboxed && record.status == "carregada" ? " · sandbox" : "") }),
                record.sandboxed && record.permissions?.length
                  ? el("span", { class: "extension-permissions", text: `Permissões: ${record.permissions.join(", ")}` })
                  : null),
              el("div", { class: "extension-actions" }, actions));
          };
          const users = records.filter(r => !r.builtin);
          const byDefault = el("input", {
            attrs: { type: "checkbox", role: "switch", "aria-label": "Rodar extensões em sandbox por padrão" },
            on: { change: (event: Event) => void runtime.setSandboxByDefault((event.target as HTMLInputElement).checked) },
          }) as HTMLInputElement;
          byDefault.checked = sandboxByDefault();
          list.replaceChildren(
            el("label", { class: "sandbox-default" }, byDefault, " Rodar extensões em sandbox por padrão"),
            el("h3", { class: "label", text: "Suas extensões" }),
            users.length ? el("div", {}, users.map(row)) : el("p", { class: "dialog-hint", text: "Nenhuma extensão em .lumpy/ ainda." }),
            el("p", { class: "dialog-hint normal-mode-note", text: NORMAL_MODE_NOTE }),
            el("details", { class: "builtin-list", attrs: { open: builtinsOpen }, on: { toggle: (event: Event) => { builtinsOpen = (event.target as HTMLDetailsElement).open; } } },
              el("summary", { class: "label", text: "Extensões do app" }),
              records.filter(r => r.builtin).map(row)));
        }

        container.append(
          el("div", { class: "dialog-head" },
            el("h2", { text: "Extensões" }),
            el("span", { class: "value folder", text: `${EXTENSION_FOLDER}/` }),
            el("div", { class: "head-actions" },
              el("button", { text: "Nova Pasta", on: { click: async () => { await createEntry("folder"); } } }),
              el("button", { text: "Novo Arquivo", on: { click: async () => { await createEntry("file"); } } }),
              save,
              el("button", { class: "quiet", on: { click: () => ctx.close?.() } },
                el("lmp-icon", { attrs: { name: "material-symbols:close-rounded", size: 16 } }), " Fechar"))),
          el("div", { class: "extension-body" },
            el("div", { class: "extension-side fancy-scroll" }, list, el("h3", { class: "label", text: "Arquivos" }), tree),
            editorHost));

        async function createEntry(kind: "file" | "folder") {
          if (!workspace.config) await ensureFolder();
          await (await dialogs()).newEntry({
            kind, folder: workspace.config!,
            apply: async (folder, name) => {
              const path = `${folder.path}/${name}`;
              if (kind == "file") await workspace.createFile(path);
              else await workspace.createFolder(path);
              await runtime.reloadOwnerOf(path);
              drawTree();
            },
          });
        }

        editorHost.append(el("p", { class: "empty value", text: "Escolha um arquivo à esquerda para editar." }));
        drawList();
        drawTree();
        const off = extensionsChanged.on("change", () => { drawList(); drawTree(); });
        return () => { off(); editor?.dispose(); };
      }, { label: "Extensões", class: "extension-dialog-frame" });
    }

    host.commands.add({
      id: "extensions.manage",
      name: "Extensões",
      run: async () => { await ensureFolder(); open(); },
    });
    host.commands.add({ id: "extensions.reload-all", name: "Recarregar extensões", run: () => runtime.reloadAll() });
    host.menus.add("projeto", { command: "extensions.manage", when: () => !!workspace.root && !isMobile() });
    host.menus.add("projeto", { command: "extensions.reload-all", when: () => !!workspace.root && !isMobile() });

    // the status bar tells about extensions nobody decided on yet; and when the topbar's menus are gone (the
    // topbar turned off, or its menus hidden or replaced), it is the way to the manager, which must stay reachable
    host.views.add("status", {
      id: "new-extensions",
      mount(container) {
        const draw = () => {
          const count = extensionsStore.all().filter(r => r.status == "nova").length;
          const menusShown = views.visible("topbar").some(v => v.id == "menus" && v.owner == "topbar");
          const label = count ? `${count} ${count == 1 ? "extensão nova" : "extensões novas"}`
            : !menusShown && workspace.root && !isMobile() ? "Extensões" : "";
          container.replaceChildren(label ? el("button", {
            class: "quiet status-item", on: { click: () => void commands.run("extensions.manage") },
          }, label) : "");
        };
        draw();
        const offs = [extensionsChanged.on("change", draw), viewsChanged.on("change", draw), appEvents.on("workspace-opened", draw)];
        return () => { for (const off of offs) off(); };
      },
    });
  },
};
