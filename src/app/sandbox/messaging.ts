// The messaging layer between the app and a sandbox box (idea 003, ADR 0002): in-house, on MessageChannel, no
// dependency. Requests and replies; functions inside payloads cross as callbacks with ids (calling one sends a
// request back); `revoke()` drops every callback this side handed out; `close()` rejects pending calls (a box
// killed or unloaded); requests can time out.
//
// Self-contained (refers to nothing outside itself): the same function runs in the page and, as source text,
// inside every box.

export type Peer = {
  request(type: string, payload?: unknown, timeoutMs?: number): Promise<any>,
  /** Drop every callback this side handed to the other (their calls then fail with "função revogada"). */
  revoke(): void,
  close(): void,
  readonly closed: boolean,
};

export type Handlers = Record<string, (payload: any) => unknown>;

export function createPeer(port: MessagePort, handlers: Handlers): Peer {
  let nextId = 0;
  let nextFn = 0;
  let closed = false;
  const pending = new Map<number, { resolve: (v: unknown) => void, reject: (e: Error) => void }>();
  const functions = new Map<number, (...args: unknown[]) => unknown>();

  const plain = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value == "object" && Object.getPrototypeOf(value) === Object.prototype;

  const encode = (value: unknown): unknown => {
    if (typeof value == "function") {
      const id = ++nextFn;
      functions.set(id, value as (...args: unknown[]) => unknown);
      return { __lumpyFn: id };
    }
    if (Array.isArray(value)) return value.map(encode);
    if (plain(value)) {
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(value)) out[key] = encode(value[key]);
      return out;
    }
    return value;
  };

  const decode = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(decode);
    if (plain(value)) {
      if (typeof value.__lumpyFn == "number") {
        const id = value.__lumpyFn;
        return (...args: unknown[]) => request("__call", { fn: id, args });
      }
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(value)) out[key] = decode(value[key]);
      return out;
    }
    return value;
  };

  function request(type: string, payload?: unknown, timeoutMs?: number): Promise<any> {
    if (closed) return Promise.reject(new Error("box encerrada"));
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      try {
        port.postMessage({ kind: "req", id, type, payload: encode(payload) });
      } catch (error) {
        pending.delete(id);
        reject(error);
        return;
      }
      if (timeoutMs) setTimeout(() => { if (pending.delete(id)) reject(new Error("sem resposta")); }, timeoutMs);
    });
  }

  port.onmessage = async (event: MessageEvent) => {
    const data = event.data;
    if (!data || typeof data != "object") return;
    if (data.kind == "res") {
      const call = pending.get(data.id);
      if (!call) return;
      pending.delete(data.id);
      if (data.ok) call.resolve(decode(data.value));
      else call.reject(Object.assign(new Error(data.error), { name: data.name || "Error", call: data.call }));
      return;
    }
    if (data.kind != "req") return;
    try {
      let value: unknown;
      if (data.type == "__call") {
        const fn = functions.get(data.payload?.fn);
        if (!fn) throw new Error("função revogada");
        value = await fn(...(decode(data.payload.args) as unknown[]));
      } else {
        const handler = handlers[data.type];
        if (!handler) throw new Error(`pedido desconhecido: ${data.type}`);
        value = await handler(decode(data.payload));
      }
      if (!closed) port.postMessage({ kind: "res", id: data.id, ok: true, value: encode(value) });
    } catch (error: any) {
      if (!closed) port.postMessage({ kind: "res", id: data.id, ok: false, error: String(error?.message ?? error), name: error?.name, call: error?.call });
    }
  };

  return {
    request,
    revoke() { functions.clear(); },
    close() {
      if (closed) return;
      closed = true;
      for (const call of pending.values()) call.reject(new Error("box encerrada"));
      pending.clear();
      functions.clear();
      port.close();
    },
    get closed() { return closed; },
  };
}
