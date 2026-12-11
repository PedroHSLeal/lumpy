// Built-ins: the Welcome screen (with its "welcome" id, which the browser specs wait on) and the "Primeiros
// Passos" dialog.
import logo from "@/assets/Phantom.svg";
import jokesSentences from "@/templates/jokes-sentences.txt?raw";
import { useFirstSteps } from "@/services/first-steps";
import { el } from "../dom";
import type { Builtin } from "../extensions/runtime";
import { commands } from "../extensions/registry";
import { COMMANDS } from "./workspace";

export const welcomeBuiltin: Builtin = {
  id: "welcome",
  name: "Entrada",
  description: "A tela de entrada: Workspace, Tour e Primeiros Passos.",
  activate(host) {
    host.views.add("welcome", {
      id: "welcome",
      mount(container) {
        const jokes = jokesSentences.split("\n").map(s => s.trim()).filter(Boolean);
        const jokeLine = el("div", { class: "joke-line", attrs: { "aria-live": "polite" } }, jokes[0] && el("p", { text: jokes[0] }));
        container.append(el("div", { attrs: { id: "welcome" } },
          el("article", { class: "sheet" },
            el("header", { class: "sheet-head", attrs: { id: "mascot" } },
              el("img", { attrs: { src: logo, alt: "Lumpy, o fantasma" } }),
              el("div", {}, el("h1", { text: "Lumpy" }), el("p", { class: "tagline", text: "Lumpy · notas em markdown numa pasta sua" }))),
            el("section", { class: "row", attrs: { id: "actions" } },
              el("h2", { class: "label", text: "Funções básicas" }),
              el("div", { class: "buttons" },
                el("button", { class: "primary", text: "Workspace", on: { click: () => void commands.run(COMMANDS.open, "physical") } }),
                el("button", { text: "Tour", on: { click: () => void commands.run(COMMANDS.open, "tour") } }),
                el("button", { text: "Primeiros Passos", on: { click: () => void commands.run("first-steps.open") } }))),
            el("section", { class: "row", attrs: { id: "joke" } }, el("h2", { class: "label", text: "Observação" }), jokeLine))));
        // a new observation every few seconds
        const timer = setInterval(() => {
          const joke = jokes[Math.floor(Math.random() * jokes.length)];
          if (joke) jokeLine.replaceChildren(el("p", { class: "note-enter", text: joke }));
        }, 6000);
        return () => clearInterval(timer);
      },
    });
  },
};

export const firstStepsBuiltin: Builtin = {
  id: "first-steps",
  name: "Primeiros Passos",
  description: "O guia do Lumpy num diálogo.",
  activate(host) {
    host.commands.add({
      id: "first-steps.open",
      name: "Primeiros Passos",
      run: () => {
        host.modals.open((container, ctx) => {
          container.classList.add("document-dialog");
          container.setAttribute("id", "first-steps");
          const article = el("article", { class: "fancy-scroll document" });
          article.innerHTML = useFirstSteps().renderHtml();
          container.append(
            el("div", { class: "dialog-head" }, el("h2", { text: "Primeiros Passos" }),
              el("button", { class: "close", on: { click: () => ctx.close?.() } },
                el("lmp-icon", { attrs: { name: "material-symbols:close-rounded", size: 16 } }), " Fechar")),
            article);
        }, { label: "Primeiros Passos", dismissable: true });
      },
    });
  },
};
