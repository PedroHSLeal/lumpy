<template>
  <div v-if="files.length > 0" id="file-tabs" class="fancy-scroll" role="tablist">
    <div
      v-for="file of files"
      :key="file"
      role="tab"
      :aria-selected="file == active"
      :class="{ tab: true, active: file == active }"
      :title="file"
      @click="file != active && emits('select', file)"
      @auxclick.prevent="(e) => e.button == 1 && emits('close', file)">
      <Icon width="14" height="14" icon="material-symbols:lab-profile-rounded" />
      <span class="name">{{ file.split('/').pop() }}</span>
      <button class="close" title="Fechar aba" aria-label="Fechar aba" @click.stop="emits('close', file)">
        <Icon width="14" height="14" icon="material-symbols:close-rounded" />
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import { Icon } from "@iconify/vue";

// abas dos arquivos abertos (caminhos relativos, como em useOpenFiles); `active` é o arquivo no editor.
// fecha pelo X ou com o clique do meio
defineProps<{ files: string[], active: string }>();

const emits = defineEmits<{
  (e: "select", file: string): void,
  (e: "close", file: string): void,
}>();
</script>