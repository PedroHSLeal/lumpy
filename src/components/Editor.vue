<template>
  <template v-if="isMarkdown">
    <ProsemirrorContainer>
      <template #tabs>
        <FileTabs :files="openedFiles" :active="activeFile" @select="(f) => emits('selectOpenedFile', f)" @close="(f) => emits('closeOpenedFile', f)" />
      </template>
      <ProsemirrorActionMenu :actions="defaultTopMenuActions" />
      <ProsemirrorEditor :value="fileValue" style="flex-grow: 1" />
    </ProsemirrorContainer>
  </template>
  <template v-else-if="fileValue && fileExtension">
    <FileTabs :files="openedFiles" :active="activeFile" @select="(f) => emits('selectOpenedFile', f)" @close="(f) => emits('closeOpenedFile', f)" />
    <MonacoEditor :value="fileValue" :extension="fileExtension" />
  </template>
</template>
<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';

import ProsemirrorEditor from './editors/prosemirror/Editor.vue';
import ProsemirrorContainer from './editors/prosemirror/Container.vue';
import ProsemirrorActionMenu from './editors/prosemirror/TopMenu.vue';
import MonacoEditor from './editors/monaco/Editor.vue';
import FileTabs from './editors/FileTabs.vue';

import type { CustomFile } from '@/models/file-system';
import { defaultTopMenuActions } from '@/models/top-menu';

const props = defineProps<{ value?: CustomFile, openedFiles: string[], activeFile: string }>();

const emits = defineEmits<{
  (e: "selectOpenedFile", openedFile: string): void,
  (e: "closeOpenedFile", openedFile: string): void,
}>();

const fileValue = shallowRef("");
const fileExtension = shallowRef("");

const isMarkdown = computed(() => fileExtension.value == "md");

async function updateFile() {
  if (props.value) {
    // pelo handle: o File da árvore fica ilegível depois que o arquivo é salvo
    fileValue.value = await (await props.value.handle.getFile()).text();
    fileExtension.value = props.value.extensionFile;
  }
}

// lê o arquivo só quando a prop muda (antes, onUpdated relia do disco a cada re-render)
watch(() => props.value, updateFile, { immediate: true });
</script>