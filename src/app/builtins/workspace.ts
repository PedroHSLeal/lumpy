// Built-in: the workspace's actions as commands, and their entries in the "Projeto" and "Arquivo" menus and in
// the tree's context menus. Opening notes, switching, saving and closing (with the discard-changes guard) live
// here too, so a user extension can call or override any of them by command id.
import type { Builtin } from "../extensions/runtime";
import { runtime } from "../extensions/runtime";
import { forgetNote, renameNote, saveActive } from "../editor/editor";
import { notes } from "../stores/notes";
import { ui, isMobile } from "../stores/ui";
import { workspace, type TreeFolder } from "../stores/workspace";
import type { Dialogs } from "./dialogs";
import { openTourWorkspace } from "./tour";

export const COMMANDS = {
  open: "workspace.open",
  reload: "workspace.reload",
  newFolder: "workspace.new-folder",
  newFile: "workspace.new-file",
  save: "note.save",
  openNote: "note.open",
  closeNote: "note.close",
  entryNewFile: "tree.new-file",
  entryNewFolder: "tree.new-folder",
  renameFolder: "tree.rename-folder",
  deleteFolder: "tree.delete-folder",
  renameFile: "tree.rename-file",
  deleteFile: "tree.delete-file",
} as const;

const join = (folder: string, name: string) => folder ? `${folder}/${name}` : name;

/** Open a workspace from a directory handle and load its extensions. */
export async function openWorkspace(root: FileSystemDirectoryHandle) {
  notes.reset();
  await workspace.open(root);
  // the workspace shows once its extensions loaded (so the topbar counts them right), but never waits long
  await Promise.race([runtime.loadWorkspace(), new Promise(r => setTimeout(r, 3000))]);
  ui.setRailOpen(true);
  workspace.announce();
}

export const workspaceBuiltin: Builtin = {
  id: "workspace",
  name: "Workspace",
  description: "Abrir, recarregar, criar, renomear e excluir; abrir, salvar e fechar notas.",
  activate(host) {
    const dialogs = () => host.use("dialogs") as Promise<Dialogs>;

    const openNote = (path: string) => {
      if (isMobile()) ui.setRailOpen(false);
      notes.activate(path);
    };

    const closeNote = async (path: string) => {
      if (notes.isDirty(path)) {
        if (notes.active != path) notes.activate(path);
        const choice = await (await dialogs()).discard({ path });
        if (choice == "cancel") return false;
        if (choice == "save" && !(await saveActive())) return false;
      }
      forgetNote(path);
      notes.close(path);
      return true;
    };

    const createIn = async (folder: TreeFolder, kind: "file" | "folder") => {
      await (await dialogs()).newEntry({
        kind, folder,
        apply: (target, name) => kind == "file" ? workspace.createFile(join(target.path, name)) : workspace.createFolder(join(target.path, name)),
      });
    };

    const rename = async (path: string, kind: "file" | "folder") => {
      const name = path.split("/").at(-1)!;
      const ui = await dialogs();
      await ui.rename({
        kind, name,
        apply: async (newName) => {
          const to = join(path.split("/").slice(0, -1).join("/"), newName);
          await (kind == "folder" ? ui.loading(workspace.rename(path, newName)) : workspace.rename(path, newName));
          // open notes under the old path follow the rename
          for (const open of [...notes.open]) {
            if (open == path || open.startsWith(`${path}/`)) {
              const moved = to + open.slice(path.length);
              renameNote(open, moved);
              notes.rename(open, moved);
            }
          }
        },
      });
    };

    const remove = async (path: string, kind: "file" | "folder") => {
      await (await dialogs()).confirmDelete({
        kind,
        apply: async () => {
          await workspace.delete(path);
          for (const open of [...notes.open]) {
            if (open == path || open.startsWith(`${path}/`)) { forgetNote(open); notes.close(open); }
          }
        },
      });
    };

    const folderAt = (path?: string) => (path ? workspace.find(path) : workspace.tree) as TreeFolder;

    const commands = [
      { id: COMMANDS.open, name: "Abrir Workspace", run: async (kind: "physical" | "tour" = "physical") => {
        const root = kind == "tour" ? await openTourWorkspace() : await (window as any).showDirectoryPicker({ mode: "readwrite" });
        await openWorkspace(root);
      } },
      { id: COMMANDS.reload, name: "Recarregar Workspace", run: () => runtime.reloadAll() },
      { id: COMMANDS.newFolder, name: "Nova Pasta", run: () => createIn(workspace.tree!, "folder") },
      { id: COMMANDS.newFile, name: "Novo Arquivo", run: () => createIn(workspace.tree!, "file") },
      { id: COMMANDS.save, name: "Salvar Arquivo", keys: "Mod-s", run: () => notes.active ? saveActive() : false },
      { id: COMMANDS.openNote, name: "Abrir nota", run: (path: string) => openNote(path) },
      { id: COMMANDS.closeNote, name: "Fechar nota", run: (path: string = notes.active!) => path ? closeNote(path) : false },
      { id: COMMANDS.entryNewFile, name: "Novo arquivo", run: (ctx: { path: string }) => createIn(folderAt(ctx?.path), "file") },
      { id: COMMANDS.entryNewFolder, name: "Nova pasta", run: (ctx: { path: string }) => createIn(folderAt(ctx?.path), "folder") },
      { id: COMMANDS.renameFolder, name: "Renomear pasta", run: (ctx: { path: string }) => rename(ctx.path, "folder") },
      { id: COMMANDS.deleteFolder, name: "Excluir pasta", run: (ctx: { path: string }) => remove(ctx.path, "folder") },
      { id: COMMANDS.renameFile, name: "Renomear arquivo", run: (ctx: { path: string }) => rename(ctx.path, "file") },
      { id: COMMANDS.deleteFile, name: "Excluir arquivo", run: (ctx: { path: string }) => remove(ctx.path, "file") },
    ];
    for (const command of commands) host.commands.add(command);

    const hasWorkspace = () => !!workspace.root;
    host.menus.add("projeto", { command: COMMANDS.open, when: () => !hasWorkspace() });
    host.menus.add("projeto", { command: COMMANDS.reload, when: hasWorkspace });
    host.menus.add("projeto", { command: COMMANDS.newFolder, when: hasWorkspace });
    host.menus.add("projeto", { command: COMMANDS.newFile, when: hasWorkspace });
    host.menus.add("arquivo", { command: COMMANDS.save, enabled: () => !!notes.active });
    host.menus.add("folder-context", { command: COMMANDS.entryNewFile });
    host.menus.add("folder-context", { command: COMMANDS.entryNewFolder });
    host.menus.add("folder-context", { command: COMMANDS.renameFolder });
    host.menus.add("folder-context", { command: COMMANDS.deleteFolder });
    host.menus.add("file-context", { command: COMMANDS.renameFile });
    host.menus.add("file-context", { command: COMMANDS.deleteFile });
  },
};
