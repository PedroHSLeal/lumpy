// Types for Lumpy extensions (idea 003). Injected into the app's code editor, so `.lumpy` files get autocomplete
// for the whole host. An extension is an ES module:
//
//   export const meta = { name: "Contador de palavras", description: "Mostra quantas palavras a nota tem" };
//   export default async function (host) {
//     host.views.add("status", { id: "contador", mount(container) { container.textContent = "…"; } });
//   }
//
// Everything that returns a value returns a promise, in normal mode and in the sandbox alike.

declare namespace Lumpy {
  type Cleanup = () => void;
  type MaybeCleanup = Cleanup | void | Promise<Cleanup | void>;

  type Channel = {
    send(message: unknown): void,
    on(listener: (message: unknown) => void): () => void,
  };

  type MountContext = {
    /** Talks to this extension's main code (`host.channels.on`). */
    channel: Channel,
    extension: string,
    /** Dialogs: close it. */
    close?: () => void,
    /** File views: the file shown, relative to the workspace. */
    path?: string,
    /** Blocks: push the block's current markdown; saving writes it. */
    setMarkdown?: (markdown: string) => void,
  };

  /** Receives a container to draw into and returns a cleanup. Plain DOM, or any library. */
  type Mount = (container: HTMLElement, ctx: MountContext) => MaybeCleanup;

  type Region = "topbar" | "rail" | "note-header" | "editor-toolbar" | "status" | "welcome";

  type AppEvent =
    | "workspace-opened" | "tree-changed" | "note-opened" | "note-changed" | "note-saved" | "note-closed"
    | "extension-loaded" | "extension-unloaded";

  type TreeFolder = { name: string, path: string, kind: "folder", folders: TreeFolder[], files: TreeFile[] };
  type TreeFile = { name: string, path: string, kind: "file", size: number, lastModified: number };

  type MenuContext = { path?: string, kind?: "file" | "folder" };

  type EditorRegistration = {
    nodes?: Record<string, object>,
    marks?: Record<string, object>,
    fromMarkdown?: Record<string, Function> | ((schema: any) => Record<string, Function>),
    toMarkdown?: { nodes?: Record<string, Function>, marks?: Record<string, Function> } | ((schema: any) => { nodes?: Record<string, Function>, marks?: Record<string, Function> }),
    inputRules?: any[] | ((schema: any) => any[]),
    keymap?: Record<string, Function> | ((schema: any) => Record<string, Function>),
    plugins?: any[] | ((schema: any) => any[]),
  };

  type Host = {
    /** This extension's id. */
    readonly id: string,

    views: {
      /** Add a view to a region. A taken id stacks on top; unloading the top one restores the one below. */
      add(region: Region, view: { id: string, mount: Mount }): void,
      /** Hide a part (by view id) while this extension stays loaded. */
      remove(id: string): void,
    },

    commands: {
      /** A named action with an optional shortcut ("Mod-Shift-k"). */
      add(command: { id: string, name: string, run: (...args: any[]) => unknown, keys?: string }): void,
      run(id: string, ...args: unknown[]): Promise<unknown>,
    },

    menus: {
      /** An entry in a menu ("projeto", "arquivo", "file-context", "folder-context") that runs a command. */
      add(menuId: string, entry: { command: string, when?: (ctx: MenuContext) => unknown, enabled?: (ctx: MenuContext) => unknown }): void,
    },

    modals: {
      /**
       * Open a dialog in the app's frame; resolves a handle to close it. In a sandbox the dialog is a box: its
       * mount sees `host` and the entry file's top-level names and imports, not the variables of the function
       * that opened it (talk to it through `ctx.channel`).
       */
      open(mount: Mount, options?: { label?: string, role?: "dialog" | "alertdialog", class?: string, dismissable?: boolean }): Promise<{ close(): void }>,
    },

    /** CSS in the extensions' cascade layer: it wins over the app's styles without !important. Normal mode only. */
    styles: { add(css: string): void },

    /** Design tokens (--ink, --paper, --font-body, …). Values are checked by type; url() is refused. */
    tokens: { set(values: Record<string, string>): void, get(): Promise<Record<string, string>> },

    /** The file view for a file type ("canvas", "csv"); "*" is the fallback. */
    fileViews: { add(fileExtension: string, mount: Mount): void },

    /** An HTML block: `<tag>content</tag>` in a note, drawn by `init`. */
    blocks: {
      add(block: {
        tag: string,
        /** Its name in the editor's "/" menu (the tag when missing). */
        name?: string,
        /** The content a block inserted from the "/" menu starts with. */
        template?: string,
        init(element: HTMLElement, content: string, ctx: MountContext): MaybeCleanup,
        toMarkdown?(container: HTMLElement, element: HTMLElement): string | null | undefined,
        toHtml?(...args: any[]): unknown,
      }): void,
    },

    /** The workspace, with paths relative to it ("notas/ideias.md"). Changes fire "tree-changed". */
    workspace: {
      /** The root directory handle (normal mode only). */
      readonly handle: FileSystemDirectoryHandle | null,
      readonly name: string,
      tree(): Promise<TreeFolder | null>,
      read(path: string): Promise<string>,
      write(path: string, content: string): Promise<void>,
      create(path: string, content?: string): Promise<void>,
      createFolder(path: string): Promise<void>,
      rename(path: string, newName: string): Promise<void>,
      delete(path: string): Promise<void>,
      exists(path: string): Promise<boolean>,
    },

    /** The active note, and editor registrations. */
    editor: {
      getNotePath(): Promise<string | null>,
      getMarkdown(): Promise<string | null>,
      setMarkdown(markdown: string): Promise<void>,
      saveNote(): Promise<boolean>,
      /** Nodes, marks, markdown handlers, input rules, keymaps, plugins. Rebuilds the editor. Normal mode only. */
      add(registration: EditorRegistration | ((lib: any) => EditorRegistration)): void,
      /** ProseMirror's modules and the markdown handler helpers. Normal mode only. */
      readonly lib: any,
    },

    /** This extension's private folder `.lumpy/data/<id>/`. */
    data: {
      read(path: string): Promise<string>,
      write(path: string, content: string): Promise<void>,
      list(path?: string): Promise<string[]>,
      delete(path: string): Promise<void>,
    },

    /** Receives the channel of each view, file view, dialog or block this extension mounts. */
    channels: { on(listener: (channel: Channel, info: { kind: string, id: string }) => void): void },

    /** Subscribe to an app event; removed when the extension unloads. */
    on(event: AppEvent, listener: (payload: { path?: string, id?: string, name?: string }) => void): void,

    /** Cleanup for things the host can't see (timers, window listeners). */
    onUnload(cleanup: Cleanup): void,

    dom: {
      /** Build an element: el("button", { class: "primary", on: { click } }, "Salvar") */
      el(tag: string, props?: { class?: string | string[], attrs?: Record<string, unknown>, on?: Record<string, (event: any) => void>, text?: string, style?: object | string, dataset?: Record<string, string> } | Node | string, ...children: (Node | string | null | false)[]): HTMLElement,
    },

    /** Share an API with other extensions. */
    provide(name: string, api: unknown): void,
    /** Wait for a service by name (whatever the load order). */
    use<T = any>(name: string): Promise<T>,
  };
}

/** What `export const permissions` may ask for (sandbox only). */
declare type LumpyPermissions = { workspace?: "read" | "write", note?: "read" | "write", network?: string[] };
