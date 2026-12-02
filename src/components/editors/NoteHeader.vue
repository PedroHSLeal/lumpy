<template>
  <header class="note-header">
    <div class="field">
      <span class="label">Arquivo</span>
      <span class="value path" :title="path">{{ shortPath }}</span>
    </div>
    <div class="field">
      <span class="label">Modificado</span>
      <span class="value">{{ savedAt ? formatStamp(savedAt) : "—" }}</span>
    </div>
    <div v-if="stampable" class="stamp-cell">
      <!-- com alterações: o espaço do carimbo vazio, que é também o botão de salvar -->
      <button v-if="dirty" class="stamp-slot" :class="{ failed: !!error }" type="button" :title="error ? `A gravação falhou: ${error}` : 'Salvar a nota (carimbar)'" @click="emits('save')">
        <span class="label">{{ error ? "Falha ao salvar" : "Não salvo" }}</span>
        <span class="value">{{ error ? "tentar de novo" : "carimbar" }}</span>
      </button>
      <div v-else :key="stampKey" class="stamp" :class="{ pressed: noteStatus.isFreshSave(path) }" role="status" aria-label="Nota salva">
        <span class="stamp-word">Salvo</span>
        <span class="stamp-date">{{ savedAt ? formatStamp(savedAt) : "" }}</span>
      </div>
    </div>
  </header>
</template>

<script setup lang="ts">
import { computed } from "vue";

import { formatStamp, useNoteStatus } from "@/services/note-status";

const props = defineProps<{ path: string, savedAt?: Date, dirty: boolean, stampable: boolean, error?: string }>();
const emits = defineEmits<{ (e: "save"): void }>();

const noteStatus = useNoteStatus();

// o primeiro segmento é o nome da pasta do workspace, que já está no cabeçalho do app
const shortPath = computed(() => props.path.split("/").slice(1).join("/") || props.path);

// cada gravação troca a chave: o elemento é recriado e a animação roda de novo
const stampKey = computed(() => props.savedAt?.getTime() ?? 0);
</script>

<style scoped lang="scss">
// cabeçalho da nota: campos do formulário e, à direita, a casa do carimbo
.note-header {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr) 176px;
  margin-bottom: 26px;
  background: var(--field);
  border: 1px solid var(--ink);
}

.field {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  padding: 8px 12px;
  border-right: 1px solid var(--rule);

  .value {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}

.stamp-cell {
  display: grid;
  place-items: center;
  min-height: 64px;
  padding: 6px;
}

.stamp-slot {
  flex-direction: column;
  gap: 2px;
  width: 100%;
  height: 100%;
  border: 2px dashed var(--rule);
  background: transparent;

  .value {
    font-size: 13px;
    color: var(--label);
  }

  &:hover {
    border-color: var(--stamp);
    background: var(--stamp-wash);

    .label,
    .value {
      color: var(--stamp);
    }
  }

  // a gravação falhou: a casa vazia em vermelho, e o motivo no title
  &.failed,
  &.failed:hover {
    border-color: var(--red);
    background: var(--red-wash);

    .label,
    .value {
      color: var(--red);
    }
  }
}

// o carimbo: tinta violeta, borda dupla, um pouco torto, como feito à mão
.stamp {
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 4px 12px 5px;
  border: 3px double var(--stamp);
  color: var(--stamp);
  transform: rotate(-7deg);
}

.stamp-word {
  font: 700 19px/1 var(--font-label);
  letter-spacing: 0.16em;
  text-transform: uppercase;
}

.stamp-date {
  font: 700 12px/1.3 var(--font-value);
}

// a única animação da interface: o carimbo bate no papel, só logo depois de salvar
.stamp.pressed {
  animation: stamp-press 200ms cubic-bezier(0.2, 0.9, 0.3, 1);
}

@keyframes stamp-press {
  from {
    opacity: 0;
    transform: rotate(-7deg) scale(1.25);
  }
}

@media (max-width: 760px) {
  .note-header {
    grid-template-columns: minmax(0, 1fr) 150px;
  }

  .field:nth-child(2) {
    display: none;
  }
}
</style>