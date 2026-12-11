// The ESM loader as plain JS: a single self-contained function declaration, never transformed by Vite
// (imported with ?raw), so the same text runs in the page (through a blob module) and inside a sandbox box
// (inline). Vite would otherwise rewrite the dynamic import() below to call a helper that only exists in the
// page. See loader.ts for the types and the design notes (proven in the idea-003 loader spike).
function createLoader() {
  class LoaderError extends Error {
  }
  const PREFIX = "@lumpy-ext";
  let loadCounter = 0;
  const MIME = {
    js: "text/javascript",
    mjs: "text/javascript",
    json: "application/json",
    css: "text/css"
  };
  async function loadExtension(files, entry) {
    const sources = files instanceof Map ? files : new Map(Object.entries(files));
    const loadId = `${Date.now().toString(36)}-${++loadCounter}`;
    const nameOf = (path) => `${PREFIX}/${loadId}/${path}`;
    const rewritten = /* @__PURE__ */ new Map();
    const queue = [normalize(entry)];
    while (queue.length) {
      const path = queue.pop();
      if (rewritten.has(path)) continue;
      const source = sources.get(path);
      if (source == void 0) throw new LoaderError(`arquivo n\xE3o encontrado: ${path}`);
      if (!isScript(path)) {
        rewritten.set(path, source);
        continue;
      }
      rewritten.set(path, rewriteSpecifiers(source, (specifier) => {
        if (specifier.startsWith("/") && !specifier.startsWith("//")) return new URL(specifier, location.href).href;
        if (!isRelative(specifier)) return null;
        const target = resolve(path, specifier);
        if (!sources.has(target)) throw new LoaderError(`${path}: import "${specifier}" n\xE3o encontrado (${target})`);
        queue.push(target);
        return nameOf(target);
      }));
    }
    const urls = [];
    const imports = {};
    for (const [path, code] of rewritten) {
      const url = URL.createObjectURL(new Blob([code], { type: MIME[extensionOf(path)] ?? "text/plain" }));
      urls.push(url);
      imports[nameOf(path)] = url;
    }
    addImportMap(imports);
    const unload = () => urls.splice(0).forEach((url) => URL.revokeObjectURL(url));
    try {
      const module = await import(
        /* @vite-ignore */
        nameOf(normalize(entry))
      );
      return { module, files: [...rewritten.keys()], unload };
    } catch (error) {
      unload();
      throw error;
    }
  }
  function addImportMap(imports) {
    const script = document.createElement("script");
    script.type = "importmap";
    script.textContent = JSON.stringify({ imports });
    document.head.append(script);
  }
  const isRelative = (specifier) => specifier.startsWith("./") || specifier.startsWith("../");
  const extensionOf = (path) => path.split(".").at(-1).toLowerCase();
  const isScript = (path) => ["js", "mjs"].includes(extensionOf(path));
  function normalize(path) {
    const out = [];
    for (const segment of path.split("/")) {
      if (segment == "" || segment == ".") continue;
      if (segment == "..") {
        if (!out.length) throw new LoaderError(`caminho sai de .lumpy/: ${path}`);
        out.pop();
      } else out.push(segment);
    }
    return out.join("/");
  }
  function resolve(from, specifier) {
    return normalize([...from.split("/").slice(0, -1), specifier].join("/"));
  }
  function rewriteSpecifiers(code, map) {
    let out = "";
    let i = 0;
    let prev = "";
    let prevPrev = "";
    const templates = [];
    const push = (token) => {
      prevPrev = prev;
      prev = token;
    };
    while (i < code.length) {
      const c = code[i];
      if (/\s/.test(c)) {
        out += c;
        i++;
        continue;
      }
      if (c == "/" && code[i + 1] == "/") {
        const end = code.indexOf("\n", i);
        const stop = end == -1 ? code.length : end;
        out += code.slice(i, stop);
        i = stop;
        continue;
      }
      if (c == "/" && code[i + 1] == "*") {
        const end = code.indexOf("*/", i + 2);
        const stop = end == -1 ? code.length : end + 2;
        out += code.slice(i, stop);
        i = stop;
        continue;
      }
      if (c == "'" || c == '"') {
        let j = i + 1;
        while (j < code.length && code[j] != c) j += code[j] == "\\" ? 2 : 1;
        const literal = code.slice(i, j + 1);
        const value = code.slice(i + 1, j);
        const isSpecifier = prev == "from" || prev == "import" && prevPrev != "." || prev == "(" && prevPrev == "import";
        const mapped = isSpecifier ? map(value) : null;
        out += mapped == null ? literal : JSON.stringify(mapped);
        i = j + 1;
        push("string");
        continue;
      }
      if (c == "`" || c == "}" && templates.length && templates.at(-1) == 0) {
        if (c == "}") templates.pop();
        let j = i + 1;
        while (j < code.length && code[j] != "`" && !(code[j] == "$" && code[j + 1] == "{")) j += code[j] == "\\" ? 2 : 1;
        if (code[j] == "$") {
          templates.push(0);
          out += code.slice(i, j + 2);
          i = j + 2;
          push("${");
          continue;
        }
        out += code.slice(i, j + 1);
        i = j + 1;
        push("string");
        continue;
      }
      if (c == "{" && templates.length) templates[templates.length - 1]++;
      if (c == "}" && templates.length) templates[templates.length - 1]--;
      if (c == "/" && regexAllowedAfter(prev)) {
        let j = i + 1, inClass = false;
        while (j < code.length) {
          if (code[j] == "\\") {
            j += 2;
            continue;
          }
          if (code[j] == "[") inClass = true;
          else if (code[j] == "]") inClass = false;
          else if (code[j] == "/" && !inClass) break;
          else if (code[j] == "\n") break;
          j++;
        }
        j++;
        while (j < code.length && /[a-z]/i.test(code[j])) j++;
        out += code.slice(i, j);
        i = j;
        push("regex");
        continue;
      }
      if (/[A-Za-z_$]/.test(c)) {
        let j = i + 1;
        while (j < code.length && /[\w$]/.test(code[j])) j++;
        const word = code.slice(i, j);
        out += word;
        i = j;
        push(word);
        continue;
      }
      if (/[0-9]/.test(c)) {
        let j = i + 1;
        while (j < code.length && /[\w.]/.test(code[j])) j++;
        out += code.slice(i, j);
        i = j;
        push("number");
        continue;
      }
      out += c;
      i++;
      push(c);
    }
    return out;
  }
  const REGEX_AFTER_WORDS = /* @__PURE__ */ new Set(["return", "typeof", "instanceof", "in", "of", "new", "delete", "void", "throw", "case", "do", "else", "yield", "await"]);
  function regexAllowedAfter(prev) {
    if (prev == "") return true;
    if (prev == "string" || prev == "number" || prev == "regex") return false;
    if (prev == ")" || prev == "]" || prev == "}") return false;
    if (/^[A-Za-z_$][\w$]*$/.test(prev)) return REGEX_AFTER_WORDS.has(prev);
    return true;
  }
  return { loadExtension, rewriteSpecifiers, resolve, LoaderError };
}
