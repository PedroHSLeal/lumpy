// Images, videos and audio in a note: `![alt](arquivo)` shows the vault file (an <img>, a <video> or an <audio>
// by its extension), found relative to the note, from the vault root ("/…"), or by its name anywhere in the
// vault. A missing file shows its path; saving writes every reference back as it was.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { useApp, editor, entry } from "./lib.mjs";

const app = useApp();

const fixture = (name) => ({ base64: readFileSync(new URL(`./fixtures/media/${name}`, import.meta.url)).toString("base64") });

const NOTE = `# Viagem

![Mar azul](fotos/azul.png "A praia")

![](/midia/clipe.webm)

![Gaivotas](../midia/som.wav)

![Logo](logo.svg)

![Sumiu](fotos/nada.png)

![Remota](https://exemplo.com/foto.png)
`;

const VAULT = {
  "README.md": "# Meu vault\n",
  "notas/viagem.md": NOTE,
  "notas/fotos/azul.png": fixture("azul.png"),
  "midia/clipe.webm": fixture("clipe.webm"),
  "midia/som.wav": fixture("som.wav"),
  "marca/logo.svg": `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10"><rect width="20" height="10" fill="red"/></svg>`,
};

async function openNote(page) {
  await app.openWorkspace(page);
  await entry(page, "notas").click();
  await entry(page, "viagem.md").click();
  await editor(page).getByRole("heading", { name: "Viagem" }).waitFor();
}

/** Poll until `check` (run in the page on the element) is true. */
async function until(locator, check, timeout = 5000) {
  await locator.waitFor();
  for (const end = Date.now() + timeout; Date.now() < end; await locator.page().waitForTimeout(50)) {
    if (await locator.evaluate(check)) return;
  }
  assert.fail(`não carregou: ${await locator.evaluate(e => e.outerHTML)}`);
}

test("imagens, vídeos e áudios do vault aparecem na nota, achados pelo caminho ou pelo nome", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await openNote(page);
    const surface = editor(page);

    // relative to the note's folder, with its title
    const photo = surface.getByRole("img", { name: "Mar azul" });
    await until(photo, img => img.complete && img.naturalWidth == 4);
    assert.equal(await photo.getAttribute("title"), "A praia");
    // only one "logo.svg" in the vault: found by its name
    await until(surface.getByRole("img", { name: "Logo" }), img => img.complete && img.naturalWidth == 20);
    // "/…" is the vault root
    await until(surface.locator("video"), video => video.readyState >= 1 && video.videoWidth == 32);
    assert.equal(await surface.locator("video").evaluate(video => video.controls), true);
    // "../" climbs out of the note's folder
    await until(surface.locator("audio[aria-label=Gaivotas]"), audio => audio.readyState >= 1 && audio.duration > 0);
    // a URL is used as is
    assert.equal(await surface.getByRole("img", { name: "Remota" }).getAttribute("src"), "https://exemplo.com/foto.png");

    await surface.getByRole("img", { name: "Imagem não encontrada: fotos/nada.png" }).waitFor();
    assert.match(await surface.getByRole("img", { name: "Imagem não encontrada: fotos/nada.png" }).textContent(), /Sumiu — fotos\/nada\.png/);
    assert.deepEqual(errors, []);
  } finally { await close(); }
});

test("salvar a nota escreve as referências de mídia como estavam", async () => {
  const { page, errors, close } = await app.open({ vault: VAULT });
  try {
    await openNote(page);
    await editor(page).getByRole("heading", { name: "Viagem" }).click();
    await page.keyboard.press("End");
    await page.keyboard.type(" longa");
    await page.getByRole("button", { name: /Não salvo/ }).click();
    await page.getByRole("status", { name: "Nota salva" }).waitFor();
    assert.equal(await app.readVaultFile(page, "notas/viagem.md"), NOTE.replace("# Viagem", "# Viagem longa"));
    assert.deepEqual(errors, []);
  } finally { await close(); }
});
