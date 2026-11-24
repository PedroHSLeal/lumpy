// Smoke test: the app boots, opens a workspace and shows a markdown file.
// Copy this file as the starting point for a new browser spec.
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp } from "./lib.mjs";

const app = useApp();

test("abre o workspace e mostra o conteúdo de um arquivo .md", async () => {
  const { page, errors, close } = await app.open();
  try {
    await app.openWorkspace(page);
    await page.getByText("README.md").first().click();
    await page.locator(".ProseMirror").getByText("Meu vault").waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
