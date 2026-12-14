// The "/" menu in the markdown editor: "/" at the start of a word opens a list of commands (insert a block,
// transform the current block, insert an extension's HTML block), filtered by what is typed after it.
import { test } from "node:test";
import assert from "node:assert/strict";
import { useApp, editor } from "./lib.mjs";
import { vaultWith, decisionsFile, boxShowing, eventually } from "./extensions-lib.mjs";

const app = useApp();

const VAULT = { "README.md": "# Meu vault\n\nPrimeiro parágrafo.\n" };

/** A block extension with a name and a starting content for the "/" menu. */
const COUNTER = `export default function (host) {
  host.blocks.add({
    tag: "lumpy-contador",
    name: "Contador",
    template: "5",
    init(element, content) {
      const button = document.createElement("button");
      button.type = "button";
      const show = (n) => { button.dataset.n = String(n); button.textContent = "Contador: " + n; };
      show(Number(String(content).trim()) || 0);
      button.addEventListener("click", () => show(Number(button.dataset.n) + 1));
      element.appendChild(button);
    },
    toMarkdown: (container, element) => element.querySelector("button").dataset.n,
  });
}
`;

const commands = (page) => page.getByRole("listbox", { name: "Comandos" });
const group = (page, name) => commands(page).getByRole("group", { name });

async function openReadme(page) {
  await app.openWorkspace(page);
  await page.getByText("README.md", { exact: true }).click();
  await editor(page).getByText("Primeiro parágrafo.").click();
  // the click that focuses the editor reaches ProseMirror's selection a few ms later: a key pressed sooner
  // would act on the old selection (the start of the note)
  await page.waitForTimeout(150);
}

/** A new empty paragraph under "Primeiro parágrafo.". */
async function newLine(page) {
  await page.keyboard.press("End");
  await page.keyboard.press("Enter");
}

async function save(page) {
  await page.getByRole("button", { name: /Não salvo/ }).click();
  await page.getByRole("status", { name: "Nota salva" }).waitFor();
}

test("\"/\" numa linha vazia abre o menu; o texto filtra e Enter insere o bloco no lugar da linha", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await openReadme(page);
    await newLine(page);
    await page.keyboard.type("/");
    await group(page, "Inserir bloco").getByRole("option", { name: "Título 2" }).waitFor();
    // a linha está vazia: transformar faria o mesmo que inserir
    assert.equal(await group(page, "Transformar este bloco em").count(), 0);

    await page.keyboard.type("tit 2");
    const options = commands(page).getByRole("option");
    await eventually(page, async () => (await options.count()) == 1);
    assert.deepEqual(await options.allTextContents(), ["Título 2##"]);
    await page.keyboard.press("Enter");
    await commands(page).waitFor({ state: "hidden" });
    await page.keyboard.type("Seção nova");

    await editor(page).getByRole("heading", { level: 2, name: "Seção nova" }).waitFor();
    await save(page);
    assert.equal(await app.readVaultFile(page, "README.md"), "# Meu vault\n\nPrimeiro parágrafo.\n\n## Seção nova\n");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("num bloco com texto, \"Transformar\" muda o bloco e \"Inserir\" põe um bloco novo embaixo", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await openReadme(page);
    await page.keyboard.press("Home");
    await page.keyboard.type("/numerada");
    await group(page, "Transformar este bloco em").getByRole("option", { name: "Lista numerada" }).click();
    await editor(page).getByRole("listitem").filter({ hasText: "Primeiro parágrafo." }).waitFor();
    await save(page);
    assert.equal(await app.readVaultFile(page, "README.md"), "# Meu vault\n\n1. Primeiro parágrafo.\n");

    await editor(page).getByRole("heading", { name: "Meu vault" }).click();
    await page.keyboard.press("Home");
    await page.keyboard.type("/citação");
    // the first item is selected: Enter runs it (insert comes before transform)
    assert.equal(await commands(page).getByRole("option", { selected: true }).textContent(), "Citação>");
    await page.keyboard.press("Enter");
    await page.keyboard.type("Uma citação");
    await save(page);
    assert.equal(await app.readVaultFile(page, "README.md"), "# Meu vault\n\n> Uma citação\n\n1. Primeiro parágrafo.\n");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("as setas escolhem o item, Esc fecha deixando o texto, e \"/\" no meio de uma palavra não abre", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await openReadme(page);
    await newLine(page);
    await page.keyboard.type("e/ou");
    await page.waitForTimeout(200);
    assert.equal(await commands(page).isVisible(), false);

    await page.keyboard.type(" /título");
    await commands(page).waitFor();
    const selected = () => commands(page).getByRole("option", { selected: true }).locator(".slash-label").textContent();
    assert.equal(await selected(), "Título 1");
    await page.keyboard.press("ArrowDown");
    assert.equal(await selected(), "Título 2");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowUp");
    // up from the first wraps to the last
    assert.equal(await selected(), await commands(page).getByRole("option").last().locator(".slash-label").textContent());

    await page.keyboard.press("Escape");
    await commands(page).waitFor({ state: "hidden" });
    await editor(page).getByText("e/ou /título").waitFor();
    // a space right after the "/" is prose: no menu
    await page.keyboard.type(" / ");
    await page.waitForTimeout(200);
    assert.equal(await commands(page).isVisible(), false);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("os blocos das extensões aparecem com o nome e o conteúdo inicial que a extensão dá", async () => {
  const { page, errors, close } = await app.open({ vault: vaultWith({ "contador.js": COUNTER }) });
  try {
    await openReadme(page);
    await newLine(page);
    await page.keyboard.type("/conta");
    const option = group(page, "Blocos de extensões").getByRole("option", { name: "Contador" });
    await option.waitFor();
    await option.click();

    await editor(page).getByRole("button", { name: "Contador: 5" }).click();
    await editor(page).getByRole("button", { name: "Contador: 6" }).waitFor();
    await save(page);
    assert.equal(await app.readVaultFile(page, "README.md"), "# Meu vault\n\nPrimeiro parágrafo.\n\n<lumpy-contador>\n6\n</lumpy-contador>\n");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("o bloco de uma extensão em sandbox também aparece com o seu nome", async () => {
  const vault = vaultWith({ "contador.js": COUNTER }, decisionsFile({ contador: "sandbox" }));
  const { page, errors, close } = await app.open({ vault });
  try {
    await openReadme(page);
    await newLine(page);
    await page.keyboard.type("/conta");
    await group(page, "Blocos de extensões").getByRole("option", { name: "Contador" }).click();
    await boxShowing(page, "Contador: 5");
    await save(page);
    assert.equal(await app.readVaultFile(page, "README.md"), "# Meu vault\n\nPrimeiro parágrafo.\n\n<lumpy-contador>\n5\n</lumpy-contador>\n");
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("o painel mostra os 3 primeiros resultados e rola para o resto", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await openReadme(page);
    await newLine(page);
    await page.keyboard.type("/");
    await commands(page).waitFor();
    // is the option inside the panel's visible box (not scrolled out)?
    const shown = (index) => commands(page).evaluate((panel, i) => {
      const box = panel.getBoundingClientRect();
      const option = panel.querySelectorAll("[role=option]")[i].getBoundingClientRect();
      return option.top >= box.top - 0.5 && option.bottom <= box.bottom + 0.5;
    }, index);
    assert.deepEqual([await shown(0), await shown(1), await shown(2), await shown(3)], [true, true, true, false]);

    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowDown");
    assert.equal(await shown(3), true);
    assert.ok(await commands(page).evaluate(panel => panel.scrollTop > 0));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
