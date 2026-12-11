// Extension sources the idea-002 specs seed into `.lumpy/`.
// This is the one module tied to the extension format: idea 003 rewrites it into the new format,
// and every spec file that imports it stays unchanged. Keep the names and behaviour described here.

/**
 * An HTML block `<lumpy-contador>` whose markdown content is a number.
 * The extension renders it as a button named "Contador: N"; each click adds one.
 * On save, the block is written back as `<lumpy-contador>\nN\n</lumpy-contador>`.
 */
export const COUNTER_EXTENSION = {
  path: ".lumpy/contador.js",
  source: `registerHtmlBlock({
  htmlTag: "lumpy-contador",
  init: (element, content) => {
    const button = document.createElement("button");
    button.type = "button";
    const show = (n) => { button.dataset.n = String(n); button.textContent = "Contador: " + n; };
    show(Number(String(content).trim()) || 0);
    button.addEventListener("click", () => show(Number(button.dataset.n) + 1));
    element.appendChild(button);
  },
  toMarkdown: (container, element) => element.querySelector("button").dataset.n,
  toHtml: () => { },
});
`,
};

/** Markdown for a note holding one counter block that starts at `n`. */
export const counterBlock = (n) => `<lumpy-contador>\n${n}\n</lumpy-contador>`;
