<template>
  <div class="dropdown">
    <slot name="trigger-button" :modal="showModal" :showModalFn="() => showModal = !showModal"/>
    <Transition name="drop">
      <div v-if="showModal" id="dropdown-container" class="panel">
        <slot name="dropdown" :modal="showModal" :showModalFn="() => showModal = !showModal" />
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';

const showModal = ref(false);
</script>

<style scoped>
.dropdown {
  position: relative;
  display: inline-flex;
  align-items: center;
}

/* folha de formulário presa ao botão: uma coluna de linhas, réguas pontilhadas entre elas */
.panel {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 999;
  display: flex;
  flex-direction: column;
  min-width: 220px;
  padding: 4px 0;
  background: var(--field);
  border: 1px solid var(--ink);
}

.panel :slotted(button) {
  justify-content: flex-start;
  min-height: 32px;
  padding: 4px 14px;
  border: 0;
  border-bottom: 1px dotted var(--rule);
  background: transparent;
  font-weight: 500;
  text-align: left;
}

.panel :slotted(button:last-child) {
  border-bottom: 0;
}

.panel :slotted(button:hover) {
  background: var(--stamp-wash);
}

.drop-enter-active,
.drop-leave-active {
  transition: opacity 140ms ease-out, transform 140ms ease-out;
}

.drop-enter-from,
.drop-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>