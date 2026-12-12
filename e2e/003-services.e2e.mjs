// Idea 003 — services: extensions share APIs by name, whatever the load order; users reload with their provider;
// a missing provider or a cycle fails with a clear message instead of hanging (stories 48–51).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp } from "./lib.mjs";
import { vaultWith, openManager, extensionRow, statusOf, statusBar, eventually } from "./extensions-lib.mjs";

const app = useApp();

const provider = (greeting) => `export const meta = { name: "Provedor" };
export default function (host) { host.provide("saudacoes", { saudar: (nome) => ${JSON.stringify(greeting)} + ", " + nome }); }
`;
// "a-usuario" sorts before "provedor", so it starts first and has to wait
const USER = `export const meta = { name: "Usuário" };
export default async function (host) {
  const saudacoes = await host.use("saudacoes");
  host.views.add("status", { id: "usuario", mount(c) { c.textContent = saudacoes.saudar("Lumpy"); } });
}
`;

test("uma extensão espera um serviço pelo nome, seja qual for a ordem de carga", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "a-usuario.js": USER, "provedor.js": provider("Olá") }) });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByText("Olá, Lumpy").waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("quando o provedor recarrega, quem usa o serviço recarrega junto", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "a-usuario.js": USER, "provedor.js": provider("Olá") }) });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByText("Olá, Lumpy").waitFor();
    await app.writeVaultFile(page, ".lumpy/provedor.js", provider("Oi"));
    const dialog = await openManager(page);
    await extensionRow(dialog, "Provedor").getByRole("button", { name: /Recarregar/ }).click();
    await statusBar(page).getByText("Oi, Lumpy").waitFor();
    assert.match(await statusOf(page, "Usuário"), /carregada/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("um serviço que ninguém fornece falha com uma mensagem clara", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "a-usuario.js": USER }) });
  try {
    await app.openWorkspace(page);
    await openManager(page);
    assert.match(await statusOf(page, "Usuário"), /erro: precisa de `saudacoes`, que nenhuma extensão fornece/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const cycle = (name, mine, theirs) => `export const meta = { name: ${JSON.stringify(name)} };
export default async function (host) { await host.use(${JSON.stringify(theirs)}); host.provide(${JSON.stringify(mine)}, {}); }
`;

test("duas extensões que esperam uma pela outra falham as duas, com a mesma mensagem", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "a.js": cycle("Ciclo A", "a", "b"), "b.js": cycle("Ciclo B", "b", "a") }) });
  try {
    await app.openWorkspace(page);
    await openManager(page);
    assert.match(await statusOf(page, "Ciclo A"), /erro: precisa de `b`, que nenhuma extensão fornece/);
    assert.match(await statusOf(page, "Ciclo B"), /erro: precisa de `a`, que nenhuma extensão fornece/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// two providers of the same name: the second stacks on top (it provides a bit later, the user asks later still)
const later = (name, greeting, ms) => `export const meta = { name: ${JSON.stringify(name)} };
export default async function (host) {
  await new Promise(r => setTimeout(r, ${ms}));
  host.provide("saudacoes", { saudar: (nome) => ${JSON.stringify(greeting)} + ", " + nome });
}
`;
const LATE_USER = `export const meta = { name: "Usuário" };
export default async function (host) {
  await new Promise(r => setTimeout(r, 700));
  const saudacoes = await host.use("saudacoes");
  host.views.add("status", { id: "usuario", mount(c) { c.textContent = saudacoes.saudar("Lumpy"); } });
}
`;

test("quando o provedor de cima sai e outro continua fornecendo, quem usa volta com o de baixo", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({
    "a-usuario.js": LATE_USER, "provedor.js": provider("Olá"), "provedor-de-cima.js": later("Provedor de cima", "Oi", 300),
  }) });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByText("Oi, Lumpy").waitFor();
    const dialog = await openManager(page);
    await extensionRow(dialog, "Provedor de cima").getByRole("switch").uncheck();
    await statusBar(page).getByText("Olá, Lumpy").waitFor();
    assert.match(await eventually(page, () => statusOf(page, "Usuário").then(t => /carregada/.test(t) && t)), /carregada/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
