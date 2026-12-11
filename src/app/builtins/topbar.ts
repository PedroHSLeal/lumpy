// Built-in: the topbar — the brand cell with the rail toggle, the "Workspace" and "Extensões" fields, and the
// "Projeto" and "Arquivo" menus (their entries come from the menu registry: any extension can add to them).
import logo from "@/assets/Phantom.svg";
import { el } from "../dom";
import type { Builtin } from "../extensions/runtime";
import { menus, commands } from "../extensions/registry";
import { extensionsStore, extensionsChanged } from "../stores/extensions";
import { ui, uiChanged } from "../stores/ui";
import { workspace } from "../stores/workspace";
import { appEvents } from "../events";

/** A dropdown menu button whose panel lists the entries of `menuId`. */
export function dropdown(label: string, menuId: string) {
  const arrow = el("lmp-icon", { attrs: { name: "material-symbols:arrow-drop-down-rounded", size: 18 } });
  const trigger = el("button", { attrs: { type: "button", "aria-expanded": "false" } }, label, arrow);
  const panel = el("div", { class: "panel dropdown-panel" });
  panel.hidden = true;
  const root = el("div", { class: "dropdown" }, trigger, panel);

  const close = () => {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
    arrow.setAttribute("name", "material-symbols:arrow-drop-down-rounded");
  };
  const open = async () => {
    const items = await menus.items(menuId);
    panel.replaceChildren(...items.map(item => el("button", {
      attrs: { type: "button", disabled: item.disabled },
      text: item.label,
      on: { click: () => { close(); void commands.run(item.command); } },
    })));
    panel.hidden = false;
    trigger.setAttribute("aria-expanded", "true");
    arrow.setAttribute("name", "material-symbols:arrow-drop-up-rounded");
  };
  trigger.addEventListener("click", () => panel.hidden ? open() : close());
  const outside = (event: Event) => { if (!root.contains(event.target as Node)) close(); };
  const escape = (event: KeyboardEvent) => { if (event.key == "Escape" && !panel.hidden) close(); };
  document.addEventListener("pointerdown", outside, true);
  document.addEventListener("keydown", escape);
  return { root, dispose: () => { document.removeEventListener("pointerdown", outside, true); document.removeEventListener("keydown", escape); } };
}

export const topbarBuiltin: Builtin = {
  id: "topbar",
  name: "Barra do topo",
  description: "A marca com o botão da lateral, os campos Workspace e Extensões, e os menus Projeto e Arquivo.",
  activate(host) {
    host.commands.add({ id: "rail.toggle", name: "Mostrar ou esconder a lateral", run: () => ui.setRailOpen(!ui.railOpen) });

    host.views.add("topbar", {
      id: "brand",
      mount(container) {
        container.classList.add("cell", "brand");
        const toggle = el("button", {
          class: "quiet rail-toggle",
          attrs: { type: "button", "aria-label": "Mostrar ou esconder a lateral" },
          on: { click: () => void commands.run("rail.toggle") },
        }, el("lmp-icon", { attrs: { name: "material-symbols:menu-rounded", size: 20 } }));
        const sync = () => {
          toggle.setAttribute("aria-pressed", String(ui.railOpen));
          toggle.title = ui.railOpen ? "Esconder a lateral" : "Mostrar a lateral";
        };
        sync();
        container.append(toggle, el("img", { class: "lumpy", attrs: { src: logo, alt: "Lumpy" } }), el("span", { class: "wordmark", text: "Lumpy" }));
        return uiChanged.on("change", sync);
      },
    });

    host.views.add("topbar", {
      id: "workspace-field",
      mount(container) {
        container.classList.add("cell", "field", "wide-only");
        const value = el("span", { class: "value" });
        const sync = () => { value.textContent = `${workspace.name}/`; };
        sync();
        container.append(el("span", { class: "label", text: "Workspace" }), value);
        return appEvents.on("workspace-opened", sync);
      },
    });

    host.views.add("topbar", {
      id: "extensions-field",
      mount(container) {
        container.classList.add("cell", "field", "wide-only");
        const value = el("span", { class: "value" });
        const sync = () => {
          const count = extensionsStore.all().filter(e => !e.builtin && e.status == "carregada").length;
          value.textContent = `${String(count).padStart(2, "0")} ${count == 1 ? "carregada" : "carregadas"}`;
        };
        sync();
        container.append(el("span", { class: "label", text: "Extensões" }), value);
        return extensionsChanged.on("change", sync);
      },
    });

    host.views.add("topbar", {
      id: "menus",
      mount(container) {
        container.classList.add("cell", "menus");
        const projeto = dropdown("Projeto", "projeto");
        const arquivo = dropdown("Arquivo", "arquivo");
        container.append(projeto.root, arquivo.root);
        return () => { projeto.dispose(); arquivo.dispose(); };
      },
    });
  },
};
