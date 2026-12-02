<template>
  <div id="file" class="row" :class="{ active, unsaved: active && dirty }" :aria-current="active ? 'true' : undefined" :title="file.name" @click="emits('clicked')">
    <Icon class="icon" width="16" height="16" icon="material-symbols:description-outline" />
    <span class="name">{{ file.name }}</span>
    <span class="value meta">{{ active && dirty ? "não salvo" : formatShortDate(file.lastModified) }}</span>
  </div>
</template>

<script setup lang="ts">
import { Icon } from "@iconify/vue";

import type { CustomFile } from "@/models/file-system";
import { computed } from "vue";
import { formatShortDate } from "@/services/note-status";
import { isDocDirty, useEditorState } from "@/services/prosemirror";

defineProps<{ file: CustomFile, active?: boolean }>();

const { state } = useEditorState();
const dirty = computed(() => isDocDirty(state.value));

const emits = defineEmits<{ (e: "clicked"): void }>();
</script>

<style scoped lang="scss">
// linha de campo: ícone, nome e a data da última mudança à direita
.row {
  position: relative;
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 0 4px;
  border-bottom: 1px dotted var(--rule);
  white-space: nowrap;
  user-select: none;
  cursor: pointer;
  transition: background-color 100ms ease-out;

  &:hover {
    background: var(--stamp-wash);
  }

  // a nota aberta leva o contorno de carimbo, desenhado sobre a própria linha
  &.active {
    font-weight: 700;
    color: var(--stamp);
    background: var(--stamp-wash);
    outline: 2px solid var(--stamp);
    outline-offset: -2px;
  }

  &.unsaved {
    outline-style: dashed;
  }

  // o contorno é desenhado por dentro: a coluna da direita se afasta dele
  &.active {
    padding: 0 8px 0 6px;
  }
}

.icon {
  flex: 0 0 auto;
  color: var(--label);

  .active & {
    color: var(--stamp);
  }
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
  color: var(--label);

  .active & {
    color: var(--stamp);
  }
}
</style>