# Limitações conhecidas

[← Extensões](06-extensoes.md) · [Guia](README.md)

Conferidas no app em 02/12/2026:

- **Código inline (`` `assim` ``) some ao abrir o arquivo**, e ao salvar esse trecho é perdido do `.md`. Evite salvar arquivos que usam código inline.
- **O atalho `**negrito** ` digitado** só funciona no primeiro parágrafo do documento. Nos demais, ele formata o trecho errado do texto.
- **Bloco HTML de extensão escrito numa linha só** (`<tag>texto</tag>`) é descartado. As tags precisam ficar em linhas próprias.
- **Edições no Monaco** (arquivos que não são `.md`) não são salvas; só o editor de extensões grava arquivos que não são markdown.
- **O botão "Tour" da tela inicial não faz nada**: ele usa o sistema de arquivos em memória, mas nenhuma estrutura de exemplo é passada para ele.
- **Sem salvamento automático e sem `Ctrl+S`** no editor de markdown: salve pelo carimbo ou por *Arquivo → Salvar Arquivo*.

Outros problemas conhecidos, com referências ao código, estão em [`docs/code-review.md`](../code-review.md).