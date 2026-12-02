<template>
    <div ref="refEditor" id="prosemirror-editor" />
</template>

<script setup lang="ts">
import { buildProsemirrorState, defaultNodeViews, buildProsemirrorView, updateProsemirrorView } from '@/services/prosemirror';
import { onMounted, useTemplateRef, watch } from 'vue';
import type { EditorView } from 'prosemirror-view';

const props = defineProps<{ value: string }>();

const refEditor = useTemplateRef("refEditor");

let view: EditorView;

onMounted(async () => {
  try {
    view = buildProsemirrorView(refEditor.value!, await buildProsemirrorState(props.value), defaultNodeViews);
  } catch (error) {
    console.error(error);
  }
})

watch(() => props.value, async (newV) => {
  if (view) {
    try {
      await updateProsemirrorView(view, newV);
    } catch (error) {
      console.error(error);
    }
  }
})
</script>

<style lang="scss">
// a nota impressa no formulário: texto em Public Sans; código e valores em Courier Prime
.ProseMirror {
  counter-reset: anexo;
  font-size: 17px;
  line-height: 1.65;
  color: var(--ink);

  & * {
    margin: 0;
    padding: 0;
  }

  & p {
    margin: 0 0 12px;
    max-width: 70ch;
  }

  & h1,
  & h2,
  & h3,
  & h4,
  & h5,
  & h6 {
    margin: 28px 0 10px;
    line-height: 1.15;
    letter-spacing: -0.01em;
    text-wrap: balance;
  }

  & > :first-child {
    margin-top: 0;
  }

  & h1 { font-size: 38px; font-weight: 800; }
  & h2 { font-size: 27px; font-weight: 800; }
  & h3 { font-size: 21px; font-weight: 700; }
  & h4, & h5, & h6 { font-size: 17px; font-weight: 700; }

  & a {
    color: var(--stamp);
    text-decoration-thickness: 1px;
    text-underline-offset: 3px;
    cursor: pointer;
  }

  & strong { font-weight: 700; }

  & hr {
    margin: 24px 0;
    border: 0;
    border-top: 3px double var(--ink);
  }

  // citação: recuada e em itálico, entre réguas pontilhadas
  & blockquote {
    margin: 0 0 14px;
    padding: 8px 0 8px 22px;
    border-top: 1px dotted var(--rule);
    border-bottom: 1px dotted var(--rule);
    font-style: italic;
    color: var(--label);

    & p { margin: 0; }
  }

  & ul,
  & ol {
    margin: 0 0 14px;
    padding-left: 26px;
  }

  & li > p { margin: 0; }

  & li::marker {
    color: var(--label);
    font-family: var(--font-value);
  }

  & code {
    padding: 1px 4px;
    background: var(--annex);
    font-family: var(--font-value);
    font-size: 0.92em;
  }

  & pre {
    margin: 0 0 14px;
    padding: 12px 14px;
    overflow: auto;
    white-space: pre;
    background: var(--field);
    border: 1px solid var(--rule);
    font-family: var(--font-value);
    font-size: 14px;
    line-height: 1.5;

    & code {
      padding: 0;
      background: none;
    }
  }

  // tabela: régua de tinta por fora, réguas de campo por dentro, cabeçalho como rótulo impresso
  & table {
    margin: 0 0 14px;
    border: 1px solid var(--ink);
    border-collapse: collapse;
    background: var(--field);
    font-size: 15px;
  }

  & td,
  & th {
    padding: 5px 10px;
    white-space: nowrap;
    border: 1px solid var(--rule);
    text-align: left;
  }

  & th {
    background: var(--annex);
    font: 700 12px var(--font-label);
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: var(--label);
  }

  // blocos de extensão: anexos numerados na ordem do documento, com a tag na faixa de cima
  & > .html-block {
    counter-increment: anexo;
    margin: 6px 0 20px;
    background: var(--field);
    border: 1px solid var(--ink);

    &::before {
      content: "Anexo " counter(anexo, decimal-leading-zero) " · " attr(data-tag);
      display: block;
      padding: 6px 10px;
      border-bottom: 1px solid var(--ink);
      background: var(--annex);
      font: 700 13px/1.2 var(--font-label);
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }
  }

  &:focus-visible {
    outline: none !important;
  }
}
</style>