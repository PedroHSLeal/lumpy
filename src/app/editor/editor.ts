// Editor composition (idea 003). Assembles the ProseMirror schema, the markdown handlers, input rules, keymaps
// and plugins from the built-in editor registration plus every extension's. Any change to the set rebuilds the
// editor: each open note is serialized to markdown with the old composition (unsaved edits included), parsed
// again with the new one, and its cursor restored. Undo history is lost.
//
// It also keeps one EditorState per open note, so switching notes keeps unsaved edits, the cursor and undo
// (before the rewrite every switch reloaded the note from disk and lost them).
import { baseKeymap } from "prosemirror-commands";
import { dropCursor } from "prosemirror-dropcursor";
import { buildKeymap } from "prosemirror-example-setup";
import { gapCursor } from "prosemirror-gapcursor";
import { inputRules, InputRule } from "prosemirror-inputrules";
import { keymap } from "prosemirror-keymap";
import * as model from "prosemirror-model";
import { Schema } from "prosemirror-model";
import * as stateLib from "prosemirror-state";
import { EditorState, Selection, TextSelection, type Plugin } from "prosemirror-state";
import * as viewLib from "prosemirror-view";
import { EditorView } from "prosemirror-view";

import { specification } from "@/services/prosemirror/schema";
import { buildInputRules } from "@/services/prosemirror/input-rules";
import { highlightPlugin } from "@/services/prosemirror/plugins/shiki-code-block";

import { createEmitter } from "../emitter";
import { editorLib } from "../extensions/host";
import { editorChanged, editorRegistrations, reportFailure, type EditorRegistration } from "../extensions/registry";
import { notes } from "../stores/notes";
import { workspace } from "../stores/workspace";
import { flushBlocks, htmlBlockSpec, nodeViews } from "./blocks";
import { audioSpec, mediaViews, videoSpec } from "./media";
import { baseFromMarkdown, baseToMarkdown, createMarkdown, fromPmMark, fromPmNode, toPmMark, toPmNode } from "./markdown";

editorLib.value = {
  model, state: stateLib, view: viewLib, InputRule, inputRules, keymap,
  toPmNode, toPmMark, fromPmNode, fromPmMark,
};

type Composition = {
  schema: Schema,
  markdown: ReturnType<typeof createMarkdown>,
  plugins: Plugin[],
};

const resolve = <T,>(value: T | ((schema: Schema) => T) | undefined, schema: Schema) =>
  typeof value == "function" ? (value as (schema: Schema) => T)(schema) : value;

function compose(registrations: (EditorRegistration & { owner?: string })[]): Composition {
  const nodes: Record<string, any> = { ...(specification.nodes as Record<string, any>), html_block: htmlBlockSpec, video: videoSpec, audio: audioSpec };
  const marks: Record<string, any> = { ...(specification.marks as Record<string, any>) };
  for (const r of registrations) { Object.assign(nodes, r.nodes); Object.assign(marks, r.marks); }
  const schema = new Schema({ nodes, marks });

  const fromMarkdown = baseFromMarkdown(schema);
  const toMarkdown = baseToMarkdown();
  const extraRules: InputRule[] = [];
  const extraKeys: Plugin[] = [];
  const extraPlugins: Plugin[] = [];
  for (const r of registrations) {
    const guardOwner = <T,>(fn: () => T, fallback: T): T => {
      try { return fn(); } catch (error) { if (r.owner) reportFailure(r.owner, error, "editor.add"); return fallback; }
    };
    Object.assign(fromMarkdown, guardOwner(() => resolve(r.fromMarkdown, schema), {}));
    const out = guardOwner(() => resolve(r.toMarkdown as any, schema), {}) as any;
    Object.assign(toMarkdown.nodes, out?.nodes);
    Object.assign(toMarkdown.marks, out?.marks);
    extraRules.push(...guardOwner(() => resolve(r.inputRules, schema) ?? [], []));
    const keys = guardOwner(() => resolve(r.keymap, schema), undefined);
    if (keys) extraKeys.push(keymap(keys));
    extraPlugins.push(...guardOwner(() => resolve(r.plugins, schema) ?? [], []));
  }

  const plugins = [
    ...extraKeys,
    ...(extraRules.length ? [inputRules({ rules: extraRules })] : []),
    buildInputRules(schema),
    keymap(baseKeymap),
    keymap(buildKeymap(schema)),
    dropCursor(),
    gapCursor(),
    highlightPlugin,
    ...extraPlugins,
  ];
  return { schema, markdown: createMarkdown(schema, fromMarkdown, toMarkdown), plugins };
}

let composition = compose([]);
const states = new Map<string, EditorState>();
let current: { view: EditorView, path: string } | null = null;

/** Fires when the active editor's state changes (the toolbar re-marks its buttons). */
export const editorStateChanged = createEmitter<{ change: EditorState | null }>();

async function createState(markdown: string, selection?: { anchor: number, head: number }) {
  const doc = await composition.markdown.parse(markdown);
  const state = EditorState.create({ doc, plugins: composition.plugins });
  if (!selection) return state;
  const max = doc.content.size;
  const clamp = (n: number) => Math.max(0, Math.min(n, max));
  try {
    return state.apply(state.tr.setSelection(TextSelection.create(doc, clamp(selection.anchor), clamp(selection.head))));
  } catch {
    return state.apply(state.tr.setSelection(Selection.atStart(doc)));
  }
}

function dispatchFor(path: string) {
  return function (this: EditorView, tr: stateLib.Transaction) {
    const next = this.state.apply(tr);
    this.updateState(next);
    states.set(path, next);
    if (tr.docChanged) notes.setDirty(path, true);
    editorStateChanged.emit("change", next);
  };
}

/** Mount the editor for a note into `container`; returns the cleanup. */
export async function mountEditor(container: HTMLElement, path: string): Promise<() => void> {
  let state = states.get(path);
  if (!state) {
    const markdown = await workspace.read(path);
    notes.setModifiedAt(path, await workspace.lastModified(path));
    state = await createState(markdown);
    states.set(path, state);
  }
  if (!container.isConnected) return () => { };
  // the media views read the note's path when they draw: a rename changes `entry.path`
  const entry = { view: null as unknown as EditorView, path };
  const view: EditorView = new EditorView(container, {
    state,
    nodeViews: allNodeViews(() => entry.path),
    dispatchTransaction: dispatchFor(path),
  });
  entry.view = view;
  current = entry;
  notes.setBridge(bridge);
  editorStateChanged.emit("change", view.state);
  return () => {
    states.set(path, view.state);
    if (current?.view == view) { current = null; notes.setBridge(null); editorStateChanged.emit("change", null); }
    view.destroy();
  };
}

/** HTML blocks, and the images/videos/audio of the note at `notePath()` */
const allNodeViews = (notePath: () => string) => ({ ...nodeViews(), ...mediaViews(notePath) }) as any;

export function activeEditor() { return current; }

/** The markdown of the active editor (unsaved edits included). */
async function getMarkdown(): Promise<string> {
  if (!current) throw new Error("nenhuma nota aberta no editor");
  await flushBlocks(current.view);
  return composition.markdown.serialize(current.view.state.doc);
}

/** Replace the active note's content (it stays "não salvo"). */
async function setMarkdown(markdown: string) {
  if (!current) throw new Error("nenhuma nota aberta no editor");
  const doc = await composition.markdown.parse(markdown);
  const { view } = current;
  view.dispatch(view.state.tr.replaceWith(0, view.state.doc.content.size, doc.content));
}

/** Save the active note. Resolves false when writing failed (the note header shows the error). */
export async function saveActive(): Promise<boolean> {
  if (!current) return false;
  const { path } = current;
  try {
    await workspace.write(path, await getMarkdown());
  } catch (error) {
    console.error(error);
    notes.markFailed(path, error instanceof Error ? error.message : String(error));
    return false;
  }
  notes.markSaved(path);
  return true;
}

const bridge = { getMarkdown, setMarkdown, save: saveActive };

/** Forget a closed note's state (its unsaved edits are discarded). */
export function forgetNote(path: string) { states.delete(path); }

/** A note was renamed on disk. */
export function renameNote(from: string, to: string) {
  const state = states.get(from);
  if (state) { states.delete(from); states.set(to, state); }
  if (current?.path == from) current.path = to;
}

/** Run a toolbar command on the active editor and give it back the focus. */
export function runCommand(command: stateLib.Command) {
  if (!current) return false;
  const applied = command(current.view.state, current.view.dispatch, current.view);
  current.view.focus();
  return applied;
}

/** Recompose and rebuild every open note's state (keeping its content, unsaved edits and cursor). */
async function rebuild() {
  const previous = composition;
  const next = compose(editorRegistrations.all());
  const serialized = new Map<string, { markdown: string, selection: { anchor: number, head: number } }>();
  if (current) await flushBlocks(current.view);
  for (const [path, state] of states) {
    const live = current?.path == path ? current.view.state : state;
    serialized.set(path, { markdown: previous.markdown.serialize(live.doc), selection: { anchor: live.selection.anchor, head: live.selection.head } });
  }
  composition = next;
  for (const [path, { markdown, selection }] of serialized) {
    const state = await createState(markdown, selection);
    states.set(path, state);
    if (current?.path == path) {
      const entry = current;
      current.view.setProps({ state, nodeViews: allNodeViews(() => entry.path) });
      editorStateChanged.emit("change", state);
    }
  }
}

let rebuilding = Promise.resolve();
editorChanged.on("change", () => { rebuilding = rebuilding.then(rebuild, rebuild); });

export const editorSchema = () => composition.schema;
