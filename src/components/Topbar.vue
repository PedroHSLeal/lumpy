<template>
  <div id="topbar">
    <slot />
  </div>
</template>

<style scoped>
/* cabeçalho de formulário: faixa branca com régua dupla embaixo; os filhos são as "células" */
#topbar {
  display: flex;
  align-items: stretch;
  height: 100%;
  background: var(--field);
  border-bottom: 3px double var(--ink);
}
</style>