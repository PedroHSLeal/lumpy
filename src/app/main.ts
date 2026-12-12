// Boot (idea 003): replaces the Vue mount. Creates the stores (module singletons), the extension runtime and the
// interface shell, defines the component kit, loads the built-in extensions, and wires global shortcuts.
// User extensions load when a workspace opens (see builtins/workspace.ts).
import "@/main.scss";
import "./styles/app.scss";
import "./styles/tour.scss";
import prosemirrorCss from "prosemirror-view/style/prosemirror.css?inline";
import driverCss from "driver.js/dist/driver.css?inline";
import "@/monaco/workers";

import materialSymbols from "@/assets/icons/material-symbols.json";
import svgSpinners from "@/assets/icons/svg-spinners.json";

import { defineKit, type IconSet } from "./kit";
import { setBoxIconSets } from "./sandbox/box";
import { createShell } from "./shell";
import { runtime } from "./extensions/runtime";
import { handleShortcut } from "./extensions/registry";
import { BUILTINS } from "./builtins";

// third-party styles go in the lowest layer, so the app and extensions can restyle them
const vendor = document.createElement("style");
vendor.textContent = `@layer vendor {\n${prosemirrorCss}\n${driverCss}\n}`;
document.head.append(vendor);

export const ICON_SETS = [materialSymbols, svgSpinners] as IconSet[];
defineKit(ICON_SETS);
setBoxIconSets(ICON_SETS); // the kit inside sandbox boxes draws the same icons

createShell(document.getElementById("stackedit")!);
document.addEventListener("keydown", (event) => { handleShortcut(event); });

runtime.registerBuiltins(BUILTINS);
await runtime.start();
