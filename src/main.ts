import "@/main.scss";

import "prosemirror-view/style/prosemirror.css";

import "driver.js/dist/driver.css";
import "@/services/tour/style.scss";

import { createApp } from 'vue'
import { addCollection } from "@iconify/vue";

// ícones guardados no projeto: o Iconify não busca nada na API online (redes corporativas costumam bloquear).
// Ícone novo? Acrescente o nome na lista e baixe de novo:
//   curl "https://api.iconify.design/material-symbols.json?icons=<nome>,<nome>" -o src/assets/icons/material-symbols.json
import materialSymbols from "@/assets/icons/material-symbols.json";
import svgSpinners from "@/assets/icons/svg-spinners.json";

addCollection(materialSymbols);
addCollection(svgSpinners);
import { createPinia } from 'pinia'

import App from '@/App.vue';

import "@/monaco/workers";

const app = createApp(App);

app.use(createPinia());

app.mount('#stackedit');
