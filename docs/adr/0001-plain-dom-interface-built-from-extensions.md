---
status: accepted
date: 2026-12-02
---

# The interface is plain DOM, built from its own extension API, rewritten in one go

Lumpy's point is that users bend it with their own extensions (PRODUCT.md: "a hackable notebook"). Under Vue, though, extensions could only add HTML blocks: Vue owns the DOM it renders, and a component takes outside content only where it declared a slot. We are replacing Vue with plain DOM: a single `el()` helper, light-DOM rendering, and a few `lmp-*` custom elements that form a component kit the app shares with extensions. Every part of the interface (the file tree, the open notes, the topbar items, the file views) is a built-in extension, registered through the same kind of host that user extensions get. Whatever the app does, an extension can also do, override or remove. Every registration is undone when its extension unloads, which is what makes hot reload work.

## Considered options

- **Keep Vue and add extension points.** Rejected. Each extension point would be a slot or provide/inject seam designed one at a time, extensions would stay second-class to components, and interface built by extensions couldn't use the app's own parts.
- **Lit.** Rejected in favour of no framework. The app hands its building blocks to extensions, and `el()` plus mount functions work with any library, or none, with no build step. The cost is no templating and no reactivity: views redraw in full and keep their own view state, such as the file tree's open folders.
- **Shadow DOM.** Rejected. Extension CSS must reach inside every part. Cascade layers (`app` before `extensions`) decide which styles win instead.
- **Gradual migration, with Vue hosting the new parts.** Rejected in favour of one rewrite. Characterization e2e specs, written against the Vue app beforehand, are the definition of done.

## Consequences

- Extensions mount interface through `mount(container, ctx) => dispose`, not through custom elements of their own. `customElements.define` can't be undone, so an extension that defines its own elements needs a page reload to change them.
- Editing built-in DOM directly works but is unsupported: the part's next redraw may undo it.
- When editor registrations change, the editor state is rebuilt from the note's markdown, and undo history is lost.
- There is no backward compatibility. The function-body extension format, `getModule` and the global `lumpyHost` are removed, and the agent harness and the infinite canvas are ported to ES-module extensions.
- Extensions stay unsandboxed, with full page privileges. Superseded by ADR 0002: user extensions can opt into a sandbox.