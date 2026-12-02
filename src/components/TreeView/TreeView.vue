<template>
  <div id="directory" class="tree-list">
    <template v-if="directory" v-for="(dir, index) in directory.directories">
      <DirectoryItem :directory="dir" :selected="showContent[index]" @contextmenu="(e: any) => emits('contextMenu', 'directory', dir, { x: e.clientX, y: e.clientY })" @clicked="() => { showContent[index] = !showContent[index]; emits('onSelectDirectory', dir); }" />
      <TreeView v-if="showContent[index]"
        @onSelectFile="(file) => emits('onSelectFile', file)"
        @onSelectDirectory="(dir) => emits('onSelectDirectory', dir)"
        @contextMenu="(resourceType, resource, coordinates) => emits('contextMenu', resourceType, resource, coordinates)"
        :directory="dir"
        :showFiles="showFiles"
        :activeFile="activeFile"
        class="nested" />
    </template>
    <template v-if="directory && showFiles" v-for="(file, _) in directory.files">
      <FileItem :file="file" :active="file.webkitRelativePath == activeFile" @contextmenu="(e: any) => { emits('contextMenu', 'file', file, { x: e.clientX, y: e.clientY }) }" @clicked="emits('onSelectFile', file)" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { reactive, watch } from 'vue';

import DirectoryItem from './DirectoryItem.vue';
import FileItem from './FileItem.vue';

import type { CustomDirectory, CustomFile } from '@/models/file-system';

const props = withDefaults(defineProps<{ directory: CustomDirectory | null, showFiles?: boolean, activeFile?: string }>(), { showFiles: (props) => props.showFiles ?? true, activeFile: "" });
const emits = defineEmits<{
  (e: "onSelectFile", file: CustomFile): void,
  (e: "onSelectDirectory", directory: CustomDirectory): void,
  (e: "contextMenu", resourceType: "directory" | "file", resource: CustomDirectory | CustomFile, coordinates: { x: number, y: number }): void
}>();

const showContent = reactive<boolean[]>([]);

watch(() => props.directory, (newV) => {
  if (newV)
    newV.directories.forEach(() => showContent.push(false));
}, { immediate: true });
</script>

<style scoped lang="scss">
.tree-list {
  display: flex;
  flex-direction: column;
}

// cada nível recua uma coluna, com a régua da pasta mãe à esquerda
.nested {
  margin-left: 9px;
  padding-left: 9px;
  border-left: 1px dotted var(--rule);
}
</style>