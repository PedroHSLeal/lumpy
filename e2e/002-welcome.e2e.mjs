// Idea 002 — Welcome screen and opening a workspace (stories 1–6, 36).
// Characterization: these pass on the Vue app and must pass, unchanged, on the rewrite (idea 003).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp } from "./lib.mjs";

const app = useApp();

test("a entrada oferece Workspace, Tour e Primeiros Passos", async () => {
  const { page, errors, close } = await app.open();
  try {
    for (const name of ["Workspace", "Tour", "Primeiros Passos"])
      assert.ok(await page.getByRole("button", { name, exact: true }).isVisible(), name);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Workspace abre o seletor de pasta e mostra a árvore do workspace", async () => {
  const { page, errors, close } = await app.open();
  try {
    await page.getByRole("button", { name: "Workspace", exact: true }).click();
    await page.getByText("README.md", { exact: true }).waitFor();
    assert.ok(await page.getByText("notas", { exact: true }).isVisible());
    assert.equal(await page.getByRole("button", { name: "Tour" }).count(), 0, "a entrada sai de cena");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("a barra do topo mostra o nome do workspace e quantas extensões carregaram", async () => {
  const { page, errors, close } = await app.open();
  try {
    await app.openWorkspace(page);
    assert.ok(await page.getByText("vault/", { exact: true }).isVisible());
    assert.ok(await page.getByText("00 carregadas", { exact: true }).isVisible());
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Primeiros Passos abre o diálogo, que pode ser fechado", async () => {
  const { page, errors, close } = await app.open();
  try {
    await page.getByRole("button", { name: "Primeiros Passos" }).click();
    const dialog = page.getByRole("dialog", { name: "Primeiros Passos" });
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await dialog.waitFor({ state: "detached" });

    await page.getByRole("button", { name: "Primeiros Passos" }).click();
    await dialog.waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "detached" });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// Story 5 (Tour) is a recorded gap, not a spec: the button does nothing today (docs/code-review.md 1.12).

test("com um workspace aberto e nenhuma nota, mostra 'Nenhuma nota aberta'", async () => {
  const { page, errors, close } = await app.open();
  try {
    await app.openWorkspace(page);
    assert.ok(await page.getByText(/Nenhuma nota aberta/).isVisible());
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
