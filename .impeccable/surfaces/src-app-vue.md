---
version: 1
slug: "src-app-vue"
primary_target: "src/App.vue"
related_targets: ["src/components/Welcome.vue","src/components/Workspace.vue"]
---

# App shell (workspace, editor, dialogs, Welcome)

Scope: the whole Stackeditto app UI in `src/` (top bar, side rail, editor column, formatting toolbar, menus, context menu, every dialog, the Welcome screen, the tour popover). Mode: **Operate**. Built code-led on branch `design/redesign`; the previous world is archived in `docs/design/baseline-friendly-ghost/`.

Audience and job: the author and people like them, keeping daily notes at work on a locked-down machine. They open a folder, switch between open notes, write, save, and manage files and extensions. Function, copy language (Portuguese) and every existing flow stay; only the visual world is replaced.

Constraints: Lumpy (`src/assets/Phantom.svg`) must survive. Fonts are self-hosted (corporate networks may block Google Fonts). Extensions render inside notes and must keep working.

## Direction contract

THESIS: The bureaucracy that took Obsidian away, turned into the user's own paperwork: the shell is a printed form, notes are filed documents, extension blocks are numbered annexes, and saving is a violet rubber stamp. It refuses the category default of grey panels with one purple accent.

OWN-WORLD: Pale form-green paper (#eef2e8) behind white form fields; navy-ink text (#1c2433); sage field rules (#7f9a86), dotted between rows; violet stamp ink (#5b3fa6) owns every live state (selection, focus, active note, the SALVO stamp); stamp red (#c8202f) only for delete, cancel-of-record and errors. Labels in tracked Barlow Condensed caps, values (sizes, dates, paths, counts, code) in Courier Prime, prose in Public Sans. Square corners, 1px ink rules, a double rule under the header. Raises kept: state marked on the item itself; open notes and annexes numbered in sequence; nothing vanishes silently (closing/deleting stamps first); one central axis (the note column); labels and values never share a voice.

STORY: At a glance the user knows which notes are open, which one is active, and whether it is saved; they write in the central column and trust the stamp.

FIRST VIEWPORT: 52px form-header top bar (brand cell with Lumpy and STACKEDITTO | Workspace field | Extensões field | Projeto and Arquivo menus) over a double rule. 312px white rail: ABERTOS as numbered rows with sizes, then WORKSPACE tree rows with dotted rules and right-aligned dates. Centre: an 820px column with the joined-square formatting toolbar, the note's header form (Arquivo | Modificado | stamp box), the title in Public Sans 800 at 38px, body at 17px/1.65, and extension blocks as "Anexo NN · tag" panels. Primary action: the stamp box, which saves when it reads NÃO SALVO. Signature move: saving lands a violet SALVO stamp with the date and time, rotated -7°, with one short press motion (none under reduced motion).

FORM: grounded candidate 6 of 7 (Repartição: Brazilian public-office forms, carbon copies and rubber stamps), seed:b57908c3d10b6c7d. Chosen sketch: `.impeccable/mocks/decision/r1-assigned.html`.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
