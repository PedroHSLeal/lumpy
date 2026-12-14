// Markdown ↔ ProseMirror for a composed schema (idea 003). The handlers are the ones of
// services/markdown/remark (same output), made into factories over a schema so extensions can add nodes, marks
// and handlers. HTML blocks keep their raw text (see blocks.ts): a block whose extension is missing or broken
// is written back byte for byte.
import type { TableRow } from "mdast";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkFrontmatter from "remark-frontmatter";
import remarkStringify from "remark-stringify";
import { remarkProseMirror, toPmNode, toPmMark, fromProseMirror, fromPmNode, fromPmMark } from "@handlewithcare/remark-prosemirror";
import type { Node, NodeType, Schema } from "prosemirror-model";

import { plainText } from "@/services/prosemirror/plugins/shiki-code-block";
import { parseBlock, serializeBlock } from "./blocks";
import { mediaType } from "./media";

export type FromMarkdownHandlers = Record<string, (node: any, parent: any, state: any) => any>;
export type ToMarkdownHandlers = { nodes?: Record<string, any>, marks?: Record<string, any> };

export function baseFromMarkdown(schema: Schema): FromMarkdownHandlers {
  const n = schema.nodes, m = schema.marks;
  return {
    root: toPmNode(n.doc),
    heading: toPmNode(n.heading, (node: any) => ({ level: node.depth })),
    paragraph: toPmNode(n.paragraph),
    break: toPmNode(n.hard_break),
    // `![](src)`: an image, or a video/audio node by the file's extension (see media.ts)
    image: (node: any) => mediaType(schema, node.url).create({ src: node.url, title: node.title, alt: node.alt }),
    blockquote: toPmNode(n.blockquote),
    list(node: any, _: any, state: any) {
      const children = state.all(node);
      const nodeType = node.ordered ? n.ordered_list : n.bullet_list;
      return nodeType.createAndFill({ order: node.start ?? 1 }, children);
    },
    listItem: toPmNode(n.list_item),
    code: (node: any) => n.code_block.createAndFill({ language: node.lang }, node.value ? schema.text(node.value) : undefined),
    thematicBreak: toPmNode(n.horizontal_rule),
    imageReference: (node: any, _: any, state: any) => {
      const ref = state.definitionById.get(node.identifier.toUpperCase());
      return ref ? mediaType(schema, ref.url).create({ src: ref.url, title: ref.title, alt: node.alt }) : n.paragraph.create();
    },
    footnoteReference: (node: any, _: any, state: any) => {
      const ref = state.footnoteById.get(node.identifier.toUpperCase());
      return ref?.children == undefined ? n.paragraph.create() : ref.children.map((c: any) => state.all(c)).flat();
    },
    // a one-row table is just a tbody; otherwise the first row is the thead
    table: (node: any, _: any, state: any) => {
      const { thead, tbody, tr, th, td } = n;
      const [head, ...rows] = node.children;
      const row = (r: TableRow, cell: NodeType) => tr.create({}, r.children.map(c => cell.create({}, state.all(c))));
      const children = rows.length == 0
        ? [tbody.create({}, row(head, td))]
        : [thead.create({}, row(head, th)), tbody.create({}, rows.map((r: TableRow) => row(r, td)))];
      return n.table.create({}, children);
    },
    html: (node: any, parent: any) => parent?.type == "paragraph"
      ? schema.text(node.value)
      : n.html_block.create(parseBlock(node.value)),
    emphasis: toPmMark(m.em),
    strong: toPmMark(m.strong),
    link: toPmMark(m.link, (node: any) => ({ href: node.url, title: node.title })),
    inlineCode: toPmMark(m.code),
    delete: toPmMark(m.s),
  };
}

/** image, video and audio are all written as `![alt](src "title")` */
const media = fromPmNode("image", (node: Node) => ({ url: node.attrs.src, title: node.attrs.title, alt: node.attrs.alt }));

export function baseToMarkdown(): Required<ToMarkdownHandlers> {
  return {
    nodes: {
      doc: fromPmNode("root"),
      heading: fromPmNode("heading", (node: Node) => ({ depth: node.attrs.level })),
      paragraph: fromPmNode("paragraph"),
      horizontal_rule: fromPmNode("thematicBreak"),
      blockquote: fromPmNode("blockquote"),
      // "plaintext" is only the schema's default for a block without a language: back to a bare ``` fence
      code_block: fromPmNode("code", (node: Node) => ({
        lang: node.attrs.language && node.attrs.language !== plainText ? node.attrs.language : null,
        value: node.textContent,
      })),
      list_item: fromPmNode("listItem"),
      ordered_list: fromPmNode("list", (node: Node) => ({ ordered: true, start: node.attrs.order })),
      bullet_list: fromPmNode("list", () => ({ ordered: false })),
      table: fromPmNode("table"),
      image: media,
      video: media,
      audio: media,
      html_block: fromPmNode("html", (node: Node) => ({ value: serializeBlock(node) })),
    },
    marks: {
      em: fromPmMark("emphasis"),
      strong: fromPmMark("strong"),
      link: fromPmMark("link", (mark: any) => ({ url: mark.attrs.href, title: mark.attrs.title })),
    },
  };
}

export function createMarkdown(schema: Schema, fromMarkdown: FromMarkdownHandlers, toMarkdown: Required<ToMarkdownHandlers>) {
  const parser = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkFrontmatter)
    .use(remarkProseMirror, { schema, handlers: fromMarkdown as any })
    .freeze();
  const stringifier = unified().use(remarkStringify).freeze();

  return {
    async parse(markdown: string): Promise<Node> {
      return (await parser.process(markdown)).result as Node;
    },
    serialize(doc: Node): string {
      return stringifier.stringify(fromProseMirror(doc, { schema, nodeHandlers: toMarkdown.nodes, markHandlers: toMarkdown.marks } as any) as any);
    },
  };
}

export { toPmNode, toPmMark, fromPmNode, fromPmMark };
