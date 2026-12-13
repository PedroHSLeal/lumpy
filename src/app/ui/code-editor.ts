// Monaco for the code file view and the extensions manager (ported from components/editors/monaco/Editor.vue).
import * as monaco from "monaco-editor";

import hostTypes from "../extensions/host-types.d.ts?raw";

const LANGUAGES: Record<string, string> = { js: "javascript", mjs: "javascript", ts: "typescript", html: "html", css: "css", json: "json", md: "markdown" };

export const languageOf = (path: string) => LANGUAGES[path.split(".").at(-1)?.toLowerCase() ?? ""] ?? "plaintext";

// the form's colours in the code editor: white sheet, navy ink, violet selection
monaco.editor.defineTheme("reparticao", {
  base: "vs",
  inherit: true,
  rules: [
    { token: "comment", foreground: "4f6b58", fontStyle: "italic" },
    { token: "keyword", foreground: "5b3fa6" },
    { token: "string", foreground: "1f6f3f" },
    { token: "number", foreground: "c8202f" },
  ],
  colors: {
    "editor.background": "#ffffff",
    "editor.foreground": "#1c2433",
    "editorLineNumber.foreground": "#7f9a86",
    "editorLineNumber.activeForeground": "#1c2433",
    "editor.selectionBackground": "#ece6f6",
    "editor.lineHighlightBackground": "#eef2e8",
    "editorCursor.foreground": "#5b3fa6",
    "editorLineNumber.dimmedForeground": "#7f9a86",
    "scrollbarSlider.background": "#7f9a8666",
    "scrollbarSlider.hoverBackground": "#7f9a86aa",
    "scrollbarSlider.activeBackground": "#1c2433aa",
    "minimap.background": "#eef2e8",
    "minimapSlider.background": "#7f9a8644",
    "minimapSlider.hoverBackground": "#7f9a8677",
    "editorIndentGuide.background1": "#e3e9df",
    "editorGutter.background": "#ffffff",
    "editorWidget.background": "#ffffff",
    "editorWidget.border": "#1c2433",
  },
});

let typesAdded = false;

// the host's types for extension authors: autocomplete for the whole host in `.lumpy` files
function addHostTypes() {
  if (typesAdded) return;
  typesAdded = true;
  const js = monaco.languages.typescript.javascriptDefaults;
  js.setDiagnosticsOptions({ noSemanticValidation: true, noSyntaxValidation: false, onlyVisible: false });
  js.setCompilerOptions({ target: monaco.languages.typescript.ScriptTarget.Latest, allowNonTsExtensions: true, allowJs: true, checkJs: false, module: monaco.languages.typescript.ModuleKind.ESNext });
  js.addExtraLib(hostTypes, "ts:lumpy/host.d.ts");
}

export type CodeEditorOptions = {
  value: string,
  path: string,
  onChange?: (value: string) => void,
  onSave?: () => void,
};

/** Every Monaco editor in the app uses JetBrains Mono (the @font-face is in src/main.scss). */
const CODE_FONT = "'JetBrains Mono', ui-monospace, monospace";

/** Create a Monaco editor filling `container`; returns it with a dispose function. */
export function createCodeEditor(container: HTMLElement, options: CodeEditorOptions) {
  addHostTypes();
  // Monaco measures characters when it is created: once the font arrives it measures again
  document.fonts.load("14px 'JetBrains Mono'").then(() => monaco.editor.remeasureFonts()).catch(() => { });
  const editor = monaco.editor.create(container, {
    theme: "reparticao",
    fontFamily: CODE_FONT,
    fontSize: 14,
    value: options.value,
    language: languageOf(options.path),
    largeFileOptimizations: true,
    lineNumbers: "on",
    roundedSelection: false,
    scrollBeyondLastLine: true,
    minimap: { enabled: true },
    wordWrap: "off",
    overviewRulerBorder: false,
    automaticLayout: true,
  });
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => options.onSave?.());
  editor.onDidChangeModelContent(() => options.onChange?.(editor.getValue()));
  // Ctrl+S inside Monaco is Monaco's: don't let the app's shortcut see it too
  container.addEventListener("keydown", (event) => { if ((event.ctrlKey || event.metaKey) && event.code == "KeyS") event.stopPropagation(); });
  return { editor, dispose: () => { editor.getModel()?.dispose(); editor.dispose(); } };
}
