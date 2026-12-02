<template>
  <Modal>
    <div class="dialog" role="alertdialog" aria-modal="true" aria-label="Fechar nota não salva">
      <div class="dialog-head">
        <h2>Fechar Nota:</h2>
      </div>
      <div class="dialog-body confirm">
        <span class="void-stamp" aria-hidden="true">Descartar</span>
        <p><span class="value">{{ fileName }}</span> tem alterações que ainda não foram salvas. Salvar antes de fechar?</p>
      </div>
      <div class="dialog-actions">
        <button @click="emits('onCancel')">Cancelar</button>
        <button class="danger" @click="emits('onDiscard')">Descartar</button>
        <button class="primary" @click="emits('onSave')">Salvar e fechar</button>
      </div>
    </div>
  </Modal>
</template>

<script setup lang="ts">
import { computed } from 'vue';

import Modal from '../Modal.vue';

const props = defineProps<{ path: string }>();
const emits = defineEmits<{ (e: "onCancel"): void, (e: "onDiscard"): void, (e: "onSave"): void }>();

const fileName = computed(() => props.path.split("/").at(-1) ?? props.path);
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
    line-height: 1.5;
  }
}

/* nada some sem carimbo: fechar com alterações pede o carimbo de descartar */
.void-stamp {
  flex: 0 0 auto;
  padding: 6px 12px;
  border: 3px double var(--red);
  color: var(--red);
  font: 700 18px/1 var(--font-label);
  letter-spacing: 0.14em;
  text-transform: uppercase;
  transform: rotate(-7deg);
}
</style>