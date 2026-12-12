// The code that runs inside every sandbox box (idea 003, ADR 0002). Self-contained: it is sent into the box as
// source text, together with the messaging layer, the ESM loader and the component kit.
//
// One box per role:
//   main    — runs the extension's default export with a host proxy: every call goes to the app.
//   probe   — only loads the module to read `export const permissions` (nothing granted, default not called).
//   view / file-view / block — the module is evaluated again and its default export run with a *capturing* host:
//             registrations are not sent, but the mount for this box's target is kept, then called with
//             (container, ctx). Module-level helpers and imports work; memory isn't shared with `main`
//             (use ctx.channel).
//   dialog  — the dialog's mount is evaluated from its source text at the end of the extension's entry file, so
//             the entry's top-level names and imports are in scope, plus `host`; the variables of the function
//             that opened it are not (they live in the main box).

type AnyFn = (...args: any[]) => any;

export function boxMain(createPeer: AnyFn, createLoader: AnyFn, defineKit: AnyFn, iconSets: unknown[]) {
  defineKit(iconSets);
  const loader = createLoader();
  let peer: any;
  const unloads: AnyFn[] = [];
  let mountCleanup: AnyFn | null = null;
  let blockApi: { container: HTMLElement, element: HTMLElement, toMarkdown?: AnyFn } | null = null;
  const channels = new Map<number, Set<AnyFn>>();

  // ── el(): the host's element helper, inside the box ──
  function el(tag: string, props?: any, ...children: any[]) {
    const element = document.createElement(tag);
    const isChild = (v: any) => v == null || v === false || typeof v != "object" || v instanceof Node || Array.isArray(v);
    if (props && !isChild(props)) {
      if (props.class) element.className = Array.isArray(props.class) ? props.class.filter(Boolean).join(" ") : props.class;
      for (const [name, value] of Object.entries(props.attrs ?? {})) {
        if (value === false || value == null) continue;
        element.setAttribute(name, value === true ? "" : String(value));
      }
      for (const [name, listener] of Object.entries(props.on ?? {})) element.addEventListener(name, listener as EventListener);
      if (props.text != undefined) element.textContent = props.text;
      if (typeof props.style == "string") element.style.cssText = props.style;
      else if (props.style) Object.assign(element.style, props.style);
      if (props.dataset) Object.assign(element.dataset, props.dataset);
    } else if (props !== undefined) children.unshift(props);
    for (const child of children.flat(Infinity)) {
      if (child == null || child === false) continue;
      element.append(child instanceof Node ? child : String(child));
    }
    return element;
  }

  // ── the host proxy ──
  function makeHost(capture: { kind: string, target: string, found?: any } | null) {
    // a call the extension doesn't await must not become an unhandled rejection in the box (the app already
    // handles failures such as normal-only calls); awaiting it still gets the error
    const call = (type: string, ...args: any[]) => {
      const result = peer.request(type, args);
      result.catch(() => { });
      return result;
    };
    const registration = (type: string, matches: (args: any[]) => any) => (...args: any[]) => {
      if (capture) { const found = matches(args); if (found) capture.found = found; return undefined; }
      return call(type, ...args);
    };
    // in a view/block/file-view box the default export runs again only to find a mount: its side effects are
    // the main box's job, so they resolve to nothing here
    const sideEffect = (type: string) => (...args: any[]) => capture ? Promise.resolve(undefined) : call(type, ...args);

    return {
      id: "",
      views: {
        add: registration("views.add", ([, view]) => capture?.kind == "view" && view?.id == capture.target ? view.mount : undefined),
        remove: sideEffect("views.remove"),
      },
      commands: { add: sideEffect("commands.add"), run: (id: string, ...args: any[]) => call("commands.run", id, ...args) },
      menus: { add: sideEffect("menus.add") },
      modals: {
        open: (mount: AnyFn, options?: any) => capture ? undefined : call("modals.open", String(mount), options ?? {}),
      },
      styles: { add: sideEffect("styles.add") },
      tokens: { set: sideEffect("tokens.set"), get: () => call("tokens.get") },
      fileViews: { add: registration("fileViews.add", ([ext, mount]) => capture?.kind == "file-view" && String(ext).replace(/^\./, "").toLowerCase() == capture.target ? mount : undefined) },
      blocks: { add: registration("blocks.add", ([block]) => capture?.kind == "block" && block?.tag == capture.target ? block : undefined) },
      workspace: {
        get handle(): never { throw Object.assign(new Error("workspace.handle só funciona no modo normal"), { name: "NormalModeOnlyError", call: "workspace.handle" }); },
        tree: () => call("workspace.tree"),
        read: (path: string) => call("workspace.read", path),
        write: (path: string, content: string) => call("workspace.write", path, content),
        create: (path: string, content?: string) => call("workspace.create", path, content),
        createFolder: (path: string) => call("workspace.createFolder", path),
        rename: (path: string, name: string) => call("workspace.rename", path, name),
        delete: (path: string) => call("workspace.delete", path),
        exists: (path: string) => call("workspace.exists", path),
      },
      editor: {
        getNotePath: () => call("editor.getNotePath"),
        getMarkdown: () => call("editor.getMarkdown"),
        setMarkdown: (markdown: string) => call("editor.setMarkdown", markdown),
        saveNote: () => call("editor.saveNote"),
        add: sideEffect("editor.add"),
        get lib(): never { throw Object.assign(new Error("editor.lib só funciona no modo normal"), { name: "NormalModeOnlyError", call: "editor.lib" }); },
      },
      data: {
        read: (path: string) => call("data.read", path),
        write: (path: string, content: string) => call("data.write", path, content),
        list: (path?: string) => call("data.list", path),
        delete: (path: string) => call("data.delete", path),
      },
      channels: {
        on: (listener: AnyFn) => {
          if (capture) return;
          channelListeners.push(listener);
          return call("channels.on");
        },
      },
      on: sideEffect("on"),
      onUnload: (fn: AnyFn) => { unloads.push(fn); },
      dom: { el },
      provide: sideEffect("provide"),
      use: (name: string) => call("use", name),
    };
  }

  const channelListeners: AnyFn[] = [];

  function channel(id: number) {
    if (!channels.has(id)) channels.set(id, new Set());
    return {
      send: (message: unknown) => { void peer.request("channel.send", { id, message }); },
      on: (listener: AnyFn) => { channels.get(id)!.add(listener); return () => channels.get(id)?.delete(listener); },
    };
  }

  // ── sizing: boxes in regions take their content's size ──
  function watchSize() {
    let last = "";
    const report = () => {
      const width = Math.ceil(document.body.scrollWidth);
      const height = Math.ceil(document.body.scrollHeight);
      const key = `${width}x${height}`;
      if (key == last) return;
      last = key;
      void peer.request("resize", { width, height }).catch(() => { });
    };
    new ResizeObserver(report).observe(document.body);
    report();
  }

  /** A dialog's mount, rebuilt from its source at the end of the entry file (its top-level scope). */
  async function dialogMount(files: Record<string, string>, entry: string, source: string, host: unknown) {
    // a method's source ("mount(c) { … }") isn't an expression: wrap it in an object
    const expression = /^(async\s+)?(function\b|\(|[\w$]+\s*=>)/.test(source.trim()) ? source : `({ ${source} })[Object.keys({ ${source} })[0]]`;
    const withDialog = { ...files, [entry]: `${files[entry]}\n;export const __lumpyDialog = (host) => (${expression});\n` };
    const { module } = await loader.loadExtension(withDialog, entry);
    return module.__lumpyDialog(host);
  }

  const handlers: Record<string, AnyFn> = {
    ping: () => "pong",
    async fonts(fonts: { family: string, weight?: string, style?: string, data: ArrayBuffer }[]) {
      for (const font of fonts) {
        try {
          const face = new FontFace(font.family, font.data, { weight: font.weight ?? "400", style: font.style ?? "normal" });
          (document as any).fonts.add(await face.load());
        } catch { }
      }
      return true;
    },
    tokens(values: Record<string, string>) {
      for (const [name, value] of Object.entries(values)) document.documentElement.style.setProperty(name, value);
      return true;
    },
    async load({ files, entry, role, target, content, source, ctx: info }: any) {
      if (role == "dialog") return run(await dialogMount(files, entry, source, makeHost(null)), document.body, info);
      const { module } = await loader.loadExtension(files, entry);
      if (role == "probe") return { permissions: module.permissions ?? null, meta: module.meta ?? null };
      if (role == "main") {
        if (typeof module.default != "function") throw new Error("a extensão não exporta uma função default");
        await module.default(makeHost(null));
        return true;
      }
      const capture = { kind: role, target, found: undefined as any };
      if (typeof module.default == "function") await module.default(makeHost(capture));
      if (!capture.found) throw new Error(`a extensão não registra ${role} ${target} dentro da box`);
      document.body.style.margin = "0";
      watchSize();
      if (role == "block") {
        const element = document.createElement(target);
        document.body.append(element);
        blockApi = { container: document.body, element, toMarkdown: capture.found.toMarkdown };
        return run((el: HTMLElement, ctx: unknown) => capture.found.init(el, content, ctx), element, info);
      }
      return run(capture.found, document.body, info);
    },
    "block.flush": () => {
      if (!blockApi?.toMarkdown) return null;
      const result = blockApi.toMarkdown(blockApi.container, blockApi.element);
      return result == null ? null : String(result);
    },
    "channel.open": ({ id, info }: any) => {
      const ch = channel(id);
      for (const listener of channelListeners) listener(ch, info);
      return true;
    },
    "channel.message": ({ id, message }: any) => {
      for (const listener of channels.get(id) ?? []) listener(message);
      return true;
    },
    async unload() {
      for (const fn of unloads.splice(0).reverse()) { try { await fn(); } catch { } }
      try { await mountCleanup?.(); } catch { }
      mountCleanup = null;
      return true;
    },
  };

  async function run(mount: AnyFn, container: HTMLElement, info: any) {
    const ctx: any = {
      extension: info?.extension ?? "",
      channel: channel(info?.channel ?? 0),
      path: info?.path,
      setMarkdown: (markdown: string) => { void peer.request("block.setMarkdown", String(markdown)); },
      close: () => { void peer.request("modal.close"); },
    };
    const cleanup = await mount(container, ctx);
    if (typeof cleanup == "function") mountCleanup = cleanup;
    return true;
  }

  addEventListener("message", (event) => {
    if (peer || event.data?.type != "lumpy-box-init" || !event.ports[0]) return;
    peer = createPeer(event.ports[0], handlers);
    void peer.request("ready");
  });
}
