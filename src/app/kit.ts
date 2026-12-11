// The component kit (idea 003): `lmp-*` custom elements, defined once by the app and never redefined. The
// `lmp-` prefix is reserved for the app. `defineKit` is self-contained (it refers to nothing outside itself), so
// the very same function can be sent into a sandbox box as source text and define the kit there too.
//
//   <lmp-icon name="material-symbols:close-rounded" size="16">   an icon from the collections kept in the project
//   <lmp-button variant="primary|danger|quiet">Salvar</lmp-button>  a button (role, keyboard, disabled)
//   <lmp-field label="Arquivo">notas/ideias.md</lmp-field>         a printed label over a value
//   <lmp-menu> with <button role="menuitem"> children               a menu panel
//   <lmp-modal label="Título">…</lmp-modal>                        a dialog frame (inside boxes)
//
// Styling comes from the app's stylesheet (`kit.scss`) and the design tokens, so the kit looks native.

export type IconSet = { prefix: string, icons: Record<string, { body: string, width?: number, height?: number }>, width?: number, height?: number };

export function defineKit(iconSets: IconSet[]) {
  const icons = new Map<string, { body: string, width: number, height: number }>();
  for (const set of iconSets) {
    for (const [name, icon] of Object.entries(set.icons)) {
      icons.set(`${set.prefix}:${name}`, { body: icon.body, width: icon.width ?? set.width ?? 24, height: icon.height ?? set.height ?? 24 });
    }
  }

  const define = (name: string, element: CustomElementConstructor) => {
    if (!customElements.get(name)) customElements.define(name, element);
  };

  define("lmp-icon", class extends HTMLElement {
    static get observedAttributes() { return ["name", "size", "width", "height"]; }
    connectedCallback() { this.render(); }
    attributeChangedCallback() { if (this.isConnected) this.render(); }
    render() {
      const icon = icons.get(this.getAttribute("name") ?? "");
      const size = this.getAttribute("size");
      const width = this.getAttribute("width") ?? size ?? "1em";
      const height = this.getAttribute("height") ?? size ?? "1em";
      this.setAttribute("aria-hidden", "true");
      this.innerHTML = icon
        ? `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${icon.width} ${icon.height}">${icon.body}</svg>`
        : "";
    }
  });

  define("lmp-button", class extends HTMLElement {
    static get observedAttributes() { return ["disabled"]; }
    constructor() {
      super();
      this.addEventListener("keydown", (event) => {
        if ((event.key == "Enter" || event.key == " ") && !this.hasAttribute("disabled")) { event.preventDefault(); this.click(); }
      });
      this.addEventListener("click", (event) => { if (this.hasAttribute("disabled")) event.stopImmediatePropagation(); }, { capture: true });
    }
    connectedCallback() {
      this.setAttribute("role", "button");
      this.sync();
    }
    attributeChangedCallback() { this.sync(); }
    sync() {
      const disabled = this.hasAttribute("disabled");
      this.tabIndex = disabled ? -1 : 0;
      this.setAttribute("aria-disabled", String(disabled));
    }
  });

  define("lmp-field", class extends HTMLElement {
    connectedCallback() {
      if (this.querySelector(":scope > .label")) return;
      const label = document.createElement("span");
      label.className = "label";
      label.textContent = this.getAttribute("label") ?? "";
      const value = document.createElement("span");
      value.className = "value";
      value.append(...this.childNodes);
      this.append(label, value);
    }
  });

  define("lmp-menu", class extends HTMLElement {
    connectedCallback() {
      this.setAttribute("role", "menu");
      this.addEventListener("keydown", (event) => {
        const items = [...this.querySelectorAll<HTMLElement>("[role=menuitem]:not([disabled])")];
        const index = items.indexOf(document.activeElement as HTMLElement);
        if (event.key == "ArrowDown") { event.preventDefault(); items[(index + 1) % items.length]?.focus(); }
        if (event.key == "ArrowUp") { event.preventDefault(); items[(index - 1 + items.length) % items.length]?.focus(); }
      });
    }
  });

  define("lmp-modal", class extends HTMLElement {
    connectedCallback() {
      this.setAttribute("role", this.getAttribute("role") ?? "dialog");
      this.setAttribute("aria-modal", "true");
      if (this.hasAttribute("label")) this.setAttribute("aria-label", this.getAttribute("label")!);
    }
  });
}
