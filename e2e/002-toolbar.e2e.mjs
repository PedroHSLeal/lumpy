// Idea 002 — the editor's "Formatação" toolbar (story 28, 36).
// Characterization: these pass on the Vue app and must pass, unchanged, on the rewrite (idea 003).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, editor } from "./lib.mjs";

const app = useApp();

const VAULT = { "README.md": "# Meu vault\n\nPrimeiro parágrafo.\n" };

const toolbar = (page) => page.getByRole("toolbar", { name: "Formatação" });

async function openReadmeAtParagraph(page) {
  await app.openWorkspace(page);
  await page.getByText("README.md", { exact: true }).click();
  await editor(page).getByText("Primeiro parágrafo.").click();
}

async function save(page) {
  await page.getByRole("button", { name: /Não salvo/ }).click();
  await page.getByRole("status", { name: "Nota salva" }).waitFor();
}

test("os botões de título mudam o bloco do cursor, e o markdown salvo reflete isso", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await openReadmeAtParagraph(page);
    const h2 = toolbar(page).getByRole("button", { name: "Título 2" });
    assert.equal(await h2.getAttribute("aria-pressed"), "false");
    await h2.click();

    await editor(page).getByRole("heading", { level: 2, name: "Primeiro parágrafo." }).waitFor();
    assert.equal(await h2.getAttribute("aria-pressed"), "true");
    await save(page);
    assert.equal(await app.readVaultFile(page, "README.md"), "# Meu vault\n\n## Primeiro parágrafo.\n");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("os botões de lista põem o bloco do cursor numa lista, e o markdown salvo reflete isso", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await openReadmeAtParagraph(page);
    await toolbar(page).getByRole("button", { name: "Lista com marcadores" }).click();
    await editor(page).getByRole("listitem").filter({ hasText: "Primeiro parágrafo." }).waitFor();
    await save(page);
    assert.equal(await app.readVaultFile(page, "README.md"), "# Meu vault\n\n* Primeiro parágrafo.\n");

    await toolbar(page).getByRole("button", { name: "Lista numerada" }).click();
    await save(page);
    assert.equal(await app.readVaultFile(page, "README.md"), "# Meu vault\n\n1. Primeiro parágrafo.\n");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
