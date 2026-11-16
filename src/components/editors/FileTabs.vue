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
// mesmo visual dos botões da barra do editor (TopMenu.vue + o `button` global do main.scss):
// fundo cinza do botão padrão, sem borda, cantos de 4px, 32px de altura e 4px entre eles
#file-tabs {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  gap: 4px;
  padding: 4px 0;
  overflow-x: auto;
  overflow-y: hidden;
  background-color: white;

  & > .tab {
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    max-width: 220px;
    height: 32px;
    padding: 0 4px 0 8px;
    border: 0;
    border-radius: 4px;
    background-color: #f0f0f0;
    color: black;
    font-size: 13.3333px;
    cursor: pointer;
    user-select: none;
    white-space: nowrap;

    & > .name {
      overflow: hidden;
      text-overflow: ellipsis;
    }

    & > .close {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 20px;
      height: 20px;
      min-height: 0;
      padding: 0;
      border-radius: 4px;
      background: transparent;
      color: inherit;
      opacity: 0.5;

      &:hover {
        opacity: 1;
        background-color: rgba(0, 0, 0, 0.1);
      }
    }

    // os botões da barra não têm estado "selecionado"; a aba ativa ganha o azul da paleta e negrito
    &.active {
      background-color: var(--terciary);
      font-weight: 600;
      cursor: default;

      & > .close {
        opacity: 0.8;
      }
    }
  }
}
</style>