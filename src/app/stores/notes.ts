// The notes store: open notes (workspace-relative paths, in opening order), the active note, which notes have
// unsaved edits, the last save time and save error of each. The active file view registers a bridge so the
// host can get/set the active note's markdown and save it.
import { appEvents } from "../events";
import { createEmitter } from "../emitter";

export type NoteBridge = {
  getMarkdown(): Promise<string>,
  setMarkdown(markdown: string): Promise<void>,
  /** Write the active note to disk; resolves false when it failed (the error is in the store). */
  save(): Promise<boolean>,
};

const state = {
  open: [] as string[],
  active: null as string | null,
  dirty: new Set<string>(),
  savedAt: new Map<string, Date>(),
  /** The last save time seen on disk when the note was read (the "Modificado" field). */
  modifiedAt: new Map<string, Date>(),
  errors: new Map<string, string>(),
  bridge: null as NoteBridge | null,
  freshSave: null as string | null,
};

/** Fires "change" on any change of the notes state (for views that redraw). */
export const notesChanged = createEmitter<{ change: void }>();
const changed = () => notesChanged.emit("change", undefined);

export const notes = {
  get open() { return state.open as readonly string[]; },
  get active() { return state.active; },
  isOpen: (path: string) => state.open.includes(path),
  isDirty: (path: string) => state.dirty.has(path),
  savedAt: (path: string) => state.savedAt.get(path) ?? state.modifiedAt.get(path),
  error: (path: string) => state.errors.get(path),
  /** True right after a save of this note (the stamp animation). */
  isFreshSave: (path: string) => state.freshSave == path,

  /** Open (or switch to) a note. */
  activate(path: string) {
    if (!state.open.includes(path)) state.open.push(path);
    const changedActive = state.active != path;
    state.active = path;
    state.freshSave = null;
    changed();
    if (changedActive) appEvents.emit("note-opened", { path });
  },

  /** Remove a note from the open list (unsaved edits are dropped by whoever owns them). */
  close(path: string) {
    const index = state.open.indexOf(path);
    if (index < 0) return;
    state.open.splice(index, 1);
    state.dirty.delete(path);
    state.errors.delete(path);
    if (state.active == path) state.active = state.open[index] ?? state.open[index - 1] ?? null;
    changed();
    appEvents.emit("note-closed", { path });
    if (state.active) appEvents.emit("note-opened", { path: state.active });
  },

  /** Rename an open note's path (after a rename on disk). */
  rename(from: string, to: string) {
    const index = state.open.indexOf(from);
    if (index >= 0) state.open[index] = to;
    if (state.active == from) state.active = to;
    for (const map of [state.savedAt, state.modifiedAt, state.errors] as Map<string, any>[]) {
      if (map.has(from)) { map.set(to, map.get(from)); map.delete(from); }
    }
    if (state.dirty.delete(from)) state.dirty.add(to);
    changed();
  },

  setDirty(path: string, dirty: boolean) {
    if (dirty == state.dirty.has(path)) return;
    dirty ? state.dirty.add(path) : state.dirty.delete(path);
    if (dirty) state.freshSave = null;
    changed();
    if (dirty) appEvents.emit("note-changed", { path });
  },

  setModifiedAt(path: string, time: number) {
    state.modifiedAt.set(path, new Date(time));
    changed();
  },

  markSaved(path: string) {
    state.savedAt.set(path, new Date());
    state.errors.delete(path);
    state.dirty.delete(path);
    state.freshSave = path;
    changed();
    appEvents.emit("note-saved", { path });
  },

  markFailed(path: string, message: string) {
    state.errors.set(path, message);
    changed();
  },

  get bridge() { return state.bridge; },
  setBridge(bridge: NoteBridge | null) { state.bridge = bridge; },

  reset() {
    state.open = []; state.active = null; state.dirty.clear(); state.savedAt.clear();
    state.modifiedAt.clear(); state.errors.clear(); state.freshSave = null;
    changed();
  },
};
