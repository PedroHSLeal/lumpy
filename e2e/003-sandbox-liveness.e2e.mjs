// Idea 003 (ADR 0002) — liveness: a sandboxed extension that stops answering for 10 s is killed and marked "não
// respondeu" with a reload button; the app, normal-mode extensions and the other sandboxed extensions keep
// running; its blocks show the error container over their last pushed markdown (stories 68, 73).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, entry, editor, menu } from "./lib.mjs";
import { vaultWith, openManager, extensionRow, statusOf, statusBar, boxShowing, decisionsFile, eventually } from "./extensions-lib.mjs";

const app = useApp();

const LOOPS = `export const meta = { name: "Presa" };
export default function (host) {
  host.blocks.add({ tag: "bloco-preso", init(element, content, ctx) {
    element.textContent = "bloco " + content.trim();
    ctx.setMarkdown("empurrado antes de travar");
  } });
  setTimeout(() => { for (;;) { } }, 1500);
}
`;
const SANDBOXED = `export const meta = { name: "Vizinha" };
export default function (host) { host.views.add("status", { id: "vizinha", mount(c) { c.textContent = "vizinha viva"; } }); }
`;
const NORMAL = `export const meta = { name: "Normal" };
export default function (host) { host.views.add("status", { id: "normal", mount(c) { c.textContent = "normal viva"; } }); }
`;

test("uma extensão em laço infinito é derrubada; o resto segue e o bloco guarda o que foi empurrado", { timeout: 90_000 }, async () => {
  const note = "# Nota\n\n<bloco-preso>\noriginal\n</bloco-preso>\n";
  const vault = vaultWith({ "presa.js": LOOPS, "vizinha.js": SANDBOXED, "normal.js": NORMAL },
    { ...decisionsFile({ presa: "sandbox", vizinha: "sandbox", normal: "normal" }), "bloco.md": note });
  const { page, errors, close } = await app.open({ vault });
  try {
    await app.openWorkspace(page);
    await entry(page, "bloco.md").click();
    assert.ok(await boxShowing(page, "bloco original"));

    // the app keeps answering while the sandbox is stuck
    await page.waitForTimeout(3000);
    await statusBar(page).getByText("normal viva").waitFor();
    await entry(page, "README.md").click();
    await editor(page).getByText("Primeiro parágrafo.").waitFor();
    await page.getByRole("tab", { name: /bloco\.md/ }).click();

    // killed after 10 s; its block shows the error over the markdown it pushed
    const alert = editor(page).getByRole("alert");
    const said = await eventually(page, () => alert.innerText().then(t => /não respondeu/.test(t) && t, () => null), 60_000);
    assert.match(said, /bloco-preso.*não respondeu/s);
    await openManager(page);
    assert.match(await eventually(page, () => statusOf(page, "Presa").then(t => /não respondeu/.test(t) && t), 30_000), /não respondeu/);
    const dialog = page.getByRole("dialog", { name: "Extensões" });
    await extensionRow(dialog, "Presa").getByRole("button", { name: /Recarregar/ }).waitFor();
    assert.match(await eventually(page, () => statusOf(page, "Vizinha").then(t => /carregada/.test(t) && t), 30_000), /carregada/);
    await dialog.getByRole("button", { name: "Fechar" }).click();
    assert.ok(await boxShowing(page, "vizinha viva", 20_000), "a outra extensão em sandbox voltou");
    await statusBar(page).getByText("normal viva").waitFor();

    await menu(page, "Arquivo", "Salvar Arquivo");
    const expected = "# Nota\n\n<bloco-preso>\nempurrado antes de travar\n</bloco-preso>\n";
    assert.equal(await app.waitForVaultFile(page, "bloco.md", expected), expected);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
