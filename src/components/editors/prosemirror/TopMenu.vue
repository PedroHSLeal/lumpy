<template>
  <div id="container" role="toolbar" aria-label="Formatação">
    <div v-for="group in actions" id="group">
      <template v-for="action in group">
        <button
          type="button"
          :class="{ active: isActive(action) }"
          :aria-pressed="action.isActive ? isActive(action) : undefined"
          :disabled="!isEnabled(action)"
          :title="action.label"
          :aria-label="action.label"
          @mousedown.prevent
          @click="runCommand(action.command)">
          <Icon v-if="action.icon" :icon="action.icon" width="24" height="24" />
          <span v-if="action.text">{{ action.text }}</span>
        </button>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from "@iconify/vue";

import type { Menu, TopMenuAction } from "@/models/top-menu";
import { runCommand, useEditorState } from "@/services/prosemirror";

defineProps<{ actions: Menu[] }>();

// acompanha o cursor: a cada transação o state muda e os botões se remarcam
const { state } = useEditorState();

function isActive(action: TopMenuAction) {
  return !!state.value && !!action.isActive?.(state.value);
}

// o comando rodado sem dispatch só responde se daria para aplicar ali (ex.: título dentro de item de lista não dá)
function isEnabled(action: TopMenuAction) {
  return !!state.value && action.command(state.value);
}
</script>

<style scoped lang="scss">
// barra de formatação: quadrados colados com régua de tinta, como as casas de um formulário.
// o botão ativo é preenchido de violeta (troca de preenchimento, não só de cor)
#container {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 14px;

  & > #group {
    display: flex;

    button {
      $size: 34px;

      width: $size;
      height: $size;
      min-height: 0;
      margin-right: -1px;
      padding: 0;
      background: var(--field);

      &:hover:not(:disabled) {
        position: relative;
        z-index: 1;
        background: var(--stamp-wash);
        color: var(--stamp);
      }

      &.active,
      &.active:hover {
        position: relative;
        z-index: 2;
        border-color: var(--stamp);
        background: var(--stamp);
        color: var(--field);
      }

      &:disabled {
        color: var(--rule);
        border-color: var(--ink);
      }

      &:focus-visible {
        position: relative;
        z-index: 3;
        outline-offset: 1px;
      }
    }
  }
}
</style>