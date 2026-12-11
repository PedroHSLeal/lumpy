> **Situação (ideia 003, dezembro de 2026):** o modelo de extensões descrito nestas notas foi substituído. Hoje a interface inteira é feita de extensões embutidas, as extensões do usuário são módulos ES com um `host` (views, comandos, menus, estilos, tokens, file views, blocos, editor, serviços), recarregam ao salvar, e podem rodar numa **sandbox opcional** com permissões. As decisões estão em [`docs/adr/0001`](../adr/0001-plain-dom-interface-built-from-extensions.md) e [`docs/adr/0002`](../adr/0002-opt-in-sandbox-for-user-extensions.md); o guia do usuário em [`docs/guia/06-extensoes.md`](../guia/06-extensoes.md); a spec e o registro da construção em [`ideas/003-plain-dom-interface.md`](../../ideas/003-plain-dom-interface.md). As notas abaixo ficam como histórico do raciocínio.

# UNSTRUSTED CODE EXTENSIONS

## linha de pensamento
Quando se fala sobre extensoes, penso na ideia de aumentar a capacidade do sujeito para que ele cumpra uma missao.
No caso das extensoes, sei que pode ocorrer riscos de que, algum usuario escreva alguma extensao que nao seja segura, a ponto de afetar a performance do app e a seguranca das informacoes que residem no workspace do usuario. Mas seguindo a premissa que, caso o usuario queira extender o app pra alcançar o objetivo, as extensões vão dar total liberdade pra ele cumprir o seu objetivo.


## ideias basicas de uma extensao
- ~~um arquivo .md que tem uma tag html~~ implementado!
  ```md
  # estudo sobre notas musicas com interacao usando strudel.cc

  <strudel>
    // escala de dó
    // note("c d e f g a b c4")
    
    // escala de dó menor
    // note("c d eb f g ab bb c4")
    
    // escala cromatica
    note("c c# d d# e f f# g g# a a# b c4")
    .sound("piano")
    .cpm(10)
  </strudel>
  ```
- ~~um arquivo .md que tem uma interpolacao de strings que tem no angular e vue~~ implementado!
  ```md
  # resolucao financeira

  - Janeiro tivemos uma alta de {{ pegar_valor_da_planilha('Janeiro') }}% em relacao ao mes anterior
  ```


## pontos pra estudos
- se, dentro de uma estrutura de extensoes, o usuario fizer um import, nao vai funcionar esse import, pq a execucao precisa ser com o scriptType == `module` (ex: `{ type: module }`)
```js
import mod from './asdf.js'
```