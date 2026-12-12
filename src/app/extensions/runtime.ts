// The extension runtime (idea 003): discovers, loads, unloads, reloads, enables and disables extensions,
// contains their errors, resolves services, and reads and writes `.lumpy/extensions.json`.
//
// Built-ins load first, in order, so a user's registration with the same id stacks on top. User extensions
// are ES modules: a `.js` file directly in `.lumpy/` (id = file name without `.js`) or a folder directly in
// `.lumpy/` with an `index.js` (id = folder name). `.lumpy/data/` holds private data folders and never runs.
import { appEvents } from "../events";
import { extensionsStore, type Decision, type ExtensionMode, type ExtensionRecord, type ExtensionsFile } from "../stores/extensions";
import { isMobile } from "../stores/ui";
import { workspace, EXTENSION_FOLDER, type TreeFolder } from "../stores/workspace";
import { createHost, NormalModeOnlyError, type Host } from "./host";
import { getLoader, type LoadedModule } from "./loader";
import { modals, onFailure, services, servicesChanged, undoAll } from "./registry";
import {
  answersOnProbation, approvalDialog, describePermissions, isEmpty, markUnresponsive, normalizePermissions, probe,
  samePermissions, setHangHandler, startSandboxed, UnresponsiveError,
} from "../sandbox/sandboxed";

export type Builtin = {
  id: string,
  name: string,
  description: string,
  /** The extensions manager can't be turned off. */
  required?: boolean,
  activate(host: Host): void | Promise<void>,
};

export const EXTENSIONS_FILE = `${EXTENSION_FOLDER}/extensions.json`;
const RESERVED = ["data"];

type Loaded = { id: string, builtin: boolean, module?: LoadedModule };

const builtins: Builtin[] = [];
const loaded = new Map<string, Loaded>();
const activating = new Set<string>();
/** user extensions unloaded because a service they used went away: service name → ids */
const waitingForService = new Map<string, Set<string>>();
let decisions: ExtensionsFile = { sandboxByDefault: false, extensions: {} };
let hasDecisionsFile = false;
let unloading = new Set<string>();

// ── decisions (extensions.json) ──

async function readDecisions() {
  hasDecisionsFile = false;
  decisions = { sandboxByDefault: false, extensions: {} };
  if (!workspace.root) return;
  try {
    const parsed = JSON.parse(await workspace.read(EXTENSIONS_FILE));
    hasDecisionsFile = true;
    decisions = {
      sandboxByDefault: !!parsed.sandboxByDefault,
      extensions: typeof parsed.extensions == "object" && parsed.extensions ? parsed.extensions : {},
    };
  } catch { }
}

async function writeDecisions() {
  await workspace.write(EXTENSIONS_FILE, JSON.stringify(decisions, null, 2) + "\n");
  hasDecisionsFile = true;
}

export function decisionOf(id: string): Decision | undefined { return decisions.extensions[id]; }

export function effectiveMode(id: string): "normal" | "sandbox" {
  const mode = decisions.extensions[id]?.mode ?? "inherit";
  return mode == "inherit" ? (decisions.sandboxByDefault ? "sandbox" : "normal") : mode;
}

export const sandboxByDefault = () => decisions.sandboxByDefault;

// ── discovery ──

export type Discovered = { id: string, entry: string, files: string[] };

/** User extensions in `.lumpy/` (entries relative to `.lumpy/`). */
export function discover(config: TreeFolder | null = workspace.config): Discovered[] {
  if (!config) return [];
  const all = (folder: TreeFolder): string[] => [...folder.files.map(f => f.path), ...folder.folders.flatMap(all)];
  const out: Discovered[] = [];
  for (const file of config.files) {
    if (!file.name.endsWith(".js")) continue;
    out.push({ id: file.name.slice(0, -3), entry: file.name, files: [file.path] });
  }
  for (const folder of config.folders) {
    if (RESERVED.includes(folder.name)) continue;
    if (!folder.files.some(f => f.name == "index.js")) continue;
    out.push({ id: folder.name, entry: `${folder.name}/index.js`, files: all(folder) });
  }
  return out;
}

/** The extension that owns a `.lumpy` file (a top-level file, or the top-level folder it sits in). */
export function ownerOf(path: string): string | undefined {
  const relative = path.startsWith(`${EXTENSION_FOLDER}/`) ? path.slice(EXTENSION_FOLDER.length + 1) : path;
  const [first, ...rest] = relative.split("/");
  if (rest.length) return RESERVED.includes(first) ? undefined : first;
  return first.endsWith(".js") ? first.slice(0, -3) : undefined;
}

async function readConfigFiles(): Promise<Map<string, string>> {
  const files = new Map<string, string>();
  const walk = async (folder: TreeFolder) => {
    for (const file of folder.files) files.set(file.path.slice(EXTENSION_FOLDER.length + 1), await workspace.read(file.path));
    for (const sub of folder.folders) if (!(folder == workspace.config && RESERVED.includes(sub.name))) await walk(sub);
  };
  if (workspace.config) await walk(workspace.config);
  return files;
}

// ── load / unload ──

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : String(error);
}

/** Extensions between the start of their load and the end of their activation (for the missing-provider check). */
function pending(id: string) {
  activating.add(id);
  return () => { activating.delete(id); scheduleServiceCheck(); };
}

async function activate(id: string, run: (host: Host) => unknown) {
  scheduleServiceCheck();
  await run(createHost(id));
}

async function loadBuiltin(builtin: Builtin) {
  if (loaded.has(builtin.id)) return;
  extensionsStore.update(builtin.id, { status: "carregando" });
  loaded.set(builtin.id, { id: builtin.id, builtin: true });
  const done = pending(builtin.id);
  try {
    await activate(builtin.id, host => builtin.activate(host));
    if (!loaded.has(builtin.id)) return; // failed while activating
    extensionsStore.update(builtin.id, { status: "carregada" });
    appEvents.emit("extension-loaded", { id: builtin.id });
  } catch (error) {
    await fail(builtin.id, error);
  } finally {
    done();
  }
}

async function loadUser(found: Discovered, files?: Map<string, string>, interactive = false) {
  if (loaded.has(found.id)) return;
  const decision = decisions.extensions[found.id];
  const record = {
    id: found.id, builtin: false, name: found.id, description: "", files: found.files,
    mode: decision?.mode ?? "inherit" as ExtensionMode,
  };
  if (!decision) return extensionsStore.set({ ...record, status: "nova" });
  if (!decision.enabled) return extensionsStore.set({ ...record, status: "desligada" });
  if (effectiveMode(found.id) == "sandbox") return loadSandboxed(found, record, files, interactive);
  extensionsStore.set({ ...record, status: "carregando" });
  const entry: Loaded = { id: found.id, builtin: false };
  loaded.set(found.id, entry);
  const done = pending(found.id);
  try {
    const loader = await getLoader();
    entry.module = await loader.loadExtension(files ?? await readConfigFiles(), found.entry);
    const { module } = entry.module;
    if (module.meta) {
      extensionsStore.update(found.id, {
        name: String(module.meta.name ?? found.id),
        description: String(module.meta.description ?? ""),
      });
    }
    if (typeof module.default != "function") throw new Error("a extensão não exporta uma função default");
    await activate(found.id, host => module.default(host));
    if (!loaded.has(found.id)) return;
    extensionsStore.update(found.id, { status: "carregada" });
    appEvents.emit("extension-loaded", { id: found.id });
  } catch (error) {
    // already unloaded: it failed (and was marked) while loading; this is only the echo of that
    if (loaded.has(found.id)) await fail(found.id, error);
  } finally {
    done();
  }
}

/** A sandboxed user extension: read its permissions in a box with nothing granted, ask, then start its boxes. */
async function loadSandboxed(found: Discovered, record: Omit<ExtensionRecord, "status">, files: Map<string, string> | undefined, interactive: boolean) {
  extensionsStore.set({ ...record, status: "carregando", sandboxed: true });
  const entry: Loaded = { id: found.id, builtin: false };
  loaded.set(found.id, entry);
  const done = pending(found.id);
  try {
    const sources = Object.fromEntries(files ?? await readConfigFiles());
    const { permissions, meta } = await probe(sources, found.entry);
    const name = String(meta?.name ?? found.id);
    extensionsStore.update(found.id, { name, description: String(meta?.description ?? "") });
    const decision = decisions.extensions[found.id];
    const granted = normalizePermissions(decision?.granted);
    if (!isEmpty(permissions) && !samePermissions(permissions, granted)) {
      // declared permissions the user hasn't approved (new, or changed since): ask, or wait in the manager
      loaded.delete(found.id);
      extensionsStore.update(found.id, { status: "aguardando aprovação", permissions: describePermissions(permissions) });
      if (!interactive) return;
      if (await approvalDialog(name, permissions)) {
        decisions.extensions[found.id] = { ...decisions.extensions[found.id], enabled: true, mode: decisions.extensions[found.id]?.mode ?? "sandbox", granted: permissions as Record<string, unknown> };
        await writeDecisions();
        done();
        return loadSandboxed(found, record, files, false);
      }
      await runtime.setEnabled(found.id, false);
      return;
    }
    extensionsStore.update(found.id, { permissions: describePermissions(granted) });
    await startSandboxed(found.id, name, sources, found.entry, isEmpty(permissions) ? {} : granted);
    if (!loaded.has(found.id)) return;
    extensionsStore.update(found.id, { status: "carregada" });
    appEvents.emit("extension-loaded", { id: found.id });
  } catch (error) {
    // already unloaded: it failed (and was marked) while loading; this is only the echo of that
    if (loaded.has(found.id)) await fail(found.id, error);
  } finally {
    done();
  }
}

const isRequired = (id: string) => !!builtins.find(b => b.id == id)?.required;

/**
 * Unload an extension: the users of the services it provides first, then everything it registered, newest
 * first. Users come back on their own: right away if another provider is still there, otherwise when one
 * appears. The extensions manager is never unloaded this way (it must stay reachable).
 */
export async function unload(id: string) {
  const entry = loaded.get(id);
  if (!entry || unloading.has(id)) return;
  unloading.add(id);
  try {
    const orphaned = new Map<string, string[]>();
    for (const name of services.providedBy(id)) {
      // a provider lower in the stack never reached anyone
      if (services.providerOf(name) != id) continue;
      const users: string[] = [];
      for (const user of services.usersOf(name)) {
        if (user == id || !loaded.has(user) || isRequired(user)) continue;
        await unload(user);
        users.push(user);
      }
      if (users.length) orphaned.set(name, users);
    }
    loaded.delete(id);
    modals.closeAllOf(id);
    undoAll(id);
    services.forgetUser(id);
    entry.module?.unload();
    appEvents.emit("extension-unloaded", { id });
    for (const [name, users] of orphaned) {
      if (services.isProvided(name)) {
        queueMicrotask(() => { for (const user of users) void runtime.reload(user); });
        continue;
      }
      if (!waitingForService.has(name)) waitingForService.set(name, new Set());
      for (const user of users) {
        waitingForService.get(name)!.add(user);
        extensionsStore.update(user, { status: "aguardando serviço", error: `esperando \`${name}\`` });
      }
    }
  } finally {
    unloading.delete(id);
  }
}

// bring back users that were unloaded because this service went away
servicesChanged.on("provided", (name) => {
  const waiting = waitingForService.get(name);
  if (waiting?.size) {
    waitingForService.delete(name);
    queueMicrotask(() => { for (const user of waiting) void runtime.reload(user); });
  }
});

export async function fail(id: string, error: unknown) {
  const message = errorMessage(error);
  console.error(`[lumpy] extensão ${id} falhou:`, error);
  // the status first: what redraws while the registrations are undone (blocks, views) can say why
  // a normal-only call, made here or inside a sandbox box (the error crossed as a message)
  const call = error instanceof NormalModeOnlyError ? error.call : (error as any)?.name == "NormalModeOnlyError" ? String((error as any).call ?? message) : null;
  if (error instanceof UnresponsiveError) {
    extensionsStore.update(id, { status: "não respondeu", error: message });
  } else if (call) {
    extensionsStore.update(id, { status: "precisa do modo normal", error: call });
  } else {
    extensionsStore.update(id, { status: "erro", error: message });
  }
  await unload(id);
}

onFailure((owner, error) => { void fail(owner, error); });

// a pending `use()` that nothing will ever answer (missing provider or a cycle): fail the waiting extensions
let checkScheduled = false;
function scheduleServiceCheck() {
  if (checkScheduled) return;
  checkScheduled = true;
  setTimeout(() => {
    checkScheduled = false;
    if (!activating.size) return;
    const blocked = new Set(services.waiting().map(w => w.user));
    if ([...activating].every(id => blocked.has(id))) services.failWaiters([...activating]);
  }, 0);
}
servicesChanged.on("provided", () => scheduleServiceCheck());
servicesChanged.on("waiting", () => scheduleServiceCheck());

// ── liveness: recover from a sandbox box that stopped answering (see sandbox/sandboxed.ts) ──

let unidentifiedHangs = 0;
setHangHandler(async (ids) => {
  // every box shares one process: tear them all down, then restart one at a time on probation
  for (const id of ids) extensionsStore.update(id, { status: "carregando" });
  for (const id of [...ids].reverse()) await unload(id);
  await new Promise(r => setTimeout(r, 300));
  const healthy: string[] = [];
  let culprit: string | null = null;
  for (const id of ids) {
    extensionsStore.update(id, { status: "carregando" });
    await runtime.reload(id);
    // it didn't even answer its restart (already marked "não respondeu" and unloaded)
    if (extensionsStore.get(id)?.status == "não respondeu") { culprit = id; continue; }
    if (await answersOnProbation(id)) { healthy.push(id); continue; }
    culprit = id;
    markUnresponsive(id);
    for (const other of [...healthy, id].reverse()) await unload(other);
    markUnresponsive(id);
    await new Promise(r => setTimeout(r, 300));
    for (const other of healthy) await runtime.reload(other);
  }
  if (culprit) { unidentifiedHangs = 0; return; }
  // nobody hung on probation (a loop that starts later): after a second time, stop them all
  if (++unidentifiedHangs >= 2) {
    unidentifiedHangs = 0;
    for (const id of ids) markUnresponsive(id);
    for (const id of [...ids].reverse()) await unload(id);
  }
});

// ── public API ──

export const runtime = {
  registerBuiltins(list: Builtin[]) {
    for (const builtin of list) {
      builtins.push(builtin);
      extensionsStore.set({ id: builtin.id, builtin: true, name: builtin.name, description: builtin.description, status: "desligada", files: [] });
    }
  },

  /** Load the built-ins (before any workspace). */
  async start() {
    for (const builtin of builtins) await loadBuiltin(builtin);
  },

  /** After a workspace opened or reloaded: apply decisions, then (re)discover and load user extensions. */
  async loadWorkspace() {
    for (const id of [...loaded.keys()].reverse()) if (!loaded.get(id)!.builtin) await unload(id);
    extensionsStore.clearUser();
    waitingForService.clear();
    await readDecisions();
    for (const builtin of builtins) {
      const off = decisions.extensions[builtin.id]?.enabled === false && !builtin.required;
      if (off && loaded.has(builtin.id)) { await unload(builtin.id); extensionsStore.update(builtin.id, { status: "desligada" }); }
      if (!off && !loaded.has(builtin.id)) await loadBuiltin(builtin);
    }
    if (isMobile()) return;
    const found = discover();
    const files = await readConfigFiles();
    await Promise.all(found.map(f => loadUser(f, files)));
  },

  /** Reload one extension; `interactive` (a user action) may open the permissions dialog. */
  async reload(id: string, { interactive = false } = {}) {
    const builtin = builtins.find(b => b.id == id);
    for (const users of waitingForService.values()) users.delete(id);
    await unload(id);
    if (builtin) return loadBuiltin(builtin);
    await workspace.reload(false);
    const found = discover().find(f => f.id == id);
    if (found) await loadUser(found, undefined, interactive);
    else extensionsStore.remove(id);
  },

  /** Change a user extension's mode (inherit, normal, sandbox) and reload it. */
  async setMode(id: string, mode: ExtensionMode) {
    const previous = decisions.extensions[id];
    decisions.extensions[id] = { ...previous, enabled: previous?.enabled ?? true, mode };
    await writeDecisions();
    extensionsStore.update(id, { mode });
    if (decisions.extensions[id].enabled) await runtime.reload(id, { interactive: true });
  },

  /** "Recarregar extensões": reload every extension and pick up files added, changed or removed outside. */
  async reloadAll() {
    await workspace.reload();
    await runtime.loadWorkspace();
  },

  /**
   * Reload the extension that owns a `.lumpy` file (after saving it in the app). Any extension that is on gets
   * another try, whatever stopped it (an error, a hang, a normal-only call, a missing service); one that is off
   * or new stays as the user left it.
   */
  async reloadOwnerOf(path: string) {
    const id = ownerOf(path);
    if (!id) return;
    const status = extensionsStore.get(id)?.status;
    if (loaded.has(id) || (status && status != "nova" && status != "desligada")) return runtime.reload(id);
    await workspace.reload(false);
    const found = discover().find(f => f.id == id);
    if (found && !extensionsStore.get(id)) extensionsStore.set({ id, builtin: false, name: id, description: "", status: "nova", files: found.files });
  },

  async setEnabled(id: string, enabled: boolean, mode?: ExtensionMode) {
    const builtin = builtins.find(b => b.id == id);
    if (builtin?.required && !enabled) return;
    const previous = decisions.extensions[id];
    decisions.extensions[id] = { ...previous, enabled, mode: mode ?? previous?.mode ?? "inherit" };
    await writeDecisions();
    if (!enabled) {
      await unload(id);
      extensionsStore.update(id, { status: "desligada", mode: decisions.extensions[id].mode });
      return;
    }
    extensionsStore.update(id, { mode: decisions.extensions[id].mode });
    await runtime.reload(id, { interactive: true });
  },

  async setSandboxByDefault(value: boolean) {
    decisions.sandboxByDefault = value;
    await writeDecisions();
    await runtime.loadWorkspace();
  },

  /** Record a decision without loading (e.g. the starter extension the app creates). */
  async decide(id: string, decision: Decision) {
    decisions.extensions[id] = decision;
    await writeDecisions();
  },

  isLoaded: (id: string) => loaded.has(id),
  hasDecisionsFile: () => hasDecisionsFile,
  builtins: () => [...builtins],
};
