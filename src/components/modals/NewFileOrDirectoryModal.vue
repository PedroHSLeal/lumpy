<template>
  <Modal>
    <div class="dialog" role="dialog" aria-modal="true" :aria-label="isFileOperation ? 'Novo arquivo' : 'Nova pasta'">
      <div class="dialog-head">
        <h2 v-if="isFileOperation">Novo Arquivo:</h2>
        <h2 v-else-if="isDirectoryOperation">Nova Pasta:</h2>
      </div>
      <div class="dialog-body">
        <div class="dialog-field">
          <span class="label">Pasta de destino</span>
          <span class="value">{{ (selectedDirectory ?? workspace).handle?.name }}/</span>
        </div>
        <TreeView :directory="workspace" :showFiles="isFileOperation" @onSelectDirectory="(dir) => selectedDirectory = dir" class="picker fancy-scroll" />
        <div id="entry-text" class="dialog-field">
          <label v-if="isFileOperation" class="label" for="entry">Novo Arquivo:</label>
          <label v-else-if="isDirectoryOperation" class="label" for="entry">Nova Pasta:</label>
          <input v-model="input" :placeholder="isFileOperation ? 'example.txt' : 'example-folder'" type="text" name="entry" id="entry">
        </div>
        <p v-if="input && isInputValid" class="dialog-hint error">Nome inválido: use só letras sem acento, números, espaço e <span class="value">. _ - ~ ( ) [ ] { } ; , !</span></p>
      </div>
      <div id="operations" class="dialog-actions">
        <button @click="emits('onCancel')">Cancelar</button>
        <button class="primary" :disabled="isInputValid" @click="onSave">Salvar</button>
      </div>
    </div>
  </Modal>
</template>
<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

import { ModalOperation } from '@/models/file-system';
import type { CustomDirectory } from '@/models/file-system';

import Modal from '../Modal.vue';
import TreeView from '../TreeView/TreeView.vue';

const PATTERN = /^(?:[a-zA-Z0-9\.\_\-\~\(\)\[\]\{\}\;\,\!\s]+)$/;

const props = defineProps<{ workspace: CustomDirectory; operation: ModalOperation }>();
const emits = defineEmits<{ (e: "onCancel"): void, (e: "onConfirm", directory: CustomDirectory, operation: ModalOperation, name: string): void }>();

const selectedDirectory = ref<CustomDirectory | null>(null);
const input = ref<string>("");

const isInputValid = computed(() => !PATTERN.test(input.value));
const isFileOperation = computed(() => props.operation == ModalOperation.FILE);
const isDirectoryOperation = computed(() => props.operation == ModalOperation.DIRECTORY);

onMounted(() => { });

function onSave() {
  emits('onConfirm', selectedDirectory.value ?? props.workspace, props.operation, input.value);
}

</script>

<style scoped>
/* escolha da pasta: a mesma árvore da lateral, numa caixa com régua */
.picker {
  height: min(320px, 40vh);
  overflow: auto;
  padding: 4px 8px;
  border: 1px solid var(--rule);
}
</style>