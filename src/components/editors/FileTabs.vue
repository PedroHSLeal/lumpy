<template>
  <div v-if="files.length > 0" id="file-tabs" class="fancy-scroll" role="tablist">
    <button
      v-for="file of files"
      :key="file"
      role="tab"
      :aria-selected="file == active"
      :class="{ active: file == active }"
      :title="file"
      @click="file != active && emits('select', file)">
      <Icon width="16" height="16" icon="material-symbols:lab-profile-rounded" />
      <span>{{ file.split('/').pop() }}</span>
    </button>
  </div>
</template>

<script setup lang="ts">
import { Icon } from "@iconify/vue";

// abas dos arquivos abertos (caminhos relativos, como em useOpenFiles); `active` é o arquivo no editor
defineProps<{ files: string[], active: string }>();

const emits = defineEmits<{ (e: "select", file: string): void }>();
</script>

<style scoped lang="scss">
#file-tabs {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  gap: 2px;
  overflow-x: auto;
  overflow-y: hidden;
  background-color: white;
  border-bottom: 2px solid var(--secondary);

  & > button {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 220px;
    padding: 4px 10px;
    border: 2px solid transparent;
    border-bottom: none;
    border-radius: 6px 6px 0 0;
    background-color: var(--terciary);
    color: #555;
    font: inherit;
    cursor: pointer;
    user-select: none;
    white-space: nowrap;
    transition: background-color 100ms;

    & > span {
      overflow: hidden;
      text-overflow: ellipsis;
    }

    &:hover:not(.active) {
      background-color: lightgreen;
    }

    // a aba ativa "se liga" ao editor: fundo branco e sem a borda de baixo
    &.active {
      position: relative;
      top: 2px;
      border-color: var(--secondary);
      background-color: white;
      color: black;
      font-weight: 600;
      cursor: default;
    }
  }
}
</style>