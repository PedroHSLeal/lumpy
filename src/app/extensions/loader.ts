// The ESM loader (idea 003; proven in the playground spike `esm-loader`).
// Turns an extension's entry file plus its sibling `.lumpy` files into a real ES module, with no dependency and
// no build step. Every relative import specifier is rewritten to a bare name unique to the load
// ("@lumpy-ext/<loadId>/<path>"), each file becomes a blob URL, and an import map added at runtime maps the
// names to the blob URLs. Names instead of URLs inside the code is what makes circular imports possible.
// Absolute URLs are left alone; root-relative ones (/…) are made absolute against the page. A new load gets a
// new loadId, so the new code always wins; unloading revokes the load's blob URLs.
//
// The implementation is plain JS (`loader-core.js`, imported as text) so the very same text also runs inside a
// sandbox box, where the app's modules can't be imported.
import loaderSource from "./loader-core.js?raw";

export { loaderSource };

export type LoaderFiles = Map<string, string> | Record<string, string>;

export type LoadedModule = {
  module: any,
  /** The files that were part of this load (paths relative to the `.lumpy` root). */
  files: string[],
  unload(): void,
};

export type Loader = {
  loadExtension(files: LoaderFiles, entry: string): Promise<LoadedModule>,
  rewriteSpecifiers(code: string, map: (specifier: string) => string | null): string,
  resolve(from: string, specifier: string): string,
  LoaderError: new (message: string) => Error,
};

let loader: Promise<Loader> | null = null;

/** The page's loader, evaluated once from the same source text as a blob module. */
export function getLoader(): Promise<Loader> {
  loader ??= (async () => {
    const url = URL.createObjectURL(new Blob([`${loaderSource}\nexport { createLoader };`], { type: "text/javascript" }));
    try { return (await import(/* @vite-ignore */ url)).createLoader(); }
    finally { URL.revokeObjectURL(url); }
  })();
  return loader;
}
