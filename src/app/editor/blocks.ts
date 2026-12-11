// HTML blocks in the editor (idea 003). The block node keeps the block's raw markdown as parsed (tag,
// attributes, content). Saving uses the extension's result (`toMarkdown`, or what the block pushed with
// `ctx.setMarkdown`) only when it ran successfully, and otherwise writes the raw text byte for byte. Without a
// working extension the node view draws an error container: the tag, the reason and the raw content collapsed
// underneath. This replaces the placeholder-and-DOM-scrape save path (code review §1.9).
import type { Node, NodeSpec } from "prosemirror-model";
import type { EditorView, NodeView } from "prosemirror-view";

import { blocks, blocksChanged, mountGuarded, openChannel, reportFailure, type Cleanup } from "../extensions/registry";
import { extensionsStore } from "../stores/extensions";

export const htmlBlockSpec: NodeSpec = {
  group: "block",
  atom: true,
  selectable: true,
  draggable: false,
  attrs: {
    tag: { default: "" },
    /** the attribute text exactly as written (" a=\"1\"") */
    attrs: { default: "" },
    /** the content between the tags, exactly as written */
    content: { default: "" },
    /** the whole block exactly as written in the file */
    raw: { default: "" },
    /** the block's markdown content as last pushed or flushed by its extension; null = never */
    markdown: { default: null },
  },
  toDOM: (node) => ["div", { class: "html-block", "data-tag": node.attrs.tag }],
};

const FULL = /^<([A-Za-z][\w-]*)(\s[^>]*?)?>([\s\S]*)<\/\1\s*>\s*$/;
const LONE = /^<([A-Za-z][\w-]*)(\s[^>]*?)?\s*\/?>\s*$/;

/** Split a raw HTML block into tag, attribute text and content. Anything else keeps an empty tag. */
export function parseBlock(raw: string) {
  const full = FULL.exec(raw);
  if (full) return { tag: full[1], attrs: full[2] ?? "", content: full[3], raw };
  const lone = LONE.exec(raw);
  if (lone) return { tag: lone[1], attrs: lone[2] ?? "", content: "", raw };
  return { tag: "", attrs: "", content: "", raw };
}

/** The markdown of a block node: the extension's result when there is one, else the raw text. */
export function serializeBlock(node: Node) {
  const { tag, attrs, markdown, raw } = node.attrs;
  return markdown == null || !tag ? raw : `<${tag}${attrs}>\n${markdown}\n</${tag}>`;
}

/** Attributes of the raw block, as [name, value] pairs (for the element the block renders into). */
function attributePairs(text: string): [string, string][] {
  const out: [string, string][] = [];
  const pattern = /([^\s=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  for (const match of text.matchAll(pattern)) out.push([match[1], match[2] ?? match[3] ?? match[4] ?? ""]);
  return out;
}

const live = new Set<BlockView>();
/** why a tag has no working extension, after its extension failed */
const failures = new Map<string, string>();

export class BlockView implements NodeView {
  dom: HTMLElement;
  node: Node;
  private element: HTMLElement | null = null;
  private cleanup: Cleanup | null = null;
  private owner: string | null = null;
  /** markdown captured from the previous extension when it reloaded */
  private captured: string | null = null;
  /** init threw: this block's extension can't be trusted for its markdown */
  private initFailed = false;

  constructor(node: Node, private view: EditorView, private getPos: () => number | undefined) {
    this.node = node;
    this.dom = document.createElement("div");
    this.dom.className = "html-block";
    live.add(this);
    this.render(this.currentContent());
  }

  get tag(): string { return this.node.attrs.tag; }

  private currentContent() {
    return this.captured ?? (this.node.attrs.markdown != null ? String(this.node.attrs.markdown) : this.node.attrs.content);
  }

  private render(content: string) {
    this.teardown();
    this.dom.dataset.tag = this.tag || "html";
    this.dom.replaceChildren();
    const definition = this.tag ? blocks.get(this.tag) : undefined;
    if (!definition) return this.renderError(this.tag ? failures.get(this.tag) ?? `nenhuma extensão registra <${this.tag}>` : "bloco HTML sem tag");

    const element = document.createElement(this.tag);
    for (const [name, value] of attributePairs(this.node.attrs.attrs)) {
      try { element.setAttribute(name, value); } catch { }
    }
    this.dom.append(element);
    this.element = element;
    this.owner = definition.owner;
    failures.delete(this.tag);
    const ctx = {
      channel: openChannel(definition.owner, "block", this.tag),
      extension: definition.owner,
      setMarkdown: (markdown: string) => this.push(markdown),
    };
    this.initFailed = false;
    this.cleanup = mountGuarded(definition.owner, `bloco <${this.tag}>`, (el, c) => {
      try {
        const result = definition.init(el, content, c);
        if (result instanceof Promise) result.catch(() => { this.initFailed = true; });
        return result;
      } catch (error) {
        this.initFailed = true;
        throw error;
      }
    }, element, ctx);
  }

  private renderError(reason: string) {
    this.dom.classList.add("html-block-error");
    const head = document.createElement("div");
    head.className = "html-block-error-head";
    head.setAttribute("role", "alert");
    head.textContent = `<${this.tag || "?"}> · ${reason}`;
    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "conteúdo do bloco";
    const pre = document.createElement("pre");
    pre.textContent = this.node.attrs.markdown != null ? serializeBlock(this.node) : this.node.attrs.raw;
    details.append(summary, pre);
    this.dom.append(head, details);
  }

  private teardown() {
    this.dom.classList.remove("html-block-error");
    this.cleanup?.();
    this.cleanup = null;
    this.element = null;
    this.owner = null;
  }

  /** `ctx.setMarkdown`: store the block's current markdown in the document (it becomes an unsaved change). */
  private push(markdown: string) {
    const pos = this.getPos();
    if (pos == undefined || String(markdown) === this.node.attrs.markdown) return;
    this.view.dispatch(this.view.state.tr.setNodeMarkup(pos, undefined, { ...this.node.attrs, markdown: String(markdown) }));
  }

  /** Ask the extension for the block's markdown now (`toMarkdown`). Null when it has none or it failed. */
  flush(): string | null {
    const definition = this.tag ? blocks.get(this.tag) : undefined;
    if (!definition?.toMarkdown || !this.element || definition.owner != this.owner || this.initFailed) return this.captured;
    try {
      const result = definition.toMarkdown(this.dom, this.element);
      return result == null ? this.captured : String(result);
    } catch (error) {
      reportFailure(definition.owner, error, `toMarkdown de <${this.tag}>`);
      return this.captured;
    }
  }

  /** The final flush of a sandboxed block (asked of its box); null when it doesn't answer. */
  async flushAsync(): Promise<string | null> {
    const definition = this.tag ? blocks.get(this.tag) : undefined;
    if (!definition?.toMarkdownAsync || !this.element || this.initFailed) return null;
    try {
      const result = await Promise.race([definition.toMarkdownAsync(this.element), new Promise(r => setTimeout(() => r(null), 1000))]);
      return result == null ? null : String(result);
    } catch { return null; }
  }

  /** The tag's extension changed (loaded, reloaded or unloaded): capture with the old code, re-render. */
  reloadWith(previous: { owner: string, toMarkdown?: (container: HTMLElement, element: HTMLElement) => unknown } | undefined) {
    // capture with the old code only from a block that initialised fine, of an extension that didn't fail
    const failed = this.initFailed || extensionsStore.get(previous?.owner ?? "")?.status == "erro";
    if (previous?.toMarkdown && this.element && previous.owner == this.owner && !failed) {
      try {
        const result = previous.toMarkdown(this.dom, this.element);
        if (result != null) this.captured = String(result);
      } catch { }
    }
    this.render(this.currentContent());
  }

  update(node: Node) {
    if (node.type != this.node.type || node.attrs.tag != this.node.attrs.tag || node.attrs.raw != this.node.attrs.raw) return false;
    this.node = node;
    return true;
  }

  stopEvent() { return true; }
  ignoreMutation() { return true; }

  destroy() {
    this.teardown();
    live.delete(this);
  }
}

blocksChanged.on("change", ({ tag, previous }) => {
  if (previous && !blocks.get(tag)) {
    const record = extensionsStore.get(previous.owner);
    if (record?.status == "erro") failures.set(tag, `a extensão falhou — ${record.error ?? "erro"}`);
    else if (record?.status == "não respondeu") failures.set(tag, "a extensão não respondeu");
    else if (record?.status == "precisa do modo normal") failures.set(tag, `a extensão precisa do modo normal (${record.error})`);
    else if (record?.status == "carregando") failures.set(tag, "a extensão está recarregando");
    else failures.delete(tag);
  }
  for (const view of [...live]) if (view.tag == tag) view.reloadWith(previous);
});

/** Before saving: write every live block's flushed markdown into the document of `view`. */
export async function flushBlocks(view: EditorView) {
  const flushed = new Map<BlockView, string | null>();
  for (const block of live) {
    if ((block as any).view != view) continue;
    flushed.set(block, block.flush() ?? await block.flushAsync());
  }
  let tr = view.state.tr;
  let changed = false;
  for (const [block, markdown] of flushed) {
    const pos = (block as any).getPos() as number | undefined;
    if (pos == undefined) continue;
    if (markdown == null || markdown === block.node.attrs.markdown) continue;
    tr = tr.setNodeMarkup(pos, undefined, { ...block.node.attrs, markdown });
    changed = true;
  }
  if (changed) view.dispatch(tr);
}

export function nodeViews() {
  return { html_block: (node: Node, view: EditorView, getPos: () => number | undefined) => new BlockView(node, view, getPos) };
}
