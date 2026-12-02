<template>
  <div class="note-column">
    <slot/>
  </div>
</template>

<style scoped>
/* a coluna da nota é o eixo da tela: tudo o mais se pendura nela */
.note-column {
  display: flex;
  flex-direction: column;
  width: min(820px, 100%);
  min-height: 100%;
  margin: 0 auto;
  padding: 22px 24px 64px;
}
</style>