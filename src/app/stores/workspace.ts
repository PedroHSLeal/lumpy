// The workspace store: the root handle, the tree and the `.lumpy` tree, plus every file operation, with paths
// relative to the workspace ("notas/ideias.md"). Every change rebuilds the tree and fires `tree-changed`.
import { appEvents } from "../events";

export const EXTENSION_FOLDER = ".lumpy";
const EXCLUDED_DIRECTORIES = [".git", ".obsidian"];

export type TreeFile = { kind: "file", name: string, path: string, handle: FileSystemFileHandle, size: number, lastModified: number };
export type TreeFolder = { kind: "folder", name: string, path: string, handle: FileSystemDirectoryHandle, folders: TreeFolder[], files: TreeFile[] };
export type TreeEntry = TreeFile | TreeFolder;

const state = {
  root: null as FileSystemDirectoryHandle | null,
  tree: null as TreeFolder | null,
  /** The `.lumpy` folder, or null when the workspace has none. */
  config: null as TreeFolder | null,
};

async function buildTree(handle: FileSystemDirectoryHandle, path: string, skip: string[]): Promise<TreeFolder> {
  const folder: TreeFolder = { kind: "folder", name: handle.name, path, handle, folders: [], files: [] };
  for await (const [name, entry] of (handle as any).entries() as AsyncIterable<[string, FileSystemHandle]>) {
    const childPath = path ? `${path}/${name}` : name;
    if (entry.kind == "directory") {
      if (skip.includes(name)) continue;
      folder.folders.push(await buildTree(entry as FileSystemDirectoryHandle, childPath, EXCLUDED_DIRECTORIES));
    } else {
      const file = await (entry as FileSystemFileHandle).getFile();
      folder.files.push({ kind: "file", name, path: childPath, handle: entry as FileSystemFileHandle, size: file.size, lastModified: file.lastModified });
    }
  }
  const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name);
  folder.folders.sort(byName);
  folder.files.sort(byName);
  return folder;
}

const split = (path: string) => path.split("/").filter(Boolean);

async function folderHandle(path: string, create = false): Promise<FileSystemDirectoryHandle> {
  let dir = requireRoot();
  for (const segment of split(path)) dir = await dir.getDirectoryHandle(segment, { create });
  return dir;
}

function requireRoot() {
  if (!state.root) throw new Error("nenhum workspace aberto");
  return state.root;
}

/** The parent folder's handle and the entry's own name. */
async function parentOf(path: string) {
  const parts = split(path);
  if (!parts.length) throw new Error("caminho vazio");
  return { parent: await folderHandle(parts.slice(0, -1).join("/")), name: parts.at(-1)! };
}

async function copyFolder(from: FileSystemDirectoryHandle, to: FileSystemDirectoryHandle) {
  for await (const [name, entry] of (from as any).entries() as AsyncIterable<[string, FileSystemHandle]>) {
    if (entry.kind == "directory") await copyFolder(entry as FileSystemDirectoryHandle, await to.getDirectoryHandle(name, { create: true }));
    else await writeHandle(await to.getFileHandle(name, { create: true }), await (await (entry as FileSystemFileHandle).getFile()).arrayBuffer());
  }
}

async function writeHandle(handle: FileSystemFileHandle, content: string | ArrayBuffer) {
  const writable = await handle.createWritable();
  await writable.write(content);
  await writable.close();
}

export const workspace = {
  get root() { return state.root; },
  get tree() { return state.tree; },
  get config() { return state.config; },
  get name() { return state.root?.name ?? ""; },

  /**
   * Open a workspace from a directory handle (the picker's result). The interface shows it when
   * `workspace-opened` fires: `announce()` (after the extensions loaded).
   */
  async open(root: FileSystemDirectoryHandle) {
    state.root = root;
    await workspace.reload(false);
  },

  announce() {
    if (state.root) appEvents.emit("workspace-opened", { name: state.root.name });
  },

  /** Rebuild the tree from disk. */
  async reload(notify = true) {
    const root = requireRoot();
    const tree = await buildTree(root, "", [...EXCLUDED_DIRECTORIES, EXTENSION_FOLDER]);
    let config: TreeFolder | null = null;
    try { config = await buildTree(await root.getDirectoryHandle(EXTENSION_FOLDER), EXTENSION_FOLDER, []); } catch { }
    state.tree = tree;
    state.config = config;
    if (notify) appEvents.emit("tree-changed", {});
  },

  find(path: string): TreeEntry | undefined {
    const inConfig = path == EXTENSION_FOLDER || path.startsWith(`${EXTENSION_FOLDER}/`);
    let node: TreeEntry | null = inConfig ? state.config : state.tree;
    const parts = split(path).slice(inConfig ? 1 : 0);
    for (const part of parts) {
      if (!node || node.kind != "folder") return undefined;
      node = node.folders.find(f => f.name == part) ?? node.files.find(f => f.name == part) ?? null;
    }
    return node ?? undefined;
  },

  async exists(path: string) {
    try { const { parent, name } = await parentOf(path); await parent.getFileHandle(name); return true; }
    catch { return false; }
  },

  async read(path: string): Promise<string> {
    const { parent, name } = await parentOf(path);
    return (await (await parent.getFileHandle(name)).getFile()).text();
  },

  async readBytes(path: string): Promise<ArrayBuffer> {
    const { parent, name } = await parentOf(path);
    return (await (await parent.getFileHandle(name)).getFile()).arrayBuffer();
  },

  async lastModified(path: string): Promise<number> {
    const { parent, name } = await parentOf(path);
    return (await (await parent.getFileHandle(name)).getFile()).lastModified;
  },

  /** Write a file, creating it (and its folders) if needed. Does not rebuild the tree unless asked. */
  async write(path: string, content: string | ArrayBuffer, { reload = false } = {}) {
    const parts = split(path);
    const parent = await folderHandle(parts.slice(0, -1).join("/"), true);
    await writeHandle(await parent.getFileHandle(parts.at(-1)!, { create: true }), content);
    if (reload) await workspace.reload();
  },

  async createFile(path: string, content = "") {
    await workspace.write(path, content);
    await workspace.reload();
  },

  async createFolder(path: string) {
    await folderHandle(path, true);
    await workspace.reload();
  },

  /** Rename a file or folder in place (same parent). */
  async rename(path: string, newName: string) {
    const { parent, name } = await parentOf(path);
    if (name == newName) return;
    let isFolder = false;
    try { await parent.getDirectoryHandle(name); isFolder = true; } catch { }
    if (isFolder) {
      await copyFolder(await parent.getDirectoryHandle(name), await parent.getDirectoryHandle(newName, { create: true }));
    } else {
      const bytes = await (await (await parent.getFileHandle(name)).getFile()).arrayBuffer();
      await writeHandle(await parent.getFileHandle(newName, { create: true }), bytes);
    }
    await parent.removeEntry(name, { recursive: true });
    await workspace.reload();
  },

  async delete(path: string) {
    const { parent, name } = await parentOf(path);
    await parent.removeEntry(name, { recursive: true });
    await workspace.reload();
  },

  /** Every file path under a folder ("" = the workspace), recursively. */
  filesUnder(folder: TreeFolder | null): TreeFile[] {
    if (!folder) return [];
    return [...folder.files, ...folder.folders.flatMap(f => workspace.filesUnder(f))];
  },

  close() {
    state.root = null; state.tree = null; state.config = null;
  },
};
