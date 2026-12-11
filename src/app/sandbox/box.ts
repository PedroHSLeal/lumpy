// A sandbox box, the app side (idea 003, ADR 0002; proven in the playground spike `sandbox`).
//
// A box is an iframe with sandbox="allow-scripts" and no allow-same-origin (an opaque origin) built from a
// srcdoc template: a CSP, a bootstrap that removes the WebRTC constructors before any extension code runs, base
// styles and the design tokens, and the box side (messaging, ESM loader, component kit, boxMain).
// It sits inside a *wrapper*: a same-origin about:blank frame whose own CSP says `frame-src 'none'`. A frame's
// navigation is checked against its parent's frame-src, so the wrapper stops the box from navigating itself to
// another site, without putting frame-src on the app page (normal-mode extensions may still embed frames).
import { loaderSource } from "../extensions/loader";
import { tokens, tokensChanged } from "../extensions/registry";
import { defineKit, type IconSet } from "../kit";
import { boxMain } from "./box-main";
import { createPeer, type Handlers, type Peer } from "./messaging";

const WEBRTC = [
  "RTCPeerConnection", "webkitRTCPeerConnection", "RTCDataChannel", "RTCSessionDescription", "RTCIceCandidate",
  "RTCRtpSender", "RTCRtpReceiver", "RTCRtpTransceiver", "RTCCertificate", "RTCDTMFSender", "RTCEncodedAudioFrame",
  "RTCEncodedVideoFrame", "RTCError", "RTCErrorEvent", "RTCIceTransport", "RTCDtlsTransport", "RTCSctpTransport",
  "RTCPeerConnectionIceEvent", "RTCTrackEvent", "RTCDataChannelEvent",
];

/** "api.anthropic.com" → "https://api.anthropic.com"; full origins stay as they are. */
export function hostSource(host: string) {
  const value = host.trim();
  if (!value || /[\s;'"]/.test(value)) throw new Error(`host inválido: ${host}`);
  return /^[a-z]+:\/\//i.test(value) ? new URL(value).origin : `https://${value.replace(/\/.*$/, "")}`;
}

export function boxCsp(hosts: string[]) {
  const granted = hosts.map(hostSource).join(" ");
  const list = granted || "'none'";
  return [
    "default-src 'none'",
    `script-src 'unsafe-inline' blob: ${granted}`.trim(),
    "style-src 'unsafe-inline' blob:",
    `connect-src ${list}`,
    `img-src blob: data: ${granted}`.trim(),
    `media-src blob: ${granted}`.trim(),
    `font-src blob: data: ${granted}`.trim(),
    "frame-src 'none'",
    "child-src 'none'",
    "worker-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "manifest-src 'none'",
  ].join("; ");
}

function bootstrap(names: string[]) {
  for (const name of names) {
    try { delete (window as any)[name]; } catch { }
    try { Object.defineProperty(window, name, { value: undefined, writable: false, configurable: false }); } catch { }
  }
}

// the app's look inside a box: the tokens come in as values, the fonts as bytes
const BOX_CSS = `
* { box-sizing: border-box; }
html, body { margin: 0; background: transparent; color: var(--ink); font: 15px var(--font-body); }
.label { font: 700 11px/1.2 var(--font-label); letter-spacing: .14em; text-transform: uppercase; color: var(--label); }
.value { font-family: var(--font-value); font-size: 14px; }
button, lmp-button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; min-height: 30px; padding: 4px 12px;
  border: 1px solid var(--ink); border-radius: 0; background: var(--field); color: var(--ink); font: 600 13px/1.2 var(--font-body); cursor: pointer; }
button:hover, lmp-button:hover { background: var(--stamp-wash); }
button.primary, lmp-button[variant=primary] { background: var(--ink); color: var(--field); }
button.danger, lmp-button[variant=danger] { border-color: var(--red); color: var(--red); }
button.quiet, lmp-button[variant=quiet] { border-color: transparent; background: transparent; }
input[type=text] { min-height: 30px; padding: 4px 8px; border: 1px solid var(--rule); background: var(--field); color: var(--ink); font: 400 14px var(--font-value); }
lmp-icon { display: inline-flex; line-height: 0; }
lmp-field { display: inline-flex; flex-direction: column; gap: 2px; }
.dialog-body { display: flex; flex-direction: column; gap: 14px; padding: 18px 16px; }
.dialog-actions { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 16px; border-top: 1px solid var(--rule); }
`;

let iconSets: IconSet[] = [];
export function setBoxIconSets(sets: IconSet[]) { iconSets = sets; }

export function srcdoc(hosts: string[]) {
  const script = (code: string) => `<script>${code.replace(/<\/script/gi, "<\\/script")}</script>`;
  const css = Object.entries(tokens.current()).map(([k, v]) => `${k}: ${v};`).join(" ");
  return `<!doctype html><html><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${boxCsp(hosts).replace(/"/g, "&quot;")}">
${script(`(${bootstrap.toString()})(${JSON.stringify(WEBRTC)});`)}
<style>:root { ${css} } ${BOX_CSS}</style>
</head><body>
${script(`${loaderSource}\n(${boxMain.toString()})(${createPeer.toString()}, createLoader, ${defineKit.toString()}, ${JSON.stringify(iconSets)});`)}
</body></html>`;
}

// ── fonts: fetched once by the app, handed to every box as bytes ──
const FONT_FILES = import.meta.glob("@/assets/fonts/*-latin.woff2", { query: "?url", import: "default", eager: true }) as Record<string, string>;
const FONT_FACES: Record<string, { family: string, weight?: string, style?: string }> = {
  "public-sans-latin": { family: "Public Sans", weight: "100 900" },
  "public-sans-italic-latin": { family: "Public Sans", weight: "100 900", style: "italic" },
  "barlow-condensed-500-latin": { family: "Barlow Condensed", weight: "500" },
  "barlow-condensed-700-latin": { family: "Barlow Condensed", weight: "700" },
  "courier-prime-400-latin": { family: "Courier Prime", weight: "400" },
  "courier-prime-700-latin": { family: "Courier Prime", weight: "700" },
  "jetbrains-mono-latin": { family: "JetBrains Mono", weight: "100 800" },
};
let fonts: Promise<{ family: string, weight?: string, style?: string, data: ArrayBuffer }[]> | null = null;
function appFonts() {
  fonts ??= Promise.all(Object.entries(FONT_FILES).map(async ([path, url]) => {
    const name = path.split("/").at(-1)!.replace(".woff2", "");
    const face = FONT_FACES[name];
    if (!face) return null;
    return { ...face, data: await (await fetch(url)).arrayBuffer() };
  })).then(list => list.filter(Boolean) as any).catch(() => []);
  return fonts;
}

export type Box = {
  peer: Peer,
  /** Resolves when the box side answered the handshake (fonts and tokens are in). */
  ready: Promise<void>,
  element: HTMLElement,
  destroy(): void,
};

export type BoxOptions = {
  hosts: string[],
  handlers: Handlers,
  /** Follow the content's size (views, blocks) instead of filling the container (file views, dialogs). */
  autoSize?: boolean,
  /** No fonts or visible area (the extension's main box, the permissions probe). */
  hidden?: boolean,
};

/** Create a box inside `container`. */
export function createBox(container: HTMLElement, options: BoxOptions): Box {
  const wrapper = document.createElement("iframe");
  wrapper.className = "box-wrapper";
  wrapper.setAttribute("title", "extensão em sandbox");
  wrapper.style.cssText = options.hidden ? "display:none" : options.autoSize
    ? "border:0; display:block; width:100%; height:0; background:transparent;"
    : "border:0; display:block; width:100%; height:100%; flex:1 1 auto; min-height:inherit; background:transparent;";
  container.append(wrapper);
  const doc = wrapper.contentDocument!;
  const meta = doc.createElement("meta");
  meta.httpEquiv = "Content-Security-Policy";
  meta.content = "frame-src 'none'";
  doc.head.append(meta);
  const style = doc.createElement("style");
  style.textContent = "html, body { margin: 0; height: 100%; background: transparent; overflow: hidden; }";
  doc.head.append(style);

  const frame = doc.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts");
  frame.setAttribute("title", "conteúdo da extensão");
  frame.style.cssText = "border:0; display:block; width:100%; height:100%; background:transparent;";
  frame.srcdoc = srcdoc(options.hosts);
  doc.body.append(frame);

  const channel = new MessageChannel();
  let markReady: () => void;
  const answered = new Promise<void>(resolve => { markReady = resolve; });
  const peer = createPeer(channel.port1, {
    ...options.handlers,
    ready: () => { markReady(); return true; },
    resize: ({ height }: { width: number, height: number }) => {
      if (options.autoSize) wrapper.style.height = `${height}px`;
      return true;
    },
  });
  frame.addEventListener("load", () => frame.contentWindow?.postMessage({ type: "lumpy-box-init" }, "*", [channel.port2]), { once: true });

  const offTokens = tokensChanged.on("change", (values) => { if (!peer.closed) void peer.request("tokens", values).catch(() => { }); });
  const ready = answered.then(async () => {
    if (!options.hidden) await peer.request("fonts", await appFonts());
    await peer.request("tokens", tokens.current());
  });

  return {
    peer,
    ready,
    element: wrapper,
    destroy() {
      offTokens();
      peer.close();
      wrapper.remove();
    },
  };
}
