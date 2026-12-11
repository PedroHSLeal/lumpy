---
status: accepted
date: 2026-12-04
---

# User extensions can opt into a sandbox: hardened iframes, permissions and an async host core

ADR 0001 kept extensions unsandboxed. That still holds by default, but a user can now put any of their own extensions in a **sandbox**, per extension or as the workspace default. A sandboxed extension can't reach the workspace, the user's secrets, the interface or the network except through **permissions** the user approved, and it is killed when it stops responding. It runs in hardened sandboxed iframes ("boxes") with an opaque origin, talks to the app through an in-house messaging layer, and draws only inside its boxes. Built-in extensions always run in the page. An extension the user has never decided on stays off until the user picks normal mode, the sandbox, or off, because an extension that arrives with a shared vault or a `git pull` is the realistic threat, and an opt-in that only applies after it has already run once protects nothing.

## Considered options

- **No sandbox (ADR 0001, Obsidian's model).** Kept as the default, rejected as the only mode: the user wants to run extensions they don't fully trust.
- **Sandbox every user extension.** Rejected. Editor registrations (ProseMirror nodes, plugins, keymaps) run synchronously inside the editor and can't cross an isolation boundary, and the author's own extensions (the agent harness, the infinite canvas) gain nothing from it.
- **SES (`lockdown()` + `Compartment`) in the page.** Rejected. It can't stop an infinite loop or runaway memory, `lockdown()` freezes the built-ins under Monaco, ProseMirror and Vite for the whole page, and it rejects any source text containing `import(` or `<!--`, even inside strings.
- **QuickJS compiled to wasm.** Rejected. It is the only option with no network at all and synchronous host calls, but boxes still need iframes for views, audio and canvas, so the network gap moves rather than closes, for about 500 KB of wasm, a second runtime and a pre-1.0 project that hasn't been audited.
- **A Web Worker.** Rejected. It is same-origin, so it shares the app's storage, and it has no DOM or Web Audio.
- **ShadowRealm, near-membrane.** Rejected. ShadowRealm ships in no browser (TC39 stage 2.7), and near-membrane's repository was archived in September 2026 and its README disclaims security guarantees.
- **Comlink or Penpal for messaging.** Rejected in favour of about 200 lines on `MessageChannel`. Revoking an extension's callbacks on unload, rejecting pending calls when a box is killed, and timeouts are the hard part, and both libraries would need them wrapped around anyway. Penpal also can't pass functions as arguments.

## Consequences

- The host has an async **core** that behaves the same in both modes: views, file views, dialogs and blocks mount through `mount(container, ctx)`, which in a sandbox runs inside a box. Free CSS on the app (`styles.add`) and editor registrations (`editor.add`) exist only in normal mode. A sandboxed extension that calls them turns off and says which call needs normal mode; it never quietly keeps full privileges.
- A box has its own origin, so it runs its own copy of the extension's module. Views reach their extension's main code through `ctx.channel` in both modes. Normal mode still shares memory, so code that relies on it works only unsandboxed.
- Blob URLs only load in the origin that created them, so the ESM loader runs inside each box from source text the app sends.
- Theming from a sandbox is limited to **design tokens**, with values checked by type and `url()` refused.
- HTML blocks push their markdown with `ctx.setMarkdown` in both modes, so a killed block loses only what it never pushed.
- Sandboxed extensions never see `.lumpy/`, except their own private data folder, and never get the workspace handle: workspace calls take paths.
- Residual risk is written down, not hidden. A CSP doesn't cover every channel: WebRTC constructors are removed before extension code runs and nested frames are blocked, and browser specs try each known leak, but an unknown channel could remain. Process isolation for sandboxed iframes is partial on Android, so a hung box can freeze the tab there.
- ~~Stopping a box from navigating itself to another site needs `frame-src` on the app page~~ **Resolved by the sandbox spike (2026-12-11):** each box sits inside a same-origin `about:blank` *wrapper* frame whose own meta CSP says `frame-src 'none'`. A frame's navigation is checked against its parent's CSP, so the box can't navigate itself away, and the app page needs no `frame-src` (normal-mode extensions can still embed frames). A blocked self-navigation turns the box into an error page, which only harms the extension itself.
- **Found while building (2026-12-11):** in Chromium every sandboxed box of the page shares **one** renderer process, separate from the app's (the Playwright *headless shell* doesn't isolate them at all; the browser specs use full Chromium). A box that loops freezes all boxes, never the app, and removing only that box doesn't free the process. So the liveness kill tears down every box and restarts the sandboxed extensions one at a time on probation; the one that stops answering again is marked "não respondeu". "The rest keeps running" holds for the app and normal-mode extensions; other sandboxed extensions restart from their last pushed state.