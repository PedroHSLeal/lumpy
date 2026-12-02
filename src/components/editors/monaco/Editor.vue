<template>
  <div ref="refEditorContainer" style="width: 100%; height: 100%">
    <div ref="refEditor" style="width: 100%; height: 100%" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUpdated, useTemplateRef, watch } from "vue";
import * as monacoEditor from "monaco-editor";

import declarationFile from "@/services/untrusted-code-extensions/index.d.ts?raw";

let editor: monacoEditor.editor.IStandaloneCodeEditor;

const fileFormatMap = new Map<string, string>([
  ["js", "javascript"],
  ["ts", "typescript"],
  ["html", "html"],
  ["css", "css"],
  ["json", "json"],
]);

const props = defineProps<{ value: string, extension: string, size?: { width: number, height: number }, fontFamily?: string }>();
const emits = defineEmits<{ (e: "change", changedValue: string): void, (e: "save"): void }>();

const refEditor = useTemplateRef("refEditor");
const refEditorContainer = useTemplateRef("refEditorContainer");

onMounted(() => {
  // o Monaco mede a largura dos caracteres ao criar o editor: com a fonte ainda carregando, o cursor
  // desalinha. Quando ela chega, ele mede de novo.
  const family = (props.fontFamily ?? "'Courier Prime'").split(",")[0].trim();
  document.fonts.load(`14px ${family}`).then(() => monacoEditor.editor.remeasureFonts()).catch(() => { });

  stopPropagationEventsInContainer();

  if (refEditor.value) {
    editor = createMonacoEditor(refEditor.value);
    addJavascriptConfiguration();

    if (editor) {
      editor.addCommand(monacoEditor.KeyMod.CtrlCmd | monacoEditor.KeyCode.KeyS, () => emits("save"));
      editor.getModel()?.onDidChangeContent(() => emits("change", editor.getModel()?.getValue() ?? ""));
      editor.setValue(props.value);
    }
  }
});

onUpdated(() => {
  if (editor) {
    const model = editor.getModel();
    editor.setValue(props.value);

    if (model && props.extension) {
      monacoEditor.editor.setModelLanguage(model, fileFormatMap.get(props.extension) ?? "plaintext");
    }
  }
});

watch(() => props.size, (newSize) => {
  if (!newSize) return;

  if (editor)
    editor.layout({ width: newSize.width, height: newSize.height });
});

// as cores do formulário no editor de código: folha branca, tinta azul-marinho, seleção violeta
monacoEditor.editor.defineTheme("reparticao", {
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

function createMonacoEditor(htmlElement: HTMLElement) {
  return monacoEditor.editor.create(htmlElement, {
    theme: "reparticao",
    fontFamily: props.fontFamily ?? "'Courier Prime', ui-monospace, monospace",
    fontSize: 14,
    language: fileFormatMap.get(props.extension),
    largeFileOptimizations: true,
    lineNumbers: "on",
    roundedSelection: false,
    scrollBeyondLastLine: true,
    readOnly: false,
    minimap: {
      enabled: true,
    },
    wordWrap: "off",
    overviewRulerBorder: false,
    dimension: props.size ? { width: props.size.width, height: props.size.height } : undefined,
    automaticLayout: !props.size
  });
}

function stopPropagationEventsInContainer() {
  if (!refEditorContainer.value) return;

  refEditorContainer.value.addEventListener("keydown", (ev) => {
    if (ev.ctrlKey && ev.code == "KeyS") {
      ev.stopPropagation();
    }
  });
}

function addJavascriptConfiguration() {
  monacoEditor.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: true,
    noSyntaxValidation: false,
    onlyVisible: false,
  });

  monacoEditor.languages.typescript.javascriptDefaults.setCompilerOptions({
    target: monacoEditor.languages.typescript.ScriptTarget.Latest,
    allowNonTsExtensions: true,
    allowJs: true,
    jsx: monacoEditor.languages.typescript.JsxEmit.ReactJSX,
  });

  let libUri = "ts:filename/untrusted-code.d.ts";
  let monacoUri = monacoEditor.Uri.parse(libUri);
  if (!monacoEditor.editor.getModel(monacoUri)) {
    monacoEditor.languages.typescript.javascriptDefaults.addExtraLib(declarationFile, libUri);
    monacoEditor.editor.createModel(declarationFile, "typescript", monacoUri);
  }
}

</script>