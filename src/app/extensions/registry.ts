// The registries behind the host (idea 003). Every registration names its owner (an extension id) and is
// recorded in the ledger, so unloading an extension undoes everything it registered, in reverse order.
// Failures inside extension code (mount, command, event handler) are reported to the runtime through
// `reportFailure`, which unloads the culprit; everything else keeps running.
import { createEmitter } from "../emitter";

export type Cleanup = () => void;
export type MaybeCleanup = Cleanup | void | undefined | Promise<Cleanup | void | undefined>;

export type Channel = {
  send(message: unknown): void,
  on(listener: (message: unknown) => void): () => void,
};

export type MountContext = {
  channel: Channel,
  /** The owning extension's id. */
  extension: string,
  /** Modals only: close this dialog. */
  close?: () => void,
  /** File views only: the file shown. */
  path?: string,
  /** Blocks only: push the block's current markdown (what saving writes). */
  setMarkdown?: (markdown: string) => void,
};

export type Mount = (container: HTMLElement, ctx: MountContext) => MaybeCleanup;

export const REGIONS = ["topbar", "rail", "note-header", "editor-toolbar", "status", "welcome"] as const;
export type Region = typeof REGIONS[number];

/** The built-in extensions manager: what a sandboxed extension may never replace or hide. */
export const MANAGER_ID = "extensions-manager";

/** Remove `item` from `list` if it is there (an undo can run after the list was already cleaned up). */
function removeFrom<T>(list: T[] | undefined, item: T) {
  const index = list?.indexOf(item) ?? -1;
  if (index >= 0) list!.splice(index, 1);
}

// ── ledger and failure reporting ──

const ledger = new Map<string, Cleanup[]>();

export function record(owner: string, undo: Cleanup) {
  if (!ledger.has(owner)) ledger.set(owner, []);
  ledger.get(owner)!.push(undo);
}

/** Undo everything `owner` registered, newest first. */
export function undoAll(owner: string) {
  const undos = ledger.get(owner) ?? [];
  ledger.delete(owner);
  for (const undo of undos.reverse()) {
    try { undo(); } catch (error) { console.error(`[lumpy] desfazer registro de ${owner} falhou`, error); }
  }
}

let failureHandler: (owner: string, error: unknown, where: string) => void = (owner, error) => console.error(owner, error);

export function onFailure(handler: typeof failureHandler) { failureHandler = handler; }

export function reportFailure(owner: string, error: unknown, where: string) {
  queueMicrotask(() => failureHandler(owner, error, where));
}

/** Run extension code, reporting a throw (sync or async) as that extension's failure. */
export function guard<T>(owner: string, where: string, fn: () => T): T | undefined {
  try {
    const result = fn();
    if (result instanceof Promise) return result.catch(error => { reportFailure(owner, error, where); return undefined; }) as T;
    return result;
  } catch (error) {
    reportFailure(owner, error, where);
    return undefined;
  }
}

async function runCleanup(owner: string, cleanup: MaybeCleanup) {
  try {
    const fn = await cleanup;
    if (typeof fn == "function") fn();
  } catch (error) { console.error(`[lumpy] limpeza de ${owner} falhou`, error); }
}

// ── channels (normal mode: an in-memory pair) ──

const channelListeners = new Map<string, Set<(channel: Channel, info: { kind: string, id: string }) => void>>();

function channelPair(): [Channel, Channel] {
  const a = new Set<(m: unknown) => void>(), b = new Set<(m: unknown) => void>();
  const side = (mine: Set<(m: unknown) => void>, theirs: Set<(m: unknown) => void>): Channel => ({
    send: (message) => queueMicrotask(() => theirs.forEach(l => l(message))),
    on: (listener) => { mine.add(listener); return () => mine.delete(listener); },
  });
  return [side(a, b), side(b, a)];
}

/** A channel for something `owner` mounts; the other side goes to the extension's `channels.on` listeners. */
export function openChannel(owner: string, kind: string, id: string): Channel {
  const [mountSide, mainSide] = channelPair();
  for (const listener of channelListeners.get(owner) ?? []) guard(owner, "channels.on", () => listener(mainSide, { kind, id }));
  return mountSide;
}

export const channels = {
  on(owner: string, listener: (channel: Channel, info: { kind: string, id: string }) => void) {
    if (!channelListeners.has(owner)) channelListeners.set(owner, new Set());
    channelListeners.get(owner)!.add(listener);
    record(owner, () => channelListeners.get(owner)?.delete(listener));
  },
};

/** Mount with containment: a throw (or rejected promise) fails the owner. Returns the cleanup to call later. */
export function mountGuarded(owner: string, where: string, mount: Mount, container: HTMLElement, ctx: MountContext): () => void {
  let cleanup: MaybeCleanup;
  try {
    cleanup = mount(container, ctx);
    if (cleanup instanceof Promise) cleanup = cleanup.catch(error => { reportFailure(owner, error, where); return undefined; });
  } catch (error) {
    reportFailure(owner, error, where);
  }
  return () => { void runCleanup(owner, cleanup); };
}

// ── views ──

type ViewEntry = { id: string, region: Region, owner: string, mount: Mount, seq: number };

let seq = 0;
const viewEntries: ViewEntry[] = [];
/** id → owners hiding it */
const hidden = new Map<string, Set<string>>();
export const viewsChanged = createEmitter<{ change: Region | "all" }>();

export const views = {
  add(owner: string, region: Region, view: { id: string, mount: Mount }) {
    if (!REGIONS.includes(region)) throw new Error(`região desconhecida: ${region}`);
    if (!view?.id || typeof view.mount != "function") throw new Error("views.add precisa de { id, mount }");
    const entry: ViewEntry = { id: view.id, region, owner, mount: view.mount, seq: ++seq };
    viewEntries.push(entry);
    viewsChanged.emit("change", region);
    record(owner, () => {
      removeFrom(viewEntries, entry);
      viewsChanged.emit("change", region);
    });
  },

  remove(owner: string, id: string) {
    if (!hidden.has(id)) hidden.set(id, new Set());
    hidden.get(id)!.add(owner);
    viewsChanged.emit("change", "all");
    record(owner, () => { hidden.get(id)?.delete(owner); viewsChanged.emit("change", "all"); });
  },

  /** The views to show in a region: the top of each id's stack, placed where the id first appeared. */
  visible(region: Region): ViewEntry[] {
    const byId = new Map<string, ViewEntry[]>();
    for (const entry of viewEntries) {
      if (!byId.has(entry.id)) byId.set(entry.id, []);
      byId.get(entry.id)!.push(entry);
    }
    const out: { top: ViewEntry, position: number }[] = [];
    for (const [id, stack] of byId) {
      const top = stack.at(-1)!;
      if (top.region != region || hidden.get(id)?.size) continue;
      out.push({ top, position: stack[0].seq });
    }
    return out.sort((a, b) => a.position - b.position).map(o => o.top);
  },

  isHidden: (id: string) => !!hidden.get(id)?.size,
  /** Whether `owner` registered a view with this id (anywhere in its stack). */
  isOwnedBy: (id: string, owner: string) => viewEntries.some(e => e.id == id && e.owner == owner),
};

/** Keep a region element in sync with its views: mounts new tops, unmounts the ones that went away. */
export function bindRegion(region: Region, container: HTMLElement) {
  const mounted = new Map<ViewEntry, { element: HTMLElement, cleanup: () => void }>();

  const render = () => {
    const visible = views.visible(region);
    for (const [entry, m] of mounted) {
      if (!visible.includes(entry)) { m.cleanup(); m.element.remove(); mounted.delete(entry); }
    }
    const fresh: ViewEntry[] = [];
    for (const entry of visible) {
      if (mounted.has(entry)) continue;
      const element = document.createElement("div");
      element.className = "view";
      element.dataset.view = entry.id;
      mounted.set(entry, { element, cleanup: () => { } });
      fresh.push(entry);
    }
    // order, then mount: a view mounts into a container that is already in the page
    for (const entry of visible) container.append(mounted.get(entry)!.element);
    for (const entry of fresh) {
      const m = mounted.get(entry);
      if (!m) continue;
      const ctx: MountContext = { channel: openChannel(entry.owner, "view", entry.id), extension: entry.owner };
      m.cleanup = mountGuarded(entry.owner, `view ${entry.id}`, entry.mount, m.element, ctx);
    }
    container.classList.toggle("empty", visible.length == 0);
  };

  const off = viewsChanged.on("change", (changed) => { if (changed == region || changed == "all") render(); });
  render();
  return () => {
    off();
    for (const m of mounted.values()) { m.cleanup(); m.element.remove(); }
    mounted.clear();
  };
}

// ── commands ──

export type Command = { id: string, name: string, run: (...args: any[]) => unknown, keys?: string };
type CommandEntry = Command & { owner: string };

const commandStacks = new Map<string, CommandEntry[]>();
export const commandsChanged = createEmitter<{ change: void }>();

export const commands = {
  add(owner: string, command: Command) {
    if (!command?.id || typeof command.run != "function") throw new Error("commands.add precisa de { id, name, run }");
    const entry = { ...command, name: command.name ?? command.id, owner };
    if (!commandStacks.has(entry.id)) commandStacks.set(entry.id, []);
    commandStacks.get(entry.id)!.push(entry);
    commandsChanged.emit("change", undefined);
    record(owner, () => {
      const stack = commandStacks.get(entry.id) ?? [];
      removeFrom(stack, entry);
      if (!stack.length) commandStacks.delete(entry.id);
      commandsChanged.emit("change", undefined);
    });
  },
  get: (id: string) => commandStacks.get(id)?.at(-1),
  /** Whether `owner` registered a command with this id (anywhere in its stack). */
  isOwnedBy: (id: string, owner: string) => !!commandStacks.get(id)?.some(e => e.owner == owner),
  all: () => [...commandStacks.values()].map(s => s.at(-1)!),
  async run(id: string, ...args: any[]) {
    const command = commands.get(id);
    if (!command) throw new Error(`comando desconhecido: ${id}`);
    return guard(command.owner, `comando ${id}`, () => command.run(...args));
  },
};

/** "Mod-Shift-k" style key names; Mod is Ctrl (or ⌘ on a Mac). */
export function keyName(event: KeyboardEvent) {
  const parts: string[] = [];
  if (event.ctrlKey || event.metaKey) parts.push("Mod");
  if (event.altKey) parts.push("Alt");
  if (event.shiftKey) parts.push("Shift");
  parts.push(event.key.length == 1 ? event.key.toLowerCase() : event.key);
  return parts.join("-");
}

function normalizeKeys(keys: string) {
  const parts = keys.split("-");
  const key = parts.pop()!;
  const mods = ["Mod", "Alt", "Shift"].filter(m => parts.some(p => p.toLowerCase() == m.toLowerCase() || (m == "Mod" && /^(ctrl|cmd|meta)$/i.test(p))));
  return [...mods, key.length == 1 ? key.toLowerCase() : key].join("-");
}

export function handleShortcut(event: KeyboardEvent): boolean {
  const name = keyName(event);
  const command = commands.all().find(c => c.keys && normalizeKeys(c.keys) == name);
  if (!command) return false;
  event.preventDefault();
  void commands.run(command.id);
  return true;
}

// ── menus ──

export type MenuContext = { path?: string, kind?: "file" | "folder" };
export type MenuEntry = { command: string, when?: (ctx: MenuContext) => unknown, enabled?: (ctx: MenuContext) => unknown };
type MenuRecord = MenuEntry & { owner: string, seq: number };

const menuEntries = new Map<string, MenuRecord[]>();

export const menus = {
  add(owner: string, menuId: string, entry: MenuEntry) {
    if (!entry?.command) throw new Error("menus.add precisa de { command }");
    const item = { ...entry, owner, seq: ++seq };
    if (!menuEntries.has(menuId)) menuEntries.set(menuId, []);
    menuEntries.get(menuId)!.push(item);
    record(owner, () => removeFrom(menuEntries.get(menuId), item));
  },

  /** The entries to show now, in registration order, with their labels and whether they are enabled. */
  async items(menuId: string, ctx: MenuContext = {}) {
    const out: { label: string, command: string, disabled: boolean }[] = [];
    for (const item of menuEntries.get(menuId) ?? []) {
      const command = commands.get(item.command);
      if (!command) continue;
      const answer = async (fn: MenuEntry["when"], fallback: boolean) => {
        if (!fn) return fallback;
        try {
          const value = await Promise.race([Promise.resolve(fn(ctx)), new Promise(r => setTimeout(() => r(undefined), 500))]);
          return value === undefined ? false : !!value;
        } catch (error) { reportFailure(item.owner, error, `menu ${menuId}`); return false; }
      };
      if (!(await answer(item.when, true))) continue;
      out.push({ label: command.name, command: command.id, disabled: !(await answer(item.enabled, true)) });
    }
    return out;
  },
};

// ── modals ──

export type ModalOptions = {
  label?: string, role?: "dialog" | "alertdialog", class?: string, dismissable?: boolean,
  /** A header the app draws (a sandboxed extension's name). */
  header?: string,
  /** Open beneath the app's own dialogs (sandboxed extensions: never over the manager or a permission dialog). */
  below?: boolean,
};
export type ModalHandle = { close(): void, element: HTMLElement };

let modalLayer: HTMLElement | null = null;
const openModals = new Set<{ owner: string, close: () => void }>();
export const modalsChanged = createEmitter<{ change: void }>();

export function bindModalLayer(element: HTMLElement) { modalLayer = element; }

export const modals = {
  open(owner: string, mount: Mount, options: ModalOptions = {}): ModalHandle {
    if (!modalLayer) throw new Error("camada de diálogos não existe");
    const scrim = document.createElement("div");
    scrim.className = "modal-scrim";
    const dialog = document.createElement("div");
    dialog.className = ["dialog", options.class].filter(Boolean).join(" ");
    dialog.setAttribute("role", options.role ?? "dialog");
    dialog.setAttribute("aria-modal", "true");
    if (options.label) dialog.setAttribute("aria-label", options.label);
    scrim.append(dialog);
    if (options.below) modalLayer.prepend(scrim);
    else modalLayer.append(scrim);

    let closed = false;
    let cleanup = () => { };
    const onKey = (event: KeyboardEvent) => { if (event.key == "Escape" && isTop()) { event.stopPropagation(); close(); } };
    const isTop = () => modalLayer?.lastElementChild == scrim;
    const close = () => {
      if (closed) return;
      closed = true;
      cleanup();
      scrim.remove();
      document.removeEventListener("keydown", onKey, true);
      openModals.delete(entry);
      modalsChanged.emit("change", undefined);
    };
    const entry = { owner, close };
    openModals.add(entry);
    if (options.dismissable) {
      document.addEventListener("keydown", onKey, true);
      scrim.addEventListener("click", (event) => { if (event.target == scrim) close(); });
    }
    let body: HTMLElement = dialog;
    if (options.header) {
      const head = document.createElement("div");
      head.className = "dialog-head sandbox-header";
      head.textContent = options.header;
      body = document.createElement("div");
      dialog.append(head, body);
    }
    const ctx: MountContext = { channel: openChannel(owner, "modal", options.label ?? "modal"), extension: owner, close };
    cleanup = mountGuarded(owner, "modal", mount, body, ctx);
    modalsChanged.emit("change", undefined);
    return { close, element: dialog };
  },

  closeAllOf(owner: string) {
    for (const modal of [...openModals]) if (modal.owner == owner) modal.close();
  },

  get count() { return openModals.size; },
};

// ── styles (normal mode only) ──

export const styles = {
  add(owner: string, css: string) {
    const style = document.createElement("style");
    style.dataset.extension = owner;
    style.textContent = `@layer extensions {\n${css}\n}`;
    document.head.append(style);
    record(owner, () => style.remove());
  },
};

// ── design tokens ──

export const TOKEN_TYPES: Record<string, "color" | "font" | "length"> = {
  "--paper": "color", "--field": "color", "--annex": "color", "--ink": "color", "--rule": "color", "--label": "color",
  "--stamp": "color", "--stamp-wash": "color", "--red": "color", "--red-wash": "color", "--scrim": "color",
  "--font-body": "font", "--font-label": "font", "--font-value": "font", "--font-code": "font",
  "--topbar-height": "length", "--rail-width": "length",
};

const tokenStacks = new Map<string, { owner: string, value: string }[]>();
export const tokensChanged = createEmitter<{ change: Record<string, string> }>();

export function validateToken(name: string, value: unknown): string {
  const type = TOKEN_TYPES[name];
  if (!type) throw new Error(`token desconhecido: ${name}`);
  if (typeof value != "string" || !value.trim()) throw new Error(`valor inválido para ${name}`);
  if (/url\s*\(|@import|[;{}<>\\]/i.test(value)) throw new Error(`valor recusado para ${name}: ${value}`);
  const ok = type == "color" ? CSS.supports("color", value)
    : type == "font" ? CSS.supports("font-family", value)
      : CSS.supports("width", value) && !/%/.test(value);
  if (!ok) throw new Error(`valor inválido para ${name} (${type}): ${value}`);
  return value.trim();
}

function applyToken(name: string) {
  const top = tokenStacks.get(name)?.at(-1);
  if (top) document.documentElement.style.setProperty(name, top.value);
  else document.documentElement.style.removeProperty(name);
}

export const tokens = {
  set(owner: string, values: Record<string, unknown>) {
    const checked = Object.entries(values ?? {}).map(([name, value]) => [name, validateToken(name, value)] as const);
    for (const [name, value] of checked) {
      const item = { owner, value };
      if (!tokenStacks.has(name)) tokenStacks.set(name, []);
      tokenStacks.get(name)!.push(item);
      applyToken(name);
      record(owner, () => {
        removeFrom(tokenStacks.get(name), item);
        applyToken(name);
        tokensChanged.emit("change", tokens.current());
      });
    }
    tokensChanged.emit("change", tokens.current());
  },
  /** The values tokens have right now (from the stylesheet, overridden by extensions). */
  current(): Record<string, string> {
    const computed = getComputedStyle(document.documentElement);
    return Object.fromEntries(Object.keys(TOKEN_TYPES).map(name => [name, computed.getPropertyValue(name).trim()]));
  },
};

// ── file views ──

type FileViewEntry = { extension: string, owner: string, mount: Mount };
const fileViewEntries: FileViewEntry[] = [];
export const fileViewsChanged = createEmitter<{ change: void }>();

export const fileViews = {
  add(owner: string, fileExtension: string, mount: Mount) {
    const entry = { extension: fileExtension.replace(/^\./, "").toLowerCase(), owner, mount };
    fileViewEntries.push(entry);
    fileViewsChanged.emit("change", undefined);
    record(owner, () => {
      removeFrom(fileViewEntries, entry);
      fileViewsChanged.emit("change", undefined);
    });
  },
  /** The file view for a path: the newest for its extension, else the newest "*" (the code view). */
  resolve(path: string) {
    const extension = path.includes(".") ? path.split(".").at(-1)!.toLowerCase() : "";
    const newest = (match: string) => [...fileViewEntries].reverse().find(e => e.extension == match);
    return newest(extension) ?? newest("*");
  },
};

// ── HTML blocks ──

export type BlockDefinition = {
  tag: string,
  /** The block's name in the "/" menu (the tag when missing). */
  name?: string,
  /** The content a block inserted from the "/" menu starts with. */
  template?: string,
  init: (element: HTMLElement, content: string, ctx: MountContext) => MaybeCleanup,
  toMarkdown?: (container: HTMLElement, element: HTMLElement) => unknown,
  /** Sandboxed blocks: the final flush, asked of the box before saving (it answers or the pushed markdown stays). */
  toMarkdownAsync?: (element: HTMLElement) => Promise<unknown> | undefined,
  toHtml?: (...args: any[]) => unknown,
};
type BlockEntry = BlockDefinition & { owner: string };

const blockStacks = new Map<string, BlockEntry[]>();
export const blocksChanged = createEmitter<{ change: { tag: string, previous?: BlockEntry } }>();

export const blocks = {
  add(owner: string, block: BlockDefinition) {
    if (!block?.tag || typeof block.init != "function") throw new Error("blocks.add precisa de { tag, init }");
    const entry = { ...block, owner };
    const previous = blocks.get(entry.tag);
    if (!blockStacks.has(entry.tag)) blockStacks.set(entry.tag, []);
    blockStacks.get(entry.tag)!.push(entry);
    blocksChanged.emit("change", { tag: entry.tag, previous });
    record(owner, () => {
      const stack = blockStacks.get(entry.tag) ?? [];
      const wasTop = stack.at(-1) == entry;
      removeFrom(stack, entry);
      if (wasTop) blocksChanged.emit("change", { tag: entry.tag, previous: entry });
    });
  },
  get: (tag: string) => blockStacks.get(tag)?.at(-1),
  tags: () => [...blockStacks.keys()].filter(t => blockStacks.get(t)?.length),
};

// ── editor registrations (normal mode only) ──

export type EditorRegistration = {
  nodes?: Record<string, any>,
  marks?: Record<string, any>,
  fromMarkdown?: Record<string, any>,
  toMarkdown?: { nodes?: Record<string, any>, marks?: Record<string, any> },
  inputRules?: any[] | ((schema: any) => any[]),
  keymap?: Record<string, any> | ((schema: any) => Record<string, any>),
  plugins?: any[] | ((schema: any) => any[]),
};

const editorEntries: (EditorRegistration & { owner: string })[] = [];
export const editorChanged = createEmitter<{ change: void }>();

export const editorRegistrations = {
  add(owner: string, registration: EditorRegistration) {
    const entry = { ...registration, owner };
    editorEntries.push(entry);
    editorChanged.emit("change", undefined);
    record(owner, () => {
      removeFrom(editorEntries, entry);
      editorChanged.emit("change", undefined);
    });
  },
  all: () => [...editorEntries],
};

// ── services ──

type ServiceEntry = { owner: string, api: unknown };
const serviceStacks = new Map<string, ServiceEntry[]>();
const serviceWaiters = new Map<string, { user: string, resolve: (api: unknown) => void, reject: (error: Error) => void }[]>();
/** user → provider names it resolved */
const serviceUses = new Map<string, Set<string>>();
/** `waiting`: someone started waiting in `use()` (the runtime re-checks for missing providers). */
export const servicesChanged = createEmitter<{ provided: string, withdrawn: { name: string, provider: string }, waiting: string }>();

export const services = {
  provide(owner: string, name: string, api: unknown) {
    const entry = { owner, api };
    if (!serviceStacks.has(name)) serviceStacks.set(name, []);
    serviceStacks.get(name)!.push(entry);
    for (const waiter of serviceWaiters.get(name)?.splice(0) ?? []) {
      track(waiter.user, name);
      waiter.resolve(api);
    }
    servicesChanged.emit("provided", name);
    record(owner, () => {
      removeFrom(serviceStacks.get(name), entry);
      servicesChanged.emit("withdrawn", { name, provider: owner });
    });
  },

  use(user: string, name: string): Promise<unknown> {
    const top = serviceStacks.get(name)?.at(-1);
    if (top) { track(user, name); return Promise.resolve(top.api); }
    return new Promise((resolve, reject) => {
      if (!serviceWaiters.has(name)) serviceWaiters.set(name, []);
      serviceWaiters.get(name)!.push({ user, resolve, reject });
      servicesChanged.emit("waiting", name);
    });
  },

  /** Extensions that resolved `name` (to unload them when its provider goes). */
  usersOf(name: string) {
    return [...serviceUses].filter(([, names]) => names.has(name)).map(([user]) => user);
  },
  forgetUser(user: string) {
    serviceUses.delete(user);
    for (const list of serviceWaiters.values()) {
      for (let i = list.length - 1; i >= 0; i--) if (list[i].user == user) list.splice(i, 1);
    }
  },
  isProvided: (name: string) => !!serviceStacks.get(name)?.length,
  /** The extension whose api `use(name)` returns now (the top of the stack). */
  providerOf: (name: string) => serviceStacks.get(name)?.at(-1)?.owner,
  /** Service names `owner` provides right now. */
  providedBy: (owner: string) => [...serviceStacks].filter(([, stack]) => stack.some(e => e.owner == owner)).map(([name]) => name),
  /** Users currently blocked in `use()`, with the names they wait for. */
  waiting() {
    return [...serviceWaiters].flatMap(([name, list]) => list.map(w => ({ name, user: w.user })));
  },
  /** Reject every pending `use()` of these users (missing provider or cycle). */
  failWaiters(users: string[]) {
    for (const [name, list] of serviceWaiters) {
      for (let i = list.length - 1; i >= 0; i--) {
        if (!users.includes(list[i].user)) continue;
        const [waiter] = list.splice(i, 1);
        waiter.reject(new Error(`precisa de \`${name}\`, que nenhuma extensão fornece`));
      }
    }
  },
};

function track(user: string, name: string) {
  if (!serviceUses.has(user)) serviceUses.set(user, new Set());
  serviceUses.get(user)!.add(name);
}
