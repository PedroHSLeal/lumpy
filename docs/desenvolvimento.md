# Desenvolvimento

[← README](../README.md)

O Lumpy é um app só de front-end: TypeScript + Vite, em DOM puro, sem framework de interface e sem servidor (ideia 003, ADR 0001). Tudo o que ele faz com arquivos passa pela File System Access API do navegador.

## Rodar localmente

Precisa de [Node.js](https://nodejs.org/) e de um navegador baseado em Chromium (Chrome, Edge...).

```bash
git clone https://github.com/PedroHSLeal/lumpy.git
cd lumpy
npm install       # o postinstall aplica os patches de patches/ (patch-package)
npm run dev
```

Abra o endereço que o Vite mostrar, normalmente <http://localhost:5173/lumpy/>. O caminho `/lumpy/` é a base do app, a mesma do GitHub Pages.

## Comandos

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento do app. |
| `npm run playground` | Servidor dos experimentos isolados de `playground/`. |
| `npm run new-playground foo` | Cria `playground/foo` e o link para ele no índice. |
| `npm run test:unit` | Testes unitários (Vitest, em modo watch). |
| `npm run test:e2e` | Specs de navegador em `e2e/` (Playwright, Chromium completo, 6 arquivos por vez). |
| `npm run type-check` | Checagem de tipos (`vue-tsc --build`; o Vue só sobrou no playground). |
| `npm run verify` | A definição de "pronto": testes unitários, nenhum erro de tipo novo e specs de navegador. |
| `npm run build` | Checagem de tipos + build de produção em `dist/`. |
| `npm run build-only` | Só o build, sem checar tipos (é o que o deploy usa). |
| `npm run preview` | Serve o build de `dist/`. |

Um teste só:

```bash
npx vitest run src/services/file-system/in-memory/index.spec.ts
npx vitest run -t "should return a custom directory structure"
```

As specs de navegador precisam do Chromium completo do Playwright (não o *headless shell*: só ele põe as caixas da sandbox num processo separado). Se ainda não estiver instalado: `npx playwright install chromium`.

## Como funciona por dentro

```mermaid
flowchart LR
  A[Pasta local] -- File System Access API --> B[Árvore de arquivos]
  B -- .md --> C[remark: markdown → ProseMirror]
  C --> D[Editor visual]
  D -- Salvar --> E[ProseMirror → markdown]
  E -- createWritable --> A
  B -- outros --> F[Monaco]
  G[Extensões embutidas + .lumpy/] -- host --> H[Interface]
  H --> D
```

- **Sem servidor**: a pasta é acessada pelos *handles* da File System Access API (`showDirectoryPicker`). Um segundo backend, em memória, imita esses handles para os testes.
- **Ida e volta do markdown**: `unified` + `remark` convertem o arquivo para o documento do ProseMirror ao abrir e de volta para markdown ao salvar (`src/services/markdown/remark/`).
- **Árvore**: depois de qualquer criação, renomeação ou exclusão, a árvore inteira é relida do disco.
- **Extensões**: a interface inteira é feita de extensões embutidas, que usam o mesmo `host` que as extensões do usuário (`src/app/`). As de `.lumpy/` são módulos ES carregados com URLs blob e um import map em tempo de execução, recarregam ao salvar, e podem rodar em sandbox (caixas de origem opaca). O guia do usuário está em [`docs/guia/06-extensoes.md`](guia/06-extensoes.md).

Os detalhes de arquitetura (backends do sistema de arquivos, estado, editores, sistema de extensões, aliases de caminho, testes de conformidade) estão no [`CLAUDE.md`](../CLAUDE.md). Outros documentos:

- [`docs/code-review.md`](code-review.md): auditoria de bugs conhecidos, com referências ao código.
- [`docs/adr/`](adr/): decisões de arquitetura.
- [`docs/untrusted-code/`](untrusted-code/): o raciocínio por trás do sistema de extensões.
- [`ideas/`](../ideas/): ideias e specs de funcionalidades futuras.

## Deploy

O workflow `.github/workflows/deploy-gh-pages.yml` publica no GitHub Pages a cada push no branch **`gh-pages`** (não no `main`), usando `npm run build-only`. Erros de tipo não bloqueiam o deploy.

## Regravar os GIFs do guia

Os GIFs de [`docs/guia/gifs/`](guia/gifs/) são gravados com Playwright pelos scripts de `scripts/guia-gifs/`. Precisa do `ffmpeg` no `PATH` e de um servidor de dev na porta 5199:

```bash
npm run dev -- --port 5199
node scripts/guia-gifs/scenes.mjs docs/guia/gifs                         # todos
node scripts/guia-gifs/scenes.mjs docs/guia/gifs 04-salvar 07-extensoes  # só alguns
```

O script substitui `showDirectoryPicker` por uma pasta de exemplo criada no armazenamento privado do navegador (OPFS), desenha um cursor visível e legendas, e converte o vídeo em GIF com o `ffmpeg`.