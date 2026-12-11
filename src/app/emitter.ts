// A tiny typed event emitter: the stores fire named events through it.

export type Listener<T> = (payload: T) => void;

export function createEmitter<Events extends Record<string, any>>() {
  const listeners = new Map<keyof Events, Set<Listener<any>>>();

  return {
    /** Subscribe; returns the unsubscribe function. */
    on<K extends keyof Events>(event: K, listener: Listener<Events[K]>): () => void {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(listener);
      return () => listeners.get(event)?.delete(listener);
    },
    emit<K extends keyof Events>(event: K, payload: Events[K]) {
      for (const listener of [...(listeners.get(event) ?? [])]) {
        try { listener(payload); }
        catch (error) { console.error(`[lumpy] listener de "${String(event)}" falhou`, error); }
      }
    },
  };
}

export type Emitter<Events extends Record<string, any>> = ReturnType<typeof createEmitter<Events>>;
