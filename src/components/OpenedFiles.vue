<template>
  <section v-if="files.length > 0" id="opened-files">
    <button class="header" type="button" :aria-expanded="expanded" aria-controls="opened-files-list" @click="expanded = !expanded">
      <Icon :class="{ arrow: true, collapsed: !expanded }" width="18" height="18" icon="material-symbols:arrow-drop-down-rounded" />
      <span class="label">Abertos</span>
      <span class="value count">{{ String(files.length).padStart(2, "0") }}</span>
    </button>
    <div
      v-show="expanded"
      id="opened-files-list"
      ref="list"
      class="panel fancy-scroll"
      role="tablist"
      aria-orientation="vertical"
      aria-label="Arquivos abertos">
      <div
        v-for="(file, index) of files"
        :key="file"
        role="tab"
        :aria-selected="file == active"
        :tabindex="index == focusIndex ? 0 : -1"
        :class="{ tab: true, active: file == active, unsaved: file == active && dirty }"
        :title="file"
        @click="select(file)"
        @auxclick.prevent="(e) => e.button == 1 && close(file, index)"
        @keydown="(e) => onKeydown(e, file, index)"
        @focus="focusIndex = index">
        <span class="value number">{{ String(index + 1).padStart(2, "0") }}</span>
        <span class="name">{{ labels[index].name }}</span>
        <span v-if="labels[index].folder" class="folder">{{ labels[index].folder }}</span>
        <span v-if="file == active && dirty" class="value size">não salvo</span>
        <span v-else-if="sizeOf?.(file) != undefined" class="value size">{{ formatSize(sizeOf!(file)!) }}</span>
        <button class="close" type="button" tabindex="-1" title="Fechar aba" aria-label="Fechar aba" @click.stop="close(file, index)">
          <Icon width="14" height="14" icon="material-symbols:close-rounded" />
        </button>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { Icon } from "@iconify/vue";
import { formatSize } from "@/services/note-status";
import { isDocDirty, useEditorState } from "@/services/prosemirror";
import { computed, nextTick, ref, useTemplateRef, watch } from "vue";

// abas verticais dos arquivos abertos, na lateral acima do Workspace (caminhos relativos, como em useOpenFiles).
// teclado: uma só parada de Tab na lista; ↑/↓/Home/End movem o foco, Enter/Espaço abrem, Delete fecha.
// fecha também pelo × ou com o clique do meio
const props = defineProps<{ files: string[], active: string, sizeOf?: (path: string) => number | undefined }>();

const emits = defineEmits<{
  (e: "select", file: string): void,
  (e: "close", file: string): void,
}>();

const expanded = ref(true);

// a nota ativa com alterações não salvas: marcada na própria linha, como na casa do carimbo
const { state } = useEditorState();
const dirty = computed(() => isDocDirty(state.value));
const list = useTemplateRef<HTMLElement>("list");
const focusIndex = ref(0);

// a aba ativa é a parada de Tab da lista
watch(() => [props.files, props.active] as const, ([files, active]) => {
  const index = files.indexOf(active);
  focusIndex.value = index >= 0 ? index : Math.min(focusIndex.value, Math.max(files.length - 1, 0));
}, { immediate: true });

// nomes repetidos ganham a menor parte do caminho da pasta que os diferencia ("index.md notas/")
const labels = computed(() => {
  const paths = props.files.map(file => file.split("/"));
  return paths.map((segments, index) => {
    const name = segments[segments.length - 1];
    const clashes = paths.filter((other, j) => j != index && other[other.length - 1] == name);
    if (clashes.length == 0) return { name, folder: "" };

    for (let depth = 1; depth < segments.length; depth++) {
      const folder = segments.slice(-1 - depth, -1).join("/");
      if (clashes.every(other => other.slice(-1 - depth, -1).join("/") != folder)) return { name, folder: `${folder}/` };
    }
    return { name, folder: `${segments.slice(0, -1).join("/")}/` };
  });
});

function select(file: string) {
  if (file != props.active) emits("select", file);
}

function focusRow(index: number) {
  focusIndex.value = index;
  nextTick(() => (list.value?.children[index] as HTMLElement | undefined)?.focus());
}

function close(file: string, index: number) {
  const hadFocus = !!list.value?.contains(document.activeElement);
  emits("close", file);
  if (hadFocus) nextTick(() => {
    if (props.files.length > 0) focusRow(Math.min(index, props.files.length - 1));
  });
}

function onKeydown(event: KeyboardEvent, file: string, index: number) {
  const last = props.files.length - 1;
  switch (event.key) {
    case "ArrowDown": focusRow(Math.min(index + 1, last)); break;
    case "ArrowUp": focusRow(Math.max(index - 1, 0)); break;
    case "Home": focusRow(0); break;
    case "End": focusRow(last); break;
    case "Enter":
    case " ": select(file); break;
    case "Delete": close(file, index); break;
    default: return;
  }
  event.preventDefault();
}
</script>

<style scoped lang="scss">
// notas abertas como linhas numeradas de um protocolo: número, nome, tamanho.
// a aba ativa leva o contorno violeta de carimbo e peso 700, não só a cor
#opened-files {
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.header {
  justify-content: flex-start;
  gap: 2px;
  min-height: 0;
  margin-bottom: 4px;
  padding: 0 0 5px;
  border: 0;
  border-bottom: 1px solid var(--ink);
  background: transparent;
  text-align: left;

  &:hover {
    background: transparent;
  }

  & > .arrow {
    margin-left: -4px;
    color: var(--label);
    transition: transform 150ms ease-out;

    &.collapsed {
      transform: rotate(-90deg);
    }
  }

  & > .count {
    margin-left: auto;
    font-size: 12px;
  }
}

.panel {
  min-height: 0;
  overflow: auto;
}

.tab {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 28px;
  padding: 0 4px;
  border-bottom: 1px dotted var(--rule);
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
  transition: background-color 100ms ease-out;

  &:hover {
    background: var(--stamp-wash);
  }

  &:focus-visible {
    outline: 2px solid var(--stamp);
    outline-offset: -2px;
  }

  &.active,
  &.active:hover {
    color: var(--stamp);
    background: var(--stamp-wash);
    font-weight: 700;
    outline: 2px solid var(--stamp);
    outline-offset: -2px;
    cursor: default;
  }

  & > .number {
    flex: 0 0 auto;
    font-size: 12px;
    color: var(--label);
  }

  &.active > .number,
  &.active > .size {
    color: var(--stamp);
  }

  &.unsaved,
  &.unsaved:hover {
    outline-style: dashed;
  }

  // o contorno é desenhado por dentro: número e tamanho se afastam dele
  &.active {
    padding: 0 6px;
  }

  & > .name,
  & > .folder {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  & > .folder {
    flex-shrink: 1000;
    font-family: var(--font-value);
    font-size: 12px;
    font-weight: 400;
    color: var(--label);
  }

  & > .size {
    flex: 0 0 auto;
    margin-left: auto;
    font-size: 12px;
    color: var(--label);
  }

  & > .close {
    flex: 0 0 auto;
    width: 20px;
    height: 20px;
    min-height: 0;
    padding: 0;
    border: 0;
    background: transparent;
    color: inherit;
    visibility: hidden;

    &:hover {
      color: var(--red);
      background: var(--red-wash);
    }
  }

  & > .size + .close,
  & > .close:first-of-type {
    margin-left: 0;
  }

  &:hover > .close,
  &:focus-visible > .close,
  &.active > .close {
    visibility: visible;
  }
}

.tab > .name + .close,
.tab > .folder + .close {
  margin-left: auto;
}
</style>