<template>
  <Modal>
    <div class="dialog extension-dialog" role="dialog" aria-modal="true" aria-label="Extensões">
      <div class="dialog-head">
        <h2>Extensões</h2>
        <span class="value folder">.stackeditto/</span>
        <div class="head-actions">
          <button @click="emits('onNewResource', ModalOperation.DIRECTORY)">Nova Pasta</button>
          <button @click="emits('onNewResource', ModalOperation.FILE)">Novo Arquivo</button>
          <button v-if="changedFileValue" class="primary" @click="saveChangedValue">Salvar</button>
          <button class="quiet" @click="emits('onClose')">
            <Icon width="16" height="16" icon="material-symbols:close-rounded" /> Fechar
          </button>
        </div>
      </div>
      <div class="extension-body">
        <TreeView @onSelectFile="selectFile" :directory="extensionFolder" class="extension-tree fancy-scroll" />
        <MonacoEditor v-if="fileValue" :value="fileValue" extension="js" fontFamily="'JetBrains Mono', ui-monospace, monospace" @change="(changedValue) => changedFileValue = changedValue" @save="saveChangedValue" />
        <p v-else class="empty value">Escolha um arquivo à esquerda para editar.</p>
      </div>
    </div>
  </Modal>
</template>

<script setup lang="ts">
import { shallowRef } from 'vue';

import { Icon } from '@iconify/vue';

import Modal from '../Modal.vue';
import TreeView from '../TreeView/TreeView.vue';
import MonacoEditor from '../editors/monaco/Editor.vue';

import { ModalOperation, type CustomDirectory, type CustomFile } from '@/models/file-system';
import { useFileSystem } from '@/services/file-system';

const selectedFile = shallowRef<FileSystemFileHandle>();
const fileValue = shallowRef<string>("");
const changedFileValue = shallowRef<string>("");

const props = defineProps<{ extensionFolder: CustomDirectory }>();
const emits = defineEmits<{ (e: "onClose"): void, (e: "onConfirm"): void, (e: 'onNewResource', op: ModalOperation): void }>();

const fs = useFileSystem();

async function selectFile(file: CustomFile) {
  fileValue.value = await file.text();
  selectedFile.value = await file.directoryHandle.getFileHandle(file.name);
}

async function saveChangedValue() {
  if (!selectedFile.value) return;

  await fs.saveFile(selectedFile.value, changedFileValue.value);
  emits("onConfirm");
}

</script>

<style scoped lang="scss">
.extension-dialog {
  width: 90%;
  height: 90%;
  max-height: none;
}

.folder {
  color: var(--label);
}

.head-actions {
  display: flex;
  gap: 8px;
  margin-left: auto;
}

.extension-body {
  display: grid;
  grid-template-columns: minmax(200px, 22%) 1fr;
  flex: 1 1 auto;
  min-height: 0;
}

.extension-tree {
  padding: 8px 10px;
  overflow: auto;
  border-right: 1px solid var(--ink);
}

.empty {
  margin: 0;
  align-self: center;
  justify-self: center;
  color: var(--label);
}
</style>