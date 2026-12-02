# 6. Extensões

[← Arquivos e pastas](05-arquivos-e-pastas.md) · [Guia](README.md) · [Próximo: Limitações conhecidas →](limitacoes.md)

Cada workspace pode ter suas próprias extensões em JavaScript, guardadas na pasta oculta **`.lumpy/`** dentro do vault. Uma extensão registra uma **tag HTML personalizada**; quando essa tag aparece numa nota, o editor desenha o bloco usando o código da extensão.

![Extensões: bloco personalizado e editor de extensões](gifs/07-extensoes.gif)

## Editar no app

**Projeto → Extensões** abre o gerenciador: à esquerda os arquivos de `.lumpy/`, à direita um editor Monaco. Depois de editar, clique em **Salvar** (ou `Ctrl+S`) e o workspace recarrega com a extensão atualizada. Na primeira vez, o app cria a pasta e um `index.js` de exemplo. O gerenciador não aparece em telas de celular.

## Um exemplo

A extensão do GIF tem este código, em `.lumpy/index.js`:

```js
registerHtmlBlock({
  htmlTag: "cartao-aviso",
  init: (element, content) => {
    element.textContent = "💡 " + (content || "").trim();
    element.style.cssText = "display:block;padding:10px 14px;border-left:4px solid #9b6fd6;background:#f4ecff;border-radius:6px";
  },
  toMarkdown: (container, element) => element.textContent.replace("💡 ", ""),
  toHtml: () => { },
});
```

E a nota usa a tag assim, **com a abertura e o fechamento em linhas próprias**:

```markdown
<cartao-aviso>
Este cartão foi renderizado por uma extensão JavaScript do próprio vault.
</cartao-aviso>
```

## A API

| Campo | Para que serve |
| --- | --- |
| `htmlTag` | Nome da tag que a extensão controla. |
| `init(element, content)` | Chamado quando o bloco aparece no editor. `content` é o texto entre as tags. |
| `toMarkdown(container, element)` | Chamado ao salvar: devolve o texto que volta para dentro da tag no `.md`. |
| `toHtml()` | Reservado; pode ficar vazio. |

Tipos de arquivo aceitos em `.lumpy/`:

- **`.js`**: executado ao abrir o workspace. Recebe `registerHtmlBlock` e `getModule`, e pode usar `await` (por exemplo, `await import("https://unpkg.com/...")` para carregar uma biblioteca).
- **`.mjs`**: módulos ES que os scripts `.js` podem importar.

## Segurança

> ⚠️ **Extensões rodam sem isolamento.** O código tem acesso total à página, inclusive à pasta que você abriu com permissão de escrita. Só abra vaults com extensões em que você confia.