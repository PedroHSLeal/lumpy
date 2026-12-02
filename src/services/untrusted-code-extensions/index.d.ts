type RegisterHtmlBlockEntry = {
  htmlTag: string,
  init: (element: HTMLElement, content?: string) => void,
  toMarkdown: (...args: any) => any,
  toHtml: (...args: any) => any,
}

declare function registerHtmlBlock(entry: RegisterHtmlBlockEntry);

// a pasta aberta e a nota ativa (null sem pasta aberta / sem nota .md ativa); caminhos relativos à pasta
declare var stackedittoHost: {
  readonly workspace: FileSystemDirectoryHandle | null,
  editor: {
    getNotePath(): string | null,
    getMarkdown(): Promise<string>,
    setMarkdown(text: string): Promise<void>,
    saveNote(): Promise<boolean>,
  },
};