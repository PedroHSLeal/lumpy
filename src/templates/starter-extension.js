// Sua primeira extensão do Lumpy. Uma extensão é um módulo ES: o export default recebe o `host`.
// Salve este arquivo (Ctrl+S) e ela recarrega na hora, sem recarregar a página.
// O editor completa o host inteiro: digite `host.` e veja o que dá para fazer.

export const meta = {
  name: "Contador de palavras",
  description: "Mostra quantas palavras a nota aberta tem, na barra de status.",
};

// Em sandbox, a extensão só vê o que declara aqui (e você aprova). Ler a nota aberta pede note: "read".
// No modo normal isto não muda nada.
export const permissions = { note: "read" };

export default async function (host) {
  host.views.add("status", {
    id: "contador-de-palavras",
    mount(container) {
      const contar = async () => {
        const texto = await host.editor.getMarkdown();
        const palavras = texto ? texto.split(/\s+/).filter(Boolean).length : 0;
        container.textContent = texto == null ? "" : `${palavras} ${palavras == 1 ? "palavra" : "palavras"}`;
      };
      contar();
      const intervalo = setInterval(contar, 1000);
      return () => clearInterval(intervalo);
    },
  });
}
