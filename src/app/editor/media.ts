// Images, videos and audio inside a note. Markdown has one syntax for all of them, `![alt](src "title")`; the
// file's extension picks the node: `image`, `video` or `audio` (all inline, like the mdast image they come from,
// and all written back as that same `![alt](src)`).
//
// A `src` that is a URL (https:, data:, blob:…) is used as is. Anything else is a file in the vault: relative to
// the note's folder, or to the vault root when it starts with "/". When that file doesn't exist, the vault root
// and then a file with the same name anywhere in the vault (if only one has it) are tried, the way notes copied
// from other tools often point. The node view reads the file into an object URL (the page can't load vault
// paths) and revokes it when the node goes away. A file that can't be found shows a note with the path instead.
import type { Node, NodeSpec, NodeType, Schema } from "prosemirror-model";
import type { EditorView, NodeView } from "prosemirror-view";

import { workspace } from "../stores/workspace";

export type MediaKind = "image" | "video" | "audio";

const EXTENSIONS: Record<MediaKind, Record<string, string>> = {
  image: {
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", avif: "image/avif",
    svg: "image/svg+xml", bmp: "image/bmp", ico: "image/x-icon", apng: "image/apng",
  },
  video: { mp4: "video/mp4", m4v: "video/mp4", webm: "video/webm", ogv: "video/ogg", mov: "video/quicktime" },
  audio: {
    mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", oga: "audio/ogg", opus: "audio/ogg", m4a: "audio/mp4",
    aac: "audio/aac", flac: "audio/flac",
  },
};

const isUrl = (src: string) => /^[a-z][a-z\d+.-]*:/i.test(src) || src.startsWith("//");
const withoutSuffix = (src: string) => src.replace(/[?#].*$/, "");

function extensionOf(src: string) {
  const name = withoutSuffix(src).split("/").pop() ?? "";
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot + 1).toLowerCase();
}

/** Which node a `![](src)` becomes: by the file's extension; anything unknown stays an image. */
export function mediaKind(src: string): MediaKind {
  const extension = extensionOf(src);
  if (extension in EXTENSIONS.video) return "video";
  if (extension in EXTENSIONS.audio) return "audio";
  return "image";
}

function mimeOf(path: string) {
  const extension = extensionOf(path);
  for (const types of Object.values(EXTENSIONS)) if (extension in types) return types[extension];
  return "";
}

/** "a/./b/../c" → "a/c"; null when it climbs above the vault. */
function normalize(parts: string[]): string | null {
  const out: string[] = [];
  for (const part of parts) {
    if (!part || part == ".") continue;
    if (part == "..") { if (!out.length) return null; out.pop(); } else out.push(part);
  }
  return out.join("/");
}

function decode(text: string) {
  try { return decodeURIComponent(text); } catch { return text; }
}

/**
 * The vault paths a `src` may mean, most likely first: relative to the note's folder (or the vault root for
 * "/…"), then the vault root. Empty for a URL.
 */
export function candidatePaths(src: string, notePath: string): string[] {
  if (!src || isUrl(src)) return [];
  const path = decode(withoutSuffix(src));
  const folder = notePath.split("/").slice(0, -1);
  const fromNote = path.startsWith("/") ? normalize(path.split("/")) : normalize([...folder, ...path.split("/")]);
  const fromRoot = normalize(path.split("/"));
  return [...new Set([fromNote, fromRoot].filter((p): p is string => !!p))];
}

/** The vault file a `src` points to, or null (a URL, or no such file). */
export function resolveMedia(src: string, notePath: string): string | null {
  const candidates = candidatePaths(src, notePath);
  for (const path of candidates) if (workspace.find(path)?.kind == "file") return path;
  if (!candidates.length) return null;
  const name = candidates[0].split("/").pop();
  const sameName = workspace.filesUnder(workspace.tree).filter(file => file.name == name);
  return sameName.length == 1 ? sameName[0].path : null;
}

const attrs = { src: {}, alt: { default: null }, title: { default: null } };
const fromElement = (dom: HTMLElement) => ({ src: dom.getAttribute("src"), title: dom.getAttribute("title"), alt: dom.getAttribute("aria-label") });

export const videoSpec: NodeSpec = {
  inline: true,
  group: "inline",
  draggable: true,
  attrs,
  parseDOM: [{ tag: "video[src]", getAttrs: dom => fromElement(dom as HTMLElement) }],
  toDOM: node => ["video", { src: node.attrs.src, title: node.attrs.title, "aria-label": node.attrs.alt, controls: "" }],
};

export const audioSpec: NodeSpec = {
  inline: true,
  group: "inline",
  draggable: true,
  attrs,
  parseDOM: [{ tag: "audio[src]", getAttrs: dom => fromElement(dom as HTMLElement) }],
  toDOM: node => ["audio", { src: node.attrs.src, title: node.attrs.title, "aria-label": node.attrs.alt, controls: "" }],
};

/** The node type for a `![](src)` in this schema (an extension's schema may lack video/audio: then an image). */
export function mediaType(schema: Schema, src: string): NodeType {
  return schema.nodes[mediaKind(src)] ?? schema.nodes.image;
}

const MISSING: Record<MediaKind, string> = { image: "Imagem não encontrada", video: "Vídeo não encontrado", audio: "Áudio não encontrado" };

/** Draws an image, video or audio node, loading vault files through an object URL. */
class MediaView implements NodeView {
  /** a wrapper, so a file that turns out missing can be swapped for the note without replacing `dom` */
  dom: HTMLElement;
  private url: string | null = null;
  private destroyed = false;

  constructor(private node: Node, private notePath: () => string) {
    this.dom = document.createElement("span");
    this.dom.className = `media media-${this.kind}`;
    this.draw();
  }

  private get kind(): MediaKind { return this.node.type.name as MediaKind; }

  private get element(): HTMLElement | null { return this.dom.querySelector("img, video, audio"); }

  private draw() {
    const { src } = this.node.attrs;
    const element = document.createElement(this.kind == "image" ? "img" : this.kind);
    if (element instanceof HTMLMediaElement) { element.controls = true; element.preload = "metadata"; }
    this.dom.replaceChildren(element);
    this.label();
    if (isUrl(src)) return element.setAttribute("src", src);
    const path = resolveMedia(src, this.notePath());
    if (!path) return this.missing();
    void this.load(element, path);
  }

  /** alt and title onto the element (the alt names a player: aria-label) */
  private label() {
    const element = this.element;
    if (!element) return;
    const { alt, title } = this.node.attrs;
    if (title) element.title = title; else element.removeAttribute("title");
    if (element instanceof HTMLImageElement) element.alt = alt ?? "";
    else if (alt) element.setAttribute("aria-label", alt);
    else element.removeAttribute("aria-label");
  }

  private async load(element: HTMLElement, path: string) {
    try {
      const bytes = await workspace.readBytes(path);
      if (this.destroyed) return;
      this.url = URL.createObjectURL(new Blob([bytes], { type: mimeOf(path) }));
      element.setAttribute("src", this.url);
    } catch {
      if (!this.destroyed) this.missing();
    }
  }

  private missing() {
    const { src, alt } = this.node.attrs;
    this.dom.classList.add("media-missing");
    this.dom.setAttribute("role", "img");
    this.dom.setAttribute("aria-label", `${MISSING[this.kind]}: ${src}`);
    const icon = document.createElement("lmp-icon");
    icon.setAttribute("name", "material-symbols:broken-image-outline");
    icon.setAttribute("size", "16");
    const text = document.createElement("span");
    text.textContent = alt ? `${alt} — ${src}` : src;
    this.dom.replaceChildren(icon, text);
  }

  update(node: Node) {
    if (node.type != this.node.type || node.attrs.src != this.node.attrs.src) return false;
    this.node = node;
    this.label();
    return true;
  }

  /** a player's own controls take their clicks and keys; the editor doesn't */
  stopEvent(event: Event) {
    return this.element instanceof HTMLMediaElement && !event.type.startsWith("drag");
  }

  ignoreMutation() { return true; }

  destroy() {
    this.destroyed = true;
    if (this.url) URL.revokeObjectURL(this.url);
  }
}

/** Node views for the media nodes of the note at `notePath()` (read on every draw: a rename moves the note). */
export function mediaViews(notePath: () => string) {
  const view = (node: Node, _view: EditorView) => new MediaView(node, notePath);
  return { image: view, video: view, audio: view };
}
