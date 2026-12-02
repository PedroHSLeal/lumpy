<template>
  <div id="modal">
    <slot />
  </div>
</template>

<style scoped>
/* o papel escurecido atrás de qualquer diálogo */
#modal {
  z-index: 999;
  position: fixed;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background-color: var(--scrim);
}
</style>