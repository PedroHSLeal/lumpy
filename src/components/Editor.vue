<template>
  <ProsemirrorContainer>
    <template v-if="isMarkdown">
      <ProsemirrorActionMenu :actions="defaultTopMenuActions" />
      <NoteHeader :path="path" :savedAt="savedAt" :dirty="dirty" :error="saveError" stampable @save="emits('save')" />
      <ProsemirrorEditor :value="fileValue" class="note-body" />
    </template>
    <template v-else-if="fileValue && fileExtension">
      <NoteHeader :path="path" :savedAt="savedAt" :dirty="false" :stampable="false" />
      <MonacoEditor :value="fileValue" :extension="fileExtension" class="code-body" />
    </template>
  </ProsemirrorContainer>
</template>
<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue';

import ProsemirrorEditor from './editors/prosemirror/Editor.vue';
import ProsemirrorContainer from './editors/prosemirror/Container.vue';
import ProsemirrorActionMenu from './editors/prosemirror/TopMenu.vue';
import MonacoEditor from './editors/monaco/Editor.vue';
import NoteHeader from './editors/NoteHeader.vue';

import type { CustomFile } from '@/models/file-system';
import { defaultTopMenuActions } from '@/models/top-menu';
import { isDocDirty, useEditorState } from '@/services/prosemirror';
import { useNoteStatus } from '@/services/note-status';

const props = defineProps<{ value?: CustomFile }>();
const emits = defineEmits<{ (e: "save"): void }>();

const fileValue = shallowRef("");
const fileExtension = shallowRef("");

const isMarkdown = computed(() => fileExtension.value == "md");

const { state } = useEditorState();
const noteStatus = useNoteStatus();

const path = computed(() => props.value?.webkitRelativePath ?? "");
const dirty = computed(() => isDocDirty(state.value));
const savedAt = computed(() => noteStatus.getSavedAt(path.value));
const saveError = computed(() => noteStatus.getSaveError(path.value));

async function updateFile() {
  if (props.value) {
    // pelo handle: o File da árvore fica ilegível depois que o arquivo é salvo
    const fresh = await props.value.handle.getFile();
    noteStatus.setFromFile(props.value.webkitRelativePath, fresh.lastModified);
    fileValue.value = await fresh.text();
    fileExtension.value = props.value.extensionFile;
  }
}

// lê o arquivo só quando a prop muda (antes, onUpdated relia do disco a cada re-render)
watch(() => props.value, updateFile, { immediate: true });
</script>

<style scoped>
.note-body {
  flex: 1 1 auto;
}

/* o Monaco precisa de uma altura de verdade dentro da coluna */
.code-body {
  position: relative;
  flex: 1 1 auto;
  min-height: 480px;
  border: 1px solid var(--ink);
}

/* "height: 100%" não resolve contra um min-height: o editor de dentro ocupa a caixa por posição */
.code-body > :deep(div) {
  position: absolute;
  inset: 0;
}
</style>