// Idea 003 — the extension format: ES modules, a `.js` file or a folder with `index.js` per extension, relative
// imports from `.lumpy/` (nested, `../`, circular), helper files that never run on their own, `meta`, and the
// starter extension in the new format (stories 42–47).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, entry, editor } from "./lib.mjs";
import { vaultWith, openManager, statusOf, statusBar } from "./extensions-lib.mjs";

const app = useApp();

test("uma pasta com index.js é uma extensão, e seus imports relativos carregam de .lumpy/", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({
    "painel/index.js": `import { titulo } from "./lib/titulo.js";\nimport { comum } from "../compartilhado/comum.js";\nexport default function (host) {\n  host.views.add("status", { id: "painel", mount(c) { c.textContent = titulo() + " | " + comum; } });\n}\n`,
    "painel/lib/titulo.js": `import { prefixo } from "./ciclo.js";\nexport const titulo = () => prefixo + "painel";\n`,
    "painel/lib/ciclo.js": `import { titulo } from "./titulo.js";\nexport const prefixo = "meu ";\nexport const usaTitulo = () => titulo();\n`,
    "compartilhado/comum.js": `export const comum = "compartilhado";\n`,
  }) });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByText("meu painel | compartilhado").waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("arquivos que não são entrada de extensão nunca rodam sozinhos", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({
    "ferramentas/util.js": `export default function (host) { host.views.add("status", { id: "intrusa", mount(c) { c.textContent = "não devia rodar"; } }); }\n`,
    "notas.md": "# não é código\n",
    "dados.json": "{ \"a\": 1 }\n",
    "data/minha/segredo.js": `export default function (host) { host.views.add("status", { id: "dados", mount(c) { c.textContent = "data não roda"; } }); }\n`,
    "visivel.js": `export default function (host) { host.views.add("status", { id: "visivel", mount(c) { c.textContent = "só eu rodo"; } }); }\n`,
  }) });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByText("só eu rodo").waitFor();
    await page.waitForTimeout(300);
    assert.equal(await page.getByText("não devia rodar").count(), 0);
    assert.equal(await page.getByText("data não roda").count(), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("meta dá nome e descrição à extensão no gerenciador", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({
    "nomeada.js": `export const meta = { name: "Extensão com nome", description: "Uma descrição legível" };\nexport default function () {}\n`,
  }) });
  try {
    await app.openWorkspace(page);
    const dialog = await openManager(page);
    await dialog.getByText("Uma descrição legível").waitFor();
    assert.match(await statusOf(page, "Extensão com nome"), /carregada/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("a extensão inicial criada com .lumpy/ está no formato novo e funciona", async () => {
  const { page, errors, close } = await app.open({ vault: { "README.md": "# Meu vault\n\num dois três\n" } });
  try {
    await app.openWorkspace(page);
    const dialog = await openManager(page);
    assert.match(await statusOf(page, "Contador de palavras"), /carregada/);
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await entry(page, "README.md").click();
    await editor(page).getByText("um dois três").waitFor();
    await statusBar(page).getByText(/\d+ palavras/).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
