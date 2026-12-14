// The "/" menu. Typing "/" at the start of a word (start of the block, or after a space) opens a panel under
// the cursor with what can be done there: insert a new block below the current one, turn the current block
// into another type, or insert an extension's HTML block. What is typed after the "/" filters the list
// (accents and case ignored); ↑/↓ pick, Enter/Tab run, Esc closes, and so do leaving the editor, a space
// right after the "/" (or two in a row) and moving the cursor away. With nothing matching the panel hides and
// the keys work as usual. Running an item first removes the "/query" text.
//
// In an empty block (only the "/query" in it) "insert" replaces the block itself, so the "transform" group,
// which would do the same, is left out.
import { setBlockType, wrapIn } from "prosemirror-commands";
import type { Node, Schema } from "prosemirror-model";
import { NodeSelection, Plugin, PluginKey, Selection, TextSelection, type Command, type EditorState, type Transaction } from "prosemirror-state";
import type { EditorView } from "prosemirror-view";

import { el } from "../dom";
import { blocks } from "../extensions/registry";
import { parseBlock } from "./blocks";
import { isHeadingActive, isListActive, toggleList } from "./commands";

export type SlashGroup = "insert" | "extension" | "transform";

export type SlashItem = {
  id: string,
  group: SlashGroup,
  label: string,
  icon: string,
  /** the markdown it stands for ("##", "1.", "<tag>") */
  hint?: string,
  keywords: string[],
  run(view: EditorView): void,
};

export const GROUP_LABELS: Record<SlashGroup, string> = {
  insert: "Inserir bloco",
  extension: "Blocos de extensões",
  transform: "Transformar este bloco em",
};

type SlashState = { active: false } | { active: true, from: number, query: string, selected: number };
type Meta = { open: number } | { close: true } | { select: number };

const INACTIVE: SlashState = { active: false };
/** How many results the panel shows before it scrolls. */
const VISIBLE_ITEMS = 3;
export const slashKey = new PluginKey<SlashState>("slash-menu");

// ── the items ──

type BlockKind = { id: string, label: string, icon: string, hint?: string, keywords: string[] };

const HEADINGS = [1, 2, 3, 4, 5, 6];

const KINDS: BlockKind[] = [
  { id: "paragraph", label: "Texto", icon: "material-symbols:notes", keywords: ["paragrafo", "texto", "paragraph", "text"] },
  ...HEADINGS.map(level => ({
    id: `heading-${level}`, label: `Título ${level}`, icon: `material-symbols:format-h${level}`, hint: "#".repeat(level),
    keywords: ["titulo", "cabecalho", "heading", `h${level}`],
  })),
  { id: "bullet_list", label: "Lista com marcadores", icon: "material-symbols:format-list-bulleted", hint: "*", keywords: ["lista", "marcadores", "bullet", "list", "ul"] },
  { id: "ordered_list", label: "Lista numerada", icon: "material-symbols:format-list-numbered", hint: "1.", keywords: ["lista", "numerada", "numbered", "ordered", "list", "ol"] },
  { id: "blockquote", label: "Citação", icon: "material-symbols:format-quote", hint: ">", keywords: ["citacao", "quote", "blockquote"] },
  { id: "code_block", label: "Bloco de código", icon: "material-symbols:code-blocks", hint: "```", keywords: ["codigo", "code", "pre"] },
  { id: "horizontal_rule", label: "Linha horizontal", icon: "material-symbols:horizontal-rule", hint: "---", keywords: ["linha", "divisoria", "separador", "hr", "rule", "divider"] },
];

/** A new, empty block of a kind (null when the schema lacks it). */
function createBlock(schema: Schema, id: string): Node | null {
  const n = schema.nodes;
  if (id.startsWith("heading-")) return n.heading?.create({ level: Number(id.slice(8)) }) ?? null;
  switch (id) {
    case "paragraph": return n.paragraph.create();
    case "bullet_list": return n.bullet_list?.createAndFill() ?? null;
    case "ordered_list": return n.ordered_list?.createAndFill({ order: 1 }) ?? null;
    case "blockquote": return n.blockquote?.createAndFill() ?? null;
    case "code_block": return n.code_block?.create() ?? null;
    case "horizontal_rule": return n.horizontal_rule?.create() ?? null;
  }
  return null;
}

/** The command that turns the cursor's block into a kind, and whether it already is one. */
function transformOf(schema: Schema, id: string): { command: Command, already: (state: EditorState) => boolean } | null {
  const n = schema.nodes;
  if (id.startsWith("heading-")) {
    const level = Number(id.slice(8));
    return n.heading ? { command: setBlockType(n.heading, { level }), already: isHeadingActive(level) } : null;
  }
  switch (id) {
    case "paragraph": return { command: setBlockType(n.paragraph), already: s => s.selection.$from.parent.type == n.paragraph };
    case "bullet_list":
    case "ordered_list": return n[id] ? { command: toggleList(id), already: isListActive(id) } : null;
    case "blockquote": return n.blockquote ? { command: wrapIn(n.blockquote), already: s => inside(s, "blockquote") } : null;
    case "code_block": return n.code_block ? { command: setBlockType(n.code_block), already: s => s.selection.$from.parent.type == n.code_block } : null;
  }
  return null;
}

function inside(state: EditorState, type: string) {
  const { $from } = state.selection;
  for (let depth = $from.depth; depth > 0; depth--) if ($from.node(depth).type.name == type) return true;
  return false;
}

/** The cursor is in an empty top-level paragraph: inserting replaces it. */
function inEmptyTopParagraph(state: EditorState) {
  const { $from } = state.selection;
  return $from.depth == 1 && $from.parent.type == state.schema.nodes.paragraph && $from.parent.content.size == 0;
}

/**
 * Insert nodes below the cursor's top-level block (or in place of an empty paragraph). The cursor goes into the
 * first one it can enter; a block it can't (a rule, an HTML block) is selected instead, unless a block follows
 * (Enter on a selected block opens a paragraph after it, so the note doesn't get an empty one at its end).
 */
export function insertBlocks(view: EditorView, nodes: Node[]) {
  const { state } = view;
  const { $from } = state.selection;
  let tr = state.tr;
  let at: number;
  if (inEmptyTopParagraph(state)) {
    at = $from.before(1);
    tr = tr.replaceWith(at, $from.after(1), nodes);
  } else {
    at = $from.depth >= 1 ? $from.after(1) : $from.pos;
    tr = tr.insert(at, nodes);
  }
  const end = at + nodes.reduce((size, node) => size + node.nodeSize, 0);
  const inside = Selection.findFrom(tr.doc.resolve(at), 1, true);
  const selection = inside && inside.from < end ? inside
    : nodes[0].isAtom && !tr.doc.resolve(end).nodeAfter ? NodeSelection.create(tr.doc, at)
      : inside ?? Selection.atEnd(tr.doc);
  view.dispatch(tr.setSelection(selection).scrollIntoView());
}

/** Every item that can run where the "/" is, in display order (not yet filtered by the query). */
export function slashItems(state: EditorState): SlashItem[] {
  const schema = state.schema;
  const items: SlashItem[] = [];
  for (const kind of KINDS) {
    if (!createBlock(schema, kind.id)) continue;
    items.push({
      ...kind, id: `insert:${kind.id}`, group: "insert",
      run: view => { const node = createBlock(view.state.schema, kind.id); if (node) insertBlocks(view, [node]); },
    });
  }
  if (schema.nodes.html_block) {
    for (const tag of blocks.tags()) {
      const definition = blocks.get(tag)!;
      const name = typeof definition.name == "string" && definition.name.trim() ? definition.name.trim() : tag;
      items.push({
        id: `extension:${tag}`, group: "extension", label: name, icon: "material-symbols:extension-outline", hint: `<${tag}>`,
        keywords: [tag, definition.owner, "extensao", "bloco", "html", "block"],
        run: view => {
          const template = definition.template == null ? "" : String(definition.template).replace(/^\n+|\n+$/g, "");
          const raw = template ? `<${tag}>\n${template}\n</${tag}>` : `<${tag}>\n</${tag}>`;
          insertBlocks(view, [view.state.schema.nodes.html_block.create(parseBlock(raw))]);
        },
      });
    }
  }
  if (!inEmptyTopParagraph(state)) {
    for (const kind of KINDS) {
      const transform = transformOf(schema, kind.id);
      if (!transform || transform.already(state) || !transform.command(state)) continue;
      items.push({
        ...kind, id: `transform:${kind.id}`, group: "transform",
        run: view => { transformOf(view.state.schema, kind.id)?.command(view.state, view.dispatch, view); },
      });
    }
  }
  return items;
}

const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Items whose label or keywords contain every word of the query; labels that start with it come first. */
export function filterItems(items: SlashItem[], query: string): SlashItem[] {
  const words = normalize(query).split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  const whole = normalize(query).trim();
  const matches = items.filter(item => {
    const haystack = normalize([item.label, ...item.keywords].join(" "));
    return words.every(word => haystack.includes(word));
  });
  const rank = (item: SlashItem) => normalize(item.label).startsWith(whole) ? 0 : 1;
  const order: SlashGroup[] = ["insert", "extension", "transform"];
  return matches
    .map((item, index) => ({ item, index }))
    .sort((a, b) => order.indexOf(a.item.group) - order.indexOf(b.item.group) || rank(a.item) - rank(b.item) || a.index - b.index)
    .map(({ item }) => item);
}

// ── the plugin ──

/** The items on screen for a state: the query's matches, computed against the note without the "/query". */
const shown = new WeakMap<EditorState, SlashItem[]>();
export function visibleItems(state: EditorState): SlashItem[] {
  const slash = slashKey.getState(state);
  if (!slash?.active) return [];
  let items = shown.get(state);
  if (!items) {
    const bare = state.apply(state.tr.delete(slash.from, state.selection.head));
    items = filterItems(slashItems(bare), slash.query);
    shown.set(state, items);
  }
  return items;
}

function selectedIndex(state: EditorState) {
  const slash = slashKey.getState(state);
  const count = visibleItems(state).length;
  if (!slash?.active || !count) return -1;
  return ((slash.selected % count) + count) % count;
}

const close = (view: EditorView) => view.dispatch(view.state.tr.setMeta(slashKey, { close: true } satisfies Meta));

/** Remove the "/query" text and run the item. */
export function runItem(view: EditorView, item: SlashItem) {
  const slash = slashKey.getState(view.state);
  if (slash?.active) view.dispatch(view.state.tr.delete(slash.from, view.state.selection.head).setMeta(slashKey, { close: true } satisfies Meta));
  item.run(view);
  view.focus();
}

/** What a "/" typed at `pos` would see before it: true at a block's start or after whitespace. */
function startsWord(state: EditorState, pos: number) {
  const $pos = state.doc.resolve(pos);
  if (!$pos.parent.isTextblock || $pos.parent.type.spec.code) return false;
  if ($pos.parentOffset == 0) return true;
  const before = $pos.parent.textBetween($pos.parentOffset - 1, $pos.parentOffset, undefined, "￼");
  return /\s/.test(before);
}

function nextState(tr: Transaction, value: SlashState, state: EditorState): SlashState {
  const meta = tr.getMeta(slashKey) as Meta | undefined;
  if (meta && "close" in meta) return INACTIVE;
  if (meta && "open" in meta) return { active: true, from: meta.open, query: "", selected: 0 };
  if (!value.active) return value;
  if (meta && "select" in meta) return { ...value, selected: meta.select };

  const from = tr.mapping.map(value.from, -1);
  const { selection } = state;
  if (!selection.empty || selection.head <= from || from >= state.doc.content.size) return INACTIVE;
  const $slash = state.doc.resolve(from);
  if ($slash.parent != selection.$head.parent) return INACTIVE;
  const text = $slash.parent.textBetween($slash.parentOffset, selection.$head.parentOffset, undefined, "￼");
  if (!text.startsWith("/") || text.includes("￼")) return INACTIVE;
  const query = text.slice(1);
  // a space right after the "/", or two in a row: it's prose, not a command
  if (/^\s|\s\s/.test(query)) return INACTIVE;
  return { active: true, from, query, selected: query == value.query ? value.selected : 0 };
}

/** The panel under the cursor (one per editor view). */
class SlashPanel {
  private panel: HTMLElement;
  private static count = 0;
  private prefix = `slash-menu-${++SlashPanel.count}`;
  private reposition = () => this.place();

  constructor(private view: EditorView) {
    this.panel = el("div", {
      class: "slash-menu",
      attrs: { role: "listbox", "aria-label": "Comandos", id: this.prefix },
      // keep the editor's focus (and selection) while clicking an item
      on: { mousedown: (event: Event) => event.preventDefault() },
    });
    this.panel.hidden = true;
    document.body.append(this.panel);
    window.addEventListener("scroll", this.reposition, true);
    window.addEventListener("resize", this.reposition);
    this.update(view);
  }

  update(view: EditorView, previous?: EditorState) {
    this.view = view;
    const state = view.state;
    if (previous && slashKey.getState(previous) == slashKey.getState(state) && previous.doc == state.doc) return;
    const items = visibleItems(state);
    if (!items.length) { this.panel.hidden = true; this.panel.replaceChildren(); return; }
    this.draw(items, selectedIndex(state));
    this.panel.hidden = false;
    this.fit();
    this.panel.querySelector(".selected")?.scrollIntoView({ block: "nearest" });
    this.place();
  }

  /** As tall as the first VISIBLE_ITEMS results (their group labels included); the rest scrolls. */
  private fit() {
    const options = this.panel.querySelectorAll<HTMLElement>("[role=option]");
    if (options.length <= VISIBLE_ITEMS) { this.panel.style.maxHeight = ""; return; }
    const last = options[VISIBLE_ITEMS - 1];
    const style = getComputedStyle(this.panel);
    const edge = (side: "Top" | "Bottom") => parseFloat(style[`border${side}Width`]) || 0;
    // offsetTop counts from inside the top border (the panel, fixed, is the options' offsetParent)
    const height = edge("Top") + last.offsetTop + last.offsetHeight + (parseFloat(style.paddingBottom) || 0) + edge("Bottom");
    this.panel.style.maxHeight = `${height}px`;
  }

  private draw(items: SlashItem[], selected: number) {
    const groups = new Map<SlashGroup, HTMLElement[]>();
    items.forEach((item, index) => {
      const option = el("div", {
        class: ["slash-item", index == selected && "selected"],
        attrs: { role: "option", id: `${this.prefix}-${index}`, "aria-selected": String(index == selected) },
        on: {
          mousemove: () => { if (selectedIndex(this.view.state) != index) this.view.dispatch(this.view.state.tr.setMeta(slashKey, { select: index } satisfies Meta)); },
          click: () => runItem(this.view, item),
        },
      },
      el("lmp-icon", { attrs: { name: item.icon, size: 20 } }),
      el("span", { class: "slash-label", text: item.label }),
      item.hint && el("span", { class: "slash-hint", attrs: { "aria-hidden": "true" }, text: item.hint }));
      if (!groups.has(item.group)) groups.set(item.group, []);
      groups.get(item.group)!.push(option);
    });
    this.panel.replaceChildren(...[...groups].map(([group, options]) => {
      const labelId = `${this.prefix}-${group}`;
      return el("div", { class: "slash-group", attrs: { role: "group", "aria-labelledby": labelId } },
        el("div", { class: "slash-group-label", attrs: { id: labelId, role: "presentation" }, text: GROUP_LABELS[group] }),
        options);
    }));
  }

  private place() {
    const slash = slashKey.getState(this.view.state);
    if (this.panel.hidden || !slash?.active) return;
    let coords: { left: number, top: number, bottom: number };
    try { coords = this.view.coordsAtPos(slash.from); } catch { return; }
    const margin = 8;
    const { offsetWidth: width, offsetHeight: height } = this.panel;
    const below = coords.bottom + 4;
    const top = below + height > window.innerHeight - margin && coords.top - height - 4 >= margin ? coords.top - height - 4 : below;
    this.panel.style.top = `${Math.max(margin, top)}px`;
    this.panel.style.left = `${Math.max(margin, Math.min(coords.left, window.innerWidth - width - margin))}px`;
  }

  destroy() {
    window.removeEventListener("scroll", this.reposition, true);
    window.removeEventListener("resize", this.reposition);
    this.panel.remove();
  }
}

export function slashMenuPlugin() {
  return new Plugin<SlashState>({
    key: slashKey,
    state: {
      init: () => INACTIVE,
      apply: (tr, value, _previous, state) => nextState(tr, value, state),
    },
    view: view => new SlashPanel(view),
    props: {
      handleTextInput(view, from, to, text) {
        if (text != "/" || from != to || !startsWord(view.state, from)) return false;
        // the cursor goes after the "/" (the view's own selection may not have caught up with a click yet)
        const tr = view.state.tr.insertText("/", from, to);
        view.dispatch(tr.setSelection(TextSelection.create(tr.doc, from + 1)).setMeta(slashKey, { open: from } satisfies Meta));
        return true;
      },
      handleDOMEvents: {
        blur(view) {
          if (slashKey.getState(view.state)?.active) close(view);
          return false;
        },
      },
    },
  });
}

/** The panel's keys. They only act while it shows items, so Enter and the arrows work as usual otherwise. */
export function slashKeymap(): Record<string, Command> {
  const whenShown = (fn: (view: EditorView, items: SlashItem[]) => void): Command => (state, dispatch, view) => {
    const items = visibleItems(state);
    if (!items.length || !view) return false;
    if (dispatch) fn(view, items);
    return true;
  };
  const move = (step: 1 | -1) => whenShown(view => view.dispatch(view.state.tr.setMeta(slashKey, { select: selectedIndex(view.state) + step } satisfies Meta)));
  const run = whenShown((view, items) => runItem(view, items[selectedIndex(view.state)]));
  return {
    ArrowDown: move(1),
    ArrowUp: move(-1),
    Enter: run,
    Tab: run,
    Escape: whenShown(close),
  };
}
