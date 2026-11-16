<template>
  <div v-if="files.length > 0" id="file-tabs" class="fancy-scroll" role="tablist">
    <div
      v-for="file of files"
      :key="file"
      role="tab"
      :aria-selected="file == active"
      :class="{ tab: true, active: file == active }"
      :title="file"
      @click="file != active && emits('select', file)"
      @auxclick.prevent="(e) => e.button == 1 && emits('close', file)">
      <Icon width="14" height="14" icon="material-symbols:lab-profile-rounded" />
      <span class="name">{{ file.split('/').pop() }}</span>
      <button class="close" title="Fechar aba" aria-label="Fechar aba" @click.stop="emits('close', file)">
        <Icon width="14" height="14" icon="material-symbols:close-rounded" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from "@iconify/vue";

// abas dos arquivos abertos (caminhos relativos, como em useOpenFiles); `active` é o arquivo no editor.
// fecha pelo X ou com o clique do meio
defineProps<{ files: string[], active: string }>();

const emits = defineEmits<{
  (e: "select", file: string): void,
  (e: "close", file: string): void,
}>();
</script>

<style scoped lang="scss">
#file-tabs {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  gap: 1px;
  overflow-x: auto;
  overflow-y: hidden;
  background-color: white;
  border-bottom: 2px solid var(--secondary);

  & > .tab {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 3px;
    max-width: 220px;
    padding: 1px 2px 1px 6px;
    border-top: 2px solid transparent;
    border-radius: 4px 4px 0 0;
    background-color: var(--terciary);
    color: #555;
    cursor: pointer;
    user-select: none;
    white-space: nowrap;
    transition: background-color 100ms;

    & > .name {
      overflow: hidden;
      text-overflow: ellipsis;
    }

    & > .close {
      display: inline-flex;
      padding: 1px;
      min-height: 0;
      border-radius: 3px;
      background: transparent;
      color: inherit;
      opacity: 0.5;

      &:hover {
        opacity: 1;
        background-color: rgba(0, 0, 0, 0.12);
      }
    }

    &:hover:not(.active) {
      background-color: lightgreen;
    }

    // a aba ativa "se liga" ao editor: fundo branco, só a borda de cima
    &.active {
      border-top-color: var(--secondary);
      background-color: white;
      color: black;
      font-weight: 600;
      cursor: default;

      & > .close {
        opacity: 0.8;
      }
    }
  }
}
</style>