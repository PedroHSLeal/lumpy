// The formatting toolbar's commands (from services/prosemirror/commands), made schema-agnostic: node types are
// looked up in `state.schema` when they run, so they keep working when extensions change the editor's schema.
import { setBlockType } from "prosemirror-commands";
import { liftListItem, wrapInList } from "prosemirror-schema-list";
import type { Command, EditorState } from "prosemirror-state";
import { findParentNode } from "prosemirror-utils";

type ListKind = "bullet_list" | "ordered_list";

export function isHeadingActive(level: number) {
  return (state: EditorState) => {
    const { $from, $to } = state.selection;
    return $from.sameParent($to) && $from.parent.type == state.schema.nodes.heading && $from.parent.attrs.level == level;
  };
}

export function toggleHeading(level: number): Command {
  return (state, dispatch, view) => isHeadingActive(level)(state)
    ? setBlockType(state.schema.nodes.paragraph)(state, dispatch, view)
    : setBlockType(state.schema.nodes.heading, { level })(state, dispatch, view);
}

// the list nearest the cursor (lists may nest)
function parentList(state: EditorState) {
  const { bullet_list, ordered_list } = state.schema.nodes;
  return findParentNode(node => node.type == bullet_list || node.type == ordered_list)(state.selection);
}

export function isListActive(kind: ListKind) {
  return (state: EditorState) => parentList(state)?.node.type == state.schema.nodes[kind];
}

export function toggleList(kind: ListKind): Command {
  return (state, dispatch, view) => {
    const listType = state.schema.nodes[kind];
    const list = parentList(state);
    // outside a list: wrap the current paragraph in a new list
    if (!list) return wrapInList(listType)(state, dispatch, view);
    // already this kind: lift the item out
    if (list.node.type == listType) return liftListItem(state.schema.nodes.list_item)(state, dispatch, view);
    // the other kind: switch numbered <-> bulleted keeping the items
    if (dispatch) dispatch(state.tr.setNodeMarkup(list.pos, listType, kind == "ordered_list" ? { order: 1 } : {}).scrollIntoView());
    return true;
  };
}

export type ToolbarAction = { icon: string, label: string, command: Command, isActive: (state: EditorState) => boolean };

/** The formatting toolbar: headings 1–6, numbered list, bulleted list (labels as before the rewrite). */
export const TOOLBAR_ACTIONS: ToolbarAction[] = [
  ...[1, 2, 3, 4, 5, 6].map(level => ({
    icon: `material-symbols:format-h${level}`, label: `Título ${level}`,
    command: toggleHeading(level), isActive: isHeadingActive(level),
  })),
  { icon: "material-symbols:format-list-numbered", label: "Lista numerada", command: toggleList("ordered_list"), isActive: isListActive("ordered_list") },
  { icon: "material-symbols:format-list-bulleted", label: "Lista com marcadores", command: toggleList("bullet_list"), isActive: isListActive("bullet_list") },
];
