// Built-in: the tour. Opens a sample workspace kept in the browser's private storage (OPFS) and walks through the
// interface with driver.js. (Before the rewrite the "Tour" button did nothing: code review §1.12.)
import { driver } from "driver.js";
import JsonTour from "@/assets/tour.json";
import type { Builtin } from "../extensions/runtime";

const SAMPLE: Record<string, string> = {
  "Bem-vindo.md": "# Bem-vindo ao Lumpy\n\nEste é um workspace de exemplo, guardado só no seu navegador.\n\nAbra as notas na lateral, edite e salve à vontade.\n",
  "notas/markdown.md": "# Markdown\n\nTexto com *ênfase*, **forte** e um [link](https://example.com).\n\n* um\n\n* dois\n",
  "notas/ideias.md": "# Ideias\n\nUma ideia por linha.\n",
};

/** The sample workspace: a folder in OPFS, (re)seeded each time the tour starts. */
export async function openTourWorkspace(): Promise<FileSystemDirectoryHandle> {
  const storage = await navigator.storage.getDirectory();
  try { await storage.removeEntry("lumpy-tour", { recursive: true }); } catch { }
  const root = await storage.getDirectoryHandle("lumpy-tour", { create: true });
  for (const [path, content] of Object.entries(SAMPLE)) {
    const parts = path.split("/");
    let dir = root;
    for (const part of parts.slice(0, -1)) dir = await dir.getDirectoryHandle(part, { create: true });
    const writable = await (await dir.getFileHandle(parts.at(-1)!, { create: true })).createWritable();
    await writable.write(content);
    await writable.close();
  }
  pending = true;
  return root;
}

let pending = false;

function startTour() {
  const tour = driver({
    popoverClass: "tour",
    showProgress: true,
    nextBtnText: "Próximo",
    prevBtnText: "Anterior",
    doneBtnText: "Fechar",
    progressText: "{{current}} de {{total}}",
    steps: [
      { popover: { title: JsonTour.welcome.title, description: JsonTour.welcome.description } },
      { element: ".tree-section", popover: { title: "Suas notas", description: "A pasta aberta aparece aqui. Clique num arquivo para abri-lo; o botão direito mostra o que dá para fazer com ele." } },
      { element: "[data-view=menus]", popover: { title: "Menus", description: "Projeto cria arquivos e pastas, recarrega o workspace e abre as extensões. Arquivo salva a nota aberta." } },
      { element: "[data-view=extensions-field]", popover: { title: "Extensões", description: "Tudo o que você vê é feito de extensões, e as suas podem mudar qualquer parte." } },
    ],
  });
  tour.drive();
}

export const tourBuiltin: Builtin = {
  id: "tour",
  name: "Tour",
  description: "Um workspace de exemplo e um passeio pela interface.",
  activate(host) {
    host.on("workspace-opened", () => {
      if (!pending) return;
      pending = false;
      setTimeout(startTour, 50);
    });
  },
};
