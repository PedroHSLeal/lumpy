# 6. Extensões

[← Arquivos e pastas](05-arquivos-e-pastas.md) · [Guia](README.md) · [Próximo: Limitações conhecidas →](limitacoes.md)

Cada workspace pode ter suas próprias extensões em JavaScript, guardadas na pasta oculta **`.lumpy/`** dentro do vault. O próprio Lumpy é feito de extensões: a árvore de arquivos, a lista "Abertos", a barra do topo, os diálogos e os editores são **extensões embutidas**. Tudo o que o app faz, uma extensão sua também pode fazer, trocar ou esconder.

![Extensões: bloco personalizado e editor de extensões](gifs/07-extensoes.gif)

## Uma extensão

Uma extensão é um **módulo ES**: o `export default` recebe o `host` (pode ser `async`), e um `export const meta` opcional dá nome e descrição.

```js
// .lumpy/contador-de-palavras.js
export const meta = { name: "Contador de palavras", description: "Palavras da nota aberta, na barra de status." };

export default async function (host) {
  host.views.add("status", {
    id: "contador-de-palavras",
    mount(container) {
      const contar = async () => {
        const texto = await host.editor.getMarkdown();
        container.textContent = texto == null ? "" : `${texto.split(/\s+/).filter(Boolean).length} palavras`;
      };
      contar();
      const intervalo = setInterval(contar, 1000);
      return () => clearInterval(intervalo); // a limpeza: roda quando a extensão descarrega
    },
  });
}
```

- **Um arquivo `.js` direto em `.lumpy/`** é uma extensão (o id é o nome do arquivo sem `.js`).
- **Uma pasta direto em `.lumpy/` com um `index.js`** também é uma extensão (o id é o nome da pasta). Os outros arquivos da pasta são importados com caminhos relativos: `import { x } from "./lib/x.js"`. URLs absolutas (`https://…`) carregam normalmente.
- Arquivos que não são entrada (ajudantes, `.json`, `.md`) **nunca rodam sozinhos**. A pasta `.lumpy/data/` guarda os dados de cada extensão e também não roda.

## Editar no app, em tempo real

**Projeto → Extensões** abre o gerenciador (se a barra do topo estiver desligada ou sem os menus, um botão **Extensões** aparece na barra de status): a lista das extensões (as suas e as do app), cada uma com o seu estado (`carregada`, `erro` com a mensagem, `desligada`…), uma chave para ligar e desligar e um botão de recarregar; embaixo, os arquivos de `.lumpy/`, que abrem no editor de código à direita.

**Salvar um arquivo (`Ctrl+S` ou Salvar) recarrega só a extensão dona dele, sem recarregar a página.** Blocos na tela voltam a ser desenhados com o conteúdo atual, e a nota aberta mantém as edições não salvas. Mudou arquivos fora do app (no VS Code, depois de um `git pull`)? **Projeto → Recarregar extensões**.

Uma extensão que quebra ao carregar, desenhar ou rodar um comando sai sozinha, e o erro aparece no gerenciador. O resto continua funcionando. As escolhas (ligada, desligada, modo) ficam em **`.lumpy/extensions.json`** e viajam com a pasta. O gerenciador não aparece em telas de celular, e lá as extensões do usuário não carregam.

## O que o host oferece

O editor de código completa o host inteiro: digite `host.` e veja.

| Membro | Para que serve |
| --- | --- |
| `views.add(região, { id, mount })` | Põe uma view numa região: `topbar`, `rail` (lateral), `note-header`, `editor-toolbar` ou `status`. Um `id` que já existe fica por cima e **substitui** a parte embutida (por exemplo `file-tree`); quando a sua descarrega, a de baixo volta. |
| `views.remove(id)` | Esconde uma parte (`open-notes`, `file-tree`, `formatting-toolbar`…) enquanto a extensão estiver ligada. |
| `commands.add({ id, name, run, keys })` | Um comando com atalho opcional (`"Mod-Shift-k"`). |
| `menus.add(menu, { command, when })` | Uma entrada nos menus `projeto`, `arquivo`, `file-context` ou `folder-context`. |
| `modals.open(mount, { label })` | Um diálogo na moldura do app. Devolve (numa promessa) um `{ close }`. |
| `styles.add(css)` | CSS que vence o do app sem `!important`. |
| `tokens.set({ "--ink": "…" })` | Muda os tokens de design (cores, fontes, medidas). Valores inválidos e `url()` são recusados. |
| `fileViews.add("csv", mount)` | Abre um tipo de arquivo no seu editor em vez do editor de código. |
| `blocks.add({ tag, name, template, init, toMarkdown })` | Um bloco HTML dentro da nota (veja abaixo). |
| `editor.add({ nodes, marks, inputRules, keymap, plugins, … })` | Muda o editor de markdown. `editor.lib` traz o ProseMirror. |
| `workspace` | `tree()`, `read`, `write`, `create`, `createFolder`, `rename`, `delete`, com caminhos relativos à pasta. |
| `editor` | `getNotePath()`, `getMarkdown()`, `setMarkdown(texto)`, `saveNote()` da nota aberta. |
| `data` | `read`, `write`, `list`, `delete` na pasta particular da extensão. |
| `on(evento, fn)` | `workspace-opened`, `tree-changed`, `note-opened`, `note-changed`, `note-saved`, `note-closed`, `extension-loaded`, `extension-unloaded`. |
| `provide(nome, api)` / `use(nome)` | **Serviços**: uma extensão oferece uma API e outras esperam por ela, em qualquer ordem de carga. Se o provedor recarrega, quem usa recarrega junto. |
| `onUnload(fn)` | Limpeza do que o host não enxerga (timers, listeners no `window`). |
| `dom.el(tag, props, …filhos)` | Monta elementos rápido. O app também oferece `<lmp-icon>`, `<lmp-button>`, `<lmp-field>`, `<lmp-menu>`, `<lmp-modal>`. |

Tudo o que é registrado é desfeito quando a extensão descarrega. Mexer direto no DOM das partes embutidas funciona, mas não é suportado: o próximo redesenho pode desfazer.

## Blocos HTML

```js
export default function (host) {
  host.blocks.add({
    tag: "cartao-aviso",
    init(element, content, ctx) {
      element.textContent = "💡 " + content.trim();
      // opcional: empurra o markdown atual do bloco (é o que salvar grava)
      // ctx.setMarkdown(novoConteudo);
      return () => { }; // limpeza opcional
    },
    toMarkdown: (container, element) => element.textContent.replace("💡 ", ""),
  });
}
```

E a nota usa a tag assim, **com a abertura e o fechamento em linhas próprias e sem linha em branco dentro**:

```markdown
<cartao-aviso>
Este cartão foi desenhado por uma extensão do próprio vault.
</cartao-aviso>
```

O bloco também aparece no [menu de barra](03-escrever.md#menu-de-barra-) do editor (digite `/`). Para o menu, `name` dá o nome que aparece na lista (sem ele, aparece a tag) e `template` o conteúdo com que um bloco novo começa:

```js
host.blocks.add({ tag: "cartao-aviso", name: "Cartão de aviso", template: "Escreva o aviso aqui.", init, toMarkdown });
```

Um bloco cuja extensão falta, quebrou ou está desligada mostra o motivo e o texto original, e **é salvo exatamente como estava no arquivo**.

## Segurança e sandbox

> ⚠️ **No modo normal, uma extensão roda com acesso total à página e à pasta que você abriu.** Use só extensões em que você confia.

Qualquer extensão sua pode rodar **em sandbox**, numa caixa isolada: ela não vê a pasta, `.lumpy/`, as suas chaves, a página nem a rede, a não ser pelo que você aprovar. No gerenciador, cada extensão tem um modo (**Seguir o workspace**, **Normal**, **Sandbox**), e o workspace tem o padrão "Rodar extensões em sandbox por padrão". Uma extensão que chega sem você ter decidido (num `git pull`, num vault compartilhado) **fica desligada** até você escolher **Ligar**, **Ligar em sandbox** ou **Deixar desligada**.

Uma extensão em sandbox declara o que precisa, e o app pede a sua aprovação em português ("Ler o workspace", "Acessar api.exemplo.com"):

```js
export const permissions = { workspace: "read", note: "write", network: ["api.exemplo.com"] };
```

- `workspace: "read" | "write"`: a pasta (nunca `.lumpy/`); `"write"` inclui criar, renomear e excluir.
- `note: "read" | "write"`: a nota aberta.
- `network: [hosts]`: os únicos endereços que ela alcança.

A pasta particular de dados, comandos, menus, eventos e tokens não pedem permissão. Se a lista muda numa atualização, a extensão para e pede de novo.

O mesmo código funciona nos dois modos, com estas diferenças na sandbox:

- cada view, file view, diálogo e bloco é uma caixa própria, onde o módulo da extensão roda de novo só para achar o seu `mount`: **a memória não é compartilhada** com o código principal. Use `ctx.channel` (`send`, `on`) e `host.channels.on` para conversar;
- o `mount` de um diálogo enxerga o `host` e os nomes do topo do arquivo de entrada (funções, constantes, imports), mas não as variáveis da função que abriu o diálogo;
- `styles.add`, `editor.add`, `editor.lib` e `workspace.handle` são só do modo normal: a extensão desliga com "precisa do modo normal" e o gerenciador oferece **Ligar em modo normal**;
- tudo o que devolve valor devolve uma promessa (no modo normal também, então o código não muda);
- uma extensão que para de responder por 10 segundos é derrubada ("não respondeu"); os blocos dela mostram o último markdown que empurraram com `ctx.setMarkdown`;
- o diálogo dela leva o nome dela no topo e nunca cobre o gerenciador;
- ela não pode trocar nem esconder as views e os comandos do gerenciador (a extensão para com erro).
