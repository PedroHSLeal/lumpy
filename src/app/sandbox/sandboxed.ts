// Sandboxed extensions, the app side (idea 003, ADR 0002).
//
// A sandboxed extension gets one hidden main box for its module and one box per view, file view, dialog and
// block. Its calls arrive over the messaging layer and are applied through an ordinary host made for its id, so
// every registration lands in the same ledger and is undone on unload, exactly as in normal mode. On top: the
// permission checks (`workspace`, `note`, `network`), `.lumpy/` never visible, and the normal-only calls refused.
//
// Liveness: every main box is pinged each second. All boxes of the page share one sandbox process (the spike's
// finding), so a box that loops freezes them all, never the app. After 10 s without an answer every sandboxed
// extension is torn down; they are then restarted one at a time on probation, and the one that stops answering
// again is marked "não respondeu". Its blocks show the error container over their last pushed markdown.
import { el } from "../dom";
import { createHost, NormalModeOnlyError } from "../extensions/host";
import { commands, MANAGER_ID, modals, reportFailure, views, type Channel, type Mount, type MountContext } from "../extensions/registry";
import { extensionsStore } from "../stores/extensions";
import { EXTENSION_FOLDER } from "../stores/workspace";
import { createBox, hostSource } from "./box";

export type Permissions = { workspace?: "read" | "write", note?: "read" | "write", network?: string[] };

const PING_EVERY = 1000;
const HANG_AFTER = 10_000;
const PROBATION = 2500;

/** A box (or its extension) that didn't answer in time. */
export class UnresponsiveError extends Error {
  name = "UnresponsiveError";
  constructor() { super("a extensão não respondeu"); }
}

/** Declared permissions, normalised (unknown keys dropped, hosts as origins, sorted). */
export function normalizePermissions(value: unknown): Permissions {
  const input = (value && typeof value == "object" ? value : {}) as Record<string, unknown>;
  const out: Permissions = {};
  if (input.workspace == "read" || input.workspace == "write") out.workspace = input.workspace as "read" | "write";
  if (input.note == "read" || input.note == "write") out.note = input.note as "read" | "write";
  if (Array.isArray(input.network)) {
    const hosts = [...new Set(input.network.map(h => { try { return hostSource(String(h)); } catch { return null; } }).filter(Boolean) as string[])].sort();
    if (hosts.length) out.network = hosts;
  }
  return out;
}

export const samePermissions = (a: Permissions, b: Permissions) => JSON.stringify(normalizePermissions(a)) == JSON.stringify(normalizePermissions(b));
export const isEmpty = (p: Permissions) => !p.workspace && !p.note && !p.network?.length;

/** The permissions in plain Portuguese, one line each. */
export function describePermissions(p: Permissions): string[] {
  const lines: string[] = [];
  if (p.workspace == "read") lines.push("Ler o workspace");
  if (p.workspace == "write") lines.push("Ler e alterar o workspace (criar, renomear e excluir)");
  if (p.note == "read") lines.push("Ler a nota aberta");
  if (p.note == "write") lines.push("Ler e alterar a nota aberta");
  for (const host of p.network ?? []) lines.push(`Acessar ${new URL(host).host}`);
  return lines;
}

/** Ask the user to approve a sandboxed extension's permissions. Never covered by the extension's own dialogs. */
export function approvalDialog(name: string, permissions: Permissions): Promise<boolean> {
  return new Promise(resolve => {
    modals.open("extensions-manager", (container, ctx) => {
      const done = (value: boolean) => { resolve(value); ctx.close?.(); };
      container.append(
        el("div", { class: "dialog-head" }, el("h2", { text: `Permissões de ${name}` })),
        el("div", { class: "dialog-body" },
          el("p", { class: "dialog-hint", text: "Esta extensão roda em sandbox e pede acesso a:" }),
          el("ul", { class: "permission-list" }, describePermissions(permissions).map(line => el("li", { text: line })))),
        el("div", { class: "dialog-actions" },
          el("button", { text: "Recusar", on: { click: () => done(false) } }),
          el("button", { class: "primary", text: "Permitir", on: { click: () => done(true) } })));
      return () => resolve(false);
    }, { label: `Permissões de ${name}`, class: "permission-dialog" });
  });
}

// ── running sandboxed extensions ──

type Running = {
  id: string,
  main: ReturnType<typeof createBox>,
  lastAnswer: number,
};

const running = new Map<string, Running>();

/** Read what an extension declares, from a box with nothing granted (its default export isn't called). */
export async function probe(files: Record<string, string>, entry: string): Promise<{ permissions: Permissions, meta: any }> {
  const holder = document.createElement("div");
  holder.hidden = true;
  document.body.append(holder);
  const box = createBox(holder, { hosts: [], handlers: {}, hidden: true });
  try {
    await withTimeout(box.ready, HANG_AFTER);
    const result = await withTimeout(box.peer.request("load", { files, entry, role: "probe" }), HANG_AFTER);
    return { permissions: normalizePermissions(result?.permissions), meta: result?.meta ?? null };
  } finally {
    box.destroy();
    holder.remove();
  }
}

/** Resolves true once `element` is in the page (checked each frame, for up to 5 s). */
function whenConnected(element: HTMLElement): Promise<boolean> {
  if (element.isConnected) return Promise.resolve(true);
  return new Promise(resolve => {
    const started = performance.now();
    const check = () => {
      if (element.isConnected) return resolve(true);
      if (performance.now() - started > 5000) return resolve(false);
      requestAnimationFrame(check);
    };
    requestAnimationFrame(check);
  });
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([promise, new Promise<T>((_, reject) => setTimeout(() => reject(new UnresponsiveError()), ms))]);
}

/**
 * A path a sandboxed extension may not touch: `.lumpy/` or anything under it, compared without case (the folder
 * may sit on a case-insensitive disk, where `.LUMPY/x.js` is the same file, and Windows ignores trailing dots and
 * spaces), or any path that climbs with `..`.
 */
export const insideLumpy = (path: unknown) => {
  const parts = String(path ?? "").split(/[\\/]/).filter(p => p && p != ".");
  return parts.includes("..") || parts[0]?.replace(/[. ]+$/, "").toLowerCase() == EXTENSION_FOLDER.toLowerCase();
};

/** Start a sandboxed extension: its main box, and the bridge that applies its calls. Resolves when activated. */
export async function startSandboxed(id: string, name: string, files: Record<string, string>, entry: string, granted: Permissions) {
  const host = createHost(id, { sandboxed: true });
  const hosts = granted.network ?? [];
  const mainChannels = new Map<number, Channel>();
  let nextChannel = 0;

  const need = (kind: "workspace" | "note", level: "read" | "write", call: string) => {
    const has = granted[kind];
    if (has == "write" || (level == "read" && has == "read")) return;
    throw new Error(`${call} precisa da permissão ${kind}: "${level}"`);
  };
  const path = (value: unknown, call: string) => {
    if (insideLumpy(value)) throw new Error(`${call}: ${EXTENSION_FOLDER}/ não é visível no sandbox`);
    return String(value);
  };
  const normalOnly = (fn: () => unknown) => {
    try { return fn(); } catch (error) {
      if (error instanceof NormalModeOnlyError) reportFailure(id, error, error.call);
      throw error;
    }
  };
  /** The manager's views and commands can't be replaced or hidden from a sandbox: the call fails the extension. */
  const notTheManager = (call: string, owned: boolean) => {
    if (!owned) return;
    const error = new Error(`${call}: o gerenciador de extensões não pode ser trocado nem escondido no sandbox`);
    reportFailure(id, error, call);
    throw error;
  };

  /** A mount that puts a box in the container and runs the extension's mount for `role`/`target` there. */
  const boxMount = (role: "view" | "file-view" | "block" | "dialog", target: string, extra: Record<string, unknown> = {}): Mount =>
    async (container: HTMLElement, ctx: MountContext) => {
      // a frame needs to be in the page to exist (a block's node view is built before ProseMirror inserts it)
      if (!(await whenConnected(container))) return;
      const box = createBox(container, {
        hosts,
        autoSize: role == "view" || role == "block",
        handlers: {
          ...bridge,
          "channel.send": ({ message }: { message: unknown }) => { ctx.channel.send(message); return true; },
          "block.setMarkdown": (markdown: string) => { ctx.setMarkdown?.(String(markdown)); return true; },
          "modal.close": () => { ctx.close?.(); return true; },
        },
      });
      const off = ctx.channel.on(message => { if (!box.peer.closed) void box.peer.request("channel.message", { id: 1, message }).catch(() => { }); });
      // destroyed right away: a box can't outlive its removal anyway, and a frozen one must not linger (it would
      // keep the shared sandbox process busy for the boxes made after it)
      const cleanup = () => { off(); box.destroy(); };
      try {
        await withTimeout(box.ready, HANG_AFTER);
        await box.peer.request("load", {
          files, entry, role, target, ...extra,
          ctx: { extension: id, channel: 1, path: ctx.path },
        });
      } catch (error) {
        cleanup();
        throw error;
      }
      if (role == "block") (container as any).__lumpyFlush = () => box.peer.request("block.flush", undefined, 1000);
      return cleanup;
    };

  const bridge: Record<string, (args: any) => unknown> = {
    "views.add": ([region, view]) => {
      notTheManager("views.add", views.isOwnedBy(String(view?.id), MANAGER_ID));
      host.views.add(region, { id: String(view?.id), mount: boxMount("view", String(view?.id)) });
    },
    "views.remove": ([viewId]) => {
      notTheManager("views.remove", views.isOwnedBy(String(viewId), MANAGER_ID));
      host.views.remove(String(viewId));
    },
    "commands.add": ([command]) => {
      notTheManager("commands.add", commands.isOwnedBy(String(command?.id), MANAGER_ID));
      host.commands.add({ id: String(command.id), name: String(command.name ?? command.id), keys: command.keys, run: (...args: unknown[]) => command.run(...args) });
    },
    "commands.run": ([commandId, ...args]) => host.commands.run(String(commandId), ...args),
    "menus.add": ([menuId, entry]) => host.menus.add(String(menuId), { command: String(entry.command), when: entry.when, enabled: entry.enabled }),
    "modals.open": ([source, options]) => {
      const handle = modals.open(id, boxMount("dialog", "", { source: String(source) }), {
        label: options?.label ? String(options.label) : name, header: name, class: "sandbox-dialog", below: true,
      } as any);
      return { close: () => handle.close() };
    },
    "styles.add": ([css]) => normalOnly(() => host.styles.add(String(css))),
    "tokens.set": ([values]) => host.tokens.set(values),
    "tokens.get": () => host.tokens.get(),
    "fileViews.add": ([ext]) => {
      const extension = String(ext).replace(/^\./, "").toLowerCase();
      host.fileViews.add(extension, boxMount("file-view", extension));
    },
    "blocks.add": ([block]) => {
      const tag = String(block.tag);
      host.blocks.add({
        tag,
        name: block.name == null ? undefined : String(block.name),
        template: block.template == null ? undefined : String(block.template),
        // each block is a box; its content goes in with `load`
        init: (element: HTMLElement, content: string, ctx: MountContext) => boxMount("block", tag, { content })(element, ctx) as any,
        toMarkdownAsync: (element: HTMLElement) => (element as any).__lumpyFlush?.(),
      } as any);
    },
    "workspace.tree": () => { need("workspace", "read", "workspace.tree"); return host.workspace.tree(); },
    "workspace.read": ([p]) => { need("workspace", "read", "workspace.read"); return host.workspace.read(path(p, "workspace.read")); },
    "workspace.exists": ([p]) => { need("workspace", "read", "workspace.exists"); return host.workspace.exists(path(p, "workspace.exists")); },
    "workspace.write": ([p, content]) => { need("workspace", "write", "workspace.write"); return host.workspace.write(path(p, "workspace.write"), String(content)); },
    "workspace.create": ([p, content]) => { need("workspace", "write", "workspace.create"); return host.workspace.create(path(p, "workspace.create"), content == undefined ? "" : String(content)); },
    "workspace.createFolder": ([p]) => { need("workspace", "write", "workspace.createFolder"); return host.workspace.createFolder(path(p, "workspace.createFolder")); },
    "workspace.rename": ([p, newName]) => { need("workspace", "write", "workspace.rename"); return host.workspace.rename(path(p, "workspace.rename"), path(newName, "workspace.rename")); },
    "workspace.delete": ([p]) => { need("workspace", "write", "workspace.delete"); return host.workspace.delete(path(p, "workspace.delete")); },
    "editor.getNotePath": () => host.editor.getNotePath(),
    "editor.getMarkdown": () => { need("note", "read", "editor.getMarkdown"); return host.editor.getMarkdown(); },
    "editor.setMarkdown": ([markdown]) => { need("note", "write", "editor.setMarkdown"); return host.editor.setMarkdown(String(markdown)); },
    "editor.saveNote": () => { need("note", "write", "editor.saveNote"); return host.editor.saveNote(); },
    "editor.add": () => normalOnly(() => host.editor.add({})),
    "data.read": ([p]) => host.data.read(String(p)),
    "data.write": ([p, content]) => host.data.write(String(p), String(content)),
    "data.list": ([p]) => host.data.list(p == undefined ? "" : String(p)),
    "data.delete": ([p]) => host.data.delete(String(p)),
    "channels.on": () => host.channels.on((channel, info) => {
      const channelId = ++nextChannel;
      mainChannels.set(channelId, channel);
      channel.on(message => { void main.peer.request("channel.message", { id: channelId, message }).catch(() => { }); });
      void main.peer.request("channel.open", { id: channelId, info }).catch(() => { });
    }),
    "channel.send": ({ id: channelId, message }: any) => { mainChannels.get(channelId)?.send(message); return true; },
    "on": ([event, listener]) => host.on(event, listener),
    "provide": ([serviceName, api]) => host.provide(String(serviceName), api),
    "use": ([serviceName]) => host.use(String(serviceName)),
  };

  const holder = document.createElement("div");
  holder.hidden = true;
  document.body.append(holder);
  const main = createBox(holder, { hosts, handlers: bridge, hidden: true });
  const record: Running = { id, main, lastAnswer: Date.now() };
  running.set(id, record);
  host.onUnload(() => {
    running.delete(id);
    main.destroy();
    holder.remove();
  });
  await withTimeout(main.ready, HANG_AFTER);
  await main.peer.request("load", { files, entry, role: "main" });
  record.lastAnswer = Date.now();
  startMonitor();
}

// ── liveness ──

let monitor: number | null = null;
let recovering = false;
let onHang: (ids: string[]) => Promise<void> = async () => { };

/** The runtime tells the sandbox how to recover (it owns loading and unloading). */
export function setHangHandler(handler: typeof onHang) { onHang = handler; }

function startMonitor() {
  if (monitor != null) return;
  monitor = window.setInterval(() => {
    if (recovering) return;
    if (!running.size) { clearInterval(monitor!); monitor = null; return; }
    const now = Date.now();
    for (const record of running.values()) {
      void record.main.peer.request("ping", undefined, PING_EVERY).then(() => { record.lastAnswer = Date.now(); }, () => { });
    }
    const hung = [...running.values()].some(r => now - r.lastAnswer > HANG_AFTER);
    if (hung) {
      recovering = true;
      void onHang([...running.keys()]).finally(() => { recovering = false; });
    }
  }, PING_EVERY);
}

/** True if `id`'s main box answers within the probation period. */
export async function answersOnProbation(id: string): Promise<boolean> {
  await new Promise(r => setTimeout(r, PROBATION - 1000));
  const record = running.get(id);
  if (!record) return true; // it failed or unloaded by itself: not a hang
  return record.main.peer.request("ping", undefined, 1000).then(() => true, () => false);
}

export const sandboxRunning = () => [...running.keys()];

/** Mark an extension as not answering (blocks then say so). */
export function markUnresponsive(id: string) {
  extensionsStore.update(id, { status: "não respondeu", error: "a extensão não respondeu" });
}

