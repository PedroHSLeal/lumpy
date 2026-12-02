<template>
  <div id="welcome">
    <article class="sheet">
      <header id="mascot" class="sheet-head">
        <img :src="logo" alt="Lumpy, o fantasma do Stackeditto">
        <div>
          <h1>Lumpy</h1>
          <p class="tagline">Stackeditto · notas em markdown numa pasta sua</p>
        </div>
      </header>

      <section id="actions" class="row">
        <h2 class="label">Funções básicas</h2>
        <div class="buttons">
          <button class="primary" @click="() => emits('action', 'openWorkspace')">Workspace</button>
          <button @click="() => emits('action', 'tour')">Tour</button>
          <button @click="() => emits('action', 'firstSteps')">Primeiros Passos</button>
        </div>
      </section>

      <section id="joke" class="row">
        <h2 class="label">Observação</h2>
        <div class="joke-line" aria-live="polite">
          <Transition name="note">
            <p v-if="joke" :key="joke">{{ joke }}</p>
          </Transition>
        </div>
      </section>
    </article>
  </div>
</template>

<script setup lang="ts">
import logo from "@/assets/Phantom.svg";
import type { WelcomeAction } from "@/models/welcome";
import jokesSentences from "@/templates/jokes-sentences.txt?raw";
import { onBeforeUnmount, onMounted, shallowRef } from "vue";

const jokes = shallowRef(jokesSentences.split('\n').filter(Boolean));
const joke = shallowRef<string | null>(jokes.value[0] ?? null);

let intervalId: number;

const emits = defineEmits<{ (e: "action", action: WelcomeAction): void }>();

// uma observação nova a cada poucos segundos, escrita no campo do formulário
onMounted(() => {
  intervalId = window.setInterval(() => {
    joke.value = jokes.value[Math.floor(Math.random() * jokes.value.length)];
  }, 6000);
});

onBeforeUnmount(() => {
  clearInterval(intervalId);
});
</script>

<style scoped lang="scss">
// a entrada é um formulário de uma folha: o Lumpy no cabeçalho, as funções e uma observação
#welcome {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  padding: 24px 16px;
  overflow: auto;
}

.sheet {
  width: min(600px, 100%);
  background: var(--field);
  border: 1px solid var(--ink);
}

.sheet-head {
  display: flex;
  align-items: center;
  gap: 22px;
  padding: 22px 24px;
  border-bottom: 3px double var(--ink);

  img {
    width: 132px;
    height: auto;
    flex: 0 0 auto;
  }

  h1 {
    margin: 0 0 6px;
    font-size: 56px;
    font-weight: 800;
    line-height: 1;
    letter-spacing: -0.02em;
  }

  .tagline {
    margin: 0;
    font-size: 15px;
    color: var(--label);
  }
}

.row {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  align-items: center;
  gap: 16px;
  padding: 14px 24px;
  border-bottom: 1px solid var(--rule);

  &:last-child {
    border-bottom: 0;
  }

  h2 {
    margin: 0;
  }
}

.buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.joke-line {
  position: relative;
  min-height: 48px;

  p {
    margin: 0;
    font-size: 15px;
    line-height: 1.5;
  }
}

.note-enter-active {
  transition: opacity 220ms ease-out, transform 220ms ease-out;
}

.note-leave-active {
  position: absolute;
  inset: 0;
  transition: opacity 120ms ease-out;
}

.note-enter-from {
  opacity: 0;
  transform: translateY(6px);
}

.note-leave-to {
  opacity: 0;
}

@media (max-width: 560px) {
  .sheet-head {
    flex-direction: column;
    text-align: center;

    img {
      width: 110px;
    }
  }

  .row {
    grid-template-columns: 1fr;
    gap: 8px;
  }
}
</style>