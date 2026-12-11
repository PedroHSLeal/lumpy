// Idea 002 — mobile mode, 560px wide and below (stories 34–35, 36).
// Characterization: these pass on the Vue app and must pass, unchanged, on the rewrite (idea 003).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, editor, menuItem, openMenu } from "./lib.mjs";

const app = useApp();

const PHONE = { width: 400, height: 800 };

test("no modo celular, Projeto não oferece Extensões", async () => {
  const { page, errors, close } = await app.open({ viewport: PHONE });
  try {
    await app.openWorkspace(page);
    await openMenu(page, "Projeto");
    await menuItem(page, "Recarregar Workspace").waitFor();
    assert.equal(await menuItem(page, "Extensões").count(), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("no modo celular, a lateral aberta esconde o editor até uma nota ser escolhida", async () => {
  const { page, errors, close } = await app.open({ viewport: PHONE });
  try {
    await app.openWorkspace(page);
    const toggle = page.getByRole("button", { name: "Mostrar ou esconder a lateral" });
    const emptyState = page.getByText(/Nenhuma nota aberta/);
    assert.ok(!(await emptyState.isVisible()), "a lateral cobre o editor");
    await toggle.click();
    await emptyState.waitFor();
    await toggle.click();
    await emptyState.waitFor({ state: "hidden" });

    await page.getByText("README.md", { exact: true }).click();
    await editor(page).getByText("Meu vault").waitFor();
    await page.getByRole("heading", { name: /Workspace · vault/ }).waitFor({ state: "hidden" });
    assert.equal(await toggle.getAttribute("aria-pressed"), "false");

    await toggle.click();
    await editor(page).waitFor({ state: "hidden" });
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
