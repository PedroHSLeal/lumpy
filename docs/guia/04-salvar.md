# 4. Salvar

[← Escrever em markdown](03-escrever.md) · [Guia](README.md) · [Próximo: Arquivos e pastas →](05-arquivos-e-pastas.md)

As edições ficam na memória até você salvar. Enquanto houver alterações, o canto direito do cabeçalho da nota mostra **Não salvo · carimbar**, e a aba e o arquivo na árvore mostram **não salvo**.

![Salvando uma nota](gifs/04-salvar.gif)

Para gravar no arquivo da pasta, use um destes:

- clique em **carimbar** no cabeçalho da nota;
- **Arquivo → Salvar Arquivo**.

Depois de salvar, o cabeçalho mostra o carimbo **Salvo** com a data e a hora. Se a gravação falhar, ele mostra **Falha ao salvar · tentar de novo**.

O conteúdo do editor é convertido de volta para markdown e gravado por cima do `.md` original. No GIF acima, o arquivo no disco passou a ter a linha nova:

```markdown
# 16/11/2026

Hoje gravei os GIFs do guia.

Edição nova, ainda não salva.
```

> Não existe salvamento automático nem `Ctrl+S` no editor de markdown. Se você recarregar a página antes de salvar, as edições se perdem.