// The "/" menu in the markdown editor: typing "/" at the start of a word lists blocks to insert, block types to
// turn the current block into, and the HTML blocks the loaded extensions register (see editor/slash-menu.ts).
import type { Builtin } from "../extensions/runtime";
import { slashKeymap, slashMenuPlugin } from "../editor/slash-menu";

export const slashMenuBuiltin: Builtin = {
  id: "slash-menu",
  name: "Menu de barra",
  description: "Digite \"/\" no começo de uma palavra para inserir um bloco, transformar o bloco atual ou inserir um bloco de extensão.",
  activate(host) {
    host.editor.add({ keymap: slashKeymap(), plugins: [slashMenuPlugin()] });
  },
};
