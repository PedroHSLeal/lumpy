<template>
  <Modal>
    <div class="dialog" role="dialog" aria-modal="true" :aria-label="isFileOperation ? 'Renomear arquivo' : 'Renomear pasta'">
      <div class="dialog-head">
        <h2 v-if="isFileOperation">Renomear Arquivo:</h2>
        <h2 v-else-if="isDirectoryOperation">Renomear Pasta:</h2>
      </div>
      <div class="dialog-body">
        <div class="dialog-field">
          <span class="label">Nome atual</span>
          <span class="value">{{ resourceName }}</span>
        </div>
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

import Modal from '../Modal.vue';

const PATTERN = /^(?:[a-zA-Z0-9\.\_\-\~\(\)\[\]\{\}\;\,\!\s]+)$/;

const props = defineProps<{ resourceName: string; operation: ModalOperation }>();
const emits = defineEmits<{ (e: "onCancel"): void, (e: "onConfirm", operation: ModalOperation, name: string): void }>();

const input = ref<string>("");

const isInputValid = computed(() => !PATTERN.test(input.value));
const isFileOperation = computed(() => props.operation == ModalOperation.FILE);
const isDirectoryOperation = computed(() => props.operation == ModalOperation.DIRECTORY);

onMounted(() => { input.value = props.resourceName });

function onSave() {
  emits('onConfirm', props.operation, input.value);
}

</script>