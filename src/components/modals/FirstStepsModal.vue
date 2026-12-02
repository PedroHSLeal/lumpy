<template>
  <Modal @click.self="emits('onClose')">
    <div id="first-steps" class="dialog document-dialog" role="dialog" aria-modal="true" aria-label="Primeiros Passos">
      <div class="dialog-head">
        <h2>Primeiros Passos</h2>
        <button class="close" @click="emits('onClose')">
          <Icon width="16" height="16" icon="material-symbols:close-rounded" /> Fechar
        </button>
      </div>
      <article class="fancy-scroll document" v-html="html"></article>
    </div>
  </Modal>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue';

import { Icon } from '@iconify/vue';

import Modal from '../Modal.vue';

import { useFirstSteps } from '@/services/first-steps';

const emits = defineEmits<{ (e: "onClose"): void }>();

const html = useFirstSteps().renderHtml();

function closeOnEscape(ev: KeyboardEvent) {
  if (ev.key == "Escape") emits("onClose");
}

onMounted(() => document.addEventListener("keydown", closeOnEscape));
onBeforeUnmount(() => document.removeEventListener("keydown", closeOnEscape));
</script>

<style scoped lang="scss">
.document-dialog {
  width: min(900px, 94vw);
  height: 90%;
}

// o guia é lido como a nota: mesma tipografia, numa coluna de leitura
.document {
  flex: 1 1 auto;
  overflow: auto;
  padding: 10px 32px 32px;
  font-size: 16px;
  line-height: 1.65;

  // uma só medida (em px: ch mudaria com o tamanho de cada título) para texto, réguas e imagens
  & > :deep(*) { max-width: 680px; }
  :deep(h1) { margin: 18px 0 10px; font-size: 32px; font-weight: 800; line-height: 1.15; letter-spacing: -0.01em; }
  :deep(h2) { margin: 34px 0 10px; padding-bottom: 6px; font-size: 22px; font-weight: 800; border-bottom: 1px solid var(--ink); }
  :deep(h3) { margin: 24px 0 8px; font-size: 18px; font-weight: 700; }
  :deep(a) { color: var(--stamp); text-underline-offset: 3px; }

  :deep(img) {
    display: block;
    max-width: 100%;
    margin: 14px auto;
    border: 1px solid var(--ink);
  }

  :deep(blockquote) {
    margin: 14px 0;
    padding: 8px 0 8px 20px;
    border-top: 1px dotted var(--rule);
    border-bottom: 1px dotted var(--rule);
    font-style: italic;
    color: var(--label);

    p { margin: 0; }
  }

  :deep(code) {
    padding: 1px 4px;
    background: var(--annex);
    font-family: var(--font-value);
    font-size: 0.92em;
  }

  :deep(pre) {
    padding: 12px 14px;
    overflow: auto;
    background: var(--field);
    border: 1px solid var(--rule);

    code { background: none; padding: 0; }
  }

  :deep(table) {
    margin: 10px 0;
    border: 1px solid var(--ink);
    border-collapse: collapse;

    th, td { padding: 5px 10px; border: 1px solid var(--rule); text-align: left; }
    th { background: var(--annex); font: 700 12px var(--font-label); letter-spacing: 0.12em; text-transform: uppercase; color: var(--label); }
  }
}
</style>