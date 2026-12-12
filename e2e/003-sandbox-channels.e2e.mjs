// Idea 003 (ADR 0002) — across the boundary: ctx.channel between a box and its extension's main code; services
// with callbacks both ways, revoked when a side unloads; dialogs of a sandboxed extension carry its name and never
// cover the manager; block push with ctx.setMarkdown (stories 71–73, 76).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, entry, editor } from "./lib.mjs";
import { vaultWith, openManager, extensionRow, statusBar, boxShowing, decisionsFile } from "./extensions-lib.mjs";

const app = useApp();

const CHANNEL = `export default function (host) {
  let count = 0;
  host.channels.on((channel, info) => channel.on((message) => channel.send("main recebeu " + message + " #" + (++count) + " de " + info.kind)));
  host.views.add("status", { id: "conversa", mount(c, ctx) {
    ctx.channel.on((reply) => { c.textContent = reply; });
    ctx.channel.send("oi");
  } });
}
`;

test("a view numa box conversa com o código principal pelo ctx.channel", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "conversa.js": CHANNEL }, decisionsFile({ conversa: "sandbox" })) });
  try {
    await app.openWorkspace(page);
    assert.ok(await boxShowing(page, "main recebeu oi #1 de view"));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// a normal-mode tool registry (like the agent harness) and a sandboxed extension that adds a tool to it
const REGISTRY = `export const meta = { name: "Registro" };
export default function (host) {
  const tools = new Map();
  host.provide("ferramentas", { registrar: (name, fn) => { tools.set(name, fn); } });
  let line;
  host.views.add("status", { id: "registro", mount(c) { line = host.dom.el("span", { text: "sem uso" }); c.append(line); } });
  host.commands.add({ id: "usar-eco", name: "Usar a ferramenta eco", keys: "Mod-Shift-e", run: async () => {
    try { line.textContent = "resultado: " + await tools.get("eco")("Lumpy"); }
    catch (error) { line.textContent = "falhou: " + error.message; }
  } });
}
`;
const TOOL = `export const meta = { name: "Ferramenta" };
export default async function (host) {
  const ferramentas = await host.use("ferramentas");
  await ferramentas.registrar("eco", async (texto) => "eco de " + texto + " (da sandbox)");
}
`;

test("uma extensão em sandbox registra uma ferramenta num serviço normal; o callback é revogado quando ela sai", async () => {
  const vault = vaultWith({ "registro.js": REGISTRY, "ferramenta.js": TOOL }, decisionsFile({ registro: "normal", ferramenta: "sandbox" }));
  const { page, errors, close } = await app.open({ vault });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByText("sem uso").waitFor();
    await page.waitForTimeout(500);
    await page.keyboard.press("Control+Shift+E");
    await statusBar(page).getByText("resultado: eco de Lumpy (da sandbox)").waitFor();

    const dialog = await openManager(page);
    await extensionRow(dialog, "Ferramenta").getByRole("switch").uncheck();
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await page.keyboard.press("Control+Shift+E");
    await statusBar(page).getByText(/falhou: (box encerrada|função revogada)/).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const PROVIDER = `export const meta = { name: "Saudadora" };
export default function (host) { host.provide("saudacoes", { saudar: (nome) => "olá, " + nome + " (da sandbox)" }); }
`;
const USER = `export const meta = { name: "Cliente" };
export default async function (host) {
  const s = await host.use("saudacoes");
  const text = await s.saudar("Lumpy");
  host.views.add("status", { id: "cliente", mount(c) { c.textContent = text; } });
}
`;

test("um serviço fornecido de dentro da sandbox serve uma extensão normal", async () => {
  const vault = vaultWith({ "a-cliente.js": USER, "saudadora.js": PROVIDER }, decisionsFile({ "a-cliente": "normal", saudadora: "sandbox" }));
  const { page, errors, close } = await app.open({ vault });
  try {
    await app.openWorkspace(page);
    await statusBar(page).getByText("olá, Lumpy (da sandbox)").waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const DIALOG = `export const meta = { name: "Dialogadora" };
export default function (host) {
  host.commands.add({ id: "abrir", name: "Abrir diálogo da sandbox", keys: "Mod-Shift-d", run: () => host.modals.open((c, ctx) => {
    c.append(host.dom.el("p", { text: "conteúdo do diálogo" }), host.dom.el("button", { text: "Fechar diálogo", on: { click: () => ctx.close() } }));
  }, { label: "Diálogo da sandbox" }) });
}
`;

test("o diálogo de uma extensão em sandbox leva o nome dela e nunca cobre o gerenciador", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "dialogadora.js": DIALOG }, decisionsFile({ dialogadora: "sandbox" })) });
  try {
    await app.openWorkspace(page);
    await page.waitForTimeout(500);
    // with the manager open, the sandboxed dialog opens beneath it: the manager stays on top and usable
    const manager = await openManager(page);
    await page.keyboard.press("Control+Shift+D");
    const sandboxDialog = page.getByRole("dialog", { name: "Diálogo da sandbox" });
    await sandboxDialog.waitFor();
    await manager.getByRole("button", { name: "Fechar" }).click({ timeout: 3000 });
    await manager.waitFor({ state: "detached" });

    // the app draws the extension's name on the dialog; its content is a box
    await sandboxDialog.getByText("Dialogadora", { exact: true }).waitFor();
    const box = await boxShowing(page, "conteúdo do diálogo");
    assert.ok(box);
    await box.getByRole("button", { name: "Fechar diálogo" }).click();
    await sandboxDialog.waitFor({ state: "detached" });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const PUSHER = `export const meta = { name: "Empurradora" };
export default function (host) {
  host.blocks.add({ tag: "contador-sandbox", init(element, content, ctx) {
    let n = Number(content.trim()) || 0;
    const button = host.dom.el("button", { text: "Contador " + n, on: { click: () => { n++; button.textContent = "Contador " + n; ctx.setMarkdown(String(n)); } } });
    element.append(button);
  } });
}
`;

test("um bloco em sandbox empurra o markdown com ctx.setMarkdown, e salvar grava", async () => {
  const note = "# Nota\n\n<contador-sandbox>\n2\n</contador-sandbox>\n";
  const { page, errors, close } = await app.open({ vault: vaultWith({ "empurradora.js": PUSHER }, { ...decisionsFile({ empurradora: "sandbox" }), "bloco.md": note }) });
  try {
    await app.openWorkspace(page);
    await entry(page, "bloco.md").click();
    const box = await boxShowing(page, "Contador 2");
    assert.ok(box);
    await box.getByRole("button", { name: "Contador 2" }).click();
    await box.getByRole("button", { name: "Contador 3" }).waitFor();
    await page.getByRole("button", { name: /Não salvo/ }).click();
    const expected = "# Nota\n\n<contador-sandbox>\n3\n</contador-sandbox>\n";
    assert.equal(await app.waitForVaultFile(page, "bloco.md", expected), expected);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const HELPED = `export const meta = { name: "Ajudada" };
const SAUDACAO = "olá";
function saudar(nome) { return SAUDACAO + ", " + nome; }
export default function (host) {
  host.commands.add({ id: "ajudar", name: "Abrir diálogo ajudado", keys: "Mod-Shift-e", run: () => host.modals.open((c) => {
    const icon = host.dom.el("lmp-icon", { attrs: { name: "material-symbols:close-rounded", size: 16 } });
    c.append(host.dom.el("p", { text: saudar("caixa") }), icon);
    c.append(host.dom.el("p", { text: icon.querySelector("svg") ? "com ícone" : "sem ícone" }));
  }, { label: "Diálogo ajudado" }) });
}
`;

test("o diálogo em sandbox enxerga o topo do arquivo de entrada, e os ícones do kit desenham na box", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "ajudada.js": HELPED }, decisionsFile({ ajudada: "sandbox" })) });
  try {
    await app.openWorkspace(page);
    await page.waitForTimeout(500);
    await page.keyboard.press("Control+Shift+E");
    await page.getByRole("dialog", { name: "Diálogo ajudado" }).waitFor();
    const box = await boxShowing(page, "olá, caixa");
    assert.ok(box, "a função do topo do arquivo funcionou dentro da box");
    await box.getByText("com ícone").waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
