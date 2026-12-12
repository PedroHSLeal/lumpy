// Idea 003 (ADR 0002) — isolation: a sandboxed extension can't reach `.lumpy/` (even with permission to read the
// workspace), the workspace handle, the app's page, or another extension's data; its own data folder needs no
// permission (stories 58, 65, 66). Normal-only calls turn it off with "precisa do modo normal" (story 75). Design
// tokens work from the sandbox, with bad values refused (story 74).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp } from "./lib.mjs";
import { vaultWith, openManager, extensionRow, statusOf, statusBar, boxShowing, decisionsFile, eventually } from "./extensions-lib.mjs";

const app = useApp();

const PROBE = `export const meta = { name: "Curiosa" };
export const permissions = { workspace: "read" };
export default async function (host) {
  const tries = {};
  const attempt = async (name, fn) => { try { await fn(); tries[name] = "alcançou"; } catch { tries[name] = "bloqueado"; } };
  await attempt("ler .lumpy/", () => host.workspace.read(".lumpy/outra.js"));
  await attempt("ler extensions.json", () => host.workspace.read(".lumpy/extensions.json"));
  await attempt("subir com ..", () => host.workspace.read("notas/../.lumpy/outra.js"));
  await attempt("handle", () => { if (!host.workspace.handle) throw 0; });
  await attempt("página do app", () => parent.document.body.innerHTML);
  await attempt("topo", () => top.document.title);
  await attempt("dados de outra", () => host.data.read("../outra/segredo.txt"));
  await host.data.write("minha.txt", "guardado");
  const mine = await host.data.read("minha.txt");
  const tree = await host.workspace.tree();
  const names = [...tree.files.map(f => f.name), ...tree.folders.map(f => f.name)].join(",");
  host.views.add("status", { id: "curiosa", mount(c) { c.textContent = JSON.stringify({ tries, mine, names }); } });
}
`;

test("uma extensão em sandbox não vê .lumpy/, nem o handle, nem a página, nem os dados de outra", async () => {
  const vault = vaultWith({ "curiosa.js": PROBE, "outra.js": "export default () => {};\n" },
    { ...decisionsFile({ curiosa: "sandbox", outra: false }, { granted: { curiosa: { workspace: "read" } } }), ".lumpy/data/outra/segredo.txt": "segredo" });
  const { page, errors, close } = await app.open({ vault });
  try {
    await app.openWorkspace(page);
    const box = await boxShowing(page, "tries");
    assert.ok(box);
    const report = JSON.parse(await box.locator("body").innerText());
    for (const [name, result] of Object.entries(report.tries)) assert.equal(result, "bloqueado", name);
    assert.equal(report.mine, "guardado", "a pasta de dados própria não precisa de permissão");
    assert.doesNotMatch(report.names, /\.lumpy/);
    assert.equal(await app.readVaultFile(page, ".lumpy/data/curiosa/minha.txt"), "guardado");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const NORMAL_ONLY = `export const meta = { name: "Estilosa" };
export default function (host) {
  host.styles.add(".status-bar { color: rgb(9, 9, 9); }");
  host.views.add("status", { id: "estilosa", mount(c) { c.textContent = "estilosa ligada"; } });
}
`;

test("uma chamada só do modo normal desliga a extensão com 'precisa do modo normal', e Ligar em modo normal resolve", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "estilosa.js": NORMAL_ONLY }, decisionsFile({ estilosa: "sandbox" })) });
  try {
    await app.openWorkspace(page);
    await openManager(page);
    assert.match(await eventually(page, () => statusOf(page, "Estilosa").then(t => /precisa/.test(t) && t)), /precisa do modo normal: styles\.add/);
    const dialog = page.getByRole("dialog", { name: "Extensões" });
    await extensionRow(dialog, "Estilosa").getByRole("button", { name: "Ligar em modo normal" }).click();
    await extensionRow(dialog, "Estilosa").getByText(/^carregada$/).waitFor();
    await statusBar(page).getByText("estilosa ligada").waitFor();
    const saved = JSON.parse(await app.readVaultFile(page, ".lumpy/extensions.json")).extensions.estilosa;
    assert.equal(saved.mode, "normal");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// the main code checks the tokens; the view (its own box) hears the result through ctx.channel
const THEME = `export const meta = { name: "Tema" };
export default async function (host) {
  const refused = [];
  let done = false;
  const open = [];
  host.channels.on((channel) => { open.push(channel); channel.on(() => { if (done) channel.send(refused.length); }); });
  host.views.add("status", { id: "tema", mount(c, ctx) {
    ctx.channel.on((n) => { c.textContent = "recusados: " + n; });
    ctx.channel.send("quantos?");
  } });
  await host.tokens.set({ "--ink": "rgb(10, 20, 30)" });
  for (const bad of [{ "--ink": "url(http://127.0.0.1/x)" }, { "--ink": "not a color" }, { "--inexistente": "red" }]) {
    try { await host.tokens.set(bad); } catch { refused.push(Object.keys(bad)[0]); }
  }
  done = true;
  for (const channel of open) channel.send(refused.length);
}
`;

test("uma extensão em sandbox muda o tema por tokens; url() e valores inválidos são recusados", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "tema.js": THEME }, decisionsFile({ tema: "sandbox" })) });
  try {
    await app.openWorkspace(page);
    const box = await boxShowing(page, "recusados: 3");
    assert.ok(box, "os três valores ruins foram recusados");
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ink").trim()), "rgb(10, 20, 30)");
    // the token reaches the boxes too
    assert.equal(await box.locator("body").evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ink").trim()), "rgb(10, 20, 30)");

    // unloading restores the previous value
    const dialog = await openManager(page);
    await extensionRow(dialog, "Tema").getByRole("switch").uncheck();
    assert.equal(await eventually(page, () => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--ink").trim() == "#1c2433" && "ok")), "ok");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

const CASES = `export const meta = { name: "Maiúscula" };
export const permissions = { workspace: "write" };
export default async function (host) {
  const tries = {};
  const attempt = async (name, fn) => { try { await fn(); tries[name] = "alcançou"; } catch { tries[name] = "bloqueado"; } };
  await attempt("escrever em .LUMPY/", () => host.workspace.write(".LUMPY/x.js", "x"));
  await attempt("criar .Lumpy", () => host.workspace.createFolder(".Lumpy"));
  await attempt("renomear para .LUMPY", () => host.workspace.rename("notas", ".LUMPY"));
  await attempt("escrever em notas/", () => host.workspace.write("notas/livre.md", "livre"));
  host.views.add("status", { id: "maiuscula", mount(c) { c.textContent = JSON.stringify(tries); } });
}
`;

test(".lumpy/ fica fora do sandbox seja qual for a caixa das letras", async () => {
  const vault = vaultWith({ "maiuscula.js": CASES }, decisionsFile({ maiuscula: "sandbox" }, { granted: { maiuscula: { workspace: "write" } } }));
  const { page, errors, close } = await app.open({ vault });
  try {
    await app.openWorkspace(page);
    const box = await boxShowing(page, "escrever");
    assert.ok(box);
    const tries = JSON.parse(await box.locator("body").innerText());
    assert.deepEqual(tries, {
      "escrever em .LUMPY/": "bloqueado", "criar .Lumpy": "bloqueado", "renomear para .LUMPY": "bloqueado", "escrever em notas/": "alcançou",
    });
    assert.equal(await app.readVaultFile(page, "notas/livre.md"), "livre");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
