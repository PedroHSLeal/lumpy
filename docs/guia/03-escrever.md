# 3. Escrever em markdown

[← Navegar entre arquivos](02-navegar.md) · [Guia](README.md) · [Próximo: Salvar →](04-salvar.md)

O editor converte a sintaxe de markdown em formatação enquanto você digita. Digite o atalho no **começo de uma linha** e ele vira o bloco correspondente.

![Escrevendo com atalhos de markdown](gifs/03-escrever-markdown.gif)

## Atalhos

| Digite no início da linha | Resultado |
| --- | --- |
| `# ` até `###### ` | Título de nível 1 a 6 |
| `1. ` | Lista numerada |
| `- `, `* ` ou `+ ` | Lista com marcadores |
| `> ` | Citação |
| ```` ``` ```` + espaço, ou ```` ```js ```` + espaço | Bloco de código, com realce da linguagem |
| `-- ` (dois hífens e espaço) | Linha horizontal |
| `[texto](url) ` | Link |
| `![alt](url) ` | Imagem |

Também há substituições tipográficas automáticas: aspas viram aspas curvas, `...` vira `…` e `--` vira travessão.

## Barra do topo

A barra acima da nota tem botões de **H1 a H6** e de **lista numerada / com marcadores**. Para transformar uma linha em título, selecione a linha e clique no nível desejado.

## O que o editor entende de markdown

Ao abrir um `.md`, o app exibe já formatados: títulos, parágrafos, **negrito**, *itálico*, ~~riscado~~, links, imagens, citações (inclusive aninhadas), listas numeradas e com marcadores (inclusive aninhadas), blocos de código com realce de sintaxe (Shiki), linhas horizontais, tabelas e [blocos HTML de extensões](06-extensoes.md).

Código inline (`` `assim` ``) ainda não é suportado: veja as [limitações](limitacoes.md).