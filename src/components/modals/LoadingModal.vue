<template>
  <Modal>
    <div class="dialog loading" role="status" aria-live="polite">
      <Icon width="40" height="40" icon="svg-spinners:90-ring" />
      <span class="value">Espere um momento...</span>
    </div>
  </Modal>
</template>
<script setup lang="ts">
import { Icon } from "@iconify/vue";

import Modal from '../Modal.vue';
</script>

<style scoped lang="scss">
.loading {
  flex-direction: row;
  align-items: center;
  gap: 14px;
  width: auto;
  padding: 18px 22px;
  color: var(--stamp);

  .value {
    color: var(--ink);
  }
}
</style>