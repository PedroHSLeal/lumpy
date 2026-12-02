---
name: Stackeditto
description: A browser-only markdown notebook dressed as a Brazilian public-office form, with paper-green ground, navy ink, sage rules and a violet rubber stamp for every live state.
colors:
  paper: "#eef2e8"
  field: "#ffffff"
  annex: "#e3e9df"
  ink: "#1c2433"
  rule: "#7f9a86"
  label: "#4f6b58"
  stamp: "#5b3fa6"
  stamp-wash: "#ece6f6"
  red: "#c8202f"
  red-wash: "#f8e1e3"
  scrim: "rgba(28, 36, 51, 0.45)"
typography:
  display:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "56px"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.02em"
  headline:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "38px"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  headline-sm:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "27px"
    fontWeight: 800
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "21px"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.01em"
  dialog-title:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 800
    letterSpacing: "-0.01em"
  body:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "17px"
    fontWeight: 400
    lineHeight: 1.65
  body-ui:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
  button:
    fontFamily: "Public Sans, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 600
    lineHeight: 1.2
  label:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.14em"
  label-table:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "12px"
    fontWeight: 700
    letterSpacing: "0.12em"
  label-annex:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "13px"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "0.1em"
  wordmark:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "22px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.06em"
  stamp:
    fontFamily: "Barlow Condensed, Arial Narrow, sans-serif"
    fontSize: "19px"
    fontWeight: 700
    lineHeight: 1
    letterSpacing: "0.16em"
  value:
    fontFamily: "Courier Prime, ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 400
    fontFeature: "tnum"
  value-sm:
    fontFamily: "Courier Prime, ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 400
    fontFeature: "tnum"
  stamp-date:
    fontFamily: "Courier Prime, ui-monospace, monospace"
    fontSize: "12px"
    fontWeight: 700
    lineHeight: 1.3
  code:
    fontFamily: "Courier Prime, ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  code-extension:
    fontFamily: "JetBrains Mono, ui-monospace, monospace"
    fontSize: "14px"
    fontWeight: 400
rounded:
  none: "0px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  gutter: "14px"
  lg: "16px"
  section: "22px"
  xl: "24px"
  row: "28px"
  control: "30px"
  toolbar-square: "34px"
  topbar: "52px"
  rail: "312px"
  dialog: "640px"
  column: "820px"
components:
  topbar:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    height: "{spacing.topbar}"
  rail:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    width: "{spacing.rail}"
    padding: "14px 14px 12px"
  rail-section-head:
    textColor: "{colors.label}"
    typography: "{typography.label}"
  rail-row:
    textColor: "{colors.ink}"
    typography: "{typography.body-ui}"
    height: "{spacing.row}"
    padding: "0 4px"
  rail-row-hover:
    backgroundColor: "{colors.stamp-wash}"
  rail-row-active:
    backgroundColor: "{colors.stamp-wash}"
    textColor: "{colors.stamp}"
  rail-row-meta:
    textColor: "{colors.label}"
    typography: "{typography.value-sm}"
  button:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "4px 12px"
    height: "{spacing.control}"
  button-hover:
    backgroundColor: "{colors.stamp-wash}"
  button-disabled:
    backgroundColor: "{colors.field}"
    textColor: "{colors.rule}"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.field}"
    typography: "{typography.button}"
    rounded: "{rounded.none}"
    padding: "4px 12px"
    height: "{spacing.control}"
  button-primary-hover:
    backgroundColor: "{colors.stamp}"
    textColor: "{colors.field}"
  button-primary-disabled:
    backgroundColor: "{colors.annex}"
    textColor: "{colors.label}"
  button-secondary:
    backgroundColor: "{colors.annex}"
    textColor: "{colors.ink}"
  button-danger:
    backgroundColor: "{colors.field}"
    textColor: "{colors.red}"
  button-danger-hover:
    backgroundColor: "{colors.red-wash}"
    textColor: "{colors.red}"
  button-quiet-hover:
    backgroundColor: "{colors.stamp-wash}"
  input:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.value}"
    rounded: "{rounded.none}"
    padding: "4px 8px"
    height: "{spacing.control}"
  toolbar-button:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
    size: "{spacing.toolbar-square}"
  toolbar-button-hover:
    backgroundColor: "{colors.stamp-wash}"
    textColor: "{colors.stamp}"
  toolbar-button-active:
    backgroundColor: "{colors.stamp}"
    textColor: "{colors.field}"
  menu-panel:
    backgroundColor: "{colors.field}"
    padding: "4px 0"
  menu-item:
    textColor: "{colors.ink}"
    height: "32px"
    padding: "4px 14px"
  menu-item-hover:
    backgroundColor: "{colors.stamp-wash}"
  menu-item-danger:
    textColor: "{colors.red}"
  menu-item-danger-hover:
    backgroundColor: "{colors.red-wash}"
    textColor: "{colors.red}"
  note-column:
    width: "{spacing.column}"
    padding: "22px 24px 64px"
  note-header:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
  stamp-salvo:
    textColor: "{colors.stamp}"
    typography: "{typography.stamp}"
    padding: "4px 12px 5px"
  stamp-slot:
    textColor: "{colors.label}"
    typography: "{typography.label}"
  stamp-slot-hover:
    backgroundColor: "{colors.stamp-wash}"
    textColor: "{colors.stamp}"
  stamp-slot-failed:
    backgroundColor: "{colors.red-wash}"
    textColor: "{colors.red}"
  void-stamp:
    textColor: "{colors.red}"
    padding: "6px 12px"
  annex:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
  annex-header:
    backgroundColor: "{colors.annex}"
    textColor: "{colors.ink}"
    typography: "{typography.label-annex}"
    padding: "6px 10px"
  dialog:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    width: "{spacing.dialog}"
  dialog-head:
    typography: "{typography.dialog-title}"
    height: "{spacing.topbar}"
    padding: "0 16px"
  dialog-body:
    padding: "18px 16px"
  dialog-actions:
    backgroundColor: "{colors.paper}"
    padding: "12px 16px"
  welcome-sheet:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    width: "600px"
  table-header:
    backgroundColor: "{colors.annex}"
    textColor: "{colors.label}"
    typography: "{typography.label-table}"
    padding: "5px 10px"
  code-block:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    typography: "{typography.code}"
    padding: "12px 14px"
  inline-code:
    backgroundColor: "{colors.annex}"
    padding: "1px 4px"
  tour-popover:
    backgroundColor: "{colors.field}"
    textColor: "{colors.ink}"
    rounded: "{rounded.none}"
---

# Design System: Stackeditto

## Overview

**Creative North Star: "Repartição"**

The bureaucracy that took Obsidian away from the author, turned into the user's own paperwork. The shell is a printed public-office form: a header strip of labelled cells, a white sheet of numbered rows down the side, and a central column where each note is a filed document with its own header form. Extension blocks inside a note are numbered annexes. Saving is a violet rubber stamp, struck on the note with the date and time.

The world is flat, ruled and quiet. Pale form-green paper sits behind everything; anything the user fills in, reads or acts on is a white field drawn with a 1px rule. Navy ink carries text and strong rules, sage carries field rules (dotted between rows), and a violet stamp ink is the only color that means "this is live". Stamp red appears only when something is about to end. Corners are square, nothing floats on a shadow, and headers close with a 3px double rule as on a printed form. Density is that of a working form: 28px rows, 30px controls, values in a typewriter face, so the user can tell at a glance which notes are open, which one is active, and whether it is saved.

Three type voices never mix: labels are printed in tracked condensed capitals, values (sizes, dates, paths, counts, code) are typed in Courier Prime, and the user's prose is set in Public Sans. Lumpy, the line-drawn ghost (`src/assets/Phantom.svg`), is a binding brand asset: he rides in the brand cell of the top bar and heads the Welcome sheet, unchanged. The category default this world refuses is the grey panel with one purple accent.

Previous version: the pastel "Friendly Ghost" system is archived at `docs/design/baseline-friendly-ghost/DESIGN.md`.

**Key Characteristics:**
- Paper-green ground, white fields, navy ink, sage rules dotted between rows.
- Violet stamp ink owns every live state; red only for delete, discard and errors.
- Three voices: condensed caps labels, Courier Prime values, Public Sans prose.
- Square corners, 1px ink rules, a 3px double rule under every header; no shadows.
- State drawn on the item itself (outline, weight, wording), never by color alone.
- One expressive motion: the SALVO stamp pressing down right after a save.
- Self-hosted fonts, because corporate networks block font CDNs.

## Colors

A printed form on green paper: two neutrals for ground and field, two inks for text and rules, and two stamp inks that each own one meaning.

### Primary
- **Stamp Violet** (#5b3fa6): the ink of every live state. The active open note and active tree row (text, 2px outline), the pressed formatting button (full fill), keyboard focus rings (2px), the text caret, links in notes, the pressed rail toggle, the loading spinner, and the SALVO stamp itself. Hover on a primary button turns its ink fill violet.
- **Stamp Wash** (#ece6f6): the violet's pale ground. Hover on any button, row or menu item, text selection, the active row's background, the stamp slot on hover.

### Secondary
- **Stamp Red** (#c8202f): the ink of endings. Delete and discard buttons, the destructive item at the foot of a context menu, the EXCLUIR and DESCARTAR void stamps, a failed save in the stamp box, invalid-name hints, the close-cross hover on an open-note row.
- **Red Wash** (#f8e1e3): red's pale ground, for hover on red actions and the failed stamp slot.

### Neutral
- **Form Paper** (#eef2e8): the ground behind everything: the editor area around the note column, the Welcome background, the action strip at the foot of every dialog and the tour popover.
- **Field White** (#ffffff): every surface the user fills in or reads from: top bar, rail, note header, buttons, inputs, menus, dialogs, annexes, code blocks, tables.
- **Annex Tint** (#e3e9df): printed header bands: the "Anexo NN" strip over extension blocks, table header cells, inline code, the secondary button, the disabled primary button.
- **Navy Ink** (#1c2433): all text and the strong rules: 1px borders of buttons, sheets, dialogs and menus, the rail's right edge, section-head underlines, and the 3px double rules.
- **Sage Rule** (#7f9a86): field rules: dotted lines between rows, vertical rules between header cells and note-header fields, input borders, the dialog action strip's top rule, disabled text and the scrollbar thumb.
- **Printed Label** (#4f6b58): the color of printed labels, row metadata (sizes, dates, counts), placeholders, folder/file icons, list markers, block quotes and hints.
- **Ink Scrim** (rgba(28, 36, 51, 0.45)): navy ink thinned over the page behind any dialog.

### Named Rules
**The Violet Owns Live State Rule.** Selection, focus, the active note, a pressed control and the SALVO stamp are violet, and nothing else is. If an element is violet, it is live right now.

**The Red Ends Things Rule.** Red appears only for delete, discard and errors. A red element always means something is about to be removed, lost or has failed.

**The Paper and Field Rule.** Green paper is ground; white is field. Anything the user can read, type into or press sits on white with a rule around it; paper is never a control surface.

## Typography

**Display / Body Font:** Public Sans (with system-ui, sans-serif)
**Label Font:** Barlow Condensed, 500 and 700 (with Arial Narrow, sans-serif)
**Value / Code Font:** Courier Prime, 400 and 700 (with ui-monospace, monospace)

**Character:** A government form in three hands: the condensed capitals of the printed form, the typewriter that filled it in, and the clean civic sans of the document itself. All three are self-hosted woff2 files (Latin and Latin Extended subsets) with swap display.

### Hierarchy
- **Display** (800, 56px, line-height 1, -0.02em): the "Lumpy" name on the Welcome sheet only.
- **Headline** (800, 38px, 1.15, -0.01em): a note's first-level heading, the note title. **Headline-sm** (800, 27px) is the note's second level.
- **Title** (700, 21px, 1.15): the note's third level; levels 4 to 6 drop to 17px bold. Headings balance their wrap.
- **Dialog Title** (800, 20px, -0.01em): the heading of every dialog, usually ending in a colon ("Excluir Arquivo:") as on a form. The tour popover uses 800 at 18px.
- **Body** (400, 17px, line-height 1.65): note prose, paragraphs capped at 70ch. The First Steps guide reads at 16px with the same leading and a 72ch measure.
- **Body UI** (400, 15px): the chrome default: row names, menu text, Welcome copy. Buttons use 600 at 13px.
- **Label** (700, 11px, 0.14em, uppercase, Printed Label color): every printed form label: Workspace, Extensões, Arquivo, Modificado, Abertos, Pasta de destino. Larger label sizes: table headers 12px/0.12em, annex strips 13px/0.1em, the wordmark 22px/0.06em, the SALVO stamp 19px/0.16em, void stamps 18-20px.
- **Value** (400, 14px, tabular figures): what was filled in: workspace path, extension count, file path, the modification stamp, input text. Row metadata (sizes, dates, counts, row numbers) drops to 12px.
- **Code** (400, 14px, line-height 1.5): code blocks and the code editor; inline code at 0.92em on the annex tint.

### Named Rules
**The Three Voices Rule.** Labels are condensed tracked capitals, values are Courier Prime, prose is Public Sans, and a label and its value never share a voice. If text names a field, it is a label; if it reports a size, date, path, count or code, it is a value.

**The Two-Digit Rule.** Counts and sequence numbers are written as two-digit values with a leading zero (02, Anexo 01, 01 carregada), sizes with a decimal comma (4,2 KB), dates as "01 DEZ 20:17" or dd/mm.

## Layout

One central axis. The screen is a 52px top bar over a double rule, a 312px white rail on the left closed by a 1px ink rule, and the editor area on form paper, where a single note column (820px wide at most, padded 22px top, 24px sides, 64px bottom) is centered. Everything else hangs off that column.

- **Top bar:** a row of cells divided by vertical sage rules (the brand cell's rule is ink), each padded 14px: brand cell (rail toggle, Lumpy at 26px tall, the STACKEDITTO wordmark), the Workspace field, the Extensões field (min 150px each, label stacked over value), and the Projeto and Arquivo menu buttons.
- **Rail:** padded 14px 14px 12px, two sections 22px apart. ABERTOS (open notes, capped at 34% of the rail height, collapsible) over WORKSPACE · name (the tree). Each section head is a label with its two-digit count right-aligned, underlined in ink. Rows are 28px with dotted sage rules between them; nested tree levels indent 9px + 9px behind a dotted sage rule.
- **Note column:** the formatting toolbar (14px below), then the note header form (26px below), then the note. The note header is a three-cell grid (Arquivo 1.4fr, Modificado 1fr, a 176px stamp cell).
- **Dialogs:** a white sheet up to 640px (94vw on small screens, 90vh tall at most) centered on the scrim with 16px clearance. Form fields inside are a 140px label column beside the value. The Extensões editor sheet takes 90% by 90% with a tree column of at least 200px (22%); the First Steps sheet is 900px wide.
- **Welcome:** one 600px sheet centered on paper, its rows a 150px label column beside the content.
- **Spacing rhythm:** 4 / 8 / 12 / 14 / 16 / 22 / 24px. 4px pads rows, 8px separates buttons, 12px pads fields, 14px pads cells and the rail, 16px pads dialogs, 22-24px separates sections and pads sheets.

**Responsive.** At 760px and below the Workspace and Extensões cells leave the top bar and the note header drops its Modificado field (a two-cell grid with a 150px stamp cell). At 560px and below the app is in mobile mode: the wordmark hides (Lumpy stays), the open rail takes the full width and hides the editor until a note is picked, dialog fields and Welcome rows stack their label above the value, the Welcome header stacks Lumpy (110px) over the name, and the Extensões entry is unavailable.

## Elevation & Depth

The system is flat. No surface carries a shadow, including third-party surfaces restyled into the world (the tour popover's shadow is removed). Depth comes from three things only: a white field drawn on green paper, the 1px ink rule around it, and the ink scrim laid over the page behind a dialog. Menus and the context menu are white sheets with an ink rule, sitting above the page by stacking order alone. In the formatting toolbar, joined squares overlap by 1px, and hover, active and focus raise a square's stacking order so its rule draws on top of its neighbours.

### Named Rules
**The Flat Paper Rule.** Nothing casts a shadow. A sheet is separated from the page by its rule and its whiteness, never by blur or offset.

## Shapes

Square corners everywhere (0px), on buttons, inputs, sheets, menus, dialogs, annexes and the tour popover. Edges are rules, and the rule's weight and pattern carry meaning: a 1px solid ink rule draws a sheet or control; a 1px sage rule draws a field division; a 1px dotted sage rule separates rows, nested tree levels and block quotes; a 3px double ink rule closes a header (top bar, dialog head, Welcome head) and stands in for a horizontal rule inside a note. Dashed means pending: an unsaved note's row outline turns dashed, and the empty stamp slot is a 2px dashed box. The only tilted shapes are stamps: the SALVO, EXCLUIR and DESCARTAR stamps are double-ruled boxes rotated -7°, as if struck by hand.

### Named Rules
**The Square Corner Rule.** Radius is 0 on every element the system draws. The one departure from the grid is the stamp's -7° tilt.

**The Double Rule Rule.** A header ends in a 3px double ink rule, and a stamp's border is a 3px double rule in its ink. Single rules divide; double rules close.

Icons are Material Symbols, outline variants (rounded where outline has none), drawn in the label color or in the color of the state they sit in, at 14px (close), 16px (rows, menu items), 18px (carets) and 24px (formatting toolbar). They are stored in the repo (`src/assets/icons/`, registered at startup in `src/main.ts`) so nothing is fetched at runtime; a new icon is added to that file, never loaded from the online API.

## Components

### Buttons
Form buttons: white boxes with a 1px ink rule, square, plain, tactile only through a wash on hover.
- **Shape:** square (0px), 1px ink border, at least 30px tall, padded 4px 12px, 6px gap between an icon and its text.
- **Default:** white field, ink text, Public Sans 600 at 13px. Hover fills with the stamp wash; transitions are 120ms ease-out on background and color.
- **Primary:** filled with navy ink, white text; hover turns the fill violet. Disabled, it goes back to an empty box: annex tint fill, sage border, label-colored text.
- **Secondary:** annex-tint fill, ink text.
- **Danger:** red border and red text on white; hover fills with the red wash.
- **Quiet:** borderless and transparent until hover, used for the rail toggle and dialog close buttons. The rail toggle shows its pressed state with the stamp wash and violet icon.
- **Disabled (default):** sage border and sage text, not-allowed cursor.

### Inputs / Fields
- **Style:** white field, 1px sage border, square, at least 30px tall, padded 4px 8px, value text in Courier Prime 14px; placeholders in the label color.
- **Focus:** the border turns violet and a 2px violet outline sits on it (inset by 1px).
- **Field layout:** a printed label in the left column (140px in dialogs, 150px on Welcome) and the value or input on the right; on mobile the label stacks above.
- **Error:** an invalid name shows a hint in red Public Sans 13px under the field, quoting the allowed characters as a value. The primary action disables.

### Navigation
- **Top bar (form header):** a white strip, 52px, closed by a 3px double ink rule, built of labelled cells. Field cells show a label over a value ("WORKSPACE / notas/", "EXTENSÕES / 01 carregada"). The Projeto and Arquivo menus are default buttons with a drop arrow; open, the arrow flips and the button reports expanded.
- **Menus:** a white sheet with an ink rule, at least 220px wide, 6px below its button, opening with a 140ms fade and 4px drop. Items are left-aligned 32px rows in Public Sans 500, separated by dotted sage rules; hover fills with the stamp wash.
- **Context menu:** the same sheet at the pointer (min 200px), fading in over 120ms, with icon + text items. Destructive items (Excluir arquivo, Excluir pasta) come last, in red, set off by a solid ink rule above them, and hover in the red wash.
- **Open notes (ABERTOS):** a collapsible list of rows, each a two-digit sequence number (value, label color), the note name, a disambiguating folder in Courier when names clash, its size right-aligned (value), and a close cross shown on hover, focus or the active row. It is one keyboard stop: arrows, Home and End move, Enter or Space opens, Delete closes; middle-click also closes.
- **Workspace tree:** folder rows (600 weight, item count on the right) and file rows (last-modified time today, dd/mm otherwise, on the right), with outline icons in the label color.
- **Active and unsaved rows:** the active note's row, in both lists, turns violet text at 700 weight on the stamp wash with a 2px violet outline drawn inside the row. When the active note has unsaved changes, the outline turns dashed and the metadata column reads "não salvo".

### Formatting Toolbar
Joined square boxes, like the character boxes on a form: 34px squares overlapping by 1px, with 10px between groups (heading levels H1 to H6, then numbered and bulleted lists). Hover washes a square and turns its glyph violet; the active block format fills its square solid violet with a white glyph (a fill change, not only a color change). Disabled squares keep their ink rules so the grid stays whole, with a sage glyph.

### Cards / Containers
- **Corner Style:** square (0px).
- **Background:** white field on form paper.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** 1px navy ink.
- **Dialogs:** a white sheet on the ink scrim. The head is at least 52px tall, padded 0 16px, title on the left, closed by a 3px double rule. The body is padded 18px 16px with 14px gaps. The action strip at the foot sits on form paper under a sage rule, buttons right-aligned 8px apart, the primary action last. Confirmation dialogs (delete, discard) put a void stamp beside a 16px sentence.
- **Welcome sheet:** a single 600px form: Lumpy (132px) beside the Display name and a tagline in the label color, closed by a double rule; then labelled rows (Funções básicas with the Workspace primary button and two default buttons; Observação with a rotating line that fades in over 220ms and out over 120ms), divided by sage rules.
- **Loading:** a small white sheet with a violet spinner and "Espere um momento..." as a value.

### Note Typography
Inside the column the note reads as the printed document: Public Sans throughout, ink text, links in violet with a 3px underline offset, list markers in Courier and the label color, block quotes italic in the label color between dotted sage rules, horizontal rules as the 3px double ink rule. Code blocks are white boxes with a sage rule in Courier 14px; inline code sits on the annex tint. Tables have an ink rule outside, sage rules inside, and header cells printed as labels on the annex tint.

### Annex Block (signature)
Every extension block in a note is filed as a numbered annex: a white sheet with an ink rule and, across its top, an annex-tint strip with an ink rule below reading "ANEXO 01 · TAG-NAME" in condensed caps. The number is the block's position among the note's annexes, counted in document order with a leading zero; the tag is the extension's custom element name. The strip is presentation only; the extension renders its own content inside the sheet.

### Stamp Box (signature)
The right-hand cell of the note header holds the note's save state, and is the primary action of the note.
- **Saved:** a SALVO stamp in violet, condensed caps 19px with 0.16em tracking over the save date and time in bold Courier 12px ("01 DEZ 20:17"), inside a 3px double violet border, rotated -7°.
- **Unsaved:** the stamp is gone and an empty slot remains: a 2px dashed sage box reading "NÃO SALVO" (label) over "carimbar" (value). The slot is the save button; hover washes it violet.
- **Failed:** the slot turns red on the red wash and reads "FALHA AO SALVAR" over "tentar de novo"; the error text is in its title. The note stays unsaved.
- **Press:** only on the save that just happened, the stamp lands with a 200ms press (from transparent and 125% scale to rest, cubic-bezier(0.2, 0.9, 0.3, 1)). Reopening an already-saved note shows the stamp at rest. Under reduced motion every animation and transition is zeroed.
- Non-markdown files show the header without a stamp cell.

### Void Stamp
Before anything is removed, the dialog strikes a red stamp: EXCLUIR (delete a file or folder, 20px, 0.16em) or DESCARTAR (close a note with unsaved changes, 18px, 0.14em), in red condensed caps inside a 3px double red border, padded 6px 12px, rotated -7°. The discard dialog offers Cancelar, Descartar (danger) and Salvar e fechar (primary).

### Code Editor
Non-markdown files open in the code editor with its own theme ("reparticao") in Courier Prime 14px; in the Extensões dialog, where extension scripts are written, the same editor is set in JetBrains Mono 14px (self-hosted), the one place a programming face is used, because long code reads better in it. Theme: white background, ink text, sage line numbers (ink when active), the current line on form paper, selection in the stamp wash, a violet cursor, an ink-ruled widget border. Syntax: comments italic in the label color, keywords violet, numbers red, strings in a deep form green (#1f6f3f, used nowhere else). Inside a note column the editor box takes an ink rule and at least 480px of height.

### Tour Popover
The guided tour's popover is restyled as a form card: white, square, ink rule, no shadow; a bold 18px title closed by a double rule; 14px description; progress as a value; a footer strip on form paper with form buttons, the Next button filled with ink. The close cross turns red on hover.

### Scrollbars
Scroll areas use a thin sage thumb (12px track, 3px inset) on a transparent track, turning ink on hover.

### Named Rules
**The State on the Item Rule.** Which note is open, active or unsaved is drawn on that note's own row and header: violet outline and 700 weight for active, a dashed outline and "não salvo" for unsaved, the stamp box for saved. State is never carried by color alone, and never only somewhere else on screen.

**The Nothing Vanishes Silently Rule.** Deleting a file or folder, or closing a note with unsaved changes, first shows a dialog with a red void stamp. Nothing is removed or discarded without one.

**The One Stamp Press Rule.** The interface has one expressive motion: the SALVO stamp pressing down right after a save. Everything else is feedback of 100-220ms (a background wash, a fade, a menu dropping 4px, a caret turning), and reduced motion turns all of it off.

## Do's and Don'ts

### Do:
- **Do** set every printed label in Barlow Condensed 700, uppercase, tracked (11px at 0.14em by default), in the label color, and every value (size, date, path, count, code) in Courier Prime with tabular figures.
- **Do** put user-facing surfaces on white field with a 1px ink rule, over form-paper ground.
- **Do** use violet (#5b3fa6) for every live state (selection, focus, active, pressed, saved) and only for live state.
- **Do** mark state on the item itself: violet outline plus 700 weight for active, dashed outline plus "não salvo" for unsaved.
- **Do** close every header with a 3px double ink rule and separate rows with 1px dotted sage rules.
- **Do** write counts and sequence numbers with two digits (02, Anexo 01), sizes with a decimal comma, dates as "01 DEZ 20:17".
- **Do** strike a red void stamp in a confirmation dialog before anything is deleted or discarded.
- **Do** keep Lumpy (`src/assets/Phantom.svg`) in the top bar's brand cell and on the Welcome sheet, drawn as is.
- **Do** self-host any new font; corporate networks block font CDNs.

### Don't:
- **Don't** use shadows, blur or elevation on any surface; depth is rule, field and scrim.
- **Don't** round corners on anything the system draws; radius is 0.
- **Don't** use red for anything but delete, discard and errors, and don't use violet for anything that is not live.
- **Don't** mix voices: no Courier labels, no condensed-caps values, no Public Sans paths or sizes.
- **Don't** signal active, unsaved or saved state by color alone.
- **Don't** remove a note, file or folder, or drop unsaved changes, without a stamped confirmation.
- **Don't** add expressive motion beyond the stamp press; other changes stay short feedback (100-220ms washes, fades, a 4px menu drop), and none run under reduced motion.
- **Don't** use grey panels with a single purple accent; the ground is form-green paper and the panels are white forms.