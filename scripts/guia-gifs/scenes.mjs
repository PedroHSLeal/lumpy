import { record } from "./lib.mjs";

const OUT = process.argv[2];
const only = process.argv.slice(3);

const EXT = {
  ".lumpy/index.js": `registerHtmlBlock({
  htmlTag: "cartao-aviso",
  init: (element, content) => {
    element.textContent = "💡 " + (content || "").trim();
    element.style.cssText = "display:block;padding:10px 14px;border-left:4px solid #9b6fd6;background:#f4ecff;border-radius:6px;margin:8px 0";
  },
  toMarkdown: (container, element) => element.textContent.replace("💡 ", ""),
  toHtml: () => { },
});
`,
  "notas/extensao.md": "# Bloco de extensão\n\nO bloco abaixo é desenhado pela extensão da pasta .lumpy:\n\n<cartao-aviso>\nEste cartão foi renderizado por uma extensão JavaScript do próprio vault.\n</cartao-aviso>\n\nO resto do arquivo continua sendo markdown normal.\n",
};

// the "/" menu: two block extensions, one in normal mode and one in the sandbox
const SLASH = {
  "README.md": "# Meu vault\n\nPrimeiro parágrafo.\n\nUma linha que vai virar lista.\n",
  ".lumpy/contador.js": `export default function (host) {
  host.blocks.add({
    tag: "lumpy-contador",
    name: "Contador",
    template: "5",
    init(element, content) {
      const button = document.createElement("button");
      button.type = "button";
      button.style.cssText = "margin:10px;padding:6px 14px;font:600 15px system-ui;border:1px solid #1c2433;background:#ece6f6;cursor:pointer";
      const show = (n) => { button.dataset.n = String(n); button.textContent = "Contador: " + n; };
      show(Number(String(content).trim()) || 0);
      button.addEventListener("click", () => show(Number(button.dataset.n) + 1));
      element.appendChild(button);
    },
    toMarkdown: (container, element) => element.querySelector("button").dataset.n,
  });
}
`,
  ".lumpy/cartao.js": `export default function (host) {
  host.blocks.add({
    tag: "cartao-aviso",
    name: "Cartão de aviso",
    template: "Este cartão roda numa sandbox.",
    init(element, content) {
      element.textContent = "💡 " + content.trim();
      element.style.cssText = "display:block;padding:10px 14px;font:15px system-ui;border-left:4px solid #5b3fa6;background:#f4ecff";
    },
  });
}
`,
  ".lumpy/extensions.json": JSON.stringify({ sandboxByDefault: false, extensions: { contador: { enabled: true, mode: "normal" }, cartao: { enabled: true, mode: "sandbox" } } }, null, 2) + "\n",
};

const scenes = {
  async "01-abrir-workspace"(page, h) {
    await h.wait(500);
    await h.openVault();
    await h.caption("A pasta vira o workspace: a árvore aparece na lateral");
    await h.wait(1400);
    await h.click(h.tree("notas"));
    await h.caption("Clique numa pasta para expandir");
    await h.click(h.tree("ideias.md"), { pause: 900 });
    await h.caption("Clique num arquivo .md para abrir no editor");
    await h.wait(1800);
  },

  async "02-navegar-arquivos"(page, h) {
    await h.openVault();
    await h.caption("");
    await h.click(h.tree("notas"));
    await h.click(h.tree("ideias.md"), { pause: 700 });
    await h.click(h.tree("reuniao.md"), { pause: 700 });
    await h.click(h.tree("README.md"), { pause: 700 });
    await h.caption("Cada arquivo aberto vira uma aba em Abertos, na lateral (feche pelo ×)");
    await h.wait(1200);
    await h.click(page.locator("#opened-files [role=tab]", { hasText: "ideias.md" }), { pause: 1000 });
    await h.caption("Arquivos que não são .md abrem no Monaco (o editor do VS Code)");
    await h.click(h.tree("config.json"), { pause: 1600 });
    await h.caption("O botão ☰ esconde/mostra a lateral");
    await h.click(page.locator("#app-container button").first(), { pause: 900 });
    await h.click(page.locator("#app-container button").first(), { pause: 900 });
    await h.caption("");
  },

  async "03-escrever-markdown"(page, h) {
    await h.openVault();
    await h.caption("");
    await h.click(h.tree("README.md"), { pause: 600 });
    await h.caption("Escreva com atalhos de markdown: eles viram formatação na hora");
    await h.clickEnd(page.locator(".ProseMirror > p").first());
    await h.press("Enter");
    await h.type("## Novidades", 110);
    await h.press("Enter");
    await h.type("1. primeiro item", 110);
    await h.press("Enter");
    await h.type("segundo item", 110);
    await h.press("Enter"); await h.press("Enter");
    await h.type("- marcador", 110);
    await h.press("Enter"); await h.press("Enter");
    await h.type("> uma citação", 110);
    await h.wait(900);
    await h.caption("Ou use a barra do topo: H1–H6 e listas");
    await h.clickEnd(page.locator(".ProseMirror > h1").first());
    await h.press("Enter");
    await h.type("Título pela barra", 110);
    await h.caption("Ou use a barra do topo: selecione a linha e clique em H1–H6");
    const line = page.locator(".ProseMirror > p").first();
    await h.hover(line);
    await line.click({ clickCount: 3 });
    await h.wait(500);
    await h.click(page.locator("#group button").nth(2), { pause: 300 });
    await h.wait(1600);
    await h.caption("");
  },

  async "04-salvar"(page, h) {
    await h.openVault();
    await h.caption("");
    await h.click(h.tree("diario"));
    await h.click(h.tree("2026-11-16.md"), { pause: 600 });
    await h.click(page.locator(".ProseMirror > p").last(), { pause: 200 });
    await page.keyboard.press("End");
    await h.press("Enter");
    await h.type("Edição nova, ainda não salva.", 90);
    await h.caption("Com alterações, a nota e a aba mostram «não salvo»");
    await h.wait(1400);
    await h.caption("Clique em «carimbar» (ou Arquivo → Salvar Arquivo) para gravar no disco");
    await h.click(page.locator(".stamp-slot"), { pause: 600 });
    await h.caption("Carimbado: o .md original na sua pasta foi atualizado");
    await h.wait(2000);
    console.log("[04] conteúdo salvo:", JSON.stringify(await page.evaluate(async () => {
      const d = await (await navigator.storage.getDirectory()).getDirectoryHandle("meu-vault");
      return (await (await (await d.getDirectoryHandle("diario")).getFileHandle("2026-11-16.md")).getFile()).text();
    })));
    await h.caption("");
  },

  async "05-criar-arquivo-e-pasta"(page, h) {
    await h.openVault();
    await h.caption("Projeto → Nova Pasta");
    await h.click(h.btn("Projeto"), { pause: 500 });
    await h.click(h.btn("Nova Pasta"), { pause: 600 });
    await h.click(page.locator("#entry"), { pause: 200 });
    await h.type("projetos");
    await h.click(h.btn("Salvar"), { pause: 900 });
    await h.caption("Projeto → Novo Arquivo: escolha a pasta de destino e dê um nome");
    await h.click(h.btn("Projeto"), { pause: 500 });
    await h.click(h.btn("Novo Arquivo"), { pause: 700 });
    const modal = page.locator("#entry").locator("xpath=ancestor::div[3]");
    await h.click(modal.getByText("projetos", { exact: true }).first(), { pause: 400 });
    await h.click(page.locator("#entry"), { pause: 200 });
    await h.type("plano.md");
    await h.click(h.btn("Salvar"), { pause: 1600 });
    await h.caption("O arquivo novo já aparece na árvore");
    await h.click(h.tree("projetos"), { pause: 700 });
    await h.click(h.tree("plano.md"), { pause: 700 });
    await h.click(page.locator(".ProseMirror"), { pause: 200 });
    await h.type("# Plano", 110);
    await h.wait(1500);
    await h.caption("");
  },

  async "06-menu-de-contexto"(page, h) {
    await h.openVault();
    await h.caption("Botão direito numa pasta: novo arquivo, nova pasta, renomear, excluir");
    await h.click(h.tree("diario"), { button: "right", pause: 1800 });
    await page.mouse.click(700, 500); await h.wait(500);
    await h.click(h.tree("diario"), { pause: 400 });
    await h.caption("Botão direito num arquivo: renomear ou excluir");
    await h.click(h.tree("2026-11-16.md"), { button: "right", pause: 900 });
    await h.click(h.btn("Renomear arquivo"), { pause: 700 });
    await h.click(page.locator("#entry"), { pause: 200 });
    await page.keyboard.press("Control+A");
    await h.type("hoje.md");
    await h.click(h.btn("Salvar"), { pause: 1000 });
    await h.caption("Excluir pede confirmação num modal");
    await h.click(h.tree("README.md"), { button: "right", pause: 700 });
    await h.click(h.btn("Excluir arquivo"), { pause: 900 });
    await h.click(h.btn("Cancelar"), { pause: 900 });
    await h.caption("");
  },

  async "07-extensoes"(page, h) {
    await h.openVault();
    await h.caption("Uma extensão do vault desenha blocos HTML personalizados dentro da nota");
    await h.click(h.tree("notas"));
    await h.click(h.tree("extensao.md"), { pause: 2200 });
    await h.caption("Projeto → Extensões abre a pasta .lumpy com um editor de código");
    await h.click(h.btn("Projeto"), { pause: 500 });
    await h.click(h.btn("Extensões"), { pause: 900 });
    await h.click(page.getByText("index.js", { exact: true }).last(), { pause: 2600 });
    await h.caption("Edite, clique em Salvar e o workspace recarrega com a extensão nova");
    await h.wait(1500);
    await h.click(h.btn("Fechar"), { pause: 700 });
    await h.caption("");
  },

  async "08-menu-de-barra"(page, h) {
    const option = (group, name) => page.getByRole("listbox", { name: "Comandos" }).getByRole("group", { name: group }).getByRole("option", { name });
    await h.openVault();
    await h.caption("");
    await h.click(h.tree("README.md"), { pause: 700 });

    // 1. empty line: insert, filtered
    await h.clickEnd(page.locator(".ProseMirror > p").first());
    await h.press("Enter");
    await h.caption("Digite / no começo de uma palavra: abre o menu de comandos");
    await h.type("/", 0);
    await h.wait(1800);
    await h.caption("O que vem depois da / filtra a lista (sem ligar para acentos)");
    await h.type("tit 2", 160);
    await h.wait(1200);
    await h.caption("Enter executa: numa linha vazia, o bloco entra no lugar dela");
    await h.press("Enter");
    await h.type("Seção nova", 90);
    await h.wait(1000);

    // 2. transform the current block
    await h.caption("Num bloco com texto, «Transformar este bloco em» muda o tipo dele");
    await h.clickStart(page.locator(".ProseMirror > p", { hasText: "Uma linha" }));
    await h.type("/numerada", 110);
    await h.wait(900);
    await h.click(option("Transformar este bloco em", "Lista numerada"), { pause: 1200 });

    // 3. insert below a block with text
    await h.caption("«Inserir bloco» põe um bloco novo embaixo do atual");
    await h.clickStart(page.locator(".ProseMirror > h1"));
    await h.type("/citação", 110);
    await h.wait(1000);
    await h.press("Enter");
    await h.type("Uma citação", 90);
    await h.wait(1000);

    // 4. "/" inside a word, arrows, Esc
    await h.caption("No meio de uma palavra, a / é só texto");
    await h.clickEnd(page.locator(".ProseMirror > h2"));
    await h.press("Enter");
    await h.type("e/ou ", 120);
    await h.wait(900);
    await h.caption("↑ ↓ escolhem o item, Esc fecha e deixa o texto");
    await h.type("/título", 110);
    await h.wait(500);
    for (const key of ["ArrowDown", "ArrowDown", "ArrowDown", "ArrowUp"]) { await h.press(key); await h.wait(350); }
    await h.press("Escape");
    await h.wait(1100);
    await page.keyboard.press("Shift+Home"); await h.wait(300);
    await h.press("Backspace");

    // 5. extension blocks, normal and sandboxed
    await h.caption("Os blocos das extensões aparecem com o nome e o conteúdo inicial que elas dão");
    await h.type("/conta", 110);
    await h.wait(900);
    await h.click(option("Blocos de extensões", "Contador"), { pause: 900 });
    const counter = page.locator(".ProseMirror").getByRole("button", { name: /Contador/ });
    await h.click(counter, { pause: 400 });
    await h.click(counter, { pause: 700 });
    await h.caption("…inclusive os de extensões em sandbox");
    await h.clickEnd(page.locator(".ProseMirror > h2"));
    await h.press("Enter");
    await h.type("/aviso", 110);
    await h.wait(900);
    await h.press("Enter");
    await h.wait(1800);

    // 6. save
    await h.caption("Carimbar grava tudo como markdown no arquivo");
    await h.click(page.locator(".stamp-slot"), { pause: 1600 });
    console.log("[08] conteúdo salvo:", JSON.stringify(await page.evaluate(async () => {
      const d = await (await navigator.storage.getDirectory()).getDirectoryHandle("meu-vault");
      return (await (await d.getFileHandle("README.md")).getFile()).text();
    })));
    await h.caption("");
  },
};

const EXTRA = { "07-extensoes": EXT, "08-menu-de-barra": SLASH };

for (const [name, fn] of Object.entries(scenes)) {
  if (only.length && !only.includes(name)) continue;
  try {
    await record(name, OUT, fn, { extra: EXTRA[name] });
  } catch (e) { console.log("FAIL", name, e.message.split("\n")[0]); }
}