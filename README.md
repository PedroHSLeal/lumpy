<p align="center">
  <img src="src/assets/Phantom.svg" alt="Lumpy, o fantasma" width="96">
</p>

<h1 align="center">Lumpy</h1>

<p align="center">Notas em markdown numa pasta sua, editadas direto no navegador.</p>

<p align="center">
  <a href="https://pedrohsleal.github.io/lumpy/">Abrir o app</a> ·
  <a href="docs/guia/README.md">Guia completo</a> ·
  <a href="docs/desenvolvimento.md">Rodar localmente</a> ·
  <a href="docs/historia.md">História e roadmap</a>
</p>

---

O **Lumpy** é um editor de markdown inspirado no Obsidian que roda inteiro no navegador. Você escolhe uma pasta do seu computador e ela vira o seu **workspace**: o app lê e grava os arquivos dessa pasta diretamente, sem servidor, sem conta e sem upload. Cada workspace pode ter as suas próprias **extensões** em JavaScript.

> **Navegador:** use Chrome, Edge ou outro baseado em Chromium. O app depende da [File System Access API](https://developer.mozilla.org/docs/Web/API/File_System_API), que Firefox e Safari não oferecem para pastas locais.

## Tour pelo app

Cada passo abaixo tem um GIF curto e um link para a parte do guia com os detalhes.

### 1. Abra uma pasta

Na tela inicial, clique em **Workspace** e escolha a pasta das suas notas. A árvore de arquivos aparece na lateral. As pastas `.git` e `.obsidian` são ignoradas, então dá para abrir um vault do Obsidian.

![Abrindo um workspace](docs/guia/gifs/01-abrir-workspace.gif)

[Detalhes →](docs/guia/01-abrir-workspace.md)

### 2. Navegue entre arquivos

Cada arquivo aberto vira uma aba na seção **Abertos**. Notas `.md` abrem no editor visual; os outros arquivos abrem no Monaco, o editor do VS Code.

![Navegando entre arquivos](docs/guia/gifs/02-navegar-arquivos.gif)

[Detalhes →](docs/guia/02-navegar.md)

### 3. Escreva em markdown

Os atalhos de markdown viram formatação enquanto você digita: `## ` vira título, `1. ` vira lista, `> ` vira citação. A barra do topo tem títulos H1 a H6 e listas.

![Escrevendo com atalhos de markdown](docs/guia/gifs/03-escrever-markdown.gif)

[Detalhes →](docs/guia/03-escrever.md)

### 4. Salve com um carimbo

Uma nota alterada mostra **não salvo**. Clique em **carimbar** (ou em *Arquivo → Salvar Arquivo*) e o `.md` original na sua pasta é atualizado.

![Salvando uma nota](docs/guia/gifs/04-salvar.gif)

[Detalhes →](docs/guia/04-salvar.md)

### 5. Organize arquivos e pastas

Crie pastas e arquivos pelo menu **Projeto**. Clique com o botão direito num item da árvore para renomear ou excluir.

![Criando uma pasta e um arquivo](docs/guia/gifs/05-criar-arquivo-e-pasta.gif)

![Menu de contexto: renomear e excluir](docs/guia/gifs/06-menu-de-contexto.gif)

[Detalhes →](docs/guia/05-arquivos-e-pastas.md)

### 6. Estenda com as suas extensões

O próprio Lumpy é feito de extensões, e as suas (módulos JavaScript na pasta `.lumpy/` do workspace) podem acrescentar, trocar ou esconder qualquer parte da interface: views, comandos, menus, estilos, tipos de arquivo, blocos HTML dentro das notas e o próprio editor. Elas são editadas no app, em **Projeto → Extensões**, e salvar recarrega a extensão na hora, sem recarregar a página.

![Extensões: bloco personalizado e editor de extensões](docs/guia/gifs/07-extensoes.gif)

[Detalhes →](docs/guia/06-extensoes.md)

> ⚠️ No modo normal, uma extensão tem acesso total à página e à pasta aberta. Qualquer extensão pode rodar **em sandbox**, isolada, só com as permissões que você aprovar; e uma extensão que chega sem você ter decidido fica desligada até você escolher.

## Rodar localmente

Precisa de [Node.js](https://nodejs.org/) e de um navegador baseado em Chromium.

```bash
git clone https://github.com/PedroHSLeal/lumpy.git
cd lumpy
npm install
npm run dev
```

Abra o endereço que o Vite mostrar (normalmente <http://localhost:5173/lumpy/>).

Testes, build, playground, deploy e como o código é organizado estão em [docs/desenvolvimento.md](docs/desenvolvimento.md).

## Mais

- [Guia completo](docs/guia/README.md): todas as partes do tour, o que o editor entende de markdown e as limitações conhecidas.
- [Desenvolvimento](docs/desenvolvimento.md): comandos, arquitetura, testes e como regravar os GIFs.
- [História e roadmap](docs/historia.md): de onde o projeto veio e as listas de versões.