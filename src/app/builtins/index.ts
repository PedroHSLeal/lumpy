// The built-in extensions, in load order. Each has a stable id that user extensions can target (a view id, a
// command id, a service name). Built-ins load before user extensions, so a user's registration with the same id
// stacks on top. Every built-in can be turned off except the extensions manager.
import type { Builtin } from "../extensions/runtime";
import { dialogsBuiltin } from "./dialogs";
import { workspaceBuiltin } from "./workspace";
import { topbarBuiltin } from "./topbar";
import { openNotesBuiltin } from "./open-notes";
import { fileTreeBuiltin } from "./file-tree";
import { noteHeaderBuiltin, toolbarBuiltin, markdownViewBuiltin, codeViewBuiltin } from "./note-views";
import { slashMenuBuiltin } from "./slash-menu";
import { welcomeBuiltin, firstStepsBuiltin } from "./welcome";
import { tourBuiltin } from "./tour";
import { managerBuiltin } from "./manager";

export const BUILTINS: Builtin[] = [
  dialogsBuiltin,
  workspaceBuiltin,
  topbarBuiltin,
  openNotesBuiltin,
  fileTreeBuiltin,
  toolbarBuiltin,
  slashMenuBuiltin,
  noteHeaderBuiltin,
  markdownViewBuiltin,
  codeViewBuiltin,
  welcomeBuiltin,
  firstStepsBuiltin,
  tourBuiltin,
  managerBuiltin,
];
