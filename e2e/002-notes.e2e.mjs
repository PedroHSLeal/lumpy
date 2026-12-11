// Idea 002 — notes and the open-notes list (stories 16–21, 36).
// Characterization: these pass on the Vue app and must pass, unchanged, on the rewrite (idea 003).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, editor, entry, openedTab, typeAtEndOf } from "./lib.mjs";

const app = useApp();

const VAULT = {
  "README.md": "# Meu vault\n\nPrimeiro parágrafo.\n",
  "notas/ideias.md": "# Ideias\n\nUma ideia.\n",
  "dados.json": "{\"chave\":\"valor-do-json\"}\n",
};

const openedList = (page) => page.getByRole("tablist", { name: "Arquivos abertos" });

async function openNote(page, ...path) {
  for (const segment of path.slice(0, -1)) await entry(page, segment).click();
  await entry(page, path.at(-1)).click();
}

test("abrir um .md mostra a nota no editor de markdown, com o caminho em 'Arquivo'", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    await openNote(page, "notas", "ideias.md");
    await editor(page).getByText("Uma ideia.").waitFor();
    assert.ok(await editor(page).getByRole("heading", { name: "Ideias" }).isVisible());
    assert.ok(await page.getByText("notas/ideias.md", { exact: true }).isVisible());
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("abrir um arquivo de outro tipo mostra o conteúdo no editor de código", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    await openNote(page, "dados.json");
    await page.getByText("valor-do-json").first().waitFor();
    assert.equal(await editor(page).count(), 0, "não é o editor de markdown");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("cada nota aberta entra em 'Abertos'; clicar troca de nota e marca a ativa", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    await openNote(page, "README.md");
    await editor(page).getByText("Primeiro parágrafo.").waitFor();
    await openNote(page, "notas", "ideias.md");
    await editor(page).getByText("Uma ideia.").waitFor();

    assert.equal(await openedList(page).getByRole("tab").count(), 2);
    assert.equal(await openedTab(page, "ideias.md").getAttribute("aria-selected"), "true");
    assert.equal(await openedTab(page, "README.md").getAttribute("aria-selected"), "false");

    await openedTab(page, "README.md").click();
    await editor(page).getByText("Primeiro parágrafo.").waitFor();
    assert.equal(await openedTab(page, "README.md").getAttribute("aria-selected"), "true");
    assert.equal(await openedTab(page, "ideias.md").getAttribute("aria-selected"), "false");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("digitar numa nota marca 'não salvo' em 'Abertos' e 'Não salvo' no cabeçalho", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    await openNote(page, "README.md");
    assert.doesNotMatch(await openedTab(page, "README.md").innerText(), /não salvo/);

    await typeAtEndOf(page, "Primeiro parágrafo.", " Mais.");
    await openedTab(page, "README.md").getByText("não salvo").waitFor();
    await page.getByRole("button", { name: /Não salvo/ }).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

// Story 20 (switching away from a note with unsaved edits and back keeps them) is a recorded gap, not a spec:
// today every switch reloads the note from disk and the edits are lost (see idea 002's Log).

test("'Fechar aba' numa nota sem alterações tira a nota de 'Abertos'", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    await openNote(page, "README.md");
    await openNote(page, "notas", "ideias.md");

    await openedTab(page, "ideias.md").getByRole("button", { name: "Fechar aba" }).click();
    await openedTab(page, "ideias.md").waitFor({ state: "detached" });
    assert.equal(await openedList(page).getByRole("tab").count(), 1);
    await editor(page).getByText("Primeiro parágrafo.").waitFor();

    await openedTab(page, "README.md").getByRole("button", { name: "Fechar aba" }).click();
    await page.getByText(/Nenhuma nota aberta/).waitFor();
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
