<template>
  <div id="directory" class="row" :aria-expanded="selected" @click.stop.prevent="emits('clicked')" @dblclick.stop.prevent="emits('selected')">
    <Icon class="icon" width="16" height="16" :icon="selected ? 'material-symbols:folder-open-outline' : 'material-symbols:folder-outline'" />
    <span class="name">{{ directory.handle.name }}</span>
    <span class="value meta">{{ String(count).padStart(2, "0") }}</span>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";
import { Icon } from "@iconify/vue";

import type { CustomDirectory } from "@/models/file-system";

const props = defineProps<{ directory: CustomDirectory, selected: boolean }>();

const emits = defineEmits<{ (e: "clicked"): void, (e: "selected"): void }>();

const count = computed(() => props.directory.directories.length + props.directory.files.length);
</script>

<style scoped lang="scss">
// linha de campo: ícone, nome e, à direita, quantos itens a pasta tem
.row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 0 4px;
  border-bottom: 1px dotted var(--rule);
  font-weight: 600;
  white-space: nowrap;
  user-select: none;
  cursor: pointer;
  transition: background-color 100ms ease-out;

  &:hover {
    background: var(--stamp-wash);
  }
}

.icon {
  flex: 0 0 auto;
  color: var(--label);
}

.name {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}

.meta {
  flex: 0 0 auto;
  font-size: 12px;
  font-weight: 400;
  color: var(--label);
}
</style>