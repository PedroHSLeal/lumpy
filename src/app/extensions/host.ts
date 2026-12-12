// The host: what an extension's default export receives (idea 003, "Host contract"). One host per extension;
// every registration made through it is recorded under the extension's id and undone when it unloads.
// Everything that returns a value returns a promise, so the same code works sandboxed (step 6) or not.
import { el } from "../dom";
import { appEvents, APP_EVENTS, type AppEventName } from "../events";
import { notes } from "../stores/notes";
import { workspace, EXTENSION_FOLDER, type TreeFolder } from "../stores/workspace";
import {
  blocks, channels, commands, editorRegistrations, fileViews, guard, menus, modals, record, services, styles,
  tokens, views, type BlockDefinition, type Command, type EditorRegistration, type MenuEntry, type ModalOptions,
  type Mount, type Region,
} from "./registry";

/** A plain, serializable view of the workspace tree (no handles). */
export type PlainTree = { name: string, path: string, kind: "folder", folders: PlainTree[], files: { name: string, path: string, kind: "file", size: number, lastModified: number }[] };

export function plainTree(folder: TreeFolder | null): PlainTree | null {
  if (!folder) return null;
  return {
    name: folder.name, path: folder.path, kind: "folder",
    folders: folder.folders.map(f => plainTree(f)!),
    files: folder.files.map(({ name, path, size, lastModified }) => ({ name, path, kind: "file", size, lastModified })),
  };
}

/** The ProseMirror and markdown building blocks handed to editor registrations; set by the editor module. */
export const editorLib: { value: Record<string, unknown> } = { value: {} };

export class NormalModeOnlyError extends Error {
  constructor(public call: string) { super(`${call} só funciona no modo normal`); }
}

function dataPath(owner: string, path: string) {
  const clean = path.split("/").filter(p => p && p != "." && p != "..").join("/");
  return `${EXTENSION_FOLDER}/data/${owner}${clean ? "/" + clean : ""}`;
}

export function createHost(owner: string, { sandboxed = false }: { sandboxed?: boolean } = {}) {
  const normalOnly = (call: string) => { if (sandboxed) throw new NormalModeOnlyError(call); };

  return {
    /** The extension's own id. */
    id: owner,

    views: {
      add: (region: Region, view: { id: string, mount: Mount }) => views.add(owner, region, view),
      remove: (id: string) => views.remove(owner, id),
    },

    commands: {
      add: (command: Command) => commands.add(owner, command),
      run: (id: string, ...args: unknown[]) => commands.run(id, ...args),
    },

    menus: {
      add: (menuId: string, entry: MenuEntry) => menus.add(owner, menuId, entry),
    },

    modals: {
      /** Resolves { close } (a promise in both modes: in a sandbox the dialog opens across the boundary). */
      open: async (mount: Mount, options?: ModalOptions) => {
        const handle = modals.open(owner, mount, options);
        record(owner, () => handle.close());
        return { close: () => handle.close() };
      },
    },

    styles: {
      add: (css: string) => { normalOnly("styles.add"); styles.add(owner, css); },
    },

    tokens: {
      set: (values: Record<string, string>) => tokens.set(owner, values),
      get: async () => tokens.current(),
    },

    fileViews: {
      add: (fileExtension: string, mount: Mount) => fileViews.add(owner, fileExtension, mount),
    },

    blocks: {
      add: (block: BlockDefinition) => blocks.add(owner, block),
    },

    workspace: {
      /** The root directory handle (normal mode only). */
      get handle() { normalOnly("workspace.handle"); return workspace.root; },
      get name() { return workspace.name; },
      tree: async () => plainTree(workspace.tree),
      read: (path: string) => workspace.read(path),
      write: (path: string, content: string) => workspace.write(path, content, { reload: true }),
      create: (path: string, content = "") => workspace.createFile(path, content),
      createFolder: (path: string) => workspace.createFolder(path),
      rename: (path: string, newName: string) => workspace.rename(path, newName),
      delete: (path: string) => workspace.delete(path),
      exists: (path: string) => workspace.exists(path),
    },

    editor: {
      getNotePath: async () => notes.active && notes.active.endsWith(".md") ? notes.active : null,
      getMarkdown: async () => notes.bridge ? notes.bridge.getMarkdown() : null,
      setMarkdown: async (markdown: string) => { await notes.bridge?.setMarkdown(markdown); },
      saveNote: async () => notes.bridge ? notes.bridge.save() : false,
      add: (registration: EditorRegistration | ((lib: Record<string, unknown>) => EditorRegistration)) => {
        normalOnly("editor.add");
        editorRegistrations.add(owner, typeof registration == "function" ? registration(editorLib.value) : registration);
      },
      /** ProseMirror, the markdown handlers' helpers and friends, for editor registrations (normal mode). */
      get lib() { normalOnly("editor.lib"); return editorLib.value; },
    },

    data: {
      read: (path: string) => workspace.read(dataPath(owner, path)),
      write: (path: string, content: string) => workspace.write(dataPath(owner, path), content),
      list: async (path = "") => {
        const node = workspace.find(dataPath(owner, path));
        await workspace.reload(false);
        const fresh = workspace.find(dataPath(owner, path)) ?? node;
        return fresh && fresh.kind == "folder" ? [...fresh.folders.map(f => f.name + "/"), ...fresh.files.map(f => f.name)] : [];
      },
      delete: (path: string) => workspace.delete(dataPath(owner, path)),
    },

    channels: {
      on: (listener: Parameters<typeof channels.on>[1]) => channels.on(owner, listener),
    },

    on(event: AppEventName, listener: (payload: any) => void) {
      if (!APP_EVENTS.includes(event)) throw new Error(`evento desconhecido: ${event}`);
      const off = appEvents.on(event, (payload) => guard(owner, `evento ${event}`, () => listener(payload)));
      record(owner, off);
    },

    onUnload(cleanup: () => void) { record(owner, cleanup); },

    dom: { el },

    provide: (name: string, api: unknown) => services.provide(owner, name, api),
    use: (name: string) => services.use(owner, name),
  };
}

export type Host = ReturnType<typeof createHost>;
