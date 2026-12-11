// `el()`: the app's single DOM helper (ADR 0001). It builds an element with classes, attributes, listeners,
// text and children. No templating, no reactivity, no keyed lists: views redraw in full and keep their own state.

export type Child = Node | string | number | null | undefined | false | Child[];

export type Props = {
  class?: string | (string | false | null | undefined)[],
  /** Attributes; `false`/`null`/`undefined` leave the attribute out, `true` sets it empty. */
  attrs?: Record<string, string | number | boolean | null | undefined>,
  /** Event listeners, by event name. */
  on?: Record<string, (event: any) => void>,
  text?: string,
  style?: Partial<CSSStyleDeclaration> | string,
  dataset?: Record<string, string>,
  /** Called with the element once it is built (for refs). */
  ref?: (element: any) => void,
};

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props?: Props | Child, ...children: Child[]): HTMLElementTagNameMap[K];
export function el(tag: string, props?: Props | Child, ...children: Child[]): HTMLElement;
export function el(tag: string, props?: Props | Child, ...children: Child[]): HTMLElement {
  const element = document.createElement(tag);
  if (props && !isChild(props)) apply(element, props as Props);
  else if (props !== undefined) children.unshift(props as Child);
  append(element, children);
  return element;
}

function isChild(value: unknown): value is Child {
  return value == null || value === false || typeof value != "object" || value instanceof Node || Array.isArray(value);
}

function apply(element: HTMLElement, props: Props) {
  if (props.class) element.className = Array.isArray(props.class) ? props.class.filter(Boolean).join(" ") : props.class;
  for (const [name, value] of Object.entries(props.attrs ?? {})) {
    if (value === false || value == null) continue;
    element.setAttribute(name, value === true ? "" : String(value));
  }
  for (const [name, listener] of Object.entries(props.on ?? {})) element.addEventListener(name, listener);
  if (props.text != undefined) element.textContent = props.text;
  if (typeof props.style == "string") element.style.cssText = props.style;
  else if (props.style) Object.assign(element.style, props.style);
  if (props.dataset) Object.assign(element.dataset, props.dataset);
  props.ref?.(element);
}

/** Append children (strings become text nodes; null/false are skipped; arrays are flattened). */
export function append(parent: Node, children: Child[]) {
  for (const child of children.flat(Infinity as 1) as Child[]) {
    if (child == null || child === false) continue;
    parent.appendChild(child instanceof Node ? child : document.createTextNode(String(child)));
  }
}

/** Replace all of `parent`'s children. */
export function replaceChildren(parent: Element, ...children: Child[]) {
  parent.replaceChildren();
  append(parent, children);
}
