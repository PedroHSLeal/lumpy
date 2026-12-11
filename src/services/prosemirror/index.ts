// Legacy (before idea 003): the Vue-era editor service, kept only for the paused ProseMirror benchmark in
// playground/pm-perf. The app's editor lives in src/app/editor.
import { baseKeymap } from "prosemirror-commands";
import { dropCursor } from "prosemirror-dropcursor";
import { buildKeymap } from "prosemirror-example-setup";
import { gapCursor } from "prosemirror-gapcursor";
import { keymap } from "prosemirror-keymap";
import { EditorState, Plugin, PluginKey, type Command } from "prosemirror-state";
import { EditorView, type NodeViewConstructor } from "prosemirror-view";

import { buildInputRules } from "./input-rules";
import { mySchema } from "./schema";
import { HtmlBlockView, HTML_BLOCK_ATTRIBUTE, HTML_BLOCK_NAMESPACE, HTML_BLOCK_PLACEHOLDER } from "./node-views/html-block";
import { markdownToProseMirror, proseMirrorToMarkdown, type Value } from "../markdown/remark";
import { getUntrustedHtmlBlock } from "../untrusted-code-extensions";
import { highlightPlugin } from "./plugins/shiki-code-block";

let defaultView: EditorView;

export { mySchema };

export const defaultNodeViews: { [node: string]: NodeViewConstructor } = {
  html_block: (...args) => new HtmlBlockView(...args),
};

// state atual do editor, exposto para a barra marcar o botão do bloco onde está o cursor
const currentState: { value: EditorState | null } = { value: null };

const editorStateTracker = new Plugin({
  view(view) {
    currentState.value = view.state;
    return {
      update(view) { currentState.value = view.state; },
      destroy() { if (currentState.value === view.state) currentState.value = null; },
    };
  },
});

export function useEditorState() {
  return { state: currentState };
}

// "não salvo": liga em qualquer transação que muda o documento e desliga quando o arquivo é gravado.
// Um state novo (arquivo aberto ou trocado) começa limpo.
const savedStateKey = new PluginKey<{ dirty: boolean }>("saved-state");

const savedStateTracker = new Plugin<{ dirty: boolean }>({
  key: savedStateKey,
  state: {
    init: () => ({ dirty: false }),
    apply: (tr, value) => tr.getMeta(savedStateKey) === "saved" ? { dirty: false } : tr.docChanged ? { dirty: true } : value,
  },
});

export function isDocDirty(state: EditorState | null) {
  return !!state && !!savedStateKey.getState(state)?.dirty;
}

export function markDocSaved(view?: EditorView) {
  let chosenView = view ?? defaultView;
  if (chosenView) chosenView.dispatch(chosenView.state.tr.setMeta(savedStateKey, "saved"));
}

// Só dependem do schema (fixo), então são criados uma vez e compartilhados por todos os states.
const plugins = [
  editorStateTracker,
  savedStateTracker,

  buildInputRules(mySchema),

  keymap(baseKeymap),

  keymap(buildKeymap(mySchema)),

  dropCursor(),
  gapCursor(),
  highlightPlugin
];

export function buildProsemirrorView(element: Element, state: EditorState, nodeViews: typeof defaultNodeViews) {
  defaultView = new EditorView(element, {
    state,
    nodeViews
  });

  return defaultView;
}

export async function buildProsemirrorState(content: Value) {
  return EditorState.create({
    doc: await markdownToProseMirror(content),
    plugins,
  })
}

export async function updateProsemirrorView(view: EditorView, content: Value) {
  let state = await buildProsemirrorState(content)
  view.updateState(state);
}

// troca o documento inteiro numa transação, sem criar um state novo: a nota continua marcada como
// "não salva" (updateProsemirrorView zera essa marca). É o que o host usa quando uma extensão edita a nota.
export async function replaceProsemirrorDoc(content: Value, view?: EditorView) {
  let chosenView = view ?? defaultView;
  let doc = await markdownToProseMirror(content);
  chosenView.dispatch(chosenView.state.tr.replaceWith(0, chosenView.state.doc.content.size, doc.content));
}

export async function getProsemirrorText(view?: EditorView) {
  let chosenView = view ?? defaultView;
  // markdown de cada bloco, por tag, na ordem em que aparecem no documento
  let outsideHtmlByTag: Map<string, string[]> = new Map();

  for (const childElement of chosenView.dom.children) {
    let tag = childElement.getAttributeNS(HTML_BLOCK_NAMESPACE, HTML_BLOCK_ATTRIBUTE.TAG);
    let position = childElement.getAttributeNS(HTML_BLOCK_NAMESPACE, HTML_BLOCK_ATTRIBUTE.POSITION);

    if (tag && position) {
      let result = getUntrustedHtmlBlock(tag)?.toMarkdown(childElement, childElement.firstElementChild, null) ?? "";

      if (!outsideHtmlByTag.has(tag)) outsideHtmlByTag.set(tag, []);
      outsideHtmlByTag.get(tag)!.push(`<${tag}>\n${result}\n</${tag}>`);
    }
  }

  let markdownContent = await proseMirrorToMarkdown(chosenView.state.doc);

  // uma única passada no texto, em vez de um replace no documento inteiro por bloco
  return markdownContent.replace(HTML_BLOCK_PLACEHOLDER.PATTERN, (placeholder, tag: string) =>
    outsideHtmlByTag.get(tag)?.shift() ?? placeholder);
}

// roda um comando do ProseMirror no editor e devolve o foco a ele, para continuar digitando
export function runCommand(command: Command, view?: EditorView) {
  let chosenView = view ?? defaultView;
  if (!chosenView) return false;

  let applied = command(chosenView.state, chosenView.dispatch, chosenView);
  chosenView.focus();
  return applied;
}

export function executeCommand(commandFn: (view: EditorView, state: EditorState, dispathFn: EditorView["dispatch"]) => unknown, view?: EditorView) {
  let chosenView = view ?? defaultView;

  let state = chosenView.state;
  let dispatch = chosenView.dispatch;

  commandFn(chosenView, state, dispatch);
}