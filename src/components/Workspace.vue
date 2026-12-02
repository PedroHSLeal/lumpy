<template>
  <div ref="workspace" id="workspace-tab">
    <OpenedFiles
      :files="openedFiles"
      :active="activeFile"
      :sizeOf="sizeOf"
      @select="(f) => emits('onSelectOpenedFile', f)"
      @close="(f) => emits('onCloseOpenedFile', f)"
      class="opened" />
    <section v-if="workspaceData" class="tree-section">
      <h2 class="section-head label">
        <span>Workspace · {{ workspaceData.handle?.name }}</span>
        <span class="value">{{ String(entryCount).padStart(2, "0") }}</span>
      </h2>
      <TreeView
        @onSelectDirectory="(d) => emits('onSelectDirectory', d)"
        @onSelectFile="(f) => emits('onSelectFile', f)"
        @contextMenu="showContextMenu"
        :directory="workspaceData"
        :activeFile="activeFile"
        class="tree fancy-scroll" />
    </section>
    <Transition name="menu">
      <div v-if="showMenu" class="context-menu" role="menu" :style="{ top: `${mouseCoordinates.y}px`, left: `${mouseCoordinates.x}px` }">
        <template v-if="menuType == 'directory'">
          <button role="menuitem" @click="emits('menuAction', 'newFile', menuResource!)">
            <Icon width="16" height="16" icon="material-symbols:note-add-outline" /> Novo arquivo
          </button>
          <button role="menuitem" @click="emits('menuAction', 'newDirectory', menuResource!)">
            <Icon width="16" height="16" icon="material-symbols:create-new-folder-outline" /> Nova pasta
          </button>
          <button role="menuitem" @click="emits('menuAction', 'renameDirectory', menuResource!)">
            <Icon width="16" height="16" icon="material-symbols:edit-outline" /> Renomear pasta
          </button>
          <button role="menuitem" class="delete" @click="emits('menuAction', 'deleteDirectory', menuResource!)">
            <Icon width="16" height="16" icon="material-symbols:delete-outline" /> Excluir pasta
          </button>
        </template>
        <template v-else-if="menuType == 'file'">
          <button role="menuitem" @click="emits('menuAction', 'renameFile', menuResource!)">
            <Icon width="16" height="16" icon="material-symbols:edit-outline" /> Renomear arquivo
          </button>
          <button role="menuitem" class="delete" @click="emits('menuAction', 'deleteFile', menuResource!)">
            <Icon width="16" height="16" icon="material-symbols:delete-outline" /> Excluir arquivo
          </button>
        </template>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { Icon } from "@iconify/vue";
import TreeView from './TreeView/TreeView.vue';
import OpenedFiles from './OpenedFiles.vue';

import type { CustomDirectory, CustomFile } from '@/models/file-system';
import { computed, onBeforeUnmount, onMounted, ref, useTemplateRef } from "vue";
import type { MenuAction } from "@/models/workspace";
import { useFileSystemManipulation } from "@/services/file-system/utils";

const workspace = useTemplateRef("workspace");

const showMenu = ref(false);
const menuType = ref("");
const mouseCoordinates = ref({ x: 0, y: 0 });
const menuResource = ref<CustomDirectory | CustomFile>();

const props = defineProps<{ workspaceData: CustomDirectory | null, openedFiles: string[], activeFile: string }>();

const emits = defineEmits<{
  (e: "onSelectDirectory", directory: CustomDirectory): void,
  (e: "onSelectFile", file: CustomFile): void,
  (e: "onSelectOpenedFile", openedFile: string): void,
  (e: "onCloseOpenedFile", openedFile: string): void,
  (e: "menuAction", type: MenuAction, resource: CustomDirectory | CustomFile): void,
}>();

const fsImpl = useFileSystemManipulation();

// itens no primeiro nível do workspace, para o contador do cabeçalho
const entryCount = computed(() => (props.workspaceData?.directories.length ?? 0) + (props.workspaceData?.files.length ?? 0));

// tamanho de um arquivo aberto, procurado na árvore pelo caminho relativo
function sizeOf(path: string) {
  if (!props.workspaceData) return undefined;
  try {
    return fsImpl.findFileHandler(props.workspaceData, path)?.size;
  } catch {
    return undefined;
  }
}

onMounted(() => {
  workspace.value?.addEventListener("contextmenu", (e) => {
    e.stopPropagation();
    e.preventDefault();
  });

  attachClickOutsideEvent();
})

onBeforeUnmount(() => {
  detachClickOutsideEvent();
})

function showContextMenu(type: "directory" | "file", resource: CustomDirectory | CustomFile, position: { x: number, y: number }) {
  menuType.value = type;
  menuResource.value = resource;
  mouseCoordinates.value = { ...position };
  showMenu.value = true;
}

function hideMenu(evt: Event) {
  showMenu.value = false;
}

function attachClickOutsideEvent() {
  ["click", "dblclick", "contextmenu"].forEach((e) => document.body.addEventListener(e, hideMenu));
}

function detachClickOutsideEvent() {
  ["click", "dblclick", "contextmenu"].forEach((e) => document.body.removeEventListener(e, hideMenu));
}
</script>

<style scoped lang="scss">
// a lateral é uma folha branca do formulário, com seções de campos
#workspace-tab {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 22px;
  height: 100%;
  padding: 14px 14px 12px;
  background: var(--field);
  border-right: 1px solid var(--ink);
}

.opened {
  flex: 0 0 auto;
  max-height: 34%;
}

.tree-section {
  display: flex;
  flex-direction: column;
  flex: 1 1 auto;
  min-height: 0;
}

.section-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin: 0 0 4px;
  padding-bottom: 5px;
  border-bottom: 1px solid var(--ink);

  .value {
    font-size: 12px;
    letter-spacing: 0;
    color: var(--ink);
  }
}

.tree {
  flex: 1 1 auto;
  min-height: 0;
  overflow: auto;
}

// menu de contexto: uma folha pequena com as ações da linha; "excluir" sai em vermelho de carimbo
.context-menu {
  position: fixed;
  z-index: 1000;
  display: flex;
  flex-direction: column;
  min-width: 200px;
  padding: 4px 0;
  background: var(--field);
  border: 1px solid var(--ink);

  button {
    justify-content: flex-start;
    min-height: 32px;
    padding: 4px 12px;
    border: 0;
    border-bottom: 1px dotted var(--rule);
    background: transparent;
    font-weight: 500;

    &:last-child {
      border-bottom: 0;
    }

    &.delete {
      color: var(--red);
      border-top: 1px solid var(--ink);

      &:hover {
        background: var(--red-wash);
      }
    }
  }
}

.menu-enter-active,
.menu-leave-active {
  transition: opacity 120ms ease-out;
}

.menu-enter-from,
.menu-leave-to {
  opacity: 0;
}
</style>