---
name: Stackeditto
description: A browser-only markdown workbench with a pastel, monospace face and a friendly ghost for a mascot.
colors:
  thistle: "#cdb4db"
  carnation-pink: "#ffafcc"
  fairy-tale: "#ffc8dd"
  light-sky-blue: "#a2d2ff"
  uranian-blue: "#bde0fe"
  danger-wash: "#ffdeea"
  danger-ink: "#ab003f"
  ink: "#000000"
  paper: "#ffffff"
  button-face: "#f0f0f0"
  muted-ink: "#555555"
  hairline: "#d3d3d3"
  code-wash: "#f2f2f2"
  pre-wash: "#f6f6f6"
  scrim: "rgba(0, 0, 0, 0.3)"
  legacy-lightgreen: "#90ee90"
  legacy-lightpink: "#ffb6c1"
  legacy-lightslategray: "#778899"
  legacy-lightcoral: "#f08080"
  legacy-lightskyblue: "#87cefa"
  legacy-red: "#ff0000"
typography:
  display:
    fontFamily: "JetBrains Mono, Roboto, monospace"
    fontSize: "48px"
    fontWeight: 700
  headline:
    fontFamily: "JetBrains Mono, Roboto, monospace"
    fontSize: "24px"
    fontWeight: 700
  title:
    fontFamily: "JetBrains Mono, Roboto, monospace"
    fontSize: "18.72px"
    fontWeight: 500
  body:
    fontFamily: "JetBrains Mono, Roboto, monospace"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: "normal"
  document-body:
    fontFamily: "JetBrains Mono, Roboto, monospace"
    fontSize: "16px"
    fontWeight: 400
    lineHeight: 1.55
  document-h1:
    fontFamily: "JetBrains Mono, Roboto, monospace"
    fontSize: "30px"
    fontWeight: 700
  document-h2:
    fontFamily: "JetBrains Mono, Roboto, monospace"
    fontSize: "21px"
    fontWeight: 700
  label:
    fontFamily: "JetBrains Mono, Roboto, monospace"
    fontSize: "13.3333px"
    fontWeight: 400
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "10px"
  thumb: "12px"
spacing:
  xxs: "2px"
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "10px"
  xl: "12px"
  2xl: "20px"
  3xl: "28px"
components:
  button-default:
    backgroundColor: "{colors.button-face}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
    height: "20px"
  button-primary:
    backgroundColor: "{colors.thistle}"
    textColor: "{colors.ink}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  button-primary-hover:
    backgroundColor: "{colors.carnation-pink}"
  button-secondary:
    backgroundColor: "{colors.light-sky-blue}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  button-secondary-hover:
    backgroundColor: "{colors.uranian-blue}"
  button-destructive:
    backgroundColor: "{colors.danger-wash}"
    textColor: "{colors.danger-ink}"
    rounded: "{rounded.sm}"
    padding: "2px 6px"
  button-toolbar:
    backgroundColor: "{colors.button-face}"
    rounded: "{rounded.sm}"
    padding: "0"
    size: "32px"
  button-toolbar-active:
    backgroundColor: "{colors.uranian-blue}"
  topbar:
    backgroundColor: "{colors.thistle}"
    height: "32px"
    padding: "0 8px"
  dropdown-menu:
    backgroundColor: "{colors.thistle}"
    rounded: "{rounded.sm}"
    padding: "8px"
    width: "180px"
  dialog:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.xl}"
    padding: "12px"
    width: "900px"
  sidebar:
    backgroundColor: "{colors.uranian-blue}"
    width: "350px"
    padding: "0 4px 4px"
  tree-panel:
    backgroundColor: "{colors.light-sky-blue}"
    rounded: "{rounded.sm}"
    padding: "4px 0 4px 4px"
  tree-row:
    rounded: "{rounded.sm}"
    padding: "0 4px 0 2px"
  tree-row-hover:
    backgroundColor: "{colors.fairy-tale}"
  opened-file-tab:
    rounded: "{rounded.sm}"
    padding: "0 4px 0 6px"
    height: "21px"
  opened-file-tab-active:
    backgroundColor: "{colors.uranian-blue}"
---

# Design System: Stackeditto

## Overview

**Creative North Star: "The Friendly Ghost"**

Stackeditto is a markdown workbench that refuses to feel corporate. A small black-outlined ghost (Lumpy, `src/assets/Phantom.svg`) greets you on the Welcome screen, a joke rises into view every few seconds, and the whole interface is set in one monospace face, JetBrains Mono, so the chrome reads like the notes it holds. The palette is five pastel candies from one coherent set: Thistle, Carnation Pink, Fairy Tale, Light Sky Blue and Uranian Blue (`docs/pallete.md`). Thistle is the voice of the chrome, and the two blues build the sidebar in tonal layers.

The ghost's attitude sets the rules. It is soft but not vague: controls are small, tightly spaced and gently rounded (4px), and their state changes are quick color shifts, never shadows. Playfulness is allowed in small moments: the joke's "elevator" ride, the dropdown sliding up into place, the disclosure arrow turning. Every one of those moments must respect `prefers-reduced-motion`. Density is high, as in a tool: 20px buttons, 21px rows, a 32px top bar. The editor gets every remaining pixel.

The app is flat by rule. Depth is told by stacking pastel planes (Uranian Blue sidebar → Light Sky Blue panel → Uranian Blue active row) and by the single 30% black overlay behind dialogs. Nothing casts a shadow.

**Key Characteristics:**
- One monospace family for everything: chrome, editor, dialogs and the tour.
- Five pastel colors with fixed jobs. Black ink carries text, outlines and every "this is active" mark.
- Flat. Pastel planes stack up, and the only darkening is the dialog overlay.
- Compact controls: 4px corners, 2–8px gaps, browser-default sizing where it already works.
- Small playful motion, always with a reduced-motion fallback.
- Portuguese UI copy; code identifiers stay English.

## Colors

A soft candy palette from a single source set, plus black ink and white paper. Color always means a role, never decoration.

### Primary
- **Thistle** (`--primary`): the chrome color. The top bar, the dropdown menu surface, the primary button and the blockquote rule in documents. If a surface is "the app talking", it is Thistle.
- **Carnation Pink**: the hover of the primary button. It is the only warm hover in the system, and it pairs with Thistle in a 0.3s cross-fade.

### Secondary
- **Light Sky Blue** (`--secondary`): content panels that sit on the sidebar (the workspace tree, the open files list), the secondary button, table header cells and blockquote backgrounds in documents.
- **Uranian Blue** (`--terciary`): the sidebar plane itself, the "on" state of toggles (workspace button, active formatting button), the active open-file tab, the secondary button hover, and the rule under document `h2`s.

### Tertiary
- **Fairy Tale**: the palette's fifth color, currently unused by the code. It is reserved as the single **row hover** color for the tree and the open files list, replacing the two legacy hovers (see Legacy below).
- **Danger Wash / Danger Ink**: Carnation Pink's tonal ramp at its light (800) and dark (200) ends. They are the destructive pair: the wash fills a destructive button and the ink is its text and icon. The agent harness already uses this pair; the core app should adopt it.

### Neutral
- **Ink** (black): all text, focus outlines (2px), the 3px "active tab" bar, the inset ring on active toolbar buttons, toolbar group dividers, editor blockquote and table rules, and the scrollbar thumb.
- **Paper** (white): dialog surfaces and the page/editor background.
- **Button Face**: the browser's default button gray, deliberately kept as the neutral button and the toolbar button resting state.
- **Muted Ink**: secondary text inside rows: the open-files count and the folder hint after a duplicated file name.
- **Hairline** (`lightgray`): image borders and table cell borders in documents, and the `--*--` ornaments around the editor.
- **Code Wash / Pre Wash**: inline code and code-block backgrounds in documents.
- **Scrim**: the only darkening layer, behind every dialog.

### Legacy (documented, to be replaced)
These CSS named colors are rendered today but are not part of the palette. Each has a target; don't use them on new surfaces.

| Legacy | Where it is today | Becomes |
| --- | --- | --- |
| `lightgreen` | file row hover, open-file tab hover, "Salvar" button in dialogs | Fairy Tale for row hovers; the primary button (Thistle) for "Salvar" |
| `lightpink` | folder row hover | Fairy Tale |
| `lightslategray` | "Cancelar" button in dialogs | the default button (Button Face) |
| `lightcoral` | "Excluir" button in the delete dialog | the destructive button (Danger Wash / Danger Ink) |
| `red` | 72px delete icon in the delete dialog | Danger Ink |
| `lightskyblue` | border of the tree inside the "new file/folder" dialog | Light Sky Blue |
| `lightgray` as a surface | the file/folder context menu background | Thistle, like the dropdown menu |

### Named Rules
**The Five Candies Rule.** A new color must come from the five palette colors or their tonal ramps in `docs/pallete.md`. CSS named colors and one-off hexes are legacy by definition.

**The Ink Carries State Rule.** "Active" is never shown by a pastel alone: on white or gray, Uranian Blue is only about 1.2:1. Every active or focused state also adds an ink mark: a 600 weight, the 3px black bar, an inset 1px black ring, or a 2px black outline.

## Typography

**Display Font:** JetBrains Mono (with Roboto, then monospace)
**Body Font:** JetBrains Mono (with Roboto, then monospace)

**Character:** One monospace family across the whole app, loaded from Google Fonts with the full weight range (100–800, upright and italic). It makes the chrome feel like part of the document. The universal `*` selector sets it, so form controls, the tour popover and Monaco's surroundings all inherit it.

### Hierarchy
- **Display** (700, 48px): only the "Lumpy" title on the Welcome screen.
- **Headline** (700, 24px, the browser's `h2`): dialog titles such as "Novo Arquivo:" and "Excluir Pasta:", with margin 0.
- **Title** (500, ~18.7px, the browser's `h3`): section labels on the Welcome screen ("Funções básicas"). Dialog header bars use body size at 600 ("Primeiros Passos").
- **Body** (400, 16px, normal line height): everything else in the chrome, including sidebar headers ("Abertos", "Workspace") and tree rows.
- **Document body** (400, 16px, line height 1.55): long-form reading in the First Steps document. Document `h1` is 30px and `h2` is 21px with a 1px Uranian Blue rule under it.
- **Label** (400, ~13.3px, the browser's button size): button text, the open-files count and folder hints.

### Named Rules
**The One Voice Rule.** Never add a second typeface to the app. Hierarchy comes from size and weight (400/500/600/700) within JetBrains Mono.

**The Native Size Rule.** Buttons, `h2` and `h3` keep the browser's default sizes; the scale is built on top of them rather than overriding them. Text that should line up with button text uses the same ~13.3px.

## Layout

A fixed three-zone tool layout, full viewport, with no page scroll (`body` and `#stackedit` are `100vh`, overflow hidden).

- **Top bar**: 32px tall across the full width. Left to right: the workspace toggle, then the "Projeto" and "Arquivo" menus, with 10px gaps and 8px side padding.
- **Sidebar**: 350px wide, Uranian Blue, padding `0 4px 4px`. Its two sections are separated by a 20px gap: "Abertos" (open files, at most 30% of the height) and "Workspace" (the tree, filling the rest). The toggle in the top bar hides it.
- **Editor**: takes the remaining width (`calc(100% - 350px)`, or 100% with the sidebar hidden) and scrolls on its own with the fancy scrollbar. The markdown editor is wrapped in 6px/12px padding, with the formatting toolbar on top.
- **Dialogs**: centered over the overlay. The generic dialog is 900px wide; the First Steps document is `min(900px, 94vw)` × 90% height; the extension editor is 90% × 90% with a 20% / 1fr grid (tree | Monaco) under a 32px top bar.
- **Spacing rhythm**: a tight 2/4/6/8 scale for controls (4px gaps inside rows and menus, 6px between dialog buttons, 8px between Welcome buttons), widening to 10/12px for bars and dialog padding, 20px between major blocks, and 28px only for reading padding in documents.
- **Responsive**: one breakpoint, 560px. Below it the app is "mobile": the extensions entry is hidden, and the Welcome mascot shrinks to 75% with 15% top margin. The 900px dialogs are not responsive today (legacy); new dialogs should use `min(900px, 94vw)` like First Steps.

### Named Rules
**The Editor Gets the Rest Rule.** Chrome has fixed sizes (32px bar, 350px sidebar) and the editor takes everything that's left. Never add chrome that takes space from the editor in its own column.

## Elevation & Depth

Flat by rule: there are no shadows anywhere in the app. Depth comes from stacking pastel planes, each one a step on the page: the Uranian Blue sidebar, the Light Sky Blue panels on it, and Uranian Blue again for the active row inside a panel. Floating layers (the dropdown, the context menu and dialogs) separate by color and position, not by shadow. The only darkening in the system is the overlay: full-viewport black at 30%, z-index 999, behind every dialog. Dialogs themselves are plain white with 10px corners.

### Named Rules
**The No-Shadow Rule.** `box-shadow` is not used for elevation. The one allowed use is an inset 1px ink ring that marks an active toolbar button, which is a state mark, not depth.

**The Plane Stack Rule.** To show something sits "inside" something else, change the pastel plane (Uranian → Light Sky → Uranian). Don't add a border or a shadow.

## Shapes

Gently rounded and consistent. Controls, rows, tabs, panels and menus use 4px corners. Dialogs and document images step up to 10px and 8px. Code blocks use 6px, and the scrollbar thumb is a 12px pill set inside a 4px transparent border. Borders are rare and functional: 1px Hairline around document images and table cells, 1px ink for editor tables and toolbar group dividers, 3px ink as the editor's blockquote rule, and 4px Thistle as the document's blockquote rule. The context menu and the extension editor dialog are square today (legacy); new floating surfaces use 4px (menus) or 10px (dialogs).

Icons are Material Symbols (rounded variants where they exist) through Iconify, at a fixed set of sizes: 14px (close), 16px (menu/caret), 19px (section arrows), 24px (formatting toolbar), 72px (dialog hero icon) and 108px (loading spinner, `svg-spinners:90-ring-with-bg`).

## Components

### Buttons
Soft, compact pills that change color quickly.
- **Shape:** 4px corners, no border, 2px/6px padding, at least 20px tall, label at ~13.3px.
- **Default:** the browser's Button Face with ink text. Used for top-bar menus, dropdown items, context-menu items and close buttons. An icon can sit before the label with a 4px gap ("✕ Fechar").
- **Primary** (`.primary`): Thistle; on hover it cross-fades to Carnation Pink in 0.3s ease-in-out. It is the call to action on the Welcome screen.
- **Secondary** (`.secondary`): Light Sky Blue; on hover it fades to Uranian Blue in 0.3s.
- **Toggle "on":** a default button filled Uranian Blue while its panel is open (the workspace toggle).
- **Destructive:** Danger Wash with Danger Ink text (target). Today the delete dialog's "Excluir" uses legacy `lightcoral`.
- **Disabled:** 40% opacity with a `not-allowed` cursor (toolbar). Dialog "Salvar" is disabled until the name matches the allowed pattern.

### Formatting toolbar
The markdown editor's top row (`role="toolbar"`, "Formatação").
- **Buttons:** 32px squares with no padding and a 24px Material Symbols icon, on Button Face.
- **Groups:** 4px gaps inside a group, and a 1px ink divider between groups.
- **Active** (`aria-pressed`): Uranian Blue fill plus an inset 1px ink ring.
- **Disabled:** 40% opacity, used when the command can't apply at the cursor.
- **Focus:** 2px ink outline. A button press never steals focus from the editor.

### Top bar and dropdown menus
- **Top bar:** Thistle, 32px, items vertically centered with 10px gaps. It is reused as the header of the First Steps and extension dialogs, with close at the far right.
- **Dropdown:** opens under its trigger. The trigger's caret icon flips between drop-down and drop-up. The panel is Thistle, at least 180px wide, with 8px padding, 4px corners and a column of default buttons with 4px gaps. It enters by rising 20px while fading in (0.5s ease).

### Context menu
Right-click on a tree row opens it at the pointer. It is a column of default buttons with 5px padding and 5px gaps, grouped by `<hr>` separators (new items | rename | delete). It fades in and out in 0.5s. Today it is a square `lightgray` surface (legacy → Thistle with 4px corners, like the dropdown).

### Sidebar
- **Section header:** body text with a 19px arrow icon ("Workspace", or "Abertos" as a disclosure button). The open-files arrow rotates −90° when the section is collapsed (150ms ease-out), and the count follows at label size in Muted Ink.
- **Panels:** Light Sky Blue with 4px corners and the fancy scrollbar.
- **Tree rows:** a single line (no wrap, no text selection) with a 4px gap between icon and name and `0 4px 0 2px` padding; only the label pill highlights on hover, with a 100ms color fade. Folder icons switch between closed and open. Children indent 8px per level. A single click opens or closes a folder and also makes it the target folder in the "new file/folder" dialog.
- **Open-file tabs:** a vertical tab list (`role="tablist"`), each tab 21px tall with a 16px file icon, the name, and a Muted Ink folder hint when two open files share a name. The close "×" (16px) appears on hover, on focus and on the active tab. **Active:** Uranian Blue, weight 600 and a 3px ink bar on the left edge. **Hover:** a row hover color. Keyboard: arrows, Home/End, Enter/Space, Delete; middle-click closes a tab.
- **Row hover:** today `lightgreen` for files and tabs and `lightpink` for folders (legacy → Fairy Tale for both).

### Dialogs
Centered over the overlay, on white Paper with 10px corners, 12px padding and 12px between blocks.
- **Title:** headline size, margin 0, ending with a colon ("Renomear Arquivo:").
- **Fields:** a row with a label and a browser-default text input at full width, 24px tall, with a placeholder example ("example.txt", "example-folder").
- **Actions:** right-aligned in a 22px row with 6px gaps: Cancelar, then the confirm action.
- **Confirm-delete:** a 72px "delete forever" icon next to the question text, with the destructive button on the right.
- **Loading:** a 250px card with a 108px ring spinner and "Espere um momento...", 20px gaps.
- **Document dialog (Primeiros Passos):** a Thistle top bar with a 600-weight title, over a scrolling article with `8px 28px 28px` padding. It closes on Escape and on a click outside.
- **Extension editor:** a 90% × 90% grid with the top bar across both columns, a tree in the left 20%, and Monaco on the right. "Salvar" appears only when there are changes.

### Editor surface
- **Frame:** a centered `--*--` ornament in Hairline above and below the document, the ghost's small signature in the editor.
- **Markdown (ProseMirror):** blocks get 8px vertical margins; lists indent 28px (bullets) and 40px (numbers); blockquotes have a 3px ink rule and 20px padding; tables use 1px ink borders and don't wrap. The editor shows no focus ring of its own. Code blocks are highlighted with Shiki's `github-light` theme.
- **Code (Monaco):** Monaco's default light theme with line numbers and the minimap on. Ctrl/Cmd+S saves.

### Long-form document
Used by First Steps. Line height 1.55; `h1` 30px, `h2` 21px with a 1px Uranian Blue rule under it and 32px above. Images are centered, at most 100% wide, with 8px corners and a 1px Hairline border. Blockquotes have a 4px Thistle rule on a Light Sky Blue wash with 4px corners. Inline code sits on Code Wash with 4px corners; code blocks on Pre Wash with 6px corners. Tables have Light Sky Blue headers and Hairline cell borders.

### Welcome screen (signature)
Three stacked rows filling the editor area: the mascot ("Lumpy" in display type over the ghost drawing), then "Funções básicas" with three primary buttons (Workspace, Tour, Primeiros Passos, 8px apart), then the joke. Every 3 seconds the joke drops out and a new one rides up the "elevator": it enters over 0.3s ease-out from 20px below and leaves over 0.8s on `cubic-bezier(1, 0.5, 0.8, 1)`.

### Fancy scrollbar
Opt-in with the `fancy-scroll` class (sidebar panels, the editor, documents): 16px wide, transparent track and corner, an ink thumb inset by a 4px transparent border with 12px rounding. It is a quiet black pill that floats inside the panel.

## Do's and Don'ts

### Do:
- **Do** take every color from the five palette colors or their ramps in `docs/pallete.md`: Thistle for chrome, the two blues for the sidebar's planes, Carnation Pink only as the primary hover, Fairy Tale for row hovers.
- **Do** pair every pastel "active" state with an ink mark: 600 weight, the 3px ink bar, an inset 1px ink ring, or a 2px ink `:focus-visible` outline.
- **Do** keep controls compact: 4px corners, 20px buttons, 21px rows, 32px toolbar squares, 2–8px gaps.
- **Do** use the CSS variables (`--primary`, `--secondary`, `--terciary`) rather than repeating their hex values. `main.scss` still hard-codes them in `.primary` and `.secondary`; that is legacy.
- **Do** give every animation a `prefers-reduced-motion: reduce` fallback, as `OpenedFiles.vue` does. Only that component has one today.
- **Do** size new dialogs as `min(900px, 94vw)` and give them the 10px corners, 12px padding and right-aligned actions.
- **Do** write UI copy in Portuguese and end dialog titles with a colon, matching the existing dialogs.

### Don't:
- **Don't** use shadows for elevation. Depth is the pastel plane stack plus the single 30% overlay.
- **Don't** add a second typeface; JetBrains Mono covers display, body and labels.
- **Don't** add new CSS named colors (`lightgreen`, `lightpink`, `lightcoral`, `lightslategray`, `lightskyblue`, `lightgray` surfaces, `red`); they are legacy and each has a replacement listed in Colors.
- **Don't** show "active" or "selected" with color alone: Uranian Blue over Button Face or white is about 1.2:1.
- **Don't** give chrome its own column that takes width from the editor; the editor always gets the rest.
- **Don't** fix dialog widths in px without a viewport cap; the 900px dialogs overflow below 560px.