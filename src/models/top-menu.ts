import type { Command, EditorState } from "prosemirror-state";

import {
  isBulletListActive, isHeadingActive, isOrderedListActive,
  toggleBulletList, toggleHeading, toggleOrderedList,
} from "@/services/prosemirror/commands";

// `command` transforma o bloco do cursor; `isActive` diz se o bloco já está nesse formato (botão marcado)
export type TopMenuAction = {
  icon?: string,
  text?: string,
  label: string,
  command: Command,
  isActive?: (state: EditorState) => boolean,
};

export type Menu = TopMenuAction[];

export const defaultTopMenuActions: Menu[] = [
  // basic actions
  [
    // headings
    ...[1, 2, 3, 4, 5, 6].map(level => ({
      icon: `material-symbols:format-h${level}`,
      label: `Título ${level}`,
      command: toggleHeading(level),
      isActive: isHeadingActive(level),
    })),

    // lists
    { icon: "material-symbols:format-list-numbered", label: "Lista numerada", command: toggleOrderedList, isActive: isOrderedListActive },
    { icon: "material-symbols:format-list-bulleted", label: "Lista com marcadores", command: toggleBulletList, isActive: isBulletListActive },
  ]
]