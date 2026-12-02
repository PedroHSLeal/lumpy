<template>
  <Modal>
    <div class="dialog" role="alertdialog" aria-modal="true" :aria-label="isFileOperation ? 'Excluir arquivo' : 'Excluir pasta'">
      <div class="dialog-head">
        <h2 v-if="isFileOperation">Excluir Arquivo:</h2>
        <h2 v-else-if="isDirectoryOperation">Excluir Pasta:</h2>
      </div>
      <div id="entry-text" class="dialog-body confirm">
        <span class="void-stamp" aria-hidden="true">Excluir</span>
        <p>Tem certeza que gostaria de excluir {{ resourceName }}?</p>
      </div>
      <div id="operations" class="dialog-actions">
        <button @click="emits('onCancel')">Cancelar</button>
        <button class="danger" @click="onConfirm">Excluir</button>
      </div>
    </div>
  </Modal>
</template>
<script setup lang="ts">
import { computed } from 'vue';

import { ModalOperation } from '@/models/file-system';

import Modal from '../Modal.vue';

const props = defineProps<{ operation: ModalOperation }>();
const emits = defineEmits<{ (e: "onCancel"): void, (e: "onConfirm", operation: ModalOperation): void }>();

const resourceName = computed(() => isFileOperation.value ? "esse arquivo" : "essa pasta e seus conteúdos");
const isFileOperation = computed(() => props.operation == ModalOperation.FILE);
const isDirectoryOperation = computed(() => props.operation == ModalOperation.DIRECTORY);

function onConfirm() {
  emits('onConfirm', props.operation);
}

</script>

<style scoped lang="scss">
.confirm {
  flex-direction: row;
  align-items: center;
  gap: 20px;
  padding: 26px 20px;

  p {
    margin: 0;
    font-size: 16px;
  }
}

/* nada some sem carimbo: o vermelho de "excluir" antes de confirmar */
.void-stamp {
  flex: 0 0 auto;
  padding: 6px 12px;
  border: 3px double var(--red);
  color: var(--red);
  font: 700 20px/1 var(--font-label);
  letter-spacing: 0.16em;
  text-transform: uppercase;
  transform: rotate(-7deg);
}
</style>