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

## Menu de barra (`/`)

![O menu de barra: inserir, transformar e blocos de extensões](gifs/08-menu-de-barra.gif)

Digite `/` no **começo de uma palavra** (no início da linha ou depois de um espaço) e um menu abre embaixo do cursor com:

- **Inserir bloco**: texto, títulos 1 a 6, listas, citação, bloco de código, linha horizontal. O bloco novo entra embaixo do bloco atual; numa linha vazia, entra no lugar dela.
- **Blocos de extensões**: os blocos HTML que as extensões carregadas registram.
- **Transformar este bloco em**: muda o tipo do bloco onde está o cursor (não aparece numa linha vazia, onde inserir já faz isso).

O que você digita depois da `/` filtra a lista, sem ligar para acentos nem maiúsculas (`/tit 2`, `/h2`, `/cita`). **↑ ↓** escolhem, **Enter** ou **Tab** executam, **Esc** fecha. O texto `/…` some quando um comando roda.

## Barra do topo

A barra acima da nota tem botões de **H1 a H6** e de **lista numerada / com marcadores**. Para transformar uma linha em título, selecione a linha e clique no nível desejado.

## O que o editor entende de markdown

Ao abrir um `.md`, o app exibe já formatados: títulos, parágrafos, **negrito**, *itálico*, ~~riscado~~, links, imagens, vídeos e áudios, citações (inclusive aninhadas), listas numeradas e com marcadores (inclusive aninhadas), blocos de código com realce de sintaxe (Shiki), linhas horizontais, tabelas e [blocos HTML de extensões](06-extensoes.md).

## Imagens, vídeos e áudios

`![descrição](arquivo)` mostra um arquivo do vault na nota. A extensão do arquivo decide como: `.png`, `.jpg`, `.gif`, `.webp`, `.svg`… viram imagem; `.mp4`, `.webm`, `.mov`, `.ogv` viram vídeo com controles; `.mp3`, `.wav`, `.ogg`, `.m4a`, `.flac` viram áudio.

O caminho é relativo à pasta da nota (`fotos/praia.png`, `../midia/clipe.mp4`) ou à raiz do vault quando começa com `/` (`/midia/clipe.mp4`). Se o arquivo não estiver ali, o app procura na raiz do vault e depois um arquivo com o mesmo nome em qualquer pasta (se só houver um). Um endereço (`https://…`) é usado como está. Se o arquivo não existir, a nota mostra o caminho num quadro tracejado; ao salvar, a referência continua como estava.

Código inline (`` `assim` ``) ainda não é suportado: veja as [limitações](limitacoes.md).