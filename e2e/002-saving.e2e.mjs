// Idea 002 — saving and discarding (stories 22–27, 36).
// Characterization: these pass on the Vue app and must pass, unchanged, on the rewrite (idea 003).
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, editor, entry, openedTab, typeAtEndOf } from "./lib.mjs";

const app = useApp();

// one of each construct the round trip has to keep: headings, lists, emphasis, links, code blocks.
// The lists are loose (blank line between items) on purpose: tight lists come back loose today,
// a gap recorded in idea 002's Log, so the spec pins only what round-trips.
const ROUND_TRIP = [
  "# Título",
  "",
  "Um parágrafo para editar.",
  "",
  "## Subtítulo",
  "",
  "Texto com *ênfase*, **forte** e um [link](https://example.com).",
  "",
  "* um",
  "",
  "* dois",
  "",
  "1. primeiro",
  "",
  "2. segundo",
  "",
  "```js",
  "const x = 1;",
  "```",
  "",
].join("\n");

const VAULT = {
  "README.md": "# Meu vault\n\nPrimeiro parágrafo.\n",
  "notas/ideias.md": "# Ideias\n\nUma ideia.\n",
  "formatos.md": ROUND_TRIP,
};

const discardDialog = (page) => page.getByRole("alertdialog", { name: "Fechar nota não salva" });

async function editReadme(page) {
  await app.openWorkspace(page);
  await entry(page, "README.md").click();
  await typeAtEndOf(page, "Primeiro parágrafo.", " Mais.");
  await page.getByRole("button", { name: /Não salvo/ }).waitFor();
}

async function closeReadmeTab(page) {
  await openedTab(page, "README.md").getByRole("button", { name: "Fechar aba" }).click();
}

test("o botão de salvar do cabeçalho grava a nota e mostra o carimbo 'Salvo'", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await editReadme(page);
    await page.getByRole("button", { name: /Não salvo/ }).click();

    const stamp = page.getByRole("status", { name: "Nota salva" });
    await stamp.waitFor();
    assert.match(await stamp.innerText(), /Salvo/i);
    assert.equal(await app.readVaultFile(page, "README.md"), "# Meu vault\n\nPrimeiro parágrafo. Mais.\n");
    assert.equal(await page.getByRole("button", { name: /Não salvo/ }).count(), 0);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("editar um parágrafo e salvar regrava o resto do arquivo sem mudanças", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await app.openWorkspace(page);
    await entry(page, "formatos.md").click();
    await typeAtEndOf(page, "Um parágrafo para editar.", " Editado.");
    await page.getByRole("button", { name: /Não salvo/ }).click();
    await page.getByRole("status", { name: "Nota salva" }).waitFor();

    assert.equal(
      await app.readVaultFile(page, "formatos.md"),
      ROUND_TRIP.replace("Um parágrafo para editar.", "Um parágrafo para editar. Editado."),
    );
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("fechar uma nota com alterações não salvas abre o diálogo 'Fechar Nota'", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await editReadme(page);
    await closeReadmeTab(page);
    const dialog = discardDialog(page);
    await dialog.waitFor();
    assert.match(await dialog.innerText(), /README\.md/);
    for (const name of ["Cancelar", "Descartar", "Salvar e fechar"])
      assert.ok(await dialog.getByRole("button", { name }).isVisible(), name);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Cancelar mantém a nota aberta com as edições", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await editReadme(page);
    await closeReadmeTab(page);
    await discardDialog(page).getByRole("button", { name: "Cancelar" }).click();
    await discardDialog(page).waitFor({ state: "detached" });

    assert.ok(await openedTab(page, "README.md").isVisible());
    assert.ok(await editor(page).getByText("Primeiro parágrafo. Mais.").isVisible());
    assert.equal(await app.readVaultFile(page, "README.md"), VAULT["README.md"]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Descartar fecha a nota e deixa o arquivo no disco como estava", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await editReadme(page);
    await closeReadmeTab(page);
    await discardDialog(page).getByRole("button", { name: "Descartar" }).click();
    await discardDialog(page).waitFor({ state: "detached" });

    await openedTab(page, "README.md").waitFor({ state: "detached" });
    await page.getByText(/Nenhuma nota aberta/).waitFor();
    assert.equal(await app.readVaultFile(page, "README.md"), VAULT["README.md"]);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("Salvar e fechar grava as edições e fecha a nota", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await editReadme(page);
    await closeReadmeTab(page);
    await discardDialog(page).getByRole("button", { name: "Salvar e fechar" }).click();
    await discardDialog(page).waitFor({ state: "detached" });

    await openedTab(page, "README.md").waitFor({ state: "detached" });
    assert.equal(await app.readVaultFile(page, "README.md"), "# Meu vault\n\nPrimeiro parágrafo. Mais.\n");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
