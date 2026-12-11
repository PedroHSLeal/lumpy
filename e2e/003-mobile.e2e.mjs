// Idea 003 — on a narrow screen (560px and below) the built-in extensions keep working and user extensions stay
// off, as before the rewrite (story 52).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, entry, editor } from "./lib.mjs";
import { vaultWith } from "./extensions-lib.mjs";

const app = useApp();

const STATUS = `export default function (host) { host.views.add("rail", { id: "da-extensao", mount(c) { c.textContent = "extensão do usuário"; } }); }\n`;

test("no celular as extensões embutidas funcionam e as do usuário não carregam", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "minha.js": STATUS }), viewport: { width: 400, height: 800 } });
  try {
    await app.openWorkspace(page);
    await page.getByRole("heading", { name: /^Workspace ·/ }).waitFor();
    await page.waitForTimeout(300);
    assert.equal(await page.getByText("extensão do usuário").count(), 0);
    await entry(page, "README.md").click();
    await editor(page).getByText("Primeiro parágrafo.").waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
