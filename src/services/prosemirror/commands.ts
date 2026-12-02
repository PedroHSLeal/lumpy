import { setBlockType } from "prosemirror-commands";
import type { NodeType } from "prosemirror-model";
import { liftListItem, wrapInList } from "prosemirror-schema-list";
import type { Command, EditorState } from "prosemirror-state";
import { findParentNode } from "prosemirror-utils";

import { mySchema } from "./schema";

// comandos da barra do editor: agem no bloco onde está o cursor (ou nos blocos da seleção),
// então dá para digitar uma linha e transformá-la sem selecionar nada.
// clicar de novo no mesmo botão desfaz a transformação (título vira parágrafo, item sai da lista)

const { paragraph, heading, bullet_list, ordered_list, list_item } = mySchema.nodes;

export function isHeadingActive(level: number) {
  return (state: EditorState) => {
    const { $from, $to } = state.selection;
    return $from.sameParent($to) && $from.parent.type == heading && $from.parent.attrs.level == level;
  };
}

export function toggleHeading(level: number): Command {
  return (state, dispatch, view) => isHeadingActive(level)(state)
    ? setBlockType(paragraph)(state, dispatch, view)
    : setBlockType(heading, { level })(state, dispatch, view);
}

// a lista mais próxima do cursor (listas podem ser aninhadas)
function parentList(state: EditorState) {
  return findParentNode(node => node.type == bullet_list || node.type == ordered_list)(state.selection);
}

export function isListActive(listType: NodeType) {
  return (state: EditorState) => parentList(state)?.node.type == listType;
}

export function toggleList(listType: NodeType): Command {
  return (state, dispatch, view) => {
    const list = parentList(state);

    // fora de lista: envolve o parágrafo atual numa lista nova
    if (!list) return wrapInList(listType)(state, dispatch, view);

    // já é este tipo de lista: tira o item da lista
    if (list.node.type == listType) return liftListItem(list_item)(state, dispatch, view);

    // é o outro tipo: troca numerada <-> com marcadores mantendo os itens
    if (dispatch) dispatch(state.tr.setNodeMarkup(list.pos, listType, listType == ordered_list ? { order: 1 } : {}).scrollIntoView());
    return true;
  };
}

export const toggleOrderedList = toggleList(ordered_list);
export const toggleBulletList = toggleList(bullet_list);
export const isOrderedListActive = isListActive(ordered_list);
export const isBulletListActive = isListActive(bullet_list);